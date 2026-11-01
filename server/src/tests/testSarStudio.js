/**
 * AccreditIQ — TDD Test Suite for Collaborative SAR Studio & Publishing (WS-5)
 *
 * Verifies:
 * 1. Dynamic Auto-Fill for Official NBA Tables (SAR-02)
 * 2. Visual Git-Style Version Diff & Revision History (SAR-06)
 * 3. Cycle Cloning & Carry-Forward Engine (SAR-09, CQI-03)
 * 4. Marathi/Hindi Bilingual Voice/Text Drafting Pipeline (SAR-10)
 * 5. Yjs Collaborative CRDT Binary State Persistence (SAR-04)
 * 6. Native Microsoft Word (.docx) SAR Export Engine (SAR-08)
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
const assert = require('assert');
const express = require('express');
const http = require('http');
const mammoth = require('mammoth');
const pool = require('../db/pool');
const { signAccessJWT } = require('../services/authCrypto');

// Services to test
const {
  generateOfficialTables,
} = require('../services/nbaTableGenerator');

const {
  computeSarDiff,
} = require('../services/sarDiffService');

const {
  cloneSarCycle,
} = require('../services/cycleCloningService');

const {
  draftFromRegionalText,
} = require('../services/bilingualDraftingService');

const {
  generateCriterionDocx,
} = require('../services/docxExportService');

const academicRouter = require('../routes/academic');
const aiRouter = require('../routes/ai');

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING TDD TESTS: SAR STUDIO & PUBLISHING ENGINE (WS-5)');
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
  app.use('/api/academic', academicRouter);
  app.use('/api/ai', aiRouter);

  const server = http.createServer(app);
  await new Promise(r => server.listen(0, r));
  const port = server.address().port;

  function api(method, urlPath, body = null, token = null, responseType = 'json') {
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
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('end', () => {
          const buffer = Buffer.concat(chunks);
          if (responseType === 'buffer') {
            resolve({ status: res.statusCode, headers: res.headers, buffer });
          } else {
            let parsed;
            try { parsed = JSON.parse(buffer.toString('utf8')); } catch { parsed = buffer.toString('utf8'); }
            resolve({ status: res.statusCode, headers: res.headers, data: parsed });
          }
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

  let clonedCycleId = null;

  try {
    // -----------------------------------------------------------------
    // TEST 1: Dynamic Auto-Fill for Official NBA Tables (SAR-02)
    // -----------------------------------------------------------------
    await testAsync('generateOfficialTables compiles Table 4.1.1, 4.2.1, 5.1.1 & 10.2.1', async () => {
      const tablesC4 = await generateOfficialTables('C4', testTenantId, '2024-2025');
      assert.ok(tablesC4.length >= 2, 'Criterion 4 must have at least Tables 4.1.1 and 4.2.1');

      const t411 = tablesC4.find(t => t.tableId === 'Table_4.1.1');
      assert.ok(t411, 'Table 4.1.1 must exist');
      assert.strictEqual(t411.headers.length, 5);
      assert.strictEqual(t411.rows.length, 3, 'Must contain 3 assessment years (CAY, CAYm1, CAYm2)');
      assert.ok(typeof t411.averageEnrolment === 'number');

      const tablesC5 = await generateOfficialTables('C5', testTenantId, '2024-2025');
      const t511 = tablesC5.find(t => t.tableId === 'Table_5.1.1');
      assert.ok(t511, 'Table 5.1.1 Faculty Cadre & SFR must exist');
      assert.ok(typeof t511.computedSFR === 'number');
    });

    // -----------------------------------------------------------------
    // TEST 2: GET /api/academic/criteria/:criterionId/official-tables
    // -----------------------------------------------------------------
    await testAsync('GET /api/academic/criteria/C4/official-tables returns formatted tables', async () => {
      const res = await api('GET', '/api/academic/criteria/C4/official-tables?academicYear=2024-2025', null, authHeader);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.criterionId, 'C4');
      assert.ok(Array.isArray(res.data.tables));
      assert.ok(res.data.tables.some(t => t.tableId === 'Table_4.1.1'));
    });

    // -----------------------------------------------------------------
    // TEST 3: Visual Git-Style SAR Version Diff (SAR-06)
    // -----------------------------------------------------------------
    await testAsync('computeSarDiff identifies word additions, deletions and metric shifts', async () => {
      const textV1 = 'The department maintains a Student-Faculty Ratio of 15.2 with 24 approved faculty members. 45 students graduated without backlog.';
      const textV2 = 'The department maintains a Student-Faculty Ratio of 14.8 with 25 approved faculty members. 48 students graduated without backlog.';

      const diff = computeSarDiff(textV1, textV2);
      assert.ok(Array.isArray(diff.chunks), 'Diff must return chunks');
      assert.ok(diff.chunks.some(c => c.type === 'DELETED' && c.value.includes('15.2')));
      assert.ok(diff.chunks.some(c => c.type === 'ADDED' && c.value.includes('14.8')));
      assert.ok(diff.metricChanges.length >= 2, 'Should detect numeric metrics 15.2->14.8 and 45->48');
      assert.ok(diff.similarityScore >= 80, 'Texts should be >=80% similar');
    });

    // -----------------------------------------------------------------
    // TEST 4: POST /api/academic/criteria/:criterionId/diff Endpoint
    // -----------------------------------------------------------------
    await testAsync('POST /api/academic/criteria/C2/diff returns structured diff payload', async () => {
      const payload = {
        textA: 'Criterion 2: Curriculum design follows AICTE 2018 model with 160 credits total.',
        textB: 'Criterion 2: Curriculum design follows AICTE 2024 model with 165 credits total and NEP 2020 integration.',
      };

      const res = await api('POST', '/api/academic/criteria/C2/diff', payload, authHeader);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.ok(res.data.diff.additionsCount > 0);
      assert.ok(res.data.diff.deletionsCount > 0);
    });

    // -----------------------------------------------------------------
    // TEST 5: Cycle Cloning & Carry-Forward Engine (SAR-09, CQI-03)
    // -----------------------------------------------------------------
    await testAsync('cloneSarCycle carries forward static sections and shifts 3-year windows', async () => {
      // Find source cycle
      const cycleRes = await pool.core.query('SELECT id, academic_year FROM sar_cycles WHERE tenant_id = $1 LIMIT 1', [testTenantId]);
      assert.ok(cycleRes.rows.length > 0, 'Seed SAR cycle must exist');
      const sourceCycleId = cycleRes.rows[0].id;

      const cloneResult = await cloneSarCycle({
        sourceCycleId,
        newAcademicYear: '2026-2027',
        tenantId: testTenantId,
        userId: testUserId,
      });

      assert.strictEqual(cloneResult.success, true);
      assert.ok(cloneResult.clonedCycleId);
      assert.strictEqual(cloneResult.academicYear, '2026-2027');
      assert.ok(cloneResult.carriedForwardCriteriaCount >= 10);
      clonedCycleId = cloneResult.clonedCycleId;

      // Verify in DB
      const checkCycle = await pool.core.query('SELECT * FROM sar_cycles WHERE id = $1', [clonedCycleId]);
      assert.strictEqual(checkCycle.rows[0].academic_year, '2026-2027');
    });

    // -----------------------------------------------------------------
    // TEST 6: POST /api/academic/cycles/clone-forward Endpoint
    // -----------------------------------------------------------------
    await testAsync('POST /api/academic/cycles/clone-forward creates next cycle and audit entry', async () => {
      const cycleRes = await pool.core.query('SELECT id FROM sar_cycles WHERE tenant_id = $1 LIMIT 1', [testTenantId]);
      const res = await api('POST', '/api/academic/cycles/clone-forward', {
        sourceCycleId: cycleRes.rows[0].id,
        targetYear: '2027-2028',
      }, authHeader);

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.cycle.academicYear, '2027-2028');

      // Cleanup
      await pool.core.query('DELETE FROM criterion_responses WHERE sar_cycle_id = $1', [res.data.cycle.id]);
      await pool.core.query('DELETE FROM sar_cycles WHERE id = $1', [res.data.cycle.id]);
    });

    // -----------------------------------------------------------------
    // TEST 7: Marathi/Hindi Bilingual Voice/Text Drafting Pipeline (SAR-10)
    // -----------------------------------------------------------------
    await testAsync('draftFromRegionalText translates and formalizes Marathi/Hindi notes into NBA prose', async () => {
      const marathiNotes = 'आमच्या डिपार्टमेंट ने गेल्या वर्षी ३ नवीन लॅब्स चालू केल्या आणि शेतकरी पाणी वाटप प्रोजेक्ट वर काम केले.';
      const draft = await draftFromRegionalText(marathiNotes, 'marathi', { criterionId: 'C6' });

      assert.strictEqual(draft.detectedLanguage, 'marathi');
      assert.ok(draft.formalEnglishDraft.toLowerCase().includes('laborator') || draft.formalEnglishDraft.toLowerCase().includes('infrastructur'));
      assert.ok(draft.formalEnglishDraft.length > 50, 'Must produce elaborated formal English narrative');
      assert.strictEqual(draft.criterionId, 'C6');
      assert.ok(draft.compliancePointers.length >= 1);
    });

    // -----------------------------------------------------------------
    // TEST 8: POST /api/ai/bilingual-draft Endpoint
    // -----------------------------------------------------------------
    await testAsync('POST /api/ai/bilingual-draft returns formal English draft with review pointers', async () => {
      const payload = {
        text: 'विद्यार्थ्यांसाठी आम्ही टीसीएस आणि इन्फोसिस सोबत प्लेसमेंट ट्रेनिंग वर्कशॉप घेतले ज्यामध्ये १५० विद्यार्थी सहभागी झाले.',
        language: 'marathi',
        criterionId: 'C4',
      };

      const res = await api('POST', '/api/ai/bilingual-draft', payload, authHeader);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.ok(res.data.formalEnglishDraft.includes('150') || res.data.formalEnglishDraft.includes('student'));
      assert.strictEqual(res.data.detectedLanguage, 'marathi');
    });

    // -----------------------------------------------------------------
    // TEST 9: Yjs Collaborative State Persistence (SAR-04)
    // -----------------------------------------------------------------
    await testAsync('Yjs CRDT binary updates persist and retrieve accurately', async () => {
      const dummyBinaryBase64 = Buffer.from('YJS_BINARY_UPDATE_VECTOR_SAMPLE_DATA_12345').toString('base64');

      const saveRes = await api('POST', '/api/academic/criteria/C2/yjs-state', {
        yjsUpdateBase64: dummyBinaryBase64,
      }, authHeader);
      assert.strictEqual(saveRes.status, 200);
      assert.strictEqual(saveRes.data.success, true);

      const getRes = await api('GET', '/api/academic/criteria/C2/yjs-state', null, authHeader);
      assert.strictEqual(getRes.status, 200);
      assert.strictEqual(getRes.data.success, true);
      assert.strictEqual(getRes.data.yjsUpdateBase64, dummyBinaryBase64);
    });

    // -----------------------------------------------------------------
    // TEST 10: Native Word (.docx) SAR Export Engine (SAR-08)
    // -----------------------------------------------------------------
    await testAsync('generateCriterionDocx compiles authentic NBA OpenXML .docx document', async () => {
      const docxBuffer = await generateCriterionDocx({
        criterionId: 'C4',
        criterionName: 'Students Performance',
        narrativeText: 'The Department of Computer Engineering maintains high academic rigor. Student enrolment is consistently above 90% across all 3 years.',
        tables: [
          {
            tableId: 'Table_4.1.1',
            tableName: 'Enrolment Ratio Over 3 Academic Years',
            headers: ['Item', 'CAY (2024-25)', 'CAYm1 (2023-24)', 'CAYm2 (2022-23)', 'Average'],
            rows: [
              ['Sanctioned Intake (N)', '120', '120', '120', '120'],
              ['Total Admitted (N1)', '114', '112', '108', '111.3'],
              ['Enrolment Ratio (%)', '95.0%', '93.3%', '90.0%', '92.8%'],
            ],
          },
        ],
        institutionName: "TSSM's Bhivarabai Sawant College of Engineering and Research, Pune",
        departmentName: 'Department of Computer Engineering',
      });

      assert.ok(Buffer.isBuffer(docxBuffer), 'Must return a Buffer');
      assert.ok(docxBuffer.length > 2000, `Docx file must be >2KB, got ${docxBuffer.length} bytes`);

      // Verify that mammoth can parse the docx and extracts the text
      const extracted = await mammoth.extractRawText({ buffer: docxBuffer });
      assert.ok(extracted.value.includes('Students Performance'));
      assert.ok(extracted.value.includes('Enrolment Ratio'));
      assert.ok(extracted.value.includes('111.3'));
    });

    // -----------------------------------------------------------------
    // TEST 11: POST /api/academic/criteria/:criterionId/export-docx Endpoint
    // -----------------------------------------------------------------
    await testAsync('POST /api/academic/criteria/C4/export-docx streams .docx with valid headers', async () => {
      const res = await api('POST', '/api/academic/criteria/C4/export-docx', {
        academicYear: '2024-2025',
      }, authHeader, 'buffer');

      assert.strictEqual(res.status, 200);
      assert.ok(res.headers['content-type'].includes('application/vnd.openxmlformats-officedocument.wordprocessingml.document'));
      assert.ok(res.buffer.length > 2000);
    });

  } finally {
    server.close();
    // Cleanup cloned test cycle
    if (clonedCycleId) {
      await pool.core.query('DELETE FROM criterion_responses WHERE sar_cycle_id = $1', [clonedCycleId]).catch(() => {});
      await pool.core.query('DELETE FROM sar_cycles WHERE id = $1', [clonedCycleId]).catch(() => {});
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
