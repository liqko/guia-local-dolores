const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { test } = require('node:test');

const ref = process.env.GLD_WORKER_REF || 'origin/main';
const source = execFileSync('git', ['show', ref + ':worker/worker.txt'], { encoding: 'utf8', maxBuffer: 4_000_000 });
const start = source.indexOf('const text24=');
const end = source.indexOf('\n}', source.indexOf('async function getFarmCityV2(', start));
assert(start >= 0 && end > start);
const getFarmCity = Function(source.slice(start, end + 2) + '\nreturn getFarmCityV2;')();

function fixture() {
  let guide = {
    anunciantes: [{ nombre: 'Farmacia A', ciudad_id: 'DOL', sedes: [{
      sede_id: 'S1', nombre_sede: 'Centro', direccion: 'Calle nueva', telefono: '2222',
    }] }],
  };
  const cacheKey = 'farmacias:city:v2:DOL';
  let packet = { version: 2, ciudad_id: 'DOL', ciclos: [{
    ciclo_id: 'C1', fecha_inicio: '2026-12-01', participantes: [{ sede_id: 'S1' }],
    sedes: [{ sede_id: 'S1', nombre_sede: 'Centro anterior', direccion: 'Calle anterior', telefono: '1111' }],
  }] };
  const writes = [];
  const cache = {
    get: async key => key === cacheKey ? structuredClone(packet) : structuredClone(guide),
    put: async (key, next) => { assert.equal(key, cacheKey); writes.push(next); packet = structuredClone(next); },
  };
  return {
    writes,
    read: () => getFarmCity({ cache, cityId: 'DOL' }),
    changeContact() { guide.anunciantes[0].sedes[0].telefono = '3333'; },
  };
}

test('la reproyección de un nombre conserva fecha y participantes y la lectura caliente no vuelve a escribir', async () => {
  const h = fixture();
  const first = await h.read();
  assert.equal(first.ciclos[0].sedes[0].nombre_sede, 'Centro');
  assert.equal(first.ciclos[0].fecha_inicio, '2026-12-01');
  assert.deepEqual(first.ciclos[0].participantes, [{ sede_id: 'S1' }]);
  await h.read();
  assert.equal(h.writes.length, 1);
});

test('una edición de contacto sin cambio de nombre actualiza el turno conservando el ciclo', {
  todo: 'P4-0034-T01: corrección en el circuito de proyección del Worker',
}, async () => {
  const h = fixture();
  await h.read();
  h.changeContact();
  const after = await h.read();
  assert.equal(after.ciclos[0].sedes[0].telefono, '3333');
  assert.equal(after.ciclos[0].sedes[0].direccion, 'Calle nueva');
  assert.equal(after.ciclos[0].fecha_inicio, '2026-12-01');
  assert.deepEqual(after.ciclos[0].participantes, [{ sede_id: 'S1' }]);
});
