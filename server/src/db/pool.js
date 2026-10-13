'use strict';
const { Pool } = require('pg');
const path = require('path');
require('dotenv').config();
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });

function createDomainPool(connectionString) {
  if (!connectionString) return null;
  const cleanUrl = connectionString.replace(/[?&]channel_binding=require/g, '');
  const p = new Pool({
    connectionString: cleanUrl,
    ssl: { rejectUnauthorized: false },
    max: 15,
    idleTimeoutMillis: 60000,
    connectionTimeoutMillis: 45000,
    keepAlive: true,
  });
  p.on('error', (err) => {
    console.error('Unexpected PG client error on domain pool:', err.message);
  });
  return p;
}

const corePool = createDomainPool(process.env.DATABASE_URL_CORE || process.env.DATABASE_URL);
const evidencePool = createDomainPool(process.env.DATABASE_URL_EVIDENCE);
const academicPool = createDomainPool(process.env.DATABASE_URL_ACADEMIC);
const aiPool = createDomainPool(process.env.DATABASE_URL_AI);
const opsPool = createDomainPool(process.env.DATABASE_URL_OPS);

const pools = {
  core: corePool,
  evidence: evidencePool,
  academic: academicPool,
  ai: aiPool,
  ops: opsPool,
};

// Default export is corePool for backward compatibility with existing `pool.query(...)`
const defaultPool = corePool || new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'accreditiq',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
});

defaultPool.pools = pools;
defaultPool.core = corePool;
defaultPool.evidence = evidencePool;
defaultPool.academic = academicPool;
defaultPool.ai = aiPool;
defaultPool.ops = opsPool;

module.exports = defaultPool;
