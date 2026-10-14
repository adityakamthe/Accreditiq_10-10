'use strict';
require('dotenv').config();
const pool = require('./pool');

async function seedAcademic() {
  if (process.env.NODE_ENV === 'production' || process.env.ALLOW_DEMO_SEED !== 'true') {
    console.error('❌ SEED REFUSED: Demo seed script requires ALLOW_DEMO_SEED=true and refuses NODE_ENV=production.');
    process.exit(1);
  }
  console.log('🌱 Seeding aiq_academic with institutional curricula & courses...');

  // 1. Get Tenant and Departments from aiq_core
  const targetCode = process.env.SEED_TENANT_CODE || 'AIET_CAMPUS';
  let tenantRes = await pool.core.query(`SELECT id FROM tenants WHERE code = $1 LIMIT 1;`, [targetCode]);
  if (!tenantRes.rows.length) {
    tenantRes = await pool.core.query(`SELECT id FROM tenants ORDER BY created_at ASC LIMIT 1;`);
  }
  if (!tenantRes.rows.length) {
    throw new Error('No tenant found in aiq_core. Run bootstrap or seedDomains.js first.');
  }
  const tenantId = tenantRes.rows[0].id;

  const deptsRes = await pool.core.query(`SELECT id, code, name FROM departments WHERE tenant_id = $1;`, [tenantId]);
  const depts = {};
  deptsRes.rows.forEach(d => { depts[d.code] = d.id; });

  console.log('Tenant:', tenantId);
  console.log('Departments:', depts);

  // 2. Insert Programs in aiq_academic
  const programData = [
    { code: 'BEE', deptCode: 'EE', name: 'B.E. Electrical Engineering' },
    { code: 'BETC', deptCode: 'ETC', name: 'B.E. Electronics & Telecommunication Engineering' },
  ];

  const progMap = {};
  for (const p of programData) {
    const deptId = depts[p.deptCode];
    if (!deptId) continue;
    const res = await pool.academic.query(`
      INSERT INTO programs (tenant_id, department_id, name, code)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT DO NOTHING
      RETURNING id, code;
    `, [tenantId, deptId, p.name, p.code]);

    if (res.rows.length) {
      progMap[p.code] = res.rows[0].id;
    } else {
      const existing = await pool.academic.query(`SELECT id FROM programs WHERE code = $1 LIMIT 1;`, [p.code]);
      progMap[p.code] = existing.rows[0].id;
    }
    console.log(`✅ Program ${p.code}: ${progMap[p.code]}`);
  }

  // 3. Insert Courses
  const coursesData = [
    // Electrical Engineering
    {
      progCode: 'BEE',
      code: 'EE301',
      title: 'Electrical Machines - II',
      semester: 5,
      year: '2025-2026',
      cos: [
        { num: 'CO1', stmt: 'Explain the working principle and operational characteristics of synchronous machines.', bloom: 'L2 (Understand)' },
        { num: 'CO2', stmt: 'Analyze voltage regulation of alternators by various direct and indirect test methods.', bloom: 'L4 (Analyze)' },
        { num: 'CO3', stmt: 'Evaluate the performance of three-phase synchronous motors under varying excitation and mechanical load.', bloom: 'L5 (Evaluate)' },
        { num: 'CO4', stmt: 'Investigate operational dynamics of special electrical machines including BLDC and stepper motors.', bloom: 'L4 (Analyze)' },
        { num: 'CO5', stmt: 'Examine safe laboratory testing protocols, insulation integrity, and protective grounding per IS standards.', bloom: 'L3 (Apply)' },
        { num: 'CO6', stmt: 'Demonstrate collaborative laboratory experimental validation and prepare formal engineering test reports.', bloom: 'L3 (Apply)' },
      ],
      baselineMatrix: {
        'CO1': { PO1: 3, PO2: 2, PO3: 1, PO4: 1, PO5: 0, PO6: 0, PO7: 0, PO8: 0, PO9: 0, PO10: 1, PO11: 0, PO12: 2 },
        'CO2': { PO1: 3, PO2: 3, PO3: 2, PO4: 2, PO5: 1, PO6: 0, PO7: 0, PO8: 0, PO9: 0, PO10: 1, PO11: 0, PO12: 2 },
        'CO3': { PO1: 3, PO2: 3, PO3: 2, PO4: 2, PO5: 1, PO6: 1, PO7: 1, PO8: 0, PO9: 1, PO10: 1, PO11: 0, PO12: 2 },
        'CO4': { PO1: 3, PO2: 2, PO3: 2, PO4: 2, PO5: 2, PO6: 0, PO7: 1, PO8: 0, PO9: 0, PO10: 1, PO11: 0, PO12: 2 },
        'CO5': { PO1: 2, PO2: 1, PO3: 1, PO4: 1, PO5: 1, PO6: 3, PO7: 2, PO8: 2, PO9: 2, PO10: 1, PO11: 1, PO12: 2 },
        'CO6': { PO1: 1, PO2: 1, PO3: 0, PO4: 2, PO5: 1, PO6: 1, PO7: 0, PO8: 2, PO9: 3, PO10: 3, PO11: 2, PO12: 3 },
      }
    },
    {
      progCode: 'BEE',
      code: 'EE302',
      title: 'Power Electronics & Drives',
      semester: 5,
      year: '2025-2026',
      cos: [
        { num: 'CO1', stmt: 'Illustrate operating principles of modern semiconductor switching devices (IGBT, MOSFET, SiC).', bloom: 'L2 (Understand)' },
        { num: 'CO2', stmt: 'Analyze performance metrics of controlled rectifiers and DC-DC converters under continuous/discontinuous modes.', bloom: 'L4 (Analyze)' },
        { num: 'CO3', stmt: 'Design PWM voltage source inverters for speed control of induction and PMSM drives.', bloom: 'L6 (Create)' },
        { num: 'CO4', stmt: 'Simulate switching transients and power quality harmonics using MATLAB/Simulink.', bloom: 'L4 (Analyze)' },
        { num: 'CO5', stmt: 'Assess thermal management and electromagnetic compatibility (EMC) regulations in industrial drives.', bloom: 'L3 (Apply)' },
        { num: 'CO6', stmt: 'Formulate hardware test benchmarks and document experimental drive efficiency curves.', bloom: 'L3 (Apply)' },
      ],
      baselineMatrix: {
        'CO1': { PO1: 3, PO2: 2, PO3: 1, PO4: 1, PO5: 1, PO6: 0, PO7: 0, PO8: 0, PO9: 0, PO10: 1, PO11: 0, PO12: 2 },
        'CO2': { PO1: 3, PO2: 3, PO3: 2, PO4: 2, PO5: 2, PO6: 0, PO7: 0, PO8: 0, PO9: 0, PO10: 1, PO11: 0, PO12: 2 },
        'CO3': { PO1: 3, PO2: 3, PO3: 3, PO4: 2, PO5: 2, PO6: 1, PO7: 1, PO8: 0, PO9: 1, PO10: 1, PO11: 1, PO12: 2 },
        'CO4': { PO1: 2, PO2: 2, PO3: 2, PO4: 3, PO5: 3, PO6: 0, PO7: 0, PO8: 0, PO9: 1, PO10: 1, PO11: 0, PO12: 2 },
        'CO5': { PO1: 2, PO2: 1, PO3: 2, PO4: 1, PO5: 2, PO6: 2, PO7: 3, PO8: 1, PO9: 1, PO10: 1, PO11: 1, PO12: 2 },
        'CO6': { PO1: 1, PO2: 1, PO3: 1, PO4: 2, PO5: 2, PO6: 1, PO7: 0, PO8: 2, PO9: 3, PO10: 3, PO11: 2, PO12: 3 },
      }
    },

    // Electronics & Telecommunication Engineering
    {
      progCode: 'BETC',
      code: 'ETC301',
      title: 'Digital Signal Processing',
      semester: 5,
      year: '2025-2026',
      cos: [
        { num: 'CO1', stmt: 'Compute Discrete Fourier Transform and FFT algorithms for discrete-time signals.', bloom: 'L3 (Apply)' },
        { num: 'CO2', stmt: 'Design and synthesize digital FIR and IIR filters meeting attenuation and passband specifications.', bloom: 'L6 (Create)' },
        { num: 'CO3', stmt: 'Analyze finite word length effects and quantisation noise in fixed-point DSP architectures.', bloom: 'L4 (Analyze)' },
        { num: 'CO4', stmt: 'Implement multirate digital signal processing systems including decimation and interpolation.', bloom: 'L4 (Analyze)' },
        { num: 'CO5', stmt: 'Evaluate real-time speech and biomedical signal filtering pipelines on embedded DSP hardware.', bloom: 'L5 (Evaluate)' },
        { num: 'CO6', stmt: 'Document DSP algorithm performance trade-offs and present comparative filter benchmarks.', bloom: 'L3 (Apply)' },
      ],
      baselineMatrix: {
        'CO1': { PO1: 3, PO2: 3, PO3: 1, PO4: 1, PO5: 2, PO6: 0, PO7: 0, PO8: 0, PO9: 0, PO10: 1, PO11: 0, PO12: 2 },
        'CO2': { PO1: 3, PO2: 3, PO3: 3, PO4: 2, PO5: 3, PO6: 0, PO7: 0, PO8: 0, PO9: 1, PO10: 1, PO11: 0, PO12: 2 },
        'CO3': { PO1: 3, PO2: 3, PO3: 2, PO4: 2, PO5: 2, PO6: 0, PO7: 0, PO8: 0, PO9: 0, PO10: 1, PO11: 0, PO12: 2 },
        'CO4': { PO1: 3, PO2: 2, PO3: 2, PO4: 3, PO5: 2, PO6: 0, PO7: 0, PO8: 0, PO9: 1, PO10: 1, PO11: 0, PO12: 2 },
        'CO5': { PO1: 2, PO2: 2, PO3: 2, PO4: 3, PO5: 3, PO6: 2, PO7: 1, PO8: 0, PO9: 2, PO10: 2, PO11: 1, PO12: 2 },
        'CO6': { PO1: 1, PO2: 1, PO3: 1, PO4: 2, PO5: 2, PO6: 0, PO7: 0, PO8: 2, PO9: 3, PO10: 3, PO11: 1, PO12: 3 },
      }
    },
    {
      progCode: 'BETC',
      code: 'ETC302',
      title: 'Microcontrollers & Embedded Systems',
      semester: 5,
      year: '2025-2026',
      cos: [
        { num: 'CO1', stmt: 'Explain ARM Cortex-M microcontroller architecture, register sets, and memory organization.', bloom: 'L2 (Understand)' },
        { num: 'CO2', stmt: 'Develop embedded C firmware for timers, interrupts, ADC, and UART serial communications.', bloom: 'L3 (Apply)' },
        { num: 'CO3', stmt: 'Design SPI/I2C sensor interfacing pipelines for IoT and telemetry applications.', bloom: 'L6 (Create)' },
        { num: 'CO4', stmt: 'Analyze RTOS task scheduling, semaphores, and inter-task synchronization dynamics.', bloom: 'L4 (Analyze)' },
        { num: 'CO5', stmt: 'Evaluate low-power sleep modes and energy harvesting constraints for battery-operated field devices.', bloom: 'L5 (Evaluate)' },
        { num: 'CO6', stmt: 'Collaborate on prototype embedded product sprints and deliver technical project documentation.', bloom: 'L3 (Apply)' },
      ],
      baselineMatrix: {
        'CO1': { PO1: 3, PO2: 2, PO3: 1, PO4: 1, PO5: 1, PO6: 0, PO7: 0, PO8: 0, PO9: 0, PO10: 1, PO11: 0, PO12: 2 },
        'CO2': { PO1: 3, PO2: 3, PO3: 3, PO4: 2, PO5: 3, PO6: 0, PO7: 0, PO8: 0, PO9: 1, PO10: 1, PO11: 0, PO12: 2 },
        'CO3': { PO1: 3, PO2: 3, PO3: 3, PO4: 3, PO5: 3, PO6: 1, PO7: 1, PO8: 0, PO9: 2, PO10: 2, PO11: 1, PO12: 3 },
        'CO4': { PO1: 3, PO2: 3, PO3: 2, PO4: 3, PO5: 2, PO6: 0, PO7: 0, PO8: 0, PO9: 1, PO10: 1, PO11: 0, PO12: 2 },
        'CO5': { PO1: 2, PO2: 2, PO3: 2, PO4: 2, PO5: 2, PO6: 1, PO7: 3, PO8: 0, PO9: 1, PO10: 1, PO11: 1, PO12: 2 },
        'CO6': { PO1: 1, PO2: 1, PO3: 2, PO4: 2, PO5: 2, PO6: 1, PO7: 0, PO8: 2, PO9: 3, PO10: 3, PO11: 2, PO12: 3 },
      }
    }
  ];

  for (const c of coursesData) {
    const progId = progMap[c.progCode];
    if (!progId) continue;

    // Insert or update course
    const courseRes = await pool.academic.query(`
      INSERT INTO courses (program_id, code, title, semester, academic_year)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (program_id, code, academic_year) DO UPDATE SET
        title = EXCLUDED.title,
        semester = EXCLUDED.semester
      RETURNING id;
    `, [progId, c.code, c.title, c.semester, c.year]);

    const courseId = courseRes.rows[0].id;
    console.log(`\n📚 Course ${c.code} (${c.title}): ${courseId}`);

    // Insert COs
    const coIdMap = {};
    for (const co of c.cos) {
      // Check if CO exists
      const existingCo = await pool.academic.query(`
        SELECT id FROM course_outcomes WHERE course_id = $1 AND co_number = $2;
      `, [courseId, co.num]);

      let coId;
      if (existingCo.rows.length) {
        coId = existingCo.rows[0].id;
        await pool.academic.query(`
          UPDATE course_outcomes SET statement = $1, bloom_level = $2 WHERE id = $3;
        `, [co.stmt, co.bloom, coId]);
      } else {
        const ins = await pool.academic.query(`
          INSERT INTO course_outcomes (course_id, co_number, statement, bloom_level)
          VALUES ($1, $2, $3, $4)
          RETURNING id;
        `, [courseId, co.num, co.stmt, co.bloom]);
        coId = ins.rows[0].id;
      }
      coIdMap[co.num] = coId;
    }

    // Insert Articulation Matrix entries
    for (const [coNum, poMap] of Object.entries(c.baselineMatrix)) {
      const coId = coIdMap[coNum];
      if (!coId) continue;

      for (const [poCode, level] of Object.entries(poMap)) {
        const justification = level > 0
          ? `Grounded mapping level ${level}: ${coNum} aligns with ${poCode} via course syllabus criteria and bloom learning taxonomy.`
          : 'No direct correlation demonstrated in primary syllabus units.';

        await pool.academic.query(`
          INSERT INTO articulation_matrix (course_id, co_id, target_code, mapping_level, justification, is_locked)
          VALUES ($1, $2, $3, $4, $5, false)
          ON CONFLICT (co_id, target_code) DO UPDATE SET
            mapping_level = EXCLUDED.mapping_level,
            justification = EXCLUDED.justification;
        `, [courseId, coId, poCode, level, justification]);
      }
    }
    console.log(`  └─ Seeded 6 COs and 72 matrix intersections.`);
  }

  console.log('\n🎉 aiq_academic SUCCESSFULLY SEEDED WITH COURSES & ARTICULATION MATRICES!\n');
}

seedAcademic()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Seed academic error:', err);
    process.exit(1);
  });
