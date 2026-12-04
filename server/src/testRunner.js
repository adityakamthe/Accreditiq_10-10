'use strict';

const { execSync } = require('child_process');
const path = require('path');
require('dotenv').config();
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });

const rootDir = path.resolve(__dirname, '..');

function run(cmd, desc) {
  console.log(`\n▶ ${desc}...`);
  try {
    execSync(cmd, { cwd: rootDir, stdio: 'inherit' });
  } catch (err) {
    console.error(`\n✖ FAILED: ${desc}`);
    process.exit(1);
  }
}

console.log('========================================================');
console.log('🧪 ACCREDITIQ TEST RUNNER');
console.log('========================================================');

// 1. Pure & Mocked-Transport Unit Tests (Always run in both CI and local dev)
run('node src/calculators/nbaCalculators.test.js', '16 Golden NBA GAPC Deterministic Calculators');
run('node src/services/authCrypto.test.js', 'Cryptographic Security & Ed25519 Engine');
run('node src/services/connectPermissions.test.js', 'Connect Messaging Permission Matrix');
run('node --test src/tests/bloomValidator.test.js', 'Bloom Taxonomy Cognitive Validator');
run('node src/tests/testPhase1And2Contracts.js', 'Phase 0-2 UI <-> API Contract & XLSX Suite');
run('node src/tests/testYjsCrdtRelay.js', 'Phase 2 Real-Time Yjs CRDT WebSocket Sync');
run('node src/tests/testFrameworkRegistry.js', 'Phase 4 Multi-Framework Pack Registry');
run('node src/tests/testPolicyWatcher.js', 'Phase 4 Automated Regulatory Policy Watcher');
run('node src/tests/testPeerBenchmarking.js', 'Phase 4 Differential Privacy Peer Benchmarking');

// 2. Database & Live Integration Test Suites
const hasDb = process.env.CI_NO_DB !== '1' && Boolean(process.env.DATABASE_URL_CORE || process.env.DATABASE_URL);

if (!hasDb) {
  console.log('\n========================================================');
  console.log('ℹ Live database not configured for this CI pass.');
  console.log('ℹ Executed 9 pure & mocked-transport CI test suites.');
  console.log('✅ All CI math, crypto, permission, contract, Yjs & Phase 4 suites passed!');
  console.log('========================================================\n');
  process.exit(0);
}

console.log('\n📡 Database environment detected: Running full integration suites...');

run('node src/testWorkstreamA.js', 'Workstream A: Multi-Tenant Org Model & RLS');
run('node src/testWorkstreamB.js', 'Workstream B: Database Indices, Triggers & Views');
run('node src/testExecWorkstream.js', 'Executive Dashboard Data Layer & Endpoints');
run('node src/testConnectRest.js', 'AccreditIQ Connect REST Integration');
run('node --test src/tests/mlService.test.js', '18-System ML Architecture & Calibration');
run('node --test src/tests/surveysCqi.test.js', 'Surveys & CQI Operations');
run('node src/tests/testStakeholderPortals.js', 'Phase 3 Tokenized Surveys & Stakeholder Portals');
run('node src/tests/testTenantIsolationRls.js', 'PLT-03: Multi-Domain PostgreSQL RLS');
run('node src/tests/testGoogleOidc.js', 'PLT-02: Google OIDC Single Sign-On');
run('node src/tests/testAuditVerifier.js', 'PLT-09: Chained Cryptographic Audit Verifier');
run('node src/tests/testTenantProvisioner.js', 'PLT-01: Multi-Domain Atomic Tenant Provisioner');
run('node src/tests/testSyllabusParser.js', 'OUT-01: University Syllabus Book Parser');
run('node src/tests/testMarksheetImporter.js', 'OUT-03: Bulk Marksheet Importer');
run('node src/tests/testProgramArticulation.js', 'OUT-06: Program Articulation Table 3.3.1');
run('node src/tests/testExamCognitiveAudit.js', 'OUT-08: Exam Cognitive Coverage Audit');
run('node src/tests/testAttainmentRisk.js', 'OUT-09: Course Attainment Risk Engine');
run('node src/tests/testCalculatorRoutes.js', 'Criteria 4 & 5 Deterministic Calculator Routes');
run('node src/tests/testEvidenceVault.js', 'Evidence Vault, Multimodal Capture & Image Forensics');
run('node src/tests/testSarStudio.js', 'SAR Studio, Git Diff, Bilingual Draft & DOCX Export');
run('node src/tests/testSimulationAndGovernance.js', 'Simulation, Oral Defense & Governance Sign-off');
run('node src/tests/testCompleteMlHarness.js', 'Complete 18-System ML Harness');

console.log('\n========================================================');
console.log('🎉 ALL TEST SUITES PASSED (100% OPERATIONAL)!');
console.log('========================================================\n');
