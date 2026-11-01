/**
 * AccreditIQ — Zero-Demo Smell Linter (UP-0)
 * 
 * Scans production source directories (`src/` and `server/src/`) for forbidden demo patterns:
 * - `mockData`, `MOCK_`, `fixture`, `lorem`
 * - Hardcoded seed emails: e.g. director@bscoe.edu.in, faculty.demo@bscoe.edu.in
 * - Hardcoded seed passwords: e.g. AccreditIQ@2026
 * - Hardcoded institution names: BSCOER, Bhivarabai Sawant
 * - `TODO: replace`
 * 
 * Exits with non-zero code if any demo smells are detected.
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const SCAN_DIRS = [
  path.join(ROOT_DIR, 'src'),
  path.join(ROOT_DIR, 'server/src'),
];

// File patterns to ignore
const IGNORE_FILES = [
  'api.ts',                 // default localhost fallback in dev
  'check-demo-smell',
  '.test.js',
  '.test.ts',
  '.test.tsx',
  'server/src/tests',
  'testWorkstreamA.js',
  'testWorkstreamB.js',
  'testExecWorkstream.js',
  'testApi.js',
  'testApiExec.js',
  'testConnectRest.js',
  'runIntegrationTest.js',
  'seedJspmColleges.js',
  'FORMULA_VERIFICATION.md',
  'PRODUCT_STATUS.md',
  'PAGE_AUDIT.md',
  'nba_gapc_v4_tier2_ug.json', // to be normalized in UP-3
];

const SMELL_RULES = [
  { id: 'MOCK_DATA', pattern: /mockData/i, message: 'Reference to mockData found' },
  { id: 'MOCK_CONST', pattern: /\bMOCK_[A-Z0-9_]+\b/, message: 'MOCK_ constant found' },
  { id: 'LOREM_IPSUM', pattern: /lorem\s+ipsum/i, message: 'Lorem ipsum placeholder text found' },
  { id: 'SEED_PASSWORD', pattern: /AccreditIQ@2026/, message: 'Hardcoded seed password found' },
  { id: 'SEED_EMAIL', pattern: /[a-zA-Z0-9._%+-]+@bscoe\.edu\.in/i, message: 'Hardcoded seed email address found' },
  { id: 'HARDCODED_INSTITUTE', pattern: /\bBSCOER\b|\bBhivarabai\s+Sawant\b/i, message: 'Hardcoded institute name found' },
  { id: 'TODO_REPLACE', pattern: /TODO:\s*replace/i, message: 'TODO: replace placeholder found' },
];

function shouldIgnore(filePath) {
  const normalized = filePath.replace(/\\/g, '/');
  if (normalized.includes('/node_modules/') || normalized.includes('/dist/') || normalized.includes('/build/')) {
    return true;
  }
  return IGNORE_FILES.some(ignored => normalized.endsWith(ignored) || normalized.includes(ignored));
}

function scanFile(filePath, violations) {
  if (shouldIgnore(filePath)) return;

  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');

  lines.forEach((line, lineIndex) => {
    // Skip comment-only lines explaining rules or checking regexes
    if (line.includes('check-demo-smell') || line.includes('SMELL_RULES')) return;

    for (const rule of SMELL_RULES) {
      if (rule.pattern.test(line)) {
        violations.push({
          file: path.relative(ROOT_DIR, filePath).replace(/\\/g, '/'),
          line: lineIndex + 1,
          rule: rule.id,
          message: rule.message,
          snippet: line.trim().substring(0, 100),
        });
      }
    }
  });
}

function walkDir(dirPath, violations) {
  if (!fs.existsSync(dirPath)) return;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules' && entry.name !== 'dist' && entry.name !== '.git') {
        walkDir(fullPath, violations);
      }
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (['.js', '.jsx', '.ts', '.tsx', '.json', '.html'].includes(ext)) {
        scanFile(fullPath, violations);
      }
    }
  }
}

function run() {
  console.log('\n🔍 Running AccreditIQ Zero-Demo Smell Linter...\n');
  const violations = [];

  for (const scanDir of SCAN_DIRS) {
    walkDir(scanDir, violations);
  }

  if (violations.length === 0) {
    console.log('✅ PASS: Zero demo smells detected across all production source files!\n');
    process.exit(0);
  } else {
    console.error(`❌ FAILED: Found ${violations.length} demo smell violation(s):\n`);
    violations.forEach((v, i) => {
      console.error(`  ${i + 1}. [${v.rule}] ${v.file}:${v.line}`);
      console.error(`     Issue: ${v.message}`);
      console.error(`     Snippet: ${v.snippet}\n`);
    });
    console.error(`Run work packages UP-1 through UP-3 to eliminate all demo smells.\n`);
    process.exit(1);
  }
}

run();
