/**
 * AccreditIQ — Reference Data Seeder
 * 
 * Seeds:
 * 1. Reference Tenant: TSSM's BSCOER Pune
 * 2. Pilot Departments: Electrical Engineering (EE) & Electronics & Telecommunication (ETC)
 * 3. Official GAPC V4.0 Criteria (C1 to C9) loaded from Framework Pack
 * 4. Active SAR Cycles for both departments
 * 5. Default Faculty & Coordinator Accounts with hashed passwords
 */

const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
const { hashPassword } = require('../services/authCrypto');
require('dotenv').config();
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });

const coreUrl = process.env.DATABASE_URL_CORE_DIRECT || process.env.DATABASE_URL_CORE;
const packPath = path.resolve(__dirname, '../packs/nba_gapc_v4_tier2_ug.json');
const packData = JSON.parse(fs.readFileSync(packPath, 'utf8'));

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    console.error('❌ SEED REFUSED: Demo/reference seed script cannot run in production (NODE_ENV=production).');
    process.exit(1);
  }
  console.log('\n🌱 Seeding Reference Data into aiq_core...\n');
  const client = new Client({ connectionString: coreUrl, ssl: { rejectUnauthorized: false } });

  try {
    await client.connect();

    // 1. Seed Tenant
    console.log("Seeding reference tenant: TSSM's BSCOER Pune...");
    const tenantRes = await client.query(`
      INSERT INTO tenants (name, code, established_year)
      VALUES ($1, $2, $3)
      ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
      RETURNING id, name;
    `, ["TSSM's Bhivarabai Sawant College of Engineering and Research, Pune", "BSCOER_PUNE", 2010]);
    const tenantId = tenantRes.rows[0].id;
    console.log(`✅ Tenant ID: ${tenantId}`);

    // 2. Seed Departments
    console.log('Seeding pilot departments: Electrical (EE) & E&TC (ETC)...');
    const depts = [
      { name: 'Electrical Engineering', code: 'EE' },
      { name: 'Electronics & Telecommunication Engineering', code: 'ETC' },
    ];
    const deptMap = {};

    for (const d of depts) {
      const deptRes = await client.query(`
        INSERT INTO departments (tenant_id, name, code)
        VALUES ($1, $2, $3)
        ON CONFLICT (tenant_id, code) DO UPDATE SET name = EXCLUDED.name
        RETURNING id, code;
      `, [tenantId, d.name, d.code]);
      deptMap[d.code] = deptRes.rows[0].id;
      console.log(`✅ Department ${d.code} ID: ${deptRes.rows[0].id}`);
    }

    // 3. Seed Criteria from Framework Pack
    console.log('Seeding C1 to C9 Criteria from Framework Pack...');
    for (const crit of packData.criteria) {
      await client.query(`
        INSERT INTO criteria (id, number, title, max_marks, cluster)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (id) DO UPDATE SET
          title = EXCLUDED.title,
          max_marks = EXCLUDED.max_marks,
          cluster = EXCLUDED.cluster;
      `, [crit.id, crit.number, crit.title, crit.max_marks, crit.cluster]);
      console.log(`✅ Criterion ${crit.id}: "${crit.title}" (${crit.max_marks} marks)`);
    }

    // 4. Seed Coordinator & Faculty Users
    console.log('Seeding initial institutional roles...');
    const defaultPasswordHash = hashPassword('AccreditIQ@2026');

    const users = [
      { name: 'NBA Director', email: 'director@bscoe.edu.in', role: 'Director', deptId: null },
      { name: 'Dr. G.A. Hinge', email: 'principal@bscoe.edu.in', role: 'Principal', deptId: null },
      { name: 'Prof. Hasarmuni', email: 'coordinator@bscoe.edu.in', role: 'Coordinator', deptId: null },
      { name: 'Prof. Kanade', email: 'hod.ee@bscoe.edu.in', role: 'HOD', deptId: deptMap.EE },
      { name: 'Prof. Shinde', email: 'hod.etc@bscoe.edu.in', role: 'HOD', deptId: deptMap.ETC },
    ];

    for (const u of users) {
      await client.query(`
        INSERT INTO users (tenant_id, department_id, name, email, password_hash, role)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (email) DO UPDATE SET
          name = EXCLUDED.name,
          role = EXCLUDED.role,
          department_id = EXCLUDED.department_id,
          password_hash = EXCLUDED.password_hash,
          failed_login_attempts = 0,
          locked_until = NULL;
      `, [tenantId, u.deptId, u.name, u.email, defaultPasswordHash, u.role]);
      console.log(`✅ User ${u.role}: ${u.name} (${u.email})`);
    }

    // 5. Seed Active SAR Cycles
    console.log('Seeding active SAR Cycles for 2025-2026...');
    for (const [code, deptId] of Object.entries(deptMap)) {
      const cycleRes = await client.query(`
        INSERT INTO sar_cycles (tenant_id, department_id, academic_year, status)
        VALUES ($1, $2, $3, $4)
        RETURNING id;
      `, [tenantId, deptId, '2025-2026', 'draft']);
      const cycleId = cycleRes.rows[0].id;
      console.log(`✅ Active SAR Cycle for ${code}: ${cycleId}`);

      // Seed skeleton responses for C1–C9
      for (const crit of packData.criteria) {
        await client.query(`
          INSERT INTO criterion_responses (sar_cycle_id, criterion_id, status, scored_marks, completion_pct)
          VALUES ($1, $2, 'not_started', 0, 0)
          ON CONFLICT (sar_cycle_id, criterion_id) DO NOTHING;
        `, [cycleId, crit.id]);
      }
    }

    console.log('\n🎉 ALL REFERENCE DATA SEEDED SUCCESSFULLY INTO aiq_core!\n');
  } catch (err) {
    console.error('Seeding error:', err.message);
    throw err;
  } finally {
    await client.end();
  }
}

seed().catch(e => {
  console.error('Seeding failed:', e.message);
  process.exit(1);
});
