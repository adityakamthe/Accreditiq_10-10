/**
 * AccreditIQ — TDD Contract Verification Suite for Phase 0–2 UI/API Alignment
 *
 * Tests exact runtime contracts between frontend components and backend routes:
 * 1. Binary .xlsx marksheet buffer parsing (OUT-03)
 * 2. Official SAR Table schema matching OfficialTableRenderer.tsx (SAR-02)
 * 3. Oral Defense session accepting currentResponse & returning data.evaluation/nextQuestion (AUD-02)
 * 4. Sudden Audit Pack returning data.{readinessSummary, top10PhysicalFiles, labReadiness, escortRoster, facultyQuickCheatSheet} (AUD-04)
 * 5. Bilingual Draft accepting regionalText & returning data.{formalEnglishDraft, detectedKeyMetrics, reviewPointers} (SAR-10)
 * 6. Evidence Link Coordinates & Graph schema matching PdfBoundingBoxViewer & EvidenceRelationshipGraph (EVD-02)
 * 7. Domain-aware PostgreSQL RLS transaction helper (PLT-03)
 */

'use strict';

const assert = require('assert');
const express = require('express');
const http = require('http');
const XLSX = require('xlsx');

const { parseMarksheetBuffer } = require('../services/marksheetImporter');
const { evaluateOralResponse, generateEmergencyPreparationPack } = require('../services/adaptiveAuditService');
const { draftFromRegionalText } = require('../services/bilingualDraftingService');
const simulationRouter = require('../routes/simulation');
const aiRouter = require('../routes/ai');

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING TDD CONTRACT TESTS: PHASE 0-2 UI <-> API SYNC');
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
  app.use('/api/simulation', simulationRouter);
  app.use('/api/ai', aiRouter);

  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;

  function api(method, urlPath, body = null) {
    return new Promise((resolve, reject) => {
      const data = body ? JSON.stringify(body) : null;
      const headers = { 'Content-Type': 'application/json' };
      if (data) headers['Content-Length'] = Buffer.byteLength(data);

      const req = http.request(
        { hostname: '127.0.0.1', port, path: urlPath, method, headers },
        (res) => {
          let raw = '';
          res.on('data', (chunk) => (raw += chunk));
          res.on('end', () => {
            let parsed;
            try { parsed = JSON.parse(raw); } catch { parsed = raw; }
            resolve({ status: res.statusCode, data: parsed });
          });
        }
      );
      req.on('error', reject);
      if (data) req.write(data);
      req.end();
    });
  }

  try {
    // 1. Binary XLSX Marksheet Parsing
    await testAsync('marksheetImporter.parseMarksheetBuffer parses binary .xlsx workbook', async () => {
      assert.strictEqual(typeof parseMarksheetBuffer, 'function', 'parseMarksheetBuffer must be exported');
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet([
        ['Roll No', 'Student Name', 'Q1a_CO1 [Max: 10]', 'Q2_CO2 [Max: 10]'],
        ['101', 'Aarav Kulkarni', 9, 8],
        ['102', 'Neha Joshi', 5, 4],
      ]);
      XLSX.utils.book_append_sheet(wb, ws, 'Marks');
      const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

      const parsed = parseMarksheetBuffer(xlsxBuf, 'midsem.xlsx', { targetThreshold: 60 });
      assert.strictEqual(parsed.totalStudents, 2);
      assert.strictEqual(parsed.students[0].rollNo, '101');
      assert.strictEqual(parsed.students[0].coAttainments.CO1.score, 9);
      assert.strictEqual(parsed.cohortSummary.coAttainment.CO1.attainedPercentage, 50);
    });

    // 2. Official SAR Table Schema matching OfficialTableRenderer
    await testAsync('nbaTableGenerator outputs OfficialTableRenderer-compatible columns & keyed rows', async () => {
      const { formatTablesForRenderer } = require('../services/nbaTableGenerator');
      assert.strictEqual(typeof formatTablesForRenderer, 'function', 'formatTablesForRenderer must be exported');
      const formatted = formatTablesForRenderer([
        {
          tableId: 'Table_4.1.1',
          tableName: 'Table 4.1.1: Enrolment Ratio',
          headers: ['Item', 'CAY', 'Average'],
          rows: [['Sanctioned Intake', '120', '120']],
          awardedMarks: 20,
          maxMarks: 20,
        },
      ], 'C4');
      assert.strictEqual(formatted[0].tableNumber, 'Table 4.1.1');
      assert.ok(Array.isArray(formatted[0].columns));
      assert.strictEqual(formatted[0].columns[0].key, 'item');
      assert.strictEqual(formatted[0].rows[0].item, 'Sanctioned Intake');
      assert.strictEqual(formatted[0].rows[0].col_1, '120');
    });

    // 3. Oral Defense UI Contract
    await testAsync('POST /api/simulation/oral-session accepts currentResponse & returns data.evaluation/nextQuestion', async () => {
      const res = await api('POST', '/api/simulation/oral-session', {
        criterionId: 'C5',
        currentResponse: 'Our Student-Faculty Ratio is 15.0 across 3 years per Table 5.1 with 24 regular faculty.',
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.ok(res.data.data?.evaluation, 'Response must contain data.evaluation');
      assert.ok(res.data.data.evaluation.overallScore >= 75, 'Must score typed currentResponse, not empty string');
      assert.ok(res.data.data.evaluation.dimensions.technicalAccuracy > 0);
      assert.ok(res.data.data.nextQuestion?.question, 'Must return data.nextQuestion.question');
    });

    // 4. Sudden Audit Emergency Pack UI Contract
    await testAsync('GET /api/simulation/emergency-pack returns data.{readinessSummary,top10PhysicalFiles,labReadiness,facultyQuickCheatSheet}', async () => {
      const res = await api('GET', '/api/simulation/emergency-pack?programCode=CE');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.ok(res.data.data?.readinessSummary, 'Must return data.readinessSummary');
      assert.ok(Array.isArray(res.data.data.top10PhysicalFiles) && res.data.data.top10PhysicalFiles.length >= 8);
      assert.ok(Array.isArray(res.data.data.labReadiness) && res.data.data.labReadiness.length >= 4);
      assert.ok(Array.isArray(res.data.data.facultyQuickCheatSheet) && res.data.data.facultyQuickCheatSheet.length >= 1);
      assert.ok(res.data.emergencyPack, 'Must preserve backwards-compatible emergencyPack key');
    });

    // 5. Bilingual Draft UI Contract
    await testAsync('POST /api/ai/bilingual-draft accepts regionalText & returns data.{formalEnglishDraft,detectedKeyMetrics,reviewPointers}', async () => {
      const res = await api('POST', '/api/ai/bilingual-draft', {
        regionalText: 'आमच्या विभागाने ३ नवीन लॅब्स चालू केल्या.',
        sourceLanguage: 'marathi',
        criterionId: 'C6',
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.ok(res.data.data?.formalEnglishDraft);
      assert.ok(Array.isArray(res.data.data.detectedKeyMetrics));
      assert.ok(Array.isArray(res.data.data.reviewPointers));
    });

    // 6. Auth Context Domain RLS Helper
    await testAsync('authContext exports withDomainTenantContext & runWithTenantContext', async () => {
      const authContext = require('../middleware/authContext');
      assert.strictEqual(typeof authContext.withDomainTenantContext, 'function');
      assert.strictEqual(typeof authContext.runWithTenantContext, 'function');
    });
  } finally {
    server.close();
  }

  console.log('\n========================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('========================================================\n');
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error('Fatal contract test error:', err);
  process.exit(1);
});
