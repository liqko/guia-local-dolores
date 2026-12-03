const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { isDeepStrictEqual } = require('node:util');
const reference = require('./worker231-consumo-referencia.json');

const log = readFileSync(process.argv[2], 'utf8');
const passed = Array.from(log.matchAll(/^ℹ pass (\d+)$/gm), match => Number(match[1]));
const minimum = [3, 66, 4, 13, 89];
assert.equal(passed.length, minimum.length, 'Todos los bloques obligatorios deben ejecutarse');
for (const [index, count] of passed.entries()) {
  assert.ok(count >= minimum[index], `Cobertura insuficiente en bloque ${index + 1}: ${count}/${minimum[index]}`);
}
assert.doesNotMatch(log, /^ℹ (?:fail|cancelled|skipped|todo) [1-9]/m);

const observed = Array.from(log.matchAll(/^ℹ (\{.*\})$/gm), match => JSON.parse(match[1]));
assert.equal(observed.length, reference.length, 'Cantidad de registros de consumo');
for (const expected of reference) {
  const index = observed.findIndex(actual => isDeepStrictEqual(actual, expected));
  assert.notEqual(index, -1, 'Registro de consumo distinto: ' + JSON.stringify(expected));
  observed.splice(index, 1);
}
console.log(`${passed.reduce((a,b)=>a+b,0)} pruebas aprobadas y ${reference.length} registros de consumo idénticos a la referencia.`);
