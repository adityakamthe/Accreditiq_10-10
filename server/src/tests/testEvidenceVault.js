/**
 * AccreditIQ — TDD Test Suite for Evidence Vault & Multimodal Ingestion (WS-4)
 *
 * Verifies:
 * 1. Deep PDF Coordinate Linking (EVD-02)
 * 2. Force-Directed Relationship Graph (EVD-02)
 * 3. Document Intelligence & Seal/Signature Detection (EVD-04, EVD-05, ML-2)
 * 4. Automated Expiry Alerts & Validity Tracking (EVD-06)
 * 5. Capture Gateways: WhatsApp & Inbound Email (EVD-08)
 * 6. Tamper-Evident Verification Certificate & QR Stamp (EVD-09)
 * 7. Institutional Shared Document Repository (EVD-11)
 * 8. Perceptual Image Hashing (dHash) & Forensics (ML-10)
 * 9. 10-Criteria SAR Evidence Auto-Packager (EVD-10)
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
const assert = require('assert');
const express = require('express');
const http = require('http');
const crypto = require('crypto');
const pool = require('../db/pool');
const { signAccessJWT } = require('../services/authCrypto');

// Services to test
const {
  analyzeDocumentContent,
  detectSignatoriesAndSeals,
  evaluateAssessmentWindow,
} = require('../services/documentIntelligenceService');

const {
  computeDHash,
  hammingDistance,
  auditDuplicatePhoto,
} = require('../services/imageForensicsService');

const {
  generateVerificationCertificate,
  packageSarEvidenceBundle,
} = require('../services/evidencePackagerService');

const vaultRouter = require('../routes/vault');

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING TDD TESTS: EVIDENCE VAULT & MULTIMODAL INGESTION (WS-4)');
  console.log('🧪 ========================================================\n');

  let passed = 0;
  let failed = 0;

  async function testAsync(name, fn) {
    try {
      await fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (e) {
      console.error(`  ❌ FAIL: ${name} ->`, e.message);
      failed++;
    }
  }

  const app = express();
  app.use(express.json());
  app.use('/api/vault', vaultRouter);

  const server = http.createServer(app);
  await new Promise(r => server.listen(0, r));
  const port = server.address().port;

  function api(method, urlPath, body = null, token = null) {
    return new Promise((resolve, reject) => {
      const data = body ? JSON.stringify(body) : null;
      const headers = { 'Content-Type': 'application/json' };
      if (data) headers['Content-Length'] = Buffer.byteLength(data);
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const req = http.request({
        hostname: '127.0.0.1',
        port,
        path: urlPath,
        method,
        headers,
      }, (res) => {
        let raw = '';
        res.on('data', chunk => raw += chunk);
        res.on('end', () => {
          let parsed;
          try { parsed = JSON.parse(raw); } catch { parsed = raw; }
          resolve({ status: res.statusCode, data: parsed });
        });
      });
      req.on('error', reject);
      if (data) req.write(data);
      req.end();
    });
  }

  const testTenantId = 'c888e8b4-4dc6-431e-9238-8344b2d26d50';
  const testUserId = '87e39947-cf8f-447c-96d0-838d6f1c9647';
  const authHeader = signAccessJWT({ userId: testUserId, tenantId: testTenantId, role: 'hod' }, 600);

  let createdFileId = null;
  let createdLinkId = null;

  try {
    // Seed a test evidence file in aiq_evidence
    const testHash = crypto.createHash('sha256').update(`TDD_EVIDENCE_${Date.now()}`).digest('hex');
    const seedFileRes = await pool.evidence.query(`
      INSERT INTO evidence_files (tenant_id, b2_file_id, file_name, mime_type, size_bytes, sha256_hash, storage_url, uploaded_by)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id, file_name, sha256_hash;
    `, [
      testTenantId,
      `b2_${Date.now()}`,
      'Industry_MoU_TCS_2025.pdf',
      'application/pdf',
      1048576,
      testHash,
      `https://vault.accreditiq.local/${testHash}.pdf`,
      testUserId,
    ]);
    createdFileId = seedFileRes.rows[0].id;

    // -----------------------------------------------------------------
    // TEST 1: Deep PDF Coordinate Linking (EVD-02)
    // -----------------------------------------------------------------
    await testAsync('POST /api/vault/evidence/link-coordinates saves bounding box anchor', async () => {
      const payload = {
        evidenceFileId: createdFileId,
        criterionId: 'C2',
        subcriterionCode: '2.1.3',
        pageNumber: 3,
        box: [120, 50, 310, 480],
        label: 'Industrial MoU Training & Placement Clause',
      };

      const res = await api('POST', '/api/vault/evidence/link-coordinates', payload, authHeader);
      assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.data)}`);
      assert.strictEqual(res.data.success, true);
      assert.ok(res.data.link?.id);
      assert.deepStrictEqual(res.data.link.regionAnchor.box, [120, 50, 310, 480]);
      assert.strictEqual(res.data.link.regionAnchor.label, 'Industrial MoU Training & Placement Clause');
      createdLinkId = res.data.link.id;

      // Verify in database
      const dbRow = await pool.evidence.query('SELECT region_anchor FROM evidence_links WHERE id = $1', [createdLinkId]);
      assert.strictEqual(dbRow.rows[0].region_anchor.box[0], 120);
    });

    // -----------------------------------------------------------------
    // TEST 2: Interactive Relationship Graph (EVD-02)
    // -----------------------------------------------------------------
    await testAsync('GET /api/vault/graph builds force-directed node-edge model', async () => {
      const res = await api('GET', '/api/vault/graph?criterionId=C2', null, authHeader);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.ok(Array.isArray(res.data.graph.nodes), 'Nodes must be an array');
      assert.ok(Array.isArray(res.data.graph.edges), 'Edges must be an array');
      assert.ok(res.data.graph.nodes.length >= 2, 'Graph should contain file node and criterion node');

      const fileNode = res.data.graph.nodes.find(n => n.id === createdFileId);
      assert.ok(fileNode, 'Evidence file must be present in graph nodes');
      assert.strictEqual(fileNode.type, 'evidence');

      const edge = res.data.graph.edges.find(e => e.source === createdFileId || e.target === createdFileId);
      assert.ok(edge, 'Edge connecting evidence file must exist');
      assert.strictEqual(edge.relationship, 'SUPPORTS');
    });

    // -----------------------------------------------------------------
    // TEST 3: Document Intelligence & Seal/Signature Detection (ML-2)
    // -----------------------------------------------------------------
    await testAsync('documentIntelligenceService accurately extracts document type, signatures & seals', async () => {
      const sampleMouText = `
        MEMORANDUM OF UNDERSTANDING (MoU)
        Between Tata Consultancy Services (TCS) and TSSM's Bhivarabai Sawant College of Engineering and Research, Narhe, Pune.
        This agreement is entered on 15th July 2024 for student internships and faculty development programs.
        Assessment Year: 2024-2025 (CAY)
        Signed and Sealed:
        Dr. T. S. Sawant, Principal, BSCOER Narhe
        Mr. Rajiv Mehta, Vice President, Tata Consultancy Services
        Official Seal of the Institution Affiliated to Savitribai Phule Pune University (SPPU)
      `;

      const analysis = analyzeDocumentContent(sampleMouText, 'MoU_TCS_2024.pdf');
      assert.strictEqual(analysis.documentType, 'MOU');
      assert.ok(analysis.signatories.some(s => s.designation.toLowerCase().includes('principal')));
      assert.strictEqual(analysis.stampDetected, true);
      assert.strictEqual(analysis.academicYear, '2024-2025');
      assert.strictEqual(analysis.cycleCategory, 'CAY');
      assert.strictEqual(analysis.complianceStatus, 'COMPLIANT');

      // Test Certificate detection
      const sampleFdpText = `
        NATIONAL INSTITUTE OF TECHNICAL TEACHERS TRAINING AND RESEARCH (NITTTR)
        Certificate of Participation
        This is to certify that Prof. Aditya Kamthe has successfully completed the 1-Week Faculty Development Programme (FDP)
        on "Outcome Based Education and NBA Accreditation" from 10/12/2023 to 15/12/2023.
        Coordinator: Dr. V. K. Sharma
        Director: Dr. A. K. Jain
        Authorized Signatory
      `;
      const certAnalysis = analyzeDocumentContent(sampleFdpText, 'Prof_Kamthe_FDP.pdf');
      assert.strictEqual(certAnalysis.documentType, 'FDP_CERTIFICATE');
      assert.ok(certAnalysis.signatories.length >= 2);
      assert.strictEqual(certAnalysis.stampDetected, true);
    });

    // -----------------------------------------------------------------
    // TEST 4: POST /api/vault/evidence/:id/analyze-document Endpoint
    // -----------------------------------------------------------------
    await testAsync('POST /api/vault/evidence/:id/analyze-document runs pipeline & updates ledger', async () => {
      const sampleText = `
        AICTE Extension of Approval (EoA) 2025-2026
        F.No. Western/1-365948291/2025/EOA
        Date: 30-Apr-2025
        To, The Principal, TSSM's BSCOER Narhe Pune.
        Approved intake for Computer Engineering: 120 seats.
        Member Secretary, AICTE New Delhi
        Official Seal of All India Council for Technical Education
      `;

      const res = await api('POST', `/api/vault/evidence/${createdFileId}/analyze-document`, { textContent: sampleText }, authHeader);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.analysis.documentType, 'AICTE_APPROVAL');
      assert.strictEqual(res.data.analysis.stampDetected, true);
      assert.ok(res.data.analysis.confidence >= 0.85);
    });

    // -----------------------------------------------------------------
    // TEST 5: Automated Expiry Alerts & Validity Tracking (EVD-06)
    // -----------------------------------------------------------------
    await testAsync('GET /api/vault/expiries tracks statutory documents and classifies alert tiers', async () => {
      const res = await api('GET', '/api/vault/expiries', null, authHeader);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.ok(Array.isArray(res.data.complianceDocuments));
      assert.ok(res.data.summary);
      assert.ok(typeof res.data.summary.totalTracked === 'number');
      assert.ok(typeof res.data.summary.criticalCount === 'number');

      // Test notification dispatch
      const notifyRes = await api('POST', '/api/vault/expiries/notify', {}, authHeader);
      assert.strictEqual(notifyRes.status, 200);
      assert.strictEqual(notifyRes.data.success, true);
      assert.ok(notifyRes.data.notificationsSent >= 0);
    });

    // -----------------------------------------------------------------
    // TEST 6: Capture Gateway: WhatsApp & Inbound Email (EVD-08)
    // -----------------------------------------------------------------
    await testAsync('POST /api/vault/capture/whatsapp ingests media proofs via hashtag', async () => {
      const payload = {
        From: '+919881001122',
        Body: '#guest-lecture Workshop on Clean Energy & Photovoltaics',
        MediaUrl0: 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4',
        NumMedia: '1',
      };

      const res = await api('POST', '/api/vault/capture/whatsapp', payload);
      assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.data)}`);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.eventType, 'guest-lecture');
      assert.ok(res.data.proofId, 'Must return proofId');
    });

    await testAsync('POST /api/vault/capture/email parses inbound criterion submission', async () => {
      const payload = {
        from: 'prof.patil@apex.edu.in',
        subject: '[C5.4.1] Industry Sponsored Lab Setup Invoice and MoU',
        text: 'Please find attached the signed MoU and equipment delivery challan for Criterion 5.4.',
        attachments: [
          {
            filename: 'Siemens_Lab_Delivery_Challan.pdf',
            contentType: 'application/pdf',
            size: 512000,
          },
        ],
      };

      const res = await api('POST', '/api/vault/capture/email', payload);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.criterionId, 'C5');
      assert.strictEqual(res.data.subcriterionCode, '5.4.1');
      assert.ok(res.data.fileId, 'File must be created');
    });

    // -----------------------------------------------------------------
    // TEST 7: Tamper-Evident Verification Stamp with QR Code (EVD-09)
    // -----------------------------------------------------------------
    await testAsync('GET /api/vault/evidence/:id/certificate generates cryptographically signed verification certificate', async () => {
      const res = await api('GET', `/api/vault/evidence/${createdFileId}/certificate`, null, authHeader);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.ok(res.data.certificate.qrCodeDataUri.startsWith('data:image/svg+xml;utf8,'), 'Must return SVG QR code');
      assert.ok(res.data.certificate.verificationUrl.includes(createdFileId));
      assert.strictEqual(res.data.certificate.fileId, createdFileId);
      assert.strictEqual(res.data.certificate.integrity, 'TAMPER_FREE');
      assert.ok(res.data.certificate.hmacSignature.length === 64, 'HMAC signature must be 64-char hex');
    });

    // -----------------------------------------------------------------
    // TEST 8: Institutional Shared Document Repository (EVD-11)
    // -----------------------------------------------------------------
    await testAsync('Institutional repository shares Criterion 9 & 10 documents cross-department', async () => {
      // 1. Share created file to programs
      const shareRes = await api('POST', '/api/vault/share-to-programs', {
        evidenceFileId: createdFileId,
        criterionId: 'C10',
        subcriterionCode: '10.1.1',
        label: 'Institutional Governance & Anti-Ragging Committee Notification',
      }, authHeader);

      assert.strictEqual(shareRes.status, 200);
      assert.strictEqual(shareRes.data.success, true);
      assert.ok(shareRes.data.mappedCount >= 1);

      // 2. Fetch institution-wide documents
      const listRes = await api('GET', '/api/vault/institution-wide', null, authHeader);
      assert.strictEqual(listRes.status, 200);
      assert.strictEqual(listRes.data.success, true);
      assert.ok(Array.isArray(listRes.data.documents));
      assert.ok(listRes.data.documents.some(d => d.id === createdFileId));
    });

    // -----------------------------------------------------------------
    // TEST 9: Perceptual Image Hashing & Forensics (ML-10)
    // -----------------------------------------------------------------
    await testAsync('imageForensicsService computes dHash & detects duplicate event photos', async () => {
      // Generate synthetic image raster 1: diagonal gradient
      const bufA = Buffer.alloc(72);
      for (let i = 0; i < 72; i++) bufA[i] = i * 3;

      // Duplicate with minute noise (+1 byte variation)
      const bufB = Buffer.from(bufA);
      bufB[10] = bufB[10] ^ 1;

      // Unrelated image 2: inverted pattern
      const bufC = Buffer.alloc(72);
      for (let i = 0; i < 72; i++) bufC[i] = 255 - i * 3;

      const hashA = computeDHash(bufA);
      const hashB = computeDHash(bufB);
      const hashC = computeDHash(bufC);

      assert.strictEqual(hashA.length, 16, '64-bit dHash must be 16 hex chars');
      assert.strictEqual(hashB.length, 16);
      assert.strictEqual(hashC.length, 16);

      const distAB = hammingDistance(hashA, hashB);
      const distAC = hammingDistance(hashA, hashC);

      assert.ok(distAB <= 2, `Identical images with noise must have Hamming distance <= 2, got ${distAB}`);
      assert.ok(distAC >= 10, `Unrelated images must have high Hamming distance, got ${distAC}`);

      // Test duplicate audit function
      const audit = auditDuplicatePhoto(hashB, [
        { id: 'proof_101', eventId: 'event_old', eventTitle: 'Robotics Workshop 2023', dHash: hashA },
        { id: 'proof_102', eventId: 'event_diff', eventTitle: 'Sports Day 2024', dHash: hashC },
      ]);

      assert.strictEqual(audit.isDuplicate, true);
      assert.strictEqual(audit.matchedProofId, 'proof_101');
      assert.ok(audit.hammingDistance <= 2);
    });

    // -----------------------------------------------------------------
    // TEST 10: 10-Criteria SAR Evidence Auto-Packager (EVD-10)
    // -----------------------------------------------------------------
    await testAsync('POST /api/vault/package-sar-evidence compiles Peer-Team inspection manifest', async () => {
      const res = await api('POST', '/api/vault/package-sar-evidence', {
        programCode: 'CE',
        academicYear: '2024-2025',
      }, authHeader);

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.ok(res.data.bundleManifest);
      assert.strictEqual(res.data.bundleManifest.totalCriteria, 10);
      assert.ok(Array.isArray(res.data.bundleManifest.tableOfContents));
      assert.ok(res.data.bundleManifest.sha256ChecksumLedger);
      assert.strictEqual(res.data.bundleManifest.programCode, 'CE');
    });

  } finally {
    server.close();
    // Cleanup seeded test evidence and links
    if (createdLinkId) {
      await pool.evidence.query('DELETE FROM evidence_links WHERE id = $1', [createdLinkId]).catch(() => {});
    }
    if (createdFileId) {
      await pool.evidence.query('DELETE FROM evidence_links WHERE evidence_file_id = $1', [createdFileId]).catch(() => {});
      await pool.evidence.query('DELETE FROM evidence_files WHERE id = $1', [createdFileId]).catch(() => {});
    }
  }

  console.log('\n========================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('========================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});

