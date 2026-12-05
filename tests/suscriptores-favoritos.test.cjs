const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');

const html = readFileSync(require('node:path').join(__dirname, '../plataforma/suscriptores.html'), 'utf8');
const start = html.indexOf('async function apiFavorito(');
const end = html.indexOf('function saveSession(', start);
assert(start >= 0 && end > start);
const escapeStart = html.indexOf('function escapeHtml_(');
const escapeEnd = html.indexOf('\n', escapeStart);

function fixture(localStorage) {
  const nodes = new Map();
  const calls = [];
  const button = { dataset: { removeFav: 'ANUNCIANTE', ref: 'A' } };
  function el(id) {
    if (!nodes.has(id)) nodes.set(id, { innerHTML: '', classList: { toggle() {} } });
    return nodes.get(id);
  }
  const fetch = (url, options) => new Promise(resolve => calls.push({
    cache: options.cache, method: options.method || 'GET', authorization: options.headers.Authorization, resolve,
  }));
  const client = Function('fetch', 'el', 'document', 'localStorage', `
    let sesionSuscriptor={suscriptor_id:'primera'}, token='uno';
    const SUSCRIPTORES_URL='https://fixture.invalid/suscriptores';
    const subscriberToken=()=>token;
    const authHeaders=(extra={})=>({...extra,Authorization:'Bearer '+token});
    const cityNameById=String;
    ${html.slice(escapeStart, escapeEnd)}
    ${html.slice(start, end)}
    return {
      render:renderMiGuia,
      setSession(id,newToken){sesionSuscriptor={suscriptor_id:id};token=newToken;}
    };
  `)(fetch, el, { querySelectorAll: selector => selector === '[data-remove-fav]' ? [button] : [] }, localStorage);
  return { client, calls, button, places: () => el('mi-guia-lugares-favoritos').innerHTML };
}

const favorite = { tipo: 'ANUNCIANTE', referencia_id: 'A', nombre_ref: 'Lugar A' };
const response = (favoritos, ok = true) => ({ ok, json: async () => ({ success: ok, favoritos }) });

test('Mi Guía vuelve a leer después de una baja confirmada e ignora la lectura anterior', async () => {
  const { client, calls, button, places } = fixture();
  const first = client.render();
  calls[0].resolve(response([favorite]));
  await first;

  const removal = button.onclick();
  await button.onclick();
  const stale = client.render();
  calls[1].resolve(response([]));
  await new Promise(setImmediate);
  assert.deepEqual(calls.map(call => call.method), ['GET', 'POST', 'GET', 'GET']);
  assert(calls.filter(call => call.method === 'GET').every(call => call.cache === 'no-store'));
  calls[3].resolve(response([]));
  await removal;
  calls[2].resolve(response([favorite]));
  await stale;
  assert.match(places(), /Todavía no agregaste lugares/);
});

test('el fallo de una consulta anterior y el clic viejo quedan en su sesión', async () => {
  const { client, calls, button, places } = fixture();
  const initial = client.render();
  calls[0].resolve(response([favorite]));
  await initial;
  const oldClick = button.onclick;
  const old = client.render();
  client.setSession('segunda', 'dos');
  const fresh = client.render();
  calls[2].resolve(response([{ ...favorite, nombre_ref: '<otro lugar>' }]));
  await fresh;
  calls[1].resolve(response([], false));
  await old;
  await oldClick();
  assert.equal(calls.length, 3);
  assert.deepEqual(calls.map(call => call.authorization), ['Bearer uno', 'Bearer uno', 'Bearer dos']);
  assert.match(places(), /&lt;otro lugar&gt;/);
});

test('la confirmación tardía de una baja no inicia una consulta para otra sesión', async () => {
  const { client, calls, button, places } = fixture();
  const first = client.render();
  calls[0].resolve(response([favorite]));
  await first;
  const removal = button.onclick();
  client.setSession('segunda', 'dos');
  const fresh = client.render();
  calls[2].resolve(response([{ ...favorite, nombre_ref: 'Lugar B' }]));
  await fresh;
  calls[1].resolve(response([]));
  await removal;
  assert.deepEqual(calls.map(call => call.method), ['GET', 'POST', 'GET']);
  assert.match(places(), /Lugar B/);
});

test('Guía reutiliza una lectura en curso y la baja de Mi Guía actualiza el corazón sin GET adicional', async () => {
  const key = 'gld_favoritos_anunciantes_v2:primera';
  const values = new Map([[key, JSON.stringify({ ids: ['A'] })]]);
  const storage = { getItem: k => values.get(k), setItem: (k, v) => values.set(k, v) };
  const account = fixture(storage);
  const guide = readFileSync(require('node:path').join(__dirname, '../plataforma/anunciantes.html'), 'utf8');
  const start = guide.indexOf('let gldFavoritosAnunciantes=new Set();');
  const end = guide.indexOf('const CITY_CONTEXT_KEY=', start);
  assert(start >= 0 && end > start);
  const heart = { dataset: { anuncianteId: 'A' }, classList: { toggle() {} } };
  const calls = [];
  const client = Function('localStorage', 'fetch', 'document', `
    const gldGetSubscriberSession=()=>({suscriptor_id:'primera'});
    const gldGetSubscriberToken=()=>'uno';
    const GLD_SUSCRIPTORES_API='https://fixture.invalid/suscriptores';
    ${guide.slice(start, end)}
    return {load:gldCargarFavoritosAnunciantes,storageEvent:gldAplicarBajaCompartida};
  `)(storage, (_url, options) => new Promise(resolve => calls.push({ options, resolve })), {
    querySelectorAll: () => [heart],
    getElementById: () => null,
  });
  const first = account.client.render();
  account.calls[0].resolve(response([favorite]));
  await first;
  const pending = client.load();
  const sameRead = client.load();
  assert.equal(heart.textContent, '♥');

  const removal = account.button.onclick();
  account.calls[1].resolve(response([]));
  await new Promise(setImmediate);
  client.storageEvent({ key });
  assert.equal(heart.textContent, '♡');
  calls[0].resolve(response([favorite]));
  account.calls[2].resolve(response([]));
  await Promise.all([pending, sameRead, removal]);
  assert.equal(heart.textContent, '♡');
  assert.deepEqual(JSON.parse(storage.getItem(key)).ids, []);
  assert.deepEqual(calls.map(call => call.options.method), ['GET']);
  assert.deepEqual(account.calls.map(call => call.method), ['GET', 'POST', 'GET']);
});
