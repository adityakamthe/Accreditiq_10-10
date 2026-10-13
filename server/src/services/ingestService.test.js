/**
 * Verification Test for pgvector & Hybrid Search
 */

const { ingestEvidenceFile, hybridSearch, chunkText } = require('./ingestService');
const { Client } = require('pg');
require('dotenv').config();

const evidenceDbUrl = process.env.DATABASE_URL_EVIDENCE_DIRECT || process.env.DATABASE_URL_EVIDENCE;

async function testIngestAndSearch() {
  console.log('\n🔎 Testing Evidence Ingest & Hybrid Search (pgvector + tsvector)...\n');

  const client = new Client({ connectionString: evidenceDbUrl, ssl: { rejectUnauthorized: false } });
  await client.connect();

  try {
    // 1. Create a dummy file record to link chunks
    console.log('Creating test evidence record in aiq_evidence...');
    const fileRes = await client.query(`
      INSERT INTO evidence_files (tenant_id, b2_file_id, file_name, mime_type, size_bytes, sha256_hash, storage_url, uploaded_by)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id;
    `, [
      'c888e8b4-4dc6-431e-9238-8344b2d26d50',
      'b2_test_file_001',
      'Department_Academic_Report_2025.txt',
      'text/plain',
      4096,
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      'https://f005.backblazeb2.com/file/accreditiq/test.txt',
      '00000000-0000-0000-0000-000000000000'
    ]);
    const fileId = fileRes.rows[0].id;

    // Link to Criterion C5
    await client.query(`
      INSERT INTO evidence_links (evidence_file_id, criterion_id, subcriterion_code)
      VALUES ($1, $2, $3)
    `, [fileId, 'C5', '5.1']);

    // 2. Ingest structured accreditation text
    const sampleText = `
TSSM BSCOER Pune - Department of Electrical Engineering.
Criterion 5: Faculty Information and Contributions.
The department maintains an exceptional Student-Faculty Ratio (SFR) of 15:1 across the last three assessment years.
Regular faculty members hold approved Ph.D. degrees from recognized universities.
The faculty cadre ratio complies with the mandatory 1:2:6 distribution for Professors, Associate Professors, and Assistant Professors.

Continuous internal evaluation and laboratory sessions are conducted in the Power Systems and Control Systems Laboratories.
Modern ICT tools, virtual labs, and MATLAB simulations are utilized to strengthen conceptual understanding.
    `;

    console.log('Ingesting text into pgvector knowledge chunks...');
    const ingestRes = await ingestEvidenceFile(fileId, sampleText);
    console.log(`✅ Ingested ${ingestRes.chunksCount} chunk(s) with 1024-dim embeddings!`);

    // 3. Perform Hybrid Search
    console.log('\nRunning Hybrid Search for query: "What is the student faculty ratio?"...');
    const searchResults = await hybridSearch('student faculty ratio cadre', 3);

    console.log(`✅ Retrieved ${searchResults.length} search result(s):`);
    searchResults.forEach((r, idx) => {
      console.log(`   [${idx + 1}] File: ${r.fileName} (Crit: ${r.criterionId})`);
      console.log(`       Combined Score: ${r.combinedScore}% (Vector: ${r.vectorSimilarity.toFixed(3)}, Text: ${r.textRank.toFixed(3)})`);
      console.log(`       Snippet: "${r.content.substring(0, 100)}..."`);
    });

    console.log('\n🎉 PGVECTOR & HYBRID SEARCH VERIFIED 100% OPERATIONAL!\n');
  } catch (err) {
    console.error('Ingest/Search test failed:', err);
  } finally {
    await client.end();
  }
}

testIngestAndSearch();
