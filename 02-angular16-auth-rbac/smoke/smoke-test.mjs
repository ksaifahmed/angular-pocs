// End-to-end smoke test against a RUNNING API (default http://localhost:5080).
// Usage: node smoke/smoke-test.mjs [baseUrl]
// Requires Node 18+ (global fetch). Waits for the access token to expire (Jwt:AccessTokenSeconds, 30 s in Development).

const base = process.argv[2] ?? 'http://localhost:5080';
let failures = 0;

function check(label, cond, extra = '') {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  -> ' + extra : ''}`);
  if (!cond) failures++;
}

async function post(path, body, token) {
  return fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
}

async function get(path, token, headers = {}) {
  return fetch(base + path, { headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers } });
}

function payload(jwt) {
  return JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString('utf8'));
}

const users = { alice: 'alice123', bob: 'bob123', carol: 'carol123' };
const sessions = {};

console.log(`Smoke test against ${base}\n`);

// 1. login
const bad = await post('/auth/login', { username: 'alice', password: 'wrong' });
check('login with wrong password -> 401', bad.status === 401, `${bad.status}`);

for (const [u, p] of Object.entries(users)) {
  const res = await post('/auth/login', { username: u, password: p });
  const body = await res.json();
  sessions[u] = body;
  const claims = payload(body.accessToken);
  check(`login ${u} -> 200`, res.status === 200, `role=${JSON.stringify(claims.role)} department=${claims.department} expiresIn=${body.expiresIn}s`);
}

// 2. anonymous/authenticated/role/policy endpoints per user
const pub = await get('/api/public/info');
check('GET /api/public/info anonymous -> 200', pub.status === 200);
const meAnon = await get('/api/me');
check('GET /api/me without token -> 401', meAnon.status === 401, `${meAnon.status}`);

const expectations = {
  '/api/admin/stats': { alice: 200, bob: 403, carol: 403 },
  '/api/manager/team': { alice: 200, bob: 200, carol: 403 },
  '/api/finance/reports': { alice: 403, bob: 200, carol: 403 },
};
for (const [path, exp] of Object.entries(expectations)) {
  for (const u of Object.keys(users)) {
    const r = await get(path, sessions[u].accessToken);
    check(`GET ${path} as ${u} -> ${exp[u]}`, r.status === exp[u], `${r.status}`);
  }
}

// 3. wait for expiry, then refresh
const exp = payload(sessions.carol.accessToken).exp * 1000;
const waitMs = Math.max(0, exp - Date.now()) + 1500;
console.log(`\n... waiting ${Math.round(waitMs / 1000)} s for carol's access token to expire ...`);
await new Promise(r => setTimeout(r, waitMs));

const expired = await get('/api/me', sessions.carol.accessToken);
check('GET /api/me with expired token -> 401', expired.status === 401, `${expired.status} www-authenticate=${expired.headers.get('www-authenticate')}`);

const oldRefresh = sessions.carol.refreshToken;
const ref = await post('/auth/refresh', { refreshToken: oldRefresh });
const refBody = await ref.json();
check('POST /auth/refresh -> 200 with rotated refresh token', ref.status === 200 && refBody.refreshToken !== oldRefresh);
const meAgain = await get('/api/me', refBody.accessToken);
check('GET /api/me with refreshed token -> 200', meAgain.status === 200, JSON.stringify(await meAgain.json()));

const reuse = await post('/auth/refresh', { refreshToken: oldRefresh });
check('reuse of rotated refresh token -> 401', reuse.status === 401, `${reuse.status}`);
const afterReuse = await post('/auth/refresh', { refreshToken: refBody.refreshToken });
check('newest token of the family revoked after reuse detection -> 401', afterReuse.status === 401, `${afterReuse.status}`);

// 4. download (fresh login for bob)
const bobLogin = await (await post('/auth/login', { username: 'bob', password: 'bob123' })).json();
const dl = await get('/files/report?format=csv', bobLogin.accessToken, { Origin: 'http://localhost:4202' });
const bytes = new Uint8Array(await dl.arrayBuffer());
check('GET /files/report -> 200', dl.status === 200,
  `content-type=${dl.headers.get('content-type')} bytes=${bytes.length}\n        content-disposition=${dl.headers.get('content-disposition')}\n        access-control-expose-headers=${dl.headers.get('access-control-expose-headers')}`);
check('Content-Disposition exposed via CORS', (dl.headers.get('access-control-expose-headers') ?? '').toLowerCase().includes('content-disposition'));

const broken = await get('/files/broken', bobLogin.accessToken);
const brokenBody = await broken.json();
check('GET /files/broken -> ProblemDetails', broken.headers.get('content-type')?.includes('application/problem+json') ?? false,
  `${broken.status} ${JSON.stringify(brokenBody)}`);

// 5. validation
const val = await post('/api/profile', { displayName: '', email: 'not-an-email', age: 12, website: 'ftp://x' }, bobLogin.accessToken);
const valBody = await val.json();
check('POST /api/profile invalid -> 400 ValidationProblemDetails', val.status === 400 && !!valBody.errors, JSON.stringify(valBody.errors));

console.log(`\n${failures === 0 ? 'ALL SMOKE CHECKS PASSED' : failures + ' SMOKE CHECK(S) FAILED'}`);
process.exit(failures === 0 ? 0 : 1);
