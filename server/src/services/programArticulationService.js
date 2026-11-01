/**
 * AccreditIQ — Program Articulation Matrix Table 3.3.1 Service (OUT-06)
 *
 * Implements NBA Criterion 3.3.1 Curriculum Aggregator:
 * 1. Aggregates all course-level CO-PO and CO-PSO correlation matrices across all semesters
 * 2. Computes exact mathematical course-to-PO averages (sum of mapped levels / count of mapped COs)
 * 3. Computes program-level correlation profile (Table 3.3.1 summary row)
 * 4. Audits accreditation compliance: unaddressed POs, weak correlations (< 1.5), and PO coverage %
 * 5. Generates official NBA SAR Table 3.3.1 CSV export
 */

'use strict';

const pool = require('../db/pool');

const TARGET_CODES = [
  'PO1', 'PO2', 'PO3', 'PO4', 'PO5', 'PO6',
  'PO7', 'PO8', 'PO9', 'PO10', 'PO11', 'PO12',
  'PSO1', 'PSO2'
];

/**
 * Computes the complete Master Program Articulation Matrix Table 3.3.1
 */
async function computeProgramArticulationTable({ tenantId, programId }) {
  if (!tenantId || !programId) {
    throw new Error('tenantId and programId are required.');
  }

  // 1. Fetch Program Metadata
  const pRes = await pool.academic.query(
    'SELECT id, name, code FROM programs WHERE id = $1 AND tenant_id = $2',
    [programId, tenantId]
  );
  if (pRes.rows.length === 0) {
    throw new Error('Program not found.');
  }
  const program = pRes.rows[0];

  // 2. Fetch all Courses in Program
  const cRes = await pool.academic.query(`
    SELECT id, code, title, semester
    FROM courses
    WHERE program_id = $1 AND tenant_id = $2
    ORDER BY semester ASC, code ASC
  `, [programId, tenantId]);

  const courses = cRes.rows;

  if (courses.length === 0) {
    return {
      program,
      courses: [],
      programAverages: {},
      compliance: {
        totalCourses: 0,
        totalMappedCourses: 0,
        coveragePercentage: 0,
        unmappedPOs: TARGET_CODES.filter(t => t.startsWith('PO')),
        lowCorrelationPOs: [],
      },
      targetCodes: TARGET_CODES,
    };
  }

  const courseIds = courses.map(c => c.id);

  // 3. Fetch all Articulation Matrix entries for these courses
  const amRes = await pool.academic.query(`
    SELECT course_id, target_code, mapping_level
    FROM articulation_matrix
    WHERE course_id = ANY($1::uuid[]) AND tenant_id = $2 AND mapping_level > 0
  `, [courseIds, tenantId]);

  // Group mappings by course_id and target_code
  // courseMappingMap[courseId][target_code] = [ level1, level2, ... ]
  const courseMappingMap = {};
  for (const c of courses) {
    courseMappingMap[c.id] = {};
    for (const t of TARGET_CODES) {
      courseMappingMap[c.id][t] = [];
    }
  }

  for (const row of amRes.rows) {
    const target = row.target_code.toUpperCase();
    if (courseMappingMap[row.course_id] && courseMappingMap[row.course_id][target]) {
      courseMappingMap[row.course_id][target].push(row.mapping_level);
    }
  }

  // 4. Compute course-level PO averages
  let totalMappedCourses = 0;
  const courseRows = [];
  const programPoTotals = {};
  for (const t of TARGET_CODES) {
    programPoTotals[t] = { sum: 0, count: 0 };
  }

  for (const c of courses) {
    const mappings = {};
    let hasMapping = false;

    for (const t of TARGET_CODES) {
      const levels = courseMappingMap[c.id][t];
      if (levels && levels.length > 0) {
        const avg = levels.reduce((acc, v) => acc + v, 0) / levels.length;
        const rounded = Math.round(avg * 100) / 100;
        mappings[t] = rounded;
        hasMapping = true;

        programPoTotals[t].sum += rounded;
        programPoTotals[t].count += 1;
      } else {
        mappings[t] = null;
      }
    }

    if (hasMapping) {
      totalMappedCourses++;
    }

    courseRows.push({
      courseId: c.id,
      code: c.code,
      title: c.title,
      semester: c.semester,
      mappings,
    });
  }

  // 5. Compute Program-Level Averages (Table 3.3.1 bottom line)
  const programAverages = {};
  const unmappedPOs = [];
  const lowCorrelationPOs = [];

  for (const t of TARGET_CODES) {
    const data = programPoTotals[t];
    if (data.count > 0) {
      const avg = Math.round((data.sum / data.count) * 100) / 100;
      programAverages[t] = avg;
      if (avg < 1.5) {
        lowCorrelationPOs.push({ target: t, average: avg });
      }
    } else {
      programAverages[t] = null;
      if (t.startsWith('PO')) {
        unmappedPOs.push(t);
      }
    }
  }

  const standard12POs = TARGET_CODES.filter(t => t.startsWith('PO'));
  const mapped12POsCount = standard12POs.length - unmappedPOs.length;
  const coveragePercentage = Math.round((mapped12POsCount / standard12POs.length) * 1000) / 10;

  return {
    program,
    courses: courseRows,
    programAverages,
    compliance: {
      totalCourses: courses.length,
      totalMappedCourses,
      coveragePercentage,
      unmappedPOs,
      lowCorrelationPOs,
    },
    targetCodes: TARGET_CODES,
  };
}

/**
 * Formats Table 3.3.1 into standard NBA SAR CSV text
 */
function generateTable331Csv(tableData) {
  const headers = ['Course Code', 'Course Name', 'Semester', ...TARGET_CODES];
  const lines = [headers.join(',')];

  for (const c of tableData.courses) {
    const row = [
      `"${c.code}"`,
      `"${c.title}"`,
      c.semester || '',
      ...TARGET_CODES.map(t => (c.mappings[t] !== null ? c.mappings[t] : ''))
    ];
    lines.push(row.join(','));
  }

  // Bottom Line: Program Average
  const avgRow = [
    '"Program Average"',
    '"Curriculum Correlation Profile"',
    '""',
    ...TARGET_CODES.map(t => (tableData.programAverages[t] !== null ? tableData.programAverages[t] : ''))
  ];
  lines.push(avgRow.join(','));

  return lines.join('\n');
}

module.exports = {
  computeProgramArticulationTable,
  generateTable331Csv,
  TARGET_CODES,
};

