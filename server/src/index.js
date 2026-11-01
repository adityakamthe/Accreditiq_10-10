const path    = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const express = require('express');
const cors    = require('cors');
const multer  = require('multer');
const fs      = require('fs');
const { validateEnv } = require('./services/envValidator');
try { validateEnv(); } catch (e) { console.warn(e.message); }

const app  = express();
const PORT = process.env.PORT || 3001;

// ── Uploads dir ───────────────────────────────────────────────
const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const upload = multer({
  dest: uploadsDir,
  limits: { fileSize: 50 * 1024 * 1024 },
});

// ── Middleware ────────────────────────────────────────────────
app.use(cors({ origin: '*', credentials: true }));
app.use(express.json({ limit: '50mb' }));
app.use((req, res, next) => {
  req.cookies = {};
  if (req.headers.cookie) {
    req.headers.cookie.split(';').forEach((part) => {
      const idx = part.indexOf('=');
      if (idx > -1) {
        const k = part.substring(0, idx).trim();
        const v = decodeURIComponent(part.substring(idx + 1).trim());
        req.cookies[k] = v;
      }
    });
  }
  next();
});

// ── Routes ────────────────────────────────────────────────────
app.use('/api/auth',        require('./routes/auth'));
app.use('/api/admin/users', require('./routes/adminUsers'));
app.use('/api/org',         require('./routes/org'));
app.use('/api/calculator',  require('./routes/calculator'));
app.use('/api/vault',      require('./routes/vault'));
app.use('/api/academic',   require('./routes/academic'));
app.use('/api/approvals',  require('./routes/approvals'));
app.use('/api/simulation', require('./routes/simulation'));
app.use('/api/claims',      require('./routes/claims'));
app.use('/api/events',      require('./routes/events'));
app.use('/dashboard',      require('./routes/dashboard'));
app.use('/api/dashboard',  require('./routes/dashboard'));
app.use('/api/exec',       require('./routes/exec'));
app.use('/api/connect',    require('./routes/connect').router);
app.use('/api/ml',         require('./routes/ml'));
app.use('/api/surveys',    require('./routes/surveys'));
app.use('/api/cqi',        require('./routes/cqi'));
app.use('/api/ai',         require('./routes/ai'));

const { chatHandler, uploadHandler, healthHandler, mapCOPOHandler } = require('./routes/ai');
const { exportPdfHandler } = require('./routes/pdf');
app.post('/api/chat',   chatHandler);
app.post('/api/upload', upload.array('files', 10), uploadHandler);
app.get('/api/health',  healthHandler);
app.post('/api/export-pdf', express.json({ limit: '50mb' }), exportPdfHandler);
app.post('/api/copo-map', mapCOPOHandler);

// ── Health checks ─────────────────────────────────────────────
app.get('/health/live', (req, res) => res.status(200).json({ status: 'live', timestamp: new Date().toISOString() }));

app.get('/health/ready', async (req, res) => {
  const pool = require('./db/pool');
  const checks = {
    core: false,
    academic: false,
    timestamp: new Date().toISOString(),
  };

  try {
    await pool.core.query('SELECT 1');
    checks.core = true;
  } catch (e) {
    checks.coreError = e.message;
  }

  try {
    await pool.academic.query('SELECT 1');
    checks.academic = true;
  } catch (e) {
    checks.academicError = e.message;
  }

  const isReady = checks.core && checks.academic;
  res.status(isReady ? 200 : 503).json({
    status: isReady ? 'ready' : 'degraded',
    checks,
  });
});

app.get('/health', (req, res) => res.json({
  status: 'ok',
  service: 'AccreditIQ Enterprise API',
  version: '2.0.0 (Master Plan v4.0)',
  neon: {
    core: !!process.env.DATABASE_URL_CORE,
    evidence: !!process.env.DATABASE_URL_EVIDENCE,
    academic: !!process.env.DATABASE_URL_ACADEMIC,
    ai: !!process.env.DATABASE_URL_AI,
    ops: !!process.env.DATABASE_URL_OPS,
  },
  ai_gateway: {
    mistral: !!(process.env.MISTRAL_KEY_M1 && process.env.MISTRAL_KEY_M2 && process.env.MISTRAL_KEY_M3),
    groq: !!(process.env.GROQ_KEY_G1 && process.env.GROQ_KEY_G2 && process.env.GROQ_KEY_G3),
  },
  evidence_vault: {
    provider: process.env.OBJECT_STORE_PROVIDER || 'local',
    bucket: process.env.OBJECT_STORE_BUCKET || 'accreditiq',
  },
}));

// ── Production SPA Static Fallback ─────────────────────────────
const distDir = path.join(__dirname, '../../dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/health') || req.path.startsWith('/dashboard')) {
      return next();
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// ── 404 ───────────────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ success: false, error: 'Route not found' }));

// ── Error handler ─────────────────────────────────────────────
app.use((err, req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, error: 'Internal server error' });
});

const http = require('http');
const server = http.createServer(app);
const { initWebSocketServer } = require('./realtime/wsServer');
initWebSocketServer(server);

server.listen(PORT, () => {
  console.log(`\n🚀 AccreditIQ API running at http://localhost:${PORT}`);
  console.log(`   Mistral AI:  ${process.env.MISTRAL_API_KEY ? '✅ Configured' : '❌ Missing MISTRAL_API_KEY'}`);
  console.log(`   Supabase:    ${process.env.SUPABASE_URL    ? '✅ Configured' : '❌ Missing SUPABASE_URL'}`);
  console.log(`   AI Chat:     POST http://localhost:${PORT}/api/chat`);
  console.log(`   File Upload: POST http://localhost:${PORT}/api/upload`);
  console.log(`   Health:      GET  http://localhost:${PORT}/api/health\n`);
});
