/**
 * AccreditIQ — Bulk Marksheet Importer & Attainment Engine (OUT-03)
 *
 * Implements:
 * 1. Multi-format CSV / XLSX marksheet normalization
 *    - Direct CO-wise breakdown (CO1-CO6)
 *    - Question-to-CO mapped rubrics (Q1a_CO1, Q2_CO2)
 *    - University component marks (InSem, EndSem, TW, PR)
 * 2. Data validation & bounds checking (< 0 or > maxScore)
 * 3. Individual student & cohort-level CO attainment calculation (Level 0-3)
 * 4. DPDP Act 2023 §8 AES-256-GCM envelope encryption of student PII
 * 5. Atomic persistence into aiq_academic.student_assessments
 */

'use strict';

const XLSX = require('xlsx');
const pool = require('../db/pool');
const { encryptPII, decryptPII } = require('./authCrypto');
const { recordActivity } = require('./auditVerifier');

/**
 * Normalizes an uploaded binary workbook (.xlsx/.xls) or CSV buffer into CO attainment records
 */
function parseMarksheetBuffer(buffer, originalName = 'marksheet.csv', options = {}) {
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('Uploaded file buffer is empty.');
  }

  const lowerName = (originalName || '').toLowerCase();
  const isBinaryExcel =
    lowerName.endsWith('.xlsx') ||
    lowerName.endsWith('.xls') ||
    (buffer[0] === 0x50 && buffer[1] === 0x4b); // PK zip magic header

  if (isBinaryExcel) {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('Excel workbook contains no worksheets.');
    }
    const csvText = XLSX.utils.sheet_to_csv(workbook.Sheets[firstSheetName]);
    return parseMarksheetCsvOrText(csvText, options);
  }

  return parseMarksheetCsvOrText(buffer.toString('utf8'), options);
}

/**
 * Extracts column metadata from header strings
 * Handles: "CO1 [Max: 20]", "CO1 (20)", "Q1a_CO1 [Max: 5]", "InSem [30]"
 */
function parseHeaderColumn(headerStr) {
  const clean = headerStr.trim();
  const maxMatch = clean.match(/\[\s*(?:Max:?\s*)?(\d+)\s*\]|\(\s*(?:Max:?\s*)?(\d+)\s*\)/i);
  const maxMarks = maxMatch ? parseFloat(maxMatch[1] || maxMatch[2]) : 20;

  // 1. Direct CO Match: e.g. "CO1", "CO2 [Max: 20]"
  const coMatch = clean.match(/^CO([1-6])\b/i);
  if (coMatch) {
    return {
      type: 'co',
      coNumber: `CO${coMatch[1]}`,
      name: clean,
      maxMarks,
    };
  }

  // 2. Question with CO tag: e.g. "Q1a_CO1 [Max: 5]", "Q2 (CO3)"
  const qCoMatch = clean.match(/^(Q[0-9a-z_-]+)[\s_]+CO([1-6])\b/i) || clean.match(/CO([1-6])/i);
  if (qCoMatch) {
    const qName = clean.split(/[\s_[(]+/)[0];
    const coNum = qCoMatch[2] ? `CO${qCoMatch[2]}` : `CO${qCoMatch[1]}`;
    return {
      type: 'question_co',
      questionName: qName,
      coNumber: coNum,
      name: clean,
      maxMarks,
    };
  }

  // 3. Exam Component Match: e.g. "InSem", "EndSem", "TW", "PR"
  const compMatch = clean.match(/^(In-?Sem|End-?Sem|Term-?Work|TW|PR|Oral|Viva)/i);
  if (compMatch) {
    return {
      type: 'component',
      componentName: compMatch[1],
      name: clean,
      maxMarks: maxMarks || 100,
    };
  }

  return {
    type: 'unknown',
    name: clean,
    maxMarks,
  };
}

/**
 * Parses raw CSV or tabular text into validated student assessments & cohort summary
 */
function parseMarksheetCsvOrText(rawCsvOrText, { targetThreshold = 60 } = {}) {
  if (!rawCsvOrText || !rawCsvOrText.trim()) {
    return { totalStudents: 0, students: [], cohortSummary: { coAttainment: {} }, warnings: [] };
  }

  const lines = rawCsvOrText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error('Marksheet must contain a header row and at least one student data row.');
  }

  // Find header row (must contain roll, seat, prn, student, or name)
  let headerIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/(?:roll|seat|prn|usn|student|candidate)/i.test(lines[i])) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx === -1) {
    headerIdx = 0;
  }

  const headerCols = lines[headerIdx].split(',').map(c => c.trim());

  let rollCol = -1;
  let nameCol = -1;
  const scoreCols = [];

  for (let c = 0; c < headerCols.length; c++) {
    const h = headerCols[c];
    if (/(?:roll|seat|prn|usn|id)\b/i.test(h) && rollCol === -1) {
      rollCol = c;
    } else if (/(?:name|student|candidate)\b/i.test(h) && nameCol === -1) {
      nameCol = c;
    } else {
      const colMeta = parseHeaderColumn(h);
      if (colMeta.type !== 'unknown') {
        scoreCols.push({ colIdx: c, ...colMeta });
      }
    }
  }

  if (rollCol === -1) {
    rollCol = 0; // Default first column to roll number
  }

  const students = [];
  const warnings = [];
  const coStudentScores = {}; // { 'CO1': [ { score, maxMarks, attained } ] }

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const row = lines[i].split(',').map(c => c.trim());
    if (row.length === 0 || !row[rollCol]) continue;

    const rollNo = row[rollCol];
    const name = nameCol >= 0 && row[nameCol] ? row[nameCol] : `Student ${rollNo}`;

    let totalScore = 0;
    let totalMaxScore = 0;
    const coScores = {};
    const questionScores = {};

    for (const sc of scoreCols) {
      const rawVal = row[sc.colIdx];
      const val = parseFloat(rawVal);

      if (isNaN(val)) continue;

      // Score bounds check
      if (val < 0 || val > sc.maxMarks) {
        warnings.push({
          row: i + 1,
          rollNo,
          column: sc.name,
          score: val,
          maxMarks: sc.maxMarks,
          message: `Out of range mark: Student ${rollNo} scored ${val} in ${sc.name} (Max allowed: ${sc.maxMarks})`,
        });
      }

      totalScore += val;
      totalMaxScore += sc.maxMarks;

      if (sc.type === 'co') {
        if (!coScores[sc.coNumber]) {
          coScores[sc.coNumber] = { score: 0, maxScore: 0 };
        }
        coScores[sc.coNumber].score += val;
        coScores[sc.coNumber].maxScore += sc.maxMarks;
      } else if (sc.type === 'question_co') {
        questionScores[sc.questionName || sc.name] = val;
        if (!coScores[sc.coNumber]) {
          coScores[sc.coNumber] = { score: 0, maxScore: 0 };
        }
        coScores[sc.coNumber].score += val;
        coScores[sc.coNumber].maxScore += sc.maxMarks;
      }
    }

    // Calculate student CO attainments
    const coAttainments = {};
    for (const [coNum, coData] of Object.entries(coScores)) {
      const pct = coData.maxScore > 0 ? (coData.score / coData.maxScore) * 100 : 0;
      const attained = pct >= targetThreshold;
      coAttainments[coNum] = {
        score: coData.score,
        maxScore: coData.maxScore,
        percentage: Math.round(pct * 10) / 10,
        attained,
      };

      if (!coStudentScores[coNum]) {
        coStudentScores[coNum] = [];
      }
      coStudentScores[coNum].push({
        score: coData.score,
        maxScore: coData.maxScore,
        attained,
      });
    }

    const overallPct = totalMaxScore > 0 ? (totalScore / totalMaxScore) * 100 : 0;

    // Encrypt Student PII for DPDP Act Compliance
    const encryptedPii = encryptPII(JSON.stringify({
      rollNo,
      name,
      coScores,
      questionScores,
    }));

    students.push({
      rollNo,
      name,
      totalScore: Math.round(totalScore * 10) / 10,
      maxScore: totalMaxScore,
      percentage: Math.round(overallPct * 10) / 10,
      coAttainments,
      encryptedPii,
    });
  }

  // Compute Cohort Level Attainments
  const coAttainment = {};
  for (const [coNum, records] of Object.entries(coStudentScores)) {
    const totalAssessed = records.length;
    const attainedCount = records.filter(r => r.attained).length;
    const attainedPercentage = totalAssessed > 0
      ? Math.round((attainedCount / totalAssessed) * 1000) / 10
      : 0;

    // NBA Standard Attainment Levels:
    // >= 70% students score >= threshold -> Level 3
    // 60% - 69.9% -> Level 2
    // 50% - 59.9% -> Level 1
    // < 50% -> Level 0
    let nbaLevel = 0;
    if (attainedPercentage >= 70) nbaLevel = 3;
    else if (attainedPercentage >= 60) nbaLevel = 2;
    else if (attainedPercentage >= 50) nbaLevel = 1;

    coAttainment[coNum] = {
      totalAssessed,
      attainedCount,
      attainedPercentage,
      nbaLevel,
      targetThreshold,
    };
  }

  const avgScore = students.length > 0
    ? Math.round((students.reduce((acc, s) => acc + s.totalScore, 0) / students.length) * 10) / 10
    : 0;

  const avgPct = students.length > 0
    ? Math.round((students.reduce((acc, s) => acc + s.percentage, 0) / students.length) * 10) / 10
    : 0;

  return {
    totalStudents: students.length,
    students,
    cohortSummary: {
      totalAssessed: students.length,
      averageScore: avgScore,
      averagePercentage: avgPct,
      coAttainment,
    },
    warnings,
  };
}

/**
 * Commits parsed assessments into aiq_academic.student_assessments
 */
async function commitMarksheetAssessments({
  tenantId,
  courseId,
  examType = 'internal_test_1',
  students = [],
  cohortSummary = {},
  actorId = null,
}) {
  if (!tenantId || !courseId) {
    throw new Error('tenantId and courseId are required for marksheet commit.');
  }

  if (!Array.isArray(students) || students.length === 0) {
    throw new Error('At least one student record is required to commit.');
  }

  const client = await pool.academic.connect();
  let inserted = 0;

  try {
    await client.query('BEGIN');

    // Remove existing records for this course and examType to avoid duplicate ingestion
    await client.query(`
      DELETE FROM student_assessments
      WHERE course_id = $1 AND exam_type = $2 AND tenant_id = $3
    `, [courseId, examType, tenantId]);

    for (const s of students) {
      await client.query(`
        INSERT INTO student_assessments (
          id, tenant_id, course_id, exam_type, score, max_score, attainment_percentage, encrypted_student_pii
        ) VALUES (
          gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7
        );
      `, [
        tenantId,
        courseId,
        examType,
        s.totalScore,
        s.maxScore,
        s.percentage,
        s.encryptedPii,
      ]);
      inserted++;
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  // Audit logging in aiq_ops
  await recordActivity({
    actorId,
    action: 'MARKSHEET_COMMITTED',
    entity: 'student_assessments',
    payload: {
      courseId,
      examType,
      studentsCount: inserted,
      cohortSummary,
    },
    tenantId,
  });

  return {
    success: true,
    message: `Successfully committed marksheet with ${inserted} student assessments.`,
    count: inserted,
    cohortSummary,
  };
}

/**
 * Retrieves assessment summary with decrypted student info for authorized staff
 */
async function getCourseAssessments({ tenantId, courseId, examType = null }) {
  let query = `
    SELECT id, course_id, exam_type, score, max_score, attainment_percentage, encrypted_student_pii, created_at
    FROM student_assessments
    WHERE tenant_id = $1 AND course_id = $2
  `;
  const params = [tenantId, courseId];

  if (examType) {
    query += ` AND exam_type = $3`;
    params.push(examType);
  }

  query += ` ORDER BY score DESC`;

  const { rows } = await pool.academic.query(query, params);

  const assessments = rows.map((r) => {
    let studentInfo = { rollNo: 'Unknown', name: 'Student' };
    try {
      if (r.encrypted_student_pii) {
        studentInfo = JSON.parse(decryptPII(r.encrypted_student_pii));
      }
    } catch (e) {
      console.warn('Failed to decrypt student PII:', e.message);
    }

    return {
      id: r.id,
      score: parseFloat(r.score),
      maxScore: parseFloat(r.max_score),
      percentage: parseFloat(r.attainment_percentage),
      examType: r.exam_type,
      createdAt: r.created_at,
      student: studentInfo,
    };
  });

  return assessments;
}

module.exports = {
  parseMarksheetCsvOrText,
  parseMarksheetBuffer,
  commitMarksheetAssessments,
  getCourseAssessments,
};

