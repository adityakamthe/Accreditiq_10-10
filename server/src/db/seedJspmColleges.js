/**
 * AccreditIQ — Seed JSPM & TSSM Colleges and Core Departments
 * 
 * Colleges:
 * 1. TSSM's Bhivarabai Sawant College of Engineering and Research (BSCOER), Pune
 * 2. JSPM's Rajarshi Shahu College of Engineering (RSCOE), Tathawade
 * 3. JSPM's Jayawantrao Sawant College of Engineering (JSCOE), Hadapsar
 * 4. JSPM's Narhe Technical Campus (NTC), Narhe
 * 5. Bhivarabai Sawant Institute of Technology & Research (BSITR / BSIOTR), Wagholi
 * 6. Imperial College of Engineering and Research (ICOER), Wagholi
 * 7. Padmabhooshan Vasantdada Patil Institute of Technology (PVPIT), Bavdhan
 * 8. Bhagwant Institute of Technology (BIT), Barshi
 * 9. JSPM University Pune
 * 
 * Core Departments for every college:
 * - Computer Engineering
 * - Civil Engineering
 * - Electronics & Telecommunication Engineering
 * - Electrical Engineering
 * - Mechanical Engineering
 */

'use strict';

const path = require('path');
require('dotenv').config();
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
const pool = require('./pool');

const COLLEGES_DATA = [
  {
    name: "TSSM's Bhivarabai Sawant College of Engineering and Research, Pune Campus",
    code: "BSCOER_PUNE-COL",
    prefix: "BSCOER",
    existing: true,
  },
  {
    name: "JSPM's Rajarshi Shahu College of Engineering (RSCOE), Tathawade",
    code: "RSCOE_TATHAWADE",
    prefix: "RSCOE",
  },
  {
    name: "JSPM's Jayawantrao Sawant College of Engineering (JSCOE), Hadapsar",
    code: "JSCOE_HADAPSAR",
    prefix: "JSCOE",
  },
  {
    name: "JSPM's Narhe Technical Campus (NTC), Narhe",
    code: "NTC_NARHE",
    prefix: "NTC",
  },
  {
    name: "Bhivarabai Sawant Institute of Technology & Research (BSITR / BSIOTR), Wagholi",
    code: "BSITR_WAGHOLI",
    prefix: "BSITR",
  },
  {
    name: "Imperial College of Engineering and Research (ICOER), Wagholi",
    code: "ICOER_WAGHOLI",
    prefix: "ICOER",
  },
  {
    name: "Padmabhooshan Vasantdada Patil Institute of Technology (PVPIT), Bavdhan",
    code: "PVPIT_BAVDHAN",
    prefix: "PVPIT",
  },
  {
    name: "Bhagwant Institute of Technology (BIT), Barshi",
    code: "BIT_BARSHI",
    prefix: "BIT",
  },
  {
    name: "JSPM University Pune",
    code: "JSPM_UNIVERSITY",
    prefix: "JSPM_UNI",
  },
];

const CORE_DEPARTMENTS = [
  { name: 'Computer Engineering', subCode: 'COMP' },
  { name: 'Civil Engineering', subCode: 'CIVIL' },
  { name: 'Electronics & Telecommunication Engineering', subCode: 'ENTC' },
  { name: 'Electrical Engineering', subCode: 'EE' },
  { name: 'Mechanical Engineering', subCode: 'MECH' },
];

const CRITERIA = [
  { id: 'C1', maxMarks: 60, defaultPct: 75 },
  { id: 'C2', maxMarks: 120, defaultPct: 70 },
  { id: 'C3', maxMarks: 120, defaultPct: 68 },
  { id: 'C4', maxMarks: 150, defaultPct: 72 },
  { id: 'C5', maxMarks: 200, defaultPct: 74 },
  { id: 'C6', maxMarks: 80, defaultPct: 65 },
  { id: 'C7', maxMarks: 50, defaultPct: 60 },
  { id: 'C8', maxMarks: 50, defaultPct: 70 },
  { id: 'C9', maxMarks: 50, defaultPct: 65 },
];

async function seed() {
  console.log('\n🏛️  Seeding JSPM & TSSM Colleges and Core Departments into aiq_core...\n');

  const client = await pool.core.connect();

  try {
    await client.query('BEGIN');

    // 1. Fetch Tenant
    const tenantRes = await client.query('SELECT id, name, code FROM tenants LIMIT 1');
    if (!tenantRes.rows.length) {
      throw new Error('No tenant found in tenants table.');
    }
    const tenant = tenantRes.rows[0];
    const tenantId = tenant.id;
    console.log(`✅ Tenant: ${tenant.name} (${tenant.code})`);

    // 2. Fetch or update Group Node
    let groupRes = await client.query(
      "SELECT id FROM org_nodes WHERE tenant_id = $1 AND type = 'group' LIMIT 1",
      [tenantId]
    );
    let groupId;
    if (groupRes.rows.length) {
      groupId = groupRes.rows[0].id;
      await client.query(
        "UPDATE org_nodes SET name = $1, code = $2 WHERE id = $3",
        ["JSPM & TSSM Educational Trust / Group of Institutes, Pune", "JSPM_TSSM_GROUP", groupId]
      );
    } else {
      const ins = await client.query(
        "INSERT INTO org_nodes (tenant_id, type, name, code) VALUES ($1, 'group', $2, $3) RETURNING id",
        [tenantId, "JSPM & TSSM Educational Trust / Group of Institutes, Pune", "JSPM_TSSM_GROUP"]
      );
      groupId = ins.rows[0].id;
      await client.query(
        "INSERT INTO org_closure (ancestor_id, descendant_id, depth) VALUES ($1, $1, 0) ON CONFLICT DO NOTHING",
        [groupId]
      );
    }
    console.log(`✅ Root Group Node: ${groupId}`);

    // 3. Process each College
    for (const colData of COLLEGES_DATA) {
      console.log(`\n🏢 College: ${colData.name} (${colData.code})...`);

      // 3.1 Upsert College in org_nodes
      let colNodeRes = await client.query(
        "SELECT id FROM org_nodes WHERE tenant_id = $1 AND code = $2 AND type = 'college' LIMIT 1",
        [tenantId, colData.code]
      );
      let colNodeId;
      if (colNodeRes.rows.length) {
        colNodeId = colNodeRes.rows[0].id;
        await client.query(
          "UPDATE org_nodes SET name = $1, parent_id = $2 WHERE id = $3",
          [colData.name, groupId, colNodeId]
        );
      } else {
        const ins = await client.query(
          "INSERT INTO org_nodes (tenant_id, parent_id, type, name, code) VALUES ($1, $2, 'college', $3, $4) RETURNING id",
          [tenantId, groupId, colData.name, colData.code]
        );
        colNodeId = ins.rows[0].id;
      }

      // Closure for college node
      await client.query(`
        INSERT INTO org_closure (ancestor_id, descendant_id, depth) VALUES
          ($1, $1, 0),
          ($2, $1, 1)
        ON CONFLICT DO NOTHING
      `, [colNodeId, groupId]);

      // 3.2 Add Core Departments for this College
      for (const deptDef of CORE_DEPARTMENTS) {
        // Handle code for TSSM existing EE & ETC
        let deptCode;
        if (colData.existing) {
          if (deptDef.subCode === 'EE') deptCode = 'EE';
          else if (deptDef.subCode === 'ENTC') deptCode = 'ETC';
          else deptCode = deptDef.subCode; // COMP, CIVIL, MECH
        } else {
          deptCode = `${colData.prefix}_${deptDef.subCode}`;
        }

        // 3.2.1 Upsert into departments table
        const deptRes = await client.query(`
          INSERT INTO departments (tenant_id, name, code)
          VALUES ($1, $2, $3)
          ON CONFLICT (tenant_id, code) DO UPDATE SET name = EXCLUDED.name
          RETURNING id;
        `, [tenantId, deptDef.name, deptCode]);
        const deptId = deptRes.rows[0].id;

        // 3.2.2 Upsert into org_nodes table
        let deptNodeRes = await client.query(
          "SELECT id FROM org_nodes WHERE parent_id = $1 AND code = $2 AND type = 'department' LIMIT 1",
          [colNodeId, deptCode]
        );
        let deptNodeId;
        if (deptNodeRes.rows.length) {
          deptNodeId = deptNodeRes.rows[0].id;
          await client.query(
            "UPDATE org_nodes SET name = $1 WHERE id = $2",
            [deptDef.name, deptNodeId]
          );
        } else {
          const ins = await client.query(
            "INSERT INTO org_nodes (tenant_id, parent_id, type, name, code) VALUES ($1, $2, 'department', $3, $4) RETURNING id",
            [tenantId, colNodeId, deptDef.name, deptCode]
          );
          deptNodeId = ins.rows[0].id;
        }

        // Closure for department node
        await client.query(`
          INSERT INTO org_closure (ancestor_id, descendant_id, depth) VALUES
            ($1, $1, 0),
            ($2, $1, 1),
            ($3, $1, 2)
          ON CONFLICT DO NOTHING
        `, [deptNodeId, colNodeId, groupId]);

        // 3.2.3 Ensure Active SAR Cycle for this department
        let cycleRes = await client.query(`
          SELECT id FROM sar_cycles 
          WHERE department_id = $1 AND academic_year = '2024-25'
          LIMIT 1;
        `, [deptId]);
        let cycleId;
        if (cycleRes.rows.length) {
          cycleId = cycleRes.rows[0].id;
        } else {
          // Check for 2025-2026 or insert 2024-25
          const anyCycle = await client.query(
            "SELECT id FROM sar_cycles WHERE department_id = $1 LIMIT 1",
            [deptId]
          );
          if (anyCycle.rows.length) {
            cycleId = anyCycle.rows[0].id;
          } else {
            const ins = await client.query(`
              INSERT INTO sar_cycles (tenant_id, department_id, academic_year, status, submission_deadline)
              VALUES ($1, $2, '2024-25', 'draft', '2025-06-30')
              RETURNING id;
            `, [tenantId, deptId]);
            cycleId = ins.rows[0].id;
          }
        }

        // 3.2.4 Seed Criterion Responses (C1 - C9) with realistic baseline scores
        for (const crit of CRITERIA) {
          const scored = Math.round((crit.defaultPct / 100) * crit.maxMarks);
          await client.query(`
            INSERT INTO criterion_responses (sar_cycle_id, criterion_id, status, scored_marks, completion_pct)
            VALUES ($1, $2, 'in_progress', $3, $4)
            ON CONFLICT (sar_cycle_id, criterion_id) DO UPDATE SET
              completion_pct = CASE WHEN criterion_responses.completion_pct = 0 THEN EXCLUDED.completion_pct ELSE criterion_responses.completion_pct END,
              scored_marks = CASE WHEN criterion_responses.scored_marks = 0 THEN EXCLUDED.scored_marks ELSE criterion_responses.scored_marks END;
          `, [cycleId, crit.id, scored, crit.defaultPct]);
        }

        process.stdout.write(`  ├─ Dept: ${deptDef.name} (${deptCode})\n`);
      }
    }

    await client.query('COMMIT');
    console.log('\n🎉 ALL 9 COLLEGES AND CORE DEPARTMENTS SEEDED SUCCESSFULLY!\n');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Seeding error:', err);
    throw err;
  } finally {
    client.release();
  }
}

seed().then(() => {
  process.exit(0);
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
