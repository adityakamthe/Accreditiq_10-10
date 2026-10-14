/**
 * AccreditIQ — Universal CLI Tenant Bootstrapper (UP-2)
 * 
 * Usage:
 *   node scripts/bootstrap-tenant.cjs \
 *     --name "Apex Institute of Engineering" \
 *     --code "AIET" \
 *     --tier tier2_ug \
 *     --admin-email "admin@aiet.edu" \
 *     --admin-password "Admin@2026#" \
 *     --cycle-year "2025-2026"
 */

'use strict';

const path = require('path');
const fs = require('fs');
const { Client } = require('pg');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const { hashPassword } = require('../server/src/services/authCrypto');

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    name: 'Autonomous Institute of Engineering & Technology',
    code: 'AIET_CAMPUS',
    tier: 'tier2_ug',
    cycleYear: '2025-2026',
    adminEmail: 'admin@aiet.edu',
    adminPassword: 'Admin@Secure2026#',
    adminName: 'Platform Administrator',
    departments: 'CSE:Computer Science & Engineering,ETC:Electronics & Telecommunication',
  };

  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    const val = args[i + 1];
    if (key === '--name' && val) { options.name = val; i++; }
    else if (key === '--code' && val) { options.code = val.toUpperCase(); i++; }
    else if (key === '--tier' && val) { options.tier = val; i++; }
    else if (key === '--cycle-year' && val) { options.cycleYear = val; i++; }
    else if (key === '--admin-email' && val) { options.adminEmail = val; i++; }
    else if (key === '--admin-password' && val) { options.adminPassword = val; i++; }
    else if (key === '--admin-name' && val) { options.adminName = val; i++; }
    else if (key === '--departments' && val) { options.departments = val; i++; }
  }

  return options;
}

async function bootstrap() {
  const opts = parseArgs();
  console.log('\n======================================================');
  console.log('🏛️  AccreditIQ — Universal Institution Bootstrapper');
  console.log('======================================================');
  console.log(`  Institute Name:  ${opts.name}`);
  console.log(`  Short Code:      ${opts.code}`);
  console.log(`  Framework Tier:  ${opts.tier}`);
  console.log(`  Academic Year:   ${opts.cycleYear}`);
  console.log(`  Admin Email:     ${opts.adminEmail}`);
  console.log('------------------------------------------------------\n');

  const coreUrl = process.env.DATABASE_URL_CORE_DIRECT || process.env.DATABASE_URL_CORE;
  if (!coreUrl) {
    console.error('❌ Missing DATABASE_URL_CORE in environment.');
    process.exit(1);
  }

  const client = new Client({ connectionString: coreUrl, ssl: { rejectUnauthorized: false } });

  try {
    await client.connect();
    await client.query('BEGIN');

    // 1. Insert Tenant
    const tenantRes = await client.query(`
      INSERT INTO tenants (name, code, established_year)
      VALUES ($1, $2, $3)
      ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
      RETURNING id, name, code;
    `, [opts.name.trim(), opts.code.trim().toUpperCase(), new Date().getFullYear()]);
    const tenantId = tenantRes.rows[0].id;
    console.log(`✅ Tenant Created: ${tenantRes.rows[0].name} (ID: ${tenantId})`);

    // 2. Group Org Node
    const groupRes = await client.query(`
      INSERT INTO org_nodes (tenant_id, type, name, code, parent_id, branding)
      VALUES ($1, 'group', $2, $3, NULL, $4)
      ON CONFLICT DO NOTHING
      RETURNING id;
    `, [tenantId, opts.name.trim(), opts.code.trim(), JSON.stringify({
      tier: opts.tier,
      primaryAcademicYear: opts.cycleYear,
      targetAttainmentThreshold: 60,
    })]);
    const groupId = groupRes.rows[0]?.id;
    console.log(`✅ Root Org Node Initialized (Group: ${groupId || 'configured'})`);

    // 3. Load & Seed Criteria from Pack
    const packPath = path.resolve(__dirname, '../server/src/packs/nba_gapc_v4_tier2_ug.json');
    if (fs.existsSync(packPath)) {
      const packData = JSON.parse(fs.readFileSync(packPath, 'utf8'));
      if (Array.isArray(packData.criteria)) {
        for (const crit of packData.criteria) {
          await client.query(`
            INSERT INTO criteria (id, number, title, max_marks, cluster)
            VALUES ($1, $2, $3, $4, $5)
            ON CONFLICT (id) DO UPDATE SET
              title = EXCLUDED.title,
              max_marks = EXCLUDED.max_marks,
              cluster = EXCLUDED.cluster;
          `, [crit.id, crit.number, crit.title, crit.max_marks, crit.cluster]);
        }
        console.log(`✅ Standard GAPC Criteria Loaded (${packData.criteria.length} criteria)`);
      }
    }

    // 4. Seed Departments & Active SAR Cycles
    const deptPairs = opts.departments.split(',').map(s => {
      const [dCode, dName] = s.split(':');
      return { code: (dCode || '').trim().toUpperCase(), name: (dName || dCode || '').trim() };
    }).filter(d => d.code);

    for (const d of deptPairs) {
      const deptRes = await client.query(`
        INSERT INTO departments (tenant_id, name, code)
        VALUES ($1, $2, $3)
        ON CONFLICT (tenant_id, code) DO UPDATE SET name = EXCLUDED.name
        RETURNING id, code;
      `, [tenantId, d.name, d.code]);
      const deptId = deptRes.rows[0].id;

      await client.query(`
        INSERT INTO org_nodes (tenant_id, type, name, code, parent_id)
        VALUES ($1, 'department', $2, $3, $4)
        ON CONFLICT DO NOTHING;
      `, [tenantId, d.name, d.code, groupId || null]);

      const cycleRes = await client.query(`
        INSERT INTO sar_cycles (tenant_id, department_id, academic_year, status)
        VALUES ($1, $2, $3, 'draft')
        RETURNING id;
      `, [tenantId, deptId, opts.cycleYear]);
      const cycleId = cycleRes.rows[0].id;

      for (let c = 1; c <= 9; c++) {
        await client.query(`
          INSERT INTO criterion_responses (sar_cycle_id, criterion_id, status, scored_marks, completion_pct)
          VALUES ($1, $2, 'not_started', 0, 0)
          ON CONFLICT (sar_cycle_id, criterion_id) DO NOTHING;
        `, [cycleId, `C${c}`]);
      }
      console.log(`✅ Department Initialized: ${d.code} — Active SAR Cycle: ${cycleId}`);
    }

    // 5. Superadmin Account
    const loginId = opts.adminEmail.split('@')[0] || 'admin';
    const pwdHash = hashPassword(opts.adminPassword);
    const userRes = await client.query(`
      INSERT INTO users (tenant_id, login_id, name, email, password_hash, role, status, must_change_password)
      VALUES ($1, $2, $3, $4, $5, 'platform_admin', 'active', false)
      ON CONFLICT (email) DO UPDATE SET
        name = EXCLUDED.name,
        password_hash = EXCLUDED.password_hash,
        role = 'platform_admin',
        status = 'active'
      RETURNING id, name, email;
    `, [tenantId, loginId, opts.adminName.trim(), opts.adminEmail.trim().toLowerCase(), pwdHash]);
    const admin = userRes.rows[0];
    console.log(`✅ Superadmin User Provisioned: ${admin.email} (ID: ${admin.id})`);

    await client.query('COMMIT');

    console.log('\n======================================================');
    console.log('🎉 INSTITUTION READY FOR ACCREDITATION AUDIT!');
    console.log('======================================================');
    console.log(`  Tenant ID:        ${tenantId}`);
    console.log(`  Login URL:        http://localhost:5173/login`);
    console.log(`  Administrator:    ${admin.email}`);
    console.log(`  Password:         ${opts.adminPassword}`);
    console.log('======================================================\n');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('\n❌ Bootstrap failed:', err.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

bootstrap();
