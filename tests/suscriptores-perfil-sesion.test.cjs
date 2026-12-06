const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');

const html = readFileSync(require('node:path').join(__dirname, '../plataforma/suscriptores.html'), 'utf8');
function block(from, to) {
  const start = html.indexOf(from);
  const end = html.indexOf(to, start);
  assert(start >= 0 && end > start);
  return html.slice(start, end);
}

function fixture() {
  const nodes = new Map(), requests = [], messages = [], saved = [];
  function el(id) {
    if (!nodes.has(id)) nodes.set(id, { value: '', open: true, addEventListener(event, handler) { this[event] = handler; } });
    return nodes.get(id);
  }
  const client = Function('el', 'fetch', 'messages', 'saved', `
    let sesionSuscriptor={suscriptor_id:'A',ciudad_predeterminada_id:'DOL',vinculos_ciudades:{DOL:{condicion:'VISITANTE'}}}, token='uno';
    const subscriberToken=()=>token, authHeaders=extra=>({...extra,Authorization:'Bearer '+token});
    const SUSCRIPTORES_URL='https://fixture.invalid/suscriptores', SESSION_KEY='sesion';
    const localStorage={setItem:(_key,data)=>saved.push(JSON.parse(data))};
    const mostrarDatos=()=>{}, mostrarTerritorio=()=>{}, msg=(...args)=>messages.push(args);
    const leerResidencia=()=>({ciudad_id:'DOL'}), leerNatalPerfil=()=>'', setBusy=(btn,busy)=>{btn.disabled=busy;};
    const saveSession=value=>{sesionSuscriptor=value;};
    ${block('function profileSessionKey()', "function leerResidencia(mode)")}
    ${block("let territorioLoadedFor=''", "el('mis-ciudades').addEventListener")}
    return {territory:cargarTerritorio, current:()=>sesionSuscriptor, change(id,value){sesionSuscriptor={suscriptor_id:id};token=value;}};
  `)(el, (url, options) => new Promise(resolve => requests.push({ url, options, resolve })), messages, saved);
  return { ...client, el, requests, messages, saved };
}
const reply = (fields, ok = true) => ({ ok, json: async () => ({ success: ok, suscriptor: fields, message: 'fallo de ensayo' }) });
const settle = () => new Promise(setImmediate);

test('los datos personales demorados no se incorporan a la cuenta siguiente', async () => {
  const h = fixture();
  h.el('mis-datos').toggle();
  h.el('mis-datos').toggle();
  assert.equal(h.requests.length, 1);
  h.change('B', 'dos');
  h.el('mis-datos').toggle();
  h.requests[0].resolve(reply({ nombre: 'Cuenta anterior', fecha_nacimiento: '1980-01-01' }));
  h.requests[1].resolve(reply({ nombre: 'Cuenta vigente' }));
  await settle();
  assert.deepEqual(h.current(), { suscriptor_id: 'B', nombre: 'Cuenta vigente' });
  assert.deepEqual(h.saved, [h.current()]);
});

test('Territorio deduplica por sesión y un fallo anterior no libera ni modifica el control actual', async () => {
  const h = fixture();
  h.territory();
  h.change('A', 'dos');
  h.territory();
  h.requests[0].resolve(reply({}, false));
  await settle();
  assert.equal(h.el('datos-territorio-guardar').disabled, true);
  assert.deepEqual(h.messages, []);
  h.territory();
  assert.equal(h.requests.length, 2);
  h.requests[1].resolve(reply({ ciudad_predeterminada_id: 'nueva' }));
  await settle();
  assert.equal(h.el('datos-territorio-guardar').disabled, false);
  assert.equal(h.current().ciudad_predeterminada_id, 'nueva');
  assert.deepEqual(h.requests.map(r => r.options.headers.Authorization), ['Bearer uno', 'Bearer dos']);
});

test('un guardado confirmado tarde no actualiza el perfil ni inicia otra escritura territorial', async () => {
  const h = fixture();
  h.el('datos-nombre').value = 'Nombre de ensayo';
  h.el('datos-residencia').value = 'DOL';
  const saved = h.el('datos-guardar').click();
  assert.equal(h.requests.length, 1);
  assert.equal(h.requests[0].options.method, 'POST');
  h.change('B', 'dos');
  h.requests[0].resolve(reply({ nombre: 'Cuenta anterior' }));
  await saved;
  assert.equal(h.requests.length, 1);
  assert.deepEqual(h.current(), { suscriptor_id: 'B' });
  assert.deepEqual(h.saved, []);
  assert.deepEqual(h.messages, []);
});
