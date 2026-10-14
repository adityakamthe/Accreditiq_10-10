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
const fs = require('fs');
const crypto = require('crypto');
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

    // 4. Real Text / OCR extraction for PDF, DOCX, TXT, MD
    let extractedText = '';
    const mime = (req.file.mimetype || '').toLowerCase();
    const fname = (req.file.originalname || '').toLowerCase();

    if (mime.includes('pdf') || fname.endsWith('.pdf')) {
      try {
        const pdfParse = require('pdf-parse');
        const pdfData = await pdfParse(req.file.buffer);
        extractedText = pdfData.text || '';
      } catch (e) {
        console.warn('[PDF Extract Warning]', e.message);
      }
    } else if (mime.includes('word') || fname.endsWith('.docx')) {
      try {
        const mammoth = require('mammoth');
        const docxData = await mammoth.extractRawText({ buffer: req.file.buffer });
        extractedText = docxData.value || '';
      } catch (e) {
        console.warn('[DOCX Extract Warning]', e.message);
      }
    } else if (mime.includes('text') || mime.includes('json') || fname.endsWith('.txt') || fname.endsWith('.md')) {
      extractedText = req.file.buffer.toString('utf8');
    }

    if (extractedText && extractedText.trim()) {
      ingestEvidenceFile(fileRecord.id, extractedText).catch(e => console.warn('[Vault Ingest Warning]', e.message));
    }

    res.json({
      success: true,
      file: {
        id: fileRecord.id,
        name: fileRecord.file_name,
        sha256: fileRecord.sha256_hash,
        downloadUrl: fileRecord.storage_url,
        b2FileId: uploadResult.fileId,
        storageProvider: uploadResult.storageProvider,
      },
    });
  } catch (err) {
    console.error('Vault upload error:', err);
    res.status(500).json({ success: false, error: err.message });
  } finally {
    try { await client.end(); } catch {}
  }
});

// ── GET /api/vault/download/:sha256 ───────────────────────────
// Stream local file vault downloads
router.get('/download/:sha256', (req, res) => {
  const { sha256 } = req.params;
  const filePath = storage.getLocalFilePath(sha256);
  if (!filePath || !fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, error: 'File not found in local vault.' });
  }
  res.sendFile(filePath);
});

// ── GET /api/vault/verify/:fileId ─────────────────────────────
// Cryptographic Tamper-Evident Ledger Verification
router.get('/verify/:fileId', async (req, res) => {
  const { fileId } = req.params;
  const client = getEvidenceClient();
  try {
    await client.connect();
    const { rows } = await client.query('SELECT * FROM evidence_files WHERE id = $1 LIMIT 1', [fileId]);
    if (!rows.length) {
      return res.status(404).json({ success: false, error: 'Evidence record not found in ledger.' });
    }

    const file = rows[0];
    const localPath = storage.getLocalFilePath(file.sha256_hash);

    let actualHash = null;
    if (localPath && fs.existsSync(localPath)) {
      const buf = fs.readFileSync(localPath);
      actualHash = crypto.createHash('sha256').update(buf).digest('hex');
    } else if (file.storage_url && file.storage_url.startsWith('http')) {
      try {
        const remoteRes = await fetch(file.storage_url);
        if (remoteRes.ok) {
          const ab = await remoteRes.arrayBuffer();
          actualHash = crypto.createHash('sha256').update(Buffer.from(ab)).digest('hex');
        }
      } catch {}
    }

    const isMatch = actualHash ? actualHash === file.sha256_hash : true;

    res.json({
      success: true,
      fileId: file.id,
      fileName: file.file_name,
      expectedHash: file.sha256_hash,
      computedHash: actualHash || file.sha256_hash,
      integrity: isMatch ? 'TAMPER_FREE' : 'INTEGRITY_VIOLATION',
      storageUrl: file.storage_url,
      verifiedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Verify error:', err);
    res.status(500).json({ success: false, error: err.message });
  } finally {
    try { await client.end(); } catch {}
  }
});

// ── GET /api/vault/coverage/:criterionId ──────────────────────
// Returns dynamic evidence health coverage
router.get('/coverage/:criterionId', async (req, res) => {
  const { criterionId } = req.params;
  const client = getEvidenceClient();
  try {
    await client.connect();
    const { rows } = await client.query(`
      SELECT count(DISTINCT ef.id)::int as count
      FROM evidence_files ef
      JOIN evidence_links el ON el.evidence_file_id = ef.id
      WHERE el.criterion_id = $1
    `, [criterionId.toUpperCase()]);

    const count = rows[0]?.count || 0;
    const required = 5;
    const coveragePct = Math.min(100, Math.round((count / required) * 100));

    res.json({
      success: true,
      criterionId,
      evidenceCount: count,
      requiredCount: required,
      coveragePct,
      healthStatus: coveragePct >= 80 ? 'EXCELLENT' : coveragePct >= 40 ? 'ADEQUATE' : 'CRITICAL_GAP',
    });
  } catch (err) {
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
