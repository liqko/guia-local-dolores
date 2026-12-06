import assert from 'node:assert/strict';
import test from 'node:test';
import {summarize} from './auditar-guia-publica.mjs';

function entry(url, headers = {}) {
  return {
    request: {url, method: 'GET'},
    response: {
      headers: Object.entries(headers).map(([name, value]) => ({name, value})),
      status: 200,
      bodySize: 10,
      _transferSize: 20,
    },
  };
}

function capture(...headers) {
  return {log: {entries: [
    entry('https://www.guialocal.ar/descubrir'),
    ...headers.map(values => entry('https://login.liqkoargentina.workers.dev/api?token=privado', values)),
  ]}};
}

test('correlaciona por ID de Worker o CF-Ray y omite datos privados del HAR y del registro', () => {
  const result = summarize(capture(
    {'X-GLD-Request-ID': 'request-1', 'CF-Ray': 'ABC-EZE'},
    {'x-gld-request-id': 'request-1', 'cf-ray': 'repetido-EZE'},
    {'cf-ray': 'XYZ-EZE'},
  ), [
    {request_id: 'request-1', cf_ray: 'abc-eze', body: 'privado'},
    {request_id: 'request-1', cf_ray: 'otro-eze'},
    {cf_ray: 'xyz-eze'},
  ]);
  assert.deepEqual(result.correlacionProveedor, {correlacionada: 2});
  assert.equal(result.cloudflare.solicitudesObservadas, 2);
  assert.deepEqual(result.cloudflare.solicitudes.map(row => row.ruta), ['/api', '/api']);
  assert.doesNotMatch(JSON.stringify(result), /privado/);
});

test('distingue ambigüedad, conflicto, ausencia y falta de coincidencia', () => {
  const result = summarize(capture(
    {'x-gld-request-id': 'repetido'},
    {'x-gld-request-id': 'id-a', 'cf-ray': 'ray-b'},
    {'x-gld-request-id': 'id-b', 'cf-ray': 'ray-desconocido'},
    {'x-gld-request-id': 'desconocido'},
    {},
  ), [
    {request_id: 'repetido'},
    {request_id: 'repetido'},
    {request_id: 'id-a', cf_ray: 'ray-a'},
    {request_id: 'id-b', cf_ray: 'ray-b'},
  ]);
  assert.deepEqual(result.correlacionProveedor, {
    ambigua: 1, conflicto: 2, sin_coincidencia: 1, sin_identificador: 1,
  });
});

test('separa los coordinadores y conserva la falta de medición individual', () => {
  const cloudflare = {
    public_store: {calls: 2},
    admin_store: {calls: 0},
    auth_store: {calls: 1},
    action_store: {calls: 3},
  };
  const result = summarize(capture({'x-gld-consumption': encodeURIComponent(JSON.stringify({cloudflare}))}));
  const operations = result.cloudflare.operaciones;
  assert.deepEqual(operations.doPublicos, {observado: 2, sinMedir: 0});
  assert.deepEqual(operations.doAdmin, {observado: 0, sinMedir: 0});
  assert.deepEqual(operations.doAutorizacion, {observado: 1, sinMedir: 0});
  assert.deepEqual(operations.doAcciones, {observado: 3, sinMedir: 0});
  assert.deepEqual(operations.doDetalleGH, {observado: 0, sinMedir: 1});
  assert.equal(result.correlacionProveedor, undefined);
});
