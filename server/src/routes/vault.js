/**
 * AccreditIQ — Evidence Vault API Routes
 * 
 * Manages:
 * - Evidence file uploads to Backblaze B2
 * - SHA-256 integrity hash verification
 * - Recording metadata in Neon aiq_evidence
 * - Linking evidence to Criteria (C1–C9)
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const { Client } = require('pg');
const storage = require('../services/storageService');
const { verifyAccessJWT } = require('../services/authCrypto');
const { ingestEvidenceFile, hybridSearch } = require('../services/ingestService');
require('dotenv').config();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
});

const evidenceDbUrl = process.env.DATABASE_URL_EVIDENCE_DIRECT || process.env.DATABASE_URL_EVIDENCE;

// Helper to get evidence DB client
function getEvidenceClient() {
  return new Client({ connectionString: evidenceDbUrl, ssl: { rejectUnauthorized: false } });
}

// POST /api/vault/upload
router.post('/upload', upload.single('file'), async (req, res) => {
  const client = getEvidenceClient();
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded' });
    }

    const { criterionId, subcriterionCode, pageNumber } = req.body;
    let userId = '00000000-0000-0000-0000-000000000000';
    let tenantId = '00000000-0000-0000-0000-000000000000';

    // Extract user from token if present
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const decoded = verifyAccessJWT(authHeader.split(' ')[1]);
        userId = decoded.userId || userId;
        tenantId = decoded.tenantId || tenantId;
      } catch {}
    }

    // 1. Upload to Backblaze B2
    const fileName = `evidence/${criterionId || 'general'}/${Date.now()}_${req.file.originalname}`;
    const uploadResult = await storage.uploadEvidence(req.file.buffer, fileName, req.file.mimetype);

    // 2. Save metadata in aiq_evidence
    await client.connect();
    const fileRes = await client.query(`
      INSERT INTO evidence_files (tenant_id, b2_file_id, file_name, mime_type, size_bytes, sha256_hash, storage_url, uploaded_by)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id, file_name, sha256_hash, storage_url;
    `, [
      tenantId,
      uploadResult.fileId,
      req.file.originalname,
      req.file.mimetype,
      req.file.size,
      uploadResult.sha256,
      uploadResult.downloadUrl,
      userId,
    ]);

    const fileRecord = fileRes.rows[0];

    // 3. Link to criterion if specified
    if (criterionId) {
      await client.query(`
        INSERT INTO evidence_links (evidence_file_id, criterion_id, subcriterion_code, page_number)
        VALUES ($1, $2, $3, $4)
      `, [fileRecord.id, criterionId, subcriterionCode || null, pageNumber ? parseInt(pageNumber) : null]);
    }

    // 4. Auto-ingest text into vector knowledge chunks if text or markdown
    if (req.file.mimetype.includes('text') || req.file.mimetype.includes('json') || req.file.originalname.endsWith('.txt') || req.file.originalname.endsWith('.md')) {
      const textContent = req.file.buffer.toString('utf8');
      ingestEvidenceFile(fileRecord.id, textContent).catch(e => console.warn('[Vault Auto-Ingest Error]', e.message));
    }

    res.json({
      success: true,
      file: {
        id: fileRecord.id,
        name: fileRecord.file_name,
        sha256: fileRecord.sha256_hash,
        downloadUrl: fileRecord.storage_url,
        b2FileId: uploadResult.fileId,
      },
    });
  } catch (err) {
    console.error('Vault upload error:', err);
    res.status(500).json({ success: false, error: err.message });
  } finally {
    try { await client.end(); } catch {}
  }
});

// GET /api/vault/files
router.get('/files', async (req, res) => {
  const client = getEvidenceClient();
  try {
    const { criterionId } = req.query;
    await client.connect();

    let query = `
      SELECT ef.id, ef.file_name, ef.mime_type, ef.size_bytes, ef.sha256_hash, ef.storage_url, ef.created_at,
             el.criterion_id, el.subcriterion_code, el.page_number
      FROM evidence_files ef
      LEFT JOIN evidence_links el ON el.evidence_file_id = ef.id
    `;
    const params = [];

    if (criterionId) {
      query += ` WHERE el.criterion_id = $1`;
      params.push(criterionId);
    }
    query += ` ORDER BY ef.created_at DESC LIMIT 50`;

    const { rows } = await client.query(query, params);
    res.json({ success: true, files: rows });
  } catch (err) {
    console.error('Vault list error:', err);
    res.status(500).json({ success: false, error: err.message });
  } finally {
    try { await client.end(); } catch {}
  }
});

// POST /api/vault/search (Hybrid RRF vector & keyword search)
router.post('/search', async (req, res) => {
  try {
    const { query, limit = 10, criterionId } = req.body;
    if (!query) {
      return res.status(400).json({ success: false, error: 'Query parameter is required' });
    }
    const results = await hybridSearch(query, parseInt(limit), criterionId || null);
    res.json({ success: true, results });
  } catch (err) {
    console.error('Vault search error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
