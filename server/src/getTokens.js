const pool = require('./db/pool');
const { signAccessJWT } = require('./services/authCrypto');

async function main() {
  const dir = (await pool.core.query("SELECT * FROM users WHERE role = 'director' LIMIT 1")).rows[0];
  const token = signAccessJWT({
    userId: dir.id,
    tenantId: dir.tenant_id,
    role: 'director',
    email: dir.email,
  }, 86400);

  const prin = (await pool.core.query("SELECT * FROM users WHERE role = 'principal' LIMIT 1")).rows[0];
  const prinToken = signAccessJWT({
    userId: prin.id,
    tenantId: prin.tenant_id,
    role: 'principal',
    email: prin.email,
  }, 86400);

  console.log(JSON.stringify({
    director: {
      token,
      user: {
        id: dir.id,
        name: dir.name,
        email: dir.email,
        role: 'Director',
        roleGroup: 'Super Admin',
        tenantId: dir.tenant_id,
        login_id: dir.login_id
      }
    },
    principal: {
      token: prinToken,
      user: {
        id: prin.id,
        name: prin.name,
        email: prin.email,
        role: 'Principal',
        roleGroup: 'Academic Admin',
        tenantId: prin.tenant_id,
        login_id: prin.login_id
      }
    }
  }, null, 2));
  process.exit(0);
}

main().catch(console.error);
