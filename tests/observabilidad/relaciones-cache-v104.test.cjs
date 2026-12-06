const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { test } = require('node:test');

const source = execFileSync('git', [
  'show', (process.env.GLD_WORKER_REF || 'origin/main') + ':worker/worker.txt',
], { encoding: 'utf8', maxBuffer: 4_000_000 });
const start = source.indexOf('const advertiserRelationKey104=');
const end = source.indexOf('async function relationOwners(', start);
assert(start >= 0 && end > start);

test('P4-0025: medir lecturas frías y calientes de relaciones, preservando la baja', async t => {
  const counts = { base: 0, firestore: 0, write: 0, list: 0, delta: 0 };
  let packet;
  const changes = new Map([['delta:anterior', { id: 'anterior', deleted: true }]]);
  const kv = {
    async list() { counts.list++; return { keys: [...changes.keys()].map(name => ({ name })), list_complete: true }; },
    async get(name) { counts.delta++; return JSON.stringify(changes.get(name)); },
  };
  const read = async () => { counts.base++; return { packet, rev: 'initial' }; };
  const save = async (_key, data) => { counts.write++; packet = { data }; };
  const db = { async queryEqual() { counts.firestore++; return [{ id: 'anterior' }, { id: 'vigente' }]; } };
  const lookup = Function('kv', 'read', 'save', 'db', 'remember', 'text',
    source.slice(start, end) + '\nreturn cachedAdvertiserRelations104;'
  )(kv, read, save, db, (_kind, value) => value, String);
  assert.deepEqual(await lookup('comercio'), [{ id: 'vigente' }]);
  t.diagnostic('frío: ' + JSON.stringify(counts));
  for (const key of Object.keys(counts)) counts[key] = 0;
  assert.deepEqual(await lookup('comercio'), [{ id: 'vigente' }]);
  assert.deepEqual(await lookup('comercio'), [{ id: 'vigente' }]);
  t.diagnostic('dos lecturas calientes: ' + JSON.stringify(counts));
  assert.equal(counts.firestore, 0);
  assert.equal(counts.write, 0);

  // Tras el arreglo, un cambio de revisión debe seguir retirando el vínculo.
  changes.set('delta:vigente', { id: 'vigente', deleted: true });
  assert.deepEqual(await lookup('comercio'), []);
});
