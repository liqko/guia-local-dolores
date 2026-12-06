const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHmac } = require('node:crypto');
const { test } = require('node:test');

const source = execFileSync('git', [
  'show', (process.env.GLD_WORKER_REF || 'origin/main') + ':worker/worker.txt',
], { encoding: 'utf8', maxBuffer: 4_000_000 });
function section(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert(a >= 0 && b > a);
  return source.slice(a, b);
}
const requestServices = section('var GLD_ACTIONS138 = (() => {', ' function identify(path,method)')
  + 'return {authenticate,readJson};})();';
const subscribers = section('async function verifySubscriberSession(', 'function relationPermissions(');
const administrators = section('async function verifyAdmin(', '// reconstruccion/worker/modules/territory.js');
const prepare = section('async function preparePublicationV77(', '// Revisiones delegadas.');

test('P4-0024-T01: los términos y el despacho comparten la validación, y otra petición vuelve a verificar revocación', async t => {
  const env = { secret: 'solo-fixture-local' };
  const counts = { accountState: 0, adminState: 0, term: 0, catalog: 0 };
  const changes = { subscriber: 0, admin: 0 };
  const hmac = (env, body) => createHmac('sha256', env.secret).update(body).digest('base64url');
  const decode = body => Buffer.from(body, 'base64url').toString('utf8');
  const text = value => String(value ?? '').trim();
  const issue = data => {
    const body = Buffer.from(JSON.stringify({ sid: 'ensayo', persistent: true, sv: 0, ...data })).toString('base64url');
    return body + '.' + hmac(env, body);
  };
  const runtime = Function('ports', `
    const {
      hmac, decode:b64decode, decode:b64decode2, text:text2, text:text27,
      subscriberSessionState, accessRecord201, currentTermsV81
    }=ports;
    const hmac2=hmac, GLD_BUSINESS143={trusted:()=>null};
    const objectBody227=req=>req.json(), adminCityIdsV71=rows=>rows||[];
    const PUBLICATION_TERMS_V77='ensayo';
    const publicationDbV77=db=>db;
    function publicationErrorV77(message,status){ throw Object.assign(Error(message),{status}); }
    ${requestServices}
    ${subscribers}
    ${administrators}
    ${prepare}
    return {prepare:preparePublicationV77, subscriber:verifySubscriberSession, admin:verifyAdmin};
  `)({
    hmac, decode, text,
    async subscriberSessionState() { counts.accountState++; return { version: changes.subscriber }; },
    async accessRecord201() { counts.adminState++; return { state: { version: changes.admin } }; },
    async currentTermsV81() { counts.term++; return { version: 'ensayo' }; },
  });
  const subscriber = issue({ typ: 'GLD_SUBSCRIBER' });
  const admin = issue({ rol: 'ADMIN_LOCAL', ciudades: ['DOL'] });
  const ctx = (path, method, token, body) => {
    const url = new URL(path, 'https://fixture.invalid');
    return {
      env, url, path, request: new Request(url, {
        method, headers: { Authorization: 'Bearer ' + token }, body: body && JSON.stringify(body),
      }),
      cache: { async get() { counts.catalog++; return { moderacion_18: [] }; } }, db: {},
    };
  };
  const terms = { aceptada: true, version: 'ensayo' };
  const anonymous = ctx('/promos', 'GET', '');
  await runtime.prepare(anonymous);
  assert.deepEqual(counts, { accountState: 0, adminState: 0, term: 0, catalog: 0 });

  for (const [path, action, collection] of [['/promos', 'createPromo', 'promos'], ['/events-new', 'createVipEvent', 'eventos']]) {
    const before = { ...counts };
    const publication = ctx(path, 'POST', subscriber, { action, declaracion_publicacion: terms });
    await runtime.prepare(publication);
    assert.deepEqual(publication.publication.collections, [collection]);
    assert.equal((await runtime.subscriber(env, publication.request)).ok, true);
    assert.equal((await runtime.admin(env, publication.request)).ok, false);
    assert.equal(counts.accountState - before.accountState, 1);
    assert.equal(counts.term - before.term, 1);
    assert.equal(counts.catalog - before.catalog, 1);
  }

  const dashboard = ctx('/superadmin/dashboard', 'GET', admin);
  const [first, second] = await Promise.all([runtime.admin(env, dashboard.request), runtime.admin(env, dashboard.request)]);
  assert.equal(counts.adminState, 1);
  assert.deepEqual(first.ciudades, ['DOL']);
  assert.deepEqual(second.ciudades, ['DOL']);
  assert.equal((await runtime.subscriber(env, dashboard.request)).ok, false);

  changes.subscriber++;
  changes.admin++;
  const revoked = ctx('/promos', 'POST', subscriber, { action: 'createPromo', declaracion_publicacion: terms });
  await assert.rejects(runtime.prepare(revoked), { status: 401 });
  assert.equal(revoked.publication, undefined);
  assert.equal((await runtime.admin(env, ctx('/superadmin/dashboard', 'GET', admin).request)).ok, false);
  assert.deepEqual(counts, { accountState: 3, adminState: 2, term: 2, catalog: 2 });
  t.diagnostic('dos preparaciones aceptadas y una denegada; dos peticiones administrativas: ' + JSON.stringify(counts));
});
