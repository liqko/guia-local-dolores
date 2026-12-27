const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { chromium } = require('playwright');
const vm = require('node:vm');

const source = readFileSync('plataforma/administracion.html', 'utf8');
function section(from, until, text = source) {
  const start = text.indexOf(from), end = text.indexOf(until, start);
  assert(start >= 0 && end > start);
  return text.slice(start, end);
}

function catalogFixture() {
  const worker = readFileSync('worker/worker.txt', 'utf8');
  const origin = { nivel_id: 'CONFIG_GENERAL_ANUNCIANTES', carga_comercial_sedes_max: 2 };
  const stamp='2026-12-18T18:00:00.000000000Z',report={source_versions119:{}};
  const catalogs = { prestaciones: [], niveles_anunciante: [origin],catalog_complete267:['prestaciones','niveles_anunciante'],catalog_source_versions267:{['niveles_anunciante/'+origin.nivel_id]:stamp} };
  const documents = new Map([['niveles_anunciante/' + origin.nivel_id, origin]]);
  const projections = new Map([['admin:catalogs:v2', catalogs], ['commerce', catalogs]]);
  const counts = { firestoreWrites: 0, kvReads: 0, kvWrites: 0, kvDeletes: 0 };
  const save = vm.runInNewContext(
    section('function comparable(', '// reconstruccion/worker/modules/promos-v2.js', worker) +
    section('const GLD_PRESTACIONES_DEFAULT200=', '// PRECIOS UNIFICADOS:', worker) +
    '\n({single:saveAdminCatalogV2,batch:savePrestacionesBatch234})',
    { KEYS: { commerce: 'commerce' }, GH_FIXED_CATALOGS169: ['prestaciones', 'niveles_anunciante'], GH_FIXED_PACKET_KEY169: 'gh-fixed',sourceStamp119:x=>x||'',httpError:(message,status)=>Object.assign(Error(message),{status}) }
  );
  const cache = {
    async get(key) { counts.kvReads++; return projections.get(key); },
    async put(key, value) { counts.kvWrites++; projections.set(key, value); },
    async del(key) { counts.kvDeletes++; projections.delete(key); }
  };
  const db = {
    async getVersioned(){throw Error('Lectura Firestore ordinaria prohibida');},
    async commitPatches(entries){return entries.map(e=>{const key=e.collection+'/'+e.id;assert.equal(e.options.updateTime??(e.options.mustNotExist?'new':''),documents.has(key)?stamp:'new');report.source_versions119[key]=stamp;const saved={...documents.get(key),...e.patch,id:e.id};documents.set(key,saved);counts.firestoreWrites++;return saved;});},
    async patch(collection, id, patch, { updateTime,mustNotExist }) {
      const key = collection + '/' + id;
      assert.equal(updateTime??(mustNotExist?'new':''),documents.has(key)?stamp:'new');report.source_versions119[key]=stamp;
      const saved = { ...documents.get(key), ...patch };
      documents.set(key, saved);
      counts.firestoreWrites++;
      return saved;
    }
  };
  return { counts, projections, save: request => {report.source_versions119={};return (request.items?save.batch:save.single)({ cache, db, report,...request });} };
}

async function run() {
  const browser = await chromium.launch({
    headless: true, executablePath: process.env.GLD_CHROME, args: ['--no-sandbox']
  });
  try {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    const requests = [], prompts = [], alerts = [];
    let fail = true;
    const backend = catalogFixture();
    page.on('dialog', dialog => {
      if (dialog.type() === 'prompt') return dialog.accept(prompts.shift());
      alerts.push(dialog.message());
      return dialog.dismiss();
    });
    await page.route('https://fixture.invalid/**', async route => {
      if (route.request().method() === 'GET') {
        return route.fulfill({ contentType: 'text/html', body: '<main id="cfgPrestaciones"></main><aside id="cupos"></aside>' });
      }
      const request = route.request().postDataJSON();
      requests.push(request);
      const json = fail ? { success: false } : await backend.save(request);
      await route.fulfill({ json });
    });
    await page.goto('https://fixture.invalid/');
    await page.addScriptTag({ content: `
      const GH_ADMIN_ACCESS={rol:'SUPERADMIN_PRINCIPAL'};
      const GH_CATALOGOS=[{tipo:'prestaciones',idField:'prestacion_id',box:'cfgPrestaciones'}];
      const GH_CATALOG_CACHE={prestaciones:[],niveles_anunciante:[{nivel_id:'CONFIG_GENERAL_ANUNCIANTES',carga_comercial_sedes_max:2}]};
      const GH_FIXED_PACKET169={catalogos:{}};
      const GLD_CLASSIFICATION={active:row=>row.activo!==false};
      const esc=String;
      async function api(action,data,method){
        return (await fetch('/'+action,{method,body:JSON.stringify(data)})).json();
      }
      ${section('function ghCatalogCan250(', 'let GH_CATALOG_READ_TOKEN155=')}
      ${section('const GH_CARGA_GENERAL_ID=', '// Inventario de datos:')}
      ${section('function ghInfoAnuncianteCuposRender_', 'function ghCargaGeneralRender')}
      ${section('function ghCatalogControl250(', 'const GH_REGLAS_OPCIONES=')}
      ${section('function ghPrestacionObligatoria_', 'function ghNodoTipoOptions')}
      async function ghAdminRequest_(path,data,method){return (await fetch(path,{method,body:JSON.stringify(data)})).json();}
      ghRenderCatalogo(GH_CATALOGOS[0], GH_CATALOG_CACHE.prestaciones);
      document.getElementById('cupos').innerHTML=ghInfoAnuncianteCuposRender_(GH_CATALOG_CACHE.niveles_anunciante);
    ` });
    // La obligación legal no aparece como prestación ni como aviso permanente.
    await page.evaluate(()=>ghRenderPrestaciones_(document.getElementById('cfgPrestaciones'),GH_CATALOG_CACHE.prestaciones=[
      {prestacion_id:'perros_asistencia',nombre:'Perros de asistencia',activo:false},
      {prestacion_id:'perro_historico',nombre:'Perro guía',activo:false},
      {prestacion_id:'wifi',nombre:'Wi-Fi',icono:'wifi',activo:true}
    ]));
    assert.equal(await page.locator('[data-prestacion-row]').count(),1);
    assert.equal(await page.locator('[data-pr-nombre]').inputValue(),'Wi-Fi');
    assert.doesNotMatch(await page.locator('#cfgPrestaciones').innerText(),/perros? (?:de asistencia|guía)/i);
    assert.equal(requests.length,0);
    await page.evaluate(()=>ghGuardarPrestaciones_());
    assert.equal(requests.length,0,'Guardar sin edición no debe reenviar prestaciones ocultas');
    await page.evaluate(()=>ghRenderCatalogo(GH_CATALOGOS[0],GH_CATALOG_CACHE.prestaciones=[]));
    const add = page.getByRole('button', { name: '+ Agregar prestación' });
    await add.click();
    await page.locator('[data-pr-nombre]').fill('Conexión wifi');
    await page.locator('[data-pr-icono]').fill('wifi');
    await page.locator('[data-pr-grupo]').fill('Gastronomía');
    assert.equal(requests.length,0);
    const saveBatch=page.getByRole('button',{name:'Guardar cambios',exact:true});
    await saveBatch.click();
    await page.waitForFunction(()=>document.querySelector('#ghPrestacionesEstado').textContent.includes('No se confirmó'));
    assert.equal(requests.length,1);
    assert.equal(await page.evaluate(()=>GH_CATALOG_CACHE.prestaciones.length),0);
    fail=false;
    await saveBatch.click();
    await page.waitForFunction(()=>document.querySelector('#ghPrestacionesEstado').textContent==='Cambios guardados.');
    assert.equal(requests.length,2);
    assert.deepEqual(requests[0],requests[1]);
    const custom=page.locator('[data-prestacion-row]').filter({has:page.locator('input[data-pr-nombre][value="Conexión wifi"]')});
    await custom.locator('[data-pr-icono]').fill('square');
    await custom.locator('[data-pr-grupo]').fill('Grupo futuro');
    await saveBatch.click();
    await page.waitForFunction(()=>GH_CATALOG_CACHE.prestaciones.some(x=>x.nombre==='Conexión wifi'&&x.icono==='square'));
    assert.equal(requests.length,3);
    assert.equal(requests[2].items[0].icono,'square');
    assert.equal(requests[2].items[0].grupo,'Grupo futuro');
    assert.equal(requests[2].items[0].esperado.grupo,'Gastronomía');
    await saveBatch.click();
    assert.equal(requests.length,3);
    await custom.getByRole('button',{name:'Eliminar',exact:true}).click();
    assert.equal(requests.length,3);
    await custom.getByRole('button',{name:'Deshacer',exact:true}).click();
    assert.equal(requests.length,3);

    await page.locator('#cupos summary').click();
    const seats = page.locator('[data-info-cupo="sedes_max"]');
    assert.equal(await seats.getAttribute('min'), '-1');
    await seats.fill('-1');
    const save = page.locator('#ghInfoAnuncianteCuposSave');
    await save.click();
    const status = page.locator('#ghInfoAnuncianteCuposMsg');
    await page.waitForFunction(() => document.querySelector('#ghInfoAnuncianteCuposMsg').textContent.includes('guardad'));
    assert.deepEqual(requests[3], {
      tipo: 'niveles_anunciante', item: { nivel_id: 'CONFIG_GENERAL_ANUNCIANTES', carga_comercial_sedes_max: -1 }
    });
    await save.click();
    assert.equal(await status.textContent(), 'Sin cambios.');
    await page.locator('[data-info-cupo="categorias_max"]').fill('-1');
    await save.click();
    assert.match(await status.textContent(), /Cupo no válido/);
    assert.equal(requests.length, 4);
    const shared = backend.projections.get('commerce');
    assert.equal(shared.prestaciones.find(row => row.nombre === 'Conexión wifi').icono, 'square');
    assert.equal(shared.prestaciones.find(row => row.nombre === 'Conexión wifi').grupo, 'Grupo futuro');
    assert.equal(shared.niveles_anunciante[0].carga_comercial_sedes_max, -1);
    assert.deepEqual(backend.counts, { firestoreWrites: 3, kvReads: 6, kvWrites: 6, kvDeletes: 3 });
    console.log('Contratos Worker y catálogo de Anunciante, servicios simulados:', backend.counts);
    console.log('PASS Prestaciones: rechazo, reintento, edición y guardado sin cambios. Cupos: sedes ilimitadas, descarte de categoría inválida y guardado sin cambios. 4 POST interceptados en Chromium.');
  } finally { await browser.close(); }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
