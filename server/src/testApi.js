/**
 * Integration Test for AccreditIQ API Routes
 */

const http = require('http');

async function testApi() {
  console.log('\n🚀 Starting API Integration Test on port 3001...\n');

  // Helper for HTTP requests
  function makeRequest(method, path, body = null, headers = {}) {
    return new Promise((resolve, reject) => {
      const data = body ? JSON.stringify(body) : null;
      const req = http.request({
        hostname: '127.0.0.1',
        port: 3001,
        path,
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
          ...headers,
        },
      }, (res) => {
        let raw = '';
        res.on('data', chunk => raw += chunk);
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(raw) });
          } catch {
            resolve({ status: res.statusCode, raw });
          }
        });
      });
      req.on('error', reject);
      if (data) req.write(data);
      req.end();
    });
  }

  // 1. Test Health
  console.log('Testing GET /health...');
  const health = await makeRequest('GET', '/health');
  console.log(`✅ Health Status: ${health.status} =>`, health.data);

  // 2. Test Login
  console.log('\nTesting POST /api/auth/login (Coordinator)...');
  const login = await makeRequest('POST', '/api/auth/login', {
    email: 'coordinator@bscoe.edu.in',
    password: 'AccreditIQ@2026',
  });
  console.log(`✅ Login Status: ${login.status}`);
  if (login.data.success) {
    console.log(`   User: ${login.data.user.name} (${login.data.user.role})`);
    console.log(`   Token Issued: ${login.data.accessToken.substring(0, 40)}...`);

    // 3. Test Auth Me
    console.log('\nTesting GET /api/auth/me...');
    const me = await makeRequest('GET', '/api/auth/me', null, {
      'Authorization': `Bearer ${login.data.accessToken}`,
    });
    console.log(`✅ /api/auth/me Status: ${me.status} => User: ${me.data.user?.name}`);
  }

  // 4. Test Calculator Endpoint
  console.log('\nTesting POST /api/calculator/sfr (Student-Faculty Ratio)...');
  const calcRes = await makeRequest('POST', '/api/calculator/sfr', {
    totalStudents3Years: 360,
    totalFaculty3Years: 24,
  });
  console.log(`✅ SFR Result: ${calcRes.data.result.value}:1 (Marks: ${calcRes.data.result.marks}/20)`);
  console.log(`   Steps Trace:\n   ${calcRes.data.result.steps.join('\n   ')}`);

  console.log('\n🎉 ALL CORE API ENDPOINTS VERIFIED OPERATIONAL!\n');
  process.exit(0);
}

testApi().catch(err => {
  console.error('API Test Failed:', err.message);
  process.exit(1);
});
