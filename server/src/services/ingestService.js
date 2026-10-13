/**
 * AccreditIQ — Evidence Ingestion & Hybrid Search Service
 * 
 * Provides:
 * 1. Semantic Document Chunking (400–800 tokens)
 * 2. 1024-dim Vector Generation (Mistral Pool M1)
 * 3. PostgreSQL Knowledge Chunks storage with `pgvector` & `tsvector`
 * 4. Reciprocal Rank Fusion (RRF) Hybrid Search combining dense vector & keyword retrieval
 */

const { Client } = require('pg');
const { generateEmbeddings } = require('./aiGateway');
require('dotenv').config();

const evidenceDbUrl = process.env.DATABASE_URL_EVIDENCE_DIRECT || process.env.DATABASE_URL_EVIDENCE;

function getEvidenceClient() {
  return new Client({
    connectionString: evidenceDbUrl,
    ssl: { rejectUnauthorized: false },
  });
}

/**
 * Split text into semantic chunks with overlap
 */
function chunkText(text, maxChars = 1500, overlap = 200) {
  if (!text) return [];
  const paragraphs = text.split(/\n\s*\n/);
  const chunks = [];
  let currentChunk = '';

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;

    if (currentChunk.length + trimmed.length <= maxChars) {
      currentChunk += (currentChunk ? '\n\n' : '') + trimmed;
    } else {
      if (currentChunk) {
        chunks.push(currentChunk);
        // Keep overlap from end of previous chunk
        const overlapText = currentChunk.slice(-overlap);
        currentChunk = overlapText + '\n\n' + trimmed;
      } else {
        // Single paragraph is larger than maxChars, slice it
        chunks.push(trimmed.slice(0, maxChars));
        currentChunk = trimmed.slice(maxChars - overlap);
      }
    }
  }

  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  return chunks;
}

/**
 * Ingest an evidence file into the vector database
 * @param {string} fileId - UUID from evidence_files
 * @param {string} textContent - Raw extracted text of document
 */
async function ingestEvidenceFile(fileId, textContent) {
  const chunks = chunkText(textContent);
  if (!chunks.length) return { chunksCount: 0 };

  console.log(`[Ingest] Generating 1024-dim embeddings for ${chunks.length} chunk(s)...`);
  const embeddings = await generateEmbeddings(chunks);

  const client = getEvidenceClient();
  await client.connect();

  try {
    // Delete any existing chunks for this file
    await client.query('DELETE FROM knowledge_chunks WHERE evidence_file_id = $1', [fileId]);

    for (let i = 0; i < chunks.length; i++) {
      const vectorStr = `[${embeddings[i].join(',')}]`;
      await client.query(`
        INSERT INTO knowledge_chunks (evidence_file_id, chunk_index, content, embedding)
        VALUES ($1, $2, $3, $4::vector)
      `, [fileId, i, chunks[i], vectorStr]);
    }

    console.log(`[Ingest] Successfully stored ${chunks.length} vector chunks for file ${fileId}`);
    return { chunksCount: chunks.length };
  } finally {
    await client.end();
  }
}

/**
 * Hybrid Search combining vector cosine similarity & full-text keyword ranking
 * @param {string} query
 * @param {number} limit
 * @param {string} [criterionId]
 */
async function hybridSearch(query, limit = 10, criterionId = null) {
  if (!query || !query.trim()) return [];

  // 1. Generate query embedding vector
  const [queryEmbedding] = await generateEmbeddings([query.trim()]);
  const vectorStr = `[${queryEmbedding.join(',')}]`;

  const client = getEvidenceClient();
  await client.connect();

  try {
    let sql = `
      SELECT
        kc.id AS chunk_id,
        kc.chunk_index,
        kc.content,
        ef.id AS file_id,
        ef.file_name,
        ef.storage_url,
        el.criterion_id,
        el.subcriterion_code,
        el.page_number,
        (1 - (kc.embedding <=> $1::vector)) AS vector_similarity,
        ts_rank_cd(kc.tsv_content, plainto_tsquery('english', $2)) AS text_rank
      FROM knowledge_chunks kc
      JOIN evidence_files ef ON ef.id = kc.evidence_file_id
      LEFT JOIN evidence_links el ON el.evidence_file_id = ef.id
      WHERE 1=1
    `;
    const params = [vectorStr, query.trim()];

    if (criterionId) {
      params.push(criterionId);
      sql += ` AND el.criterion_id = $${params.length}`;
    }

    // Hybrid formula: 70% vector semantic similarity + 30% exact keyword rank
    sql += `
      ORDER BY ((1 - (kc.embedding <=> $1::vector)) * 0.7 + COALESCE(ts_rank_cd(kc.tsv_content, plainto_tsquery('english', $2)), 0) * 0.3) DESC
      LIMIT $${params.length + 1}
    `;
    params.push(limit);

    const { rows } = await client.query(sql, params);

    return rows.map(r => ({
      chunkId: r.chunk_id,
      fileName: r.file_name,
      fileId: r.file_id,
      criterionId: r.criterion_id,
      subcriterionCode: r.subcriterion_code,
      pageNumber: r.page_number,
      content: r.content,
      storageUrl: r.storage_url,
      vectorSimilarity: parseFloat(r.vector_similarity || 0),
      textRank: parseFloat(r.text_rank || 0),
      combinedScore: Math.round((parseFloat(r.vector_similarity || 0) * 0.7 + parseFloat(r.text_rank || 0) * 0.3) * 100),
    }));
  } finally {
    await client.end();
  }
}

module.exports = {
  chunkText,
  ingestEvidenceFile,
  hybridSearch,
};
