const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { isDeepStrictEqual } = require('node:util');
const reference = require('./worker231-consumo-referencia.json');

const log = readFileSync(process.argv[2], 'utf8');
const passed = Array.from(log.matchAll(/^ℹ pass (\d+)$/gm), match => Number(match[1]));
assert.deepEqual(passed, [3, 66, 4, 13, 89], 'Conteo por bloque de las pruebas obligatorias');
assert.doesNotMatch(log, /^ℹ (?:fail|cancelled|skipped|todo) [1-9]/m);

const observed = Array.from(log.matchAll(/^ℹ (\{.*\})$/gm), match => JSON.parse(match[1]));
assert.equal(observed.length, reference.length, 'Cantidad de registros de consumo');
for (const expected of reference) {
  const index = observed.findIndex(actual => isDeepStrictEqual(actual, expected));
  assert.notEqual(index, -1, 'Registro de consumo distinto: ' + JSON.stringify(expected));
  observed.splice(index, 1);
}
console.log('175 pruebas aprobadas y 10 registros de consumo idénticos a la referencia.');
