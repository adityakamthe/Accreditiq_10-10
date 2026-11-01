/**
 * AccreditIQ — University Syllabus Book Parser Service (OUT-01)
 *
 * Implements high-throughput segmentation & extraction for 50-200 page
 * university curriculum syllabus books (e.g. SPPU Pune University 2019/2024 Course Pattern):
 * - PDF and raw text multi-course boundary segmentation
 * - Course Code, Title, Credits (L-T-P-C), and Examination scheme extraction
 * - Course Outcomes (CO1-CO6) extraction with Bloom's Revised Taxonomy verbs
 * - Unit modules (Unit I-VI) breakdown
 * - Atomic persistence into aiq_academic.courses & course_outcomes
 */

'use strict';

const pool = require('../db/pool');
const { recordActivity } = require('./auditVerifier');

// Bloom's Revised Taxonomy Verb Dictionary
const BLOOM_VERBS = {
  'L1: Remember': [
    'define', 'list', 'state', 'name', 'recall', 'identify', 'describe', 'label', 'select', 'recognize', 'quote', 'match'
  ],
  'L2: Understand': [
    'explain', 'summarize', 'interpret', 'classify', 'discuss', 'distinguish', 'predict', 'compare', 'understand',
    'paraphrase', 'review', 'generalize', 'illustrate'
  ],
  'L3: Apply': [
    'apply', 'solve', 'calculate', 'demonstrate', 'execute', 'implement', 'compute', 'construct', 'use',
    'modify', 'operate', 'prepare', 'produce', 'relate'
  ],
  'L4: Analyze': [
    'analyze', 'categorize', 'contrast', 'differentiate', 'examine', 'breakdown', 'investigate', 'inspect',
    'separate', 'organize', 'deduce', 'diagnose', 'correlate'
  ],
  'L5: Evaluate': [
    'evaluate', 'judge', 'assess', 'critique', 'justify', 'recommend', 'verify', 'validate', 'test', 'rate',
    'prioritize', 'defend', 'weigh', 'argue'
  ],
  'L6: Create': [
    'design', 'formulate', 'compose', 'develop', 'construct', 'generate', 'produce', 'assemble', 'build',
    'originate', 'synthesize', 'devise', 'plan', 'author'
  ]
};

/**
 * Classifies Bloom's Taxonomy level from text or action verb
 */
function detectBloomLevel(text) {
  if (!text) return 'L3: Apply';

  // 1. Check for explicit level notation: e.g. "(L2: Understand)", "[L4]", "Bloom: L6"
  const explicitMatch = text.match(/\(?\b(L[1-6])(?::\s*([A-Za-z]+))?\)?/i);
  if (explicitMatch) {
    const levelCode = explicitMatch[1].toUpperCase();
    const levelMap = {
      'L1': 'L1: Remember',
      'L2': 'L2: Understand',
      'L3': 'L3: Apply',
      'L4': 'L4: Analyze',
      'L5': 'L5: Evaluate',
      'L6': 'L6: Create',
    };
    if (levelMap[levelCode]) {
      return levelMap[levelCode];
    }
  }

  // 2. Extract initial action verb
  const clean = text.replace(/^CO\d+[:.\s-]+/i, '').replace(/^\d+[:.\s-]+/, '').trim().toLowerCase();
  const firstWord = clean.split(/[\s,]+/)[0];

  for (const [level, verbs] of Object.entries(BLOOM_VERBS)) {
    if (verbs.includes(firstWord)) {
      return level;
    }
  }

  // Fallback: check presence of any verb in first 5 words
  const initialSnippet = clean.split(/[\s,]+/).slice(0, 5);
  for (const word of initialSnippet) {
    for (const [level, verbs] of Object.entries(BLOOM_VERBS)) {
      if (verbs.includes(word)) {
        return level;
      }
    }
  }

  return 'L3: Apply';
}

/**
 * Segments raw syllabus book text into distinct courses
 */
function segmentSyllabusBook(rawText) {
  if (!rawText || !rawText.trim()) {
    return { totalCoursesDetected: 0, courses: [] };
  }

  const normalized = rawText.replace(/\r\n/g, '\n');

  // Split into chunks based on Course Code markers or prominent course header dividers
  const courseSplitRegex = /(?=(?:Course\s+Code|Subject\s+Code|Code)\s*[:\-]?\s*[0-9A-Z]{3,10}|={10,}\s*\n(?:Course\s+Code|Subject\s+Code|Code)\s*[:\-]?)/gi;
  let rawBlocks = normalized.split(courseSplitRegex);

  // If initial split yielded single block, try fallback splitter on numeric course code headers like "310241: Database..."
  if (rawBlocks.length <= 1) {
    rawBlocks = normalized.split(/(?=\n\s*(?:3\d{5}|4\d{5}|[A-Z]{2,4}[- ]?\d{3,4})\s*[:\-])/);
  }

  const courses = [];

  for (const block of rawBlocks) {
    const trimmed = block.trim();
    if (!trimmed || trimmed.length < 50) continue;

    // 1. Extract Course Code
    const codeMatch = trimmed.match(/(?:Course\s+Code|Subject\s+Code|Code)\s*[:\-]?\s*([0-9A-Z-]+)/i)
      || trimmed.match(/^([0-9]{6}|[A-Z]{2,4}[- ]?\d{3,4})\s*[:\-]/m);

    if (!codeMatch) continue;
    const code = codeMatch[1].trim();

    // 2. Extract Course Title
    let title = 'Untitled Course';
    const titleMatch = trimmed.match(/(?:Course\s+Name|Course\s+Title|Subject)\s*[:\-]?\s*([^\n\r]+)/i);
    if (titleMatch) {
      title = titleMatch[1].trim();
    } else {
      // Look for line following course code
      const lines = trimmed.split('\n').map(l => l.trim()).filter(Boolean);
      const codeLineIdx = lines.findIndex(l => l.includes(code));
      if (codeLineIdx >= 0 && lines[codeLineIdx + 1] && !lines[codeLineIdx + 1].includes(':')) {
        title = lines[codeLineIdx + 1].trim();
      }
    }

    // 3. Extract Semester (ignoring In-Semester / End-Semester examination schemes)
    let semester = null;
    const semMatch = trimmed.match(/(?<!In-|End-)\bSemester\s*[:\-]?\s*([0-9IVX]+)/i);
    if (semMatch) {
      const semStr = semMatch[1].toUpperCase();
      const romanMap = { 'I': 1, 'II': 2, 'III': 3, 'IV': 4, 'V': 5, 'VI': 6, 'VII': 7, 'VIII': 8 };
      semester = romanMap[semStr] || parseInt(semStr, 10) || null;
    }

    // 4. Extract Teaching Scheme & Credits
    const thMatch = trimmed.match(/(?:TH|Theory|Lectures?)\s*[:\-]?\s*0?(\d+)/i);
    const prMatch = trimmed.match(/(?:PR|Practical|Lab)\s*[:\-]?\s*0?(\d+)/i);
    const tuMatch = trimmed.match(/(?:TU|Tutorials?)\s*[:\-]?\s*0?(\d+)/i);
    const crMatch = trimmed.match(/Credits?\s*[:\-]?\s*0?(\d+)/i);

    const teachingScheme = {
      lectures: thMatch ? parseInt(thMatch[1], 10) : 0,
      practicals: prMatch ? parseInt(prMatch[1], 10) : 0,
      tutorials: tuMatch ? parseInt(tuMatch[1], 10) : 0,
      credits: crMatch ? parseInt(crMatch[1], 10) : 0,
    };

    // If credits not explicitly stated, calculate standard L + 0.5*P
    if (!teachingScheme.credits && (teachingScheme.lectures || teachingScheme.practicals)) {
      teachingScheme.credits = teachingScheme.lectures + Math.floor(teachingScheme.practicals / 2);
    }

    // 5. Extract Examination Scheme
    const inSemMatch = trimmed.match(/In-Sem(?:ester)?\s*[:\-]?\s*(\d+)/i);
    const endSemMatch = trimmed.match(/End-Sem(?:ester)?\s*[:\-]?\s*(\d+)/i);
    const twMatch = trimmed.match(/(?:TW|Term\s*Work)\s*[:\-]?\s*(\d+)/i);
    const practicalExamMatch = trimmed.match(/(?:PR|Oral|Practical)\s*[:\-]?\s*(\d+)\s*Marks/i);

    const examinationScheme = {
      inSem: inSemMatch ? parseInt(inSemMatch[1], 10) : 0,
      endSem: endSemMatch ? parseInt(endSemMatch[1], 10) : 0,
      termWork: twMatch ? parseInt(twMatch[1], 10) : 0,
      practical: practicalExamMatch ? parseInt(practicalExamMatch[1], 10) : 0,
    };
    examinationScheme.total = examinationScheme.inSem + examinationScheme.endSem + examinationScheme.termWork + examinationScheme.practical;

    // 6. Extract Course Outcomes (CO1 to CO6)
    const courseOutcomes = [];
    const coSectionMatch = trimmed.match(/Course\s+Outcomes(?:\s*\(COs\))?[\s\S]*?(?=(?:Course\s+Contents?|Unit\s+I\b|Reference\s+Books|Books\b|$))/i);
    const coSearchText = coSectionMatch ? coSectionMatch[0] : trimmed;

    const coRegex = /(?:CO([1-6])|[1-6]\.)\s*[:\-]?\s*([^\n\r]+(?:\n(?!\s*(?:CO[1-6]|[1-6]\.|Unit|Course))[^\n\r]+)*)/gi;
    let coMatch;
    while ((coMatch = coRegex.exec(coSearchText)) !== null) {
      const coNum = coMatch[1] ? `CO${coMatch[1]}` : `CO${courseOutcomes.length + 1}`;
      let rawStatement = coMatch[2].replace(/\s+/g, ' ').trim();
      const bloomLevel = detectBloomLevel(rawStatement);

      // Clean trailing bloom indicator from statement text if present
      const cleanStatement = rawStatement
        .replace(/\(?\b(L[1-6]:\s*[A-Za-z]+)\)?/gi, '')
        .replace(/\[\s*L[1-6]\s*\]/gi, '')
        .trim();

      const firstWord = cleanStatement.split(/[\s,]+/)[0];

      courseOutcomes.push({
        coNumber: coNum,
        statement: cleanStatement,
        bloomLevel,
        actionVerb: firstWord,
      });
    }

    // 7. Extract Units (Unit I - VI)
    const units = [];
    const unitRegex = /Unit\s+([IVX]+|\d+)\s*[:\-]?\s*([^\n\r]+)/gi;
    let unitMatch;
    const romanToNum = { 'I': 1, 'II': 2, 'III': 3, 'IV': 4, 'V': 5, 'VI': 6 };

    while ((unitMatch = unitRegex.exec(trimmed)) !== null) {
      const uStr = unitMatch[1].toUpperCase();
      const unitNum = romanToNum[uStr] || parseInt(uStr, 10) || units.length + 1;
      const uTitle = unitMatch[2].replace(/\(\d+\s*Hours?\)/i, '').trim();

      units.push({
        unitNumber: unitNum,
        title: uTitle,
      });
    }

    courses.push({
      code,
      title,
      semester,
      teachingScheme,
      examinationScheme,
      courseOutcomes,
      units,
    });
  }

  return {
    totalCoursesDetected: courses.length,
    courses,
  };
}

/**
 * Parses binary PDF buffer of a university syllabus book
 */
async function parseSyllabusBuffer(pdfBuffer) {
  const pdfParse = require('pdf-parse');
  const data = await pdfParse(pdfBuffer);
  const result = segmentSyllabusBook(data.text);
  return {
    pageCount: data.numpages || 1,
    ...result,
  };
}

/**
 * Atomically commits parsed courses and outcomes into aiq_academic
 */
async function commitSyllabusCourses({
  tenantId,
  programId,
  courses = [],
  academicYear = '2026-2027',
  actorId = null,
}) {
  if (!tenantId || !programId) {
    throw new Error('Tenant ID and Program ID are required for syllabus commit.');
  }

  if (!Array.isArray(courses) || courses.length === 0) {
    throw new Error('At least one course is required to commit.');
  }

  const client = await pool.academic.connect();
  let coursesCommitted = 0;
  let outcomesCreated = 0;

  try {
    await client.query('BEGIN');

    for (const c of courses) {
      // Upsert Course with (program_id, code, academic_year) conflict target
      const resolvedSemester = c.semester || 1;
      const courseRes = await client.query(`
        INSERT INTO courses (id, tenant_id, program_id, code, title, semester, academic_year)
        VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6)
        ON CONFLICT (program_id, code, academic_year) DO UPDATE SET
          title = EXCLUDED.title,
          semester = EXCLUDED.semester,
          tenant_id = EXCLUDED.tenant_id
        RETURNING id, code, title;
      `, [tenantId, programId, c.code.trim(), c.title.trim(), resolvedSemester, academicYear]);

      const courseId = courseRes.rows[0].id;
      coursesCommitted++;

      // Delete existing outcomes for this course
      await client.query('DELETE FROM course_outcomes WHERE course_id = $1', [courseId]);

      // Insert fresh outcomes
      if (Array.isArray(c.courseOutcomes)) {
        for (const co of c.courseOutcomes) {
          await client.query(`
            INSERT INTO course_outcomes (id, tenant_id, course_id, co_number, statement, bloom_level)
            VALUES (gen_random_uuid(), $1, $2, $3, $4, $5);
          `, [tenantId, courseId, co.coNumber, co.statement, co.bloomLevel]);
          outcomesCreated++;
        }
      }
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  // Record audit log event in aiq_ops
  await recordActivity({
    actorId,
    action: 'SYLLABUS_BOOK_COMMITTED',
    entity: 'courses',
    payload: {
      programId,
      academicYear,
      coursesCount: coursesCommitted,
      outcomesCount: outcomesCreated,
    },
    tenantId,
  });

  return {
    success: true,
    message: `Successfully committed ${coursesCommitted} courses and ${outcomesCreated} course outcomes.`,
    coursesCommitted,
    outcomesCreated,
  };
}

module.exports = {
  detectBloomLevel,
  segmentSyllabusBook,
  parseSyllabusBuffer,
  commitSyllabusCourses,
};
