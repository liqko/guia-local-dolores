const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');

const source = execFileSync('git', [
  'show', (process.env.GLD_WORKER_REF || 'origin/main') + ':worker/worker.txt',
], { encoding: 'utf8', maxBuffer: 4_000_000 });
const a = source.indexOf('var PUBLIC_KEY = "territorio:public:v1"');
const b = source.indexOf('async function saveCountry(', a);
assert(a >= 0 && b > a);
const html = readFileSync(join(__dirname, '../../plataforma/administracion.html'), 'utf8');
const from = html.indexOf('let GH_TERRITORY_PENDING195=null;');
const to = html.indexOf('function ghDetalleEvento(', from);
assert(from >= 0 && to > from);

test('P4-0021/T01 y P4-0023/T01: cierre de contadores de lectura fría, caliente y refresco de GH', async t => {
  const observations = [];
  const counts = { http: 0, auth: 0, adminKV: 0, publicKV: 0, bodyBytes: 0 };
  let admin = { ciudades: [{ ciudad_id: 'DOL' }, { ciudad_id: 'DRAFT', activa: false }] };
  const publicCatalog = { ciudades: [{ ciudad_id: 'DOL' }] };
  const cache = {
    async get(key) {
      if (key === 'territorio:admin:v1') { counts.adminKV++; return admin; }
      if (key === 'territorio:public:v1') { counts.publicKV++; return publicCatalog; }
      throw Error('Clave no prevista: ' + key);
    },
  };
  const json = (data, status = 200) => Response.json(data, { status });
  const routes = Function('verifyAdmin', 'json', 'publicJson',
    source.slice(a, b) + '\nreturn {territoryAdmin,territoryPublic};'
  )(async (_env, req) => {
    counts.auth++;
    return { ok: req.headers.get('authorization') === 'Bearer ensayo' };
  }, json, json);
  const client = Function('fetch', `
    let GH_DAILY_ENTRY195=null,TOKEN='ensayo',current;
    const TERRITORY_API_ORIGIN='https://fixture.invalid';
    function ghTerritoryApply195(j){current=j;}
    ${html.slice(from,to)}
    return {open:ghCargarCiudades, current:()=>current};
  `)(async (url, options) => {
    counts.http++;
    const res = await routes.territoryAdmin({ cache, request: new Request(url, options) });
    counts.bodyBytes += Buffer.byteLength(await res.clone().text());
    return res;
  });
  const measure = (phase, expected) => {
    assert.deepEqual([counts.http, counts.auth, counts.adminKV, counts.publicKV], expected);
    observations.push({ phase, ...counts });
    for (const key of Object.keys(counts)) counts[key] = 0;
  };
  await Promise.all([client.open(), client.open()]);
  assert.equal(client.current().ciudades.at(-1).ciudad_id, 'DRAFT');
  measure('GH frío: dos consumidores simultáneos', [1, 1, 1, 0]);

  await client.open();
  measure('GH caliente', [0, 0, 0, 0]);

  admin = { ciudades: [...admin.ciudades, { ciudad_id: 'NUEVA' }] };
  await client.open();
  assert.equal(client.current().ciudades.length, 2);
  await Promise.all([client.open(true), client.open(true)]);
  assert.equal(client.current().ciudades.at(-1).ciudad_id, 'NUEVA');
  measure('GH cambio y refresco explícito', [1, 1, 1, 0]);

  const publicResponse = await routes.territoryPublic({ cache });
  assert.deepEqual((await publicResponse.json()).ciudades, [{ ciudad_id: 'DOL' }]);
  measure('proyección pública separada', [0, 0, 0, 1]);
  const rejected = await routes.territoryAdmin({ cache, request: new Request('https://fixture.invalid') });
  assert.equal(rejected.status, 401);
  measure('consulta administrativa denegada', [0, 1, 0, 0]);
  for (const record of observations) t.diagnostic(JSON.stringify(record));
});
