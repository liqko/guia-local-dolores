import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const html=readFileSync(resolve(root,'plataforma/login.html'),'utf8');
const worker=readFileSync(resolve(root,'worker/worker.txt'),'utf8');
test('los seis formularios del panel conservan rutas de carga',()=>{
 for(const [name,path,action] of [
  ['Información','/commerce','action=anunciante'],
  ['Eventos','/events-new',"action:'getPanelData'"],
  ['Promociones','/promos',"action:'getPanelData'"],
  ['Actividades','/actividades','action=getpaneldata'],
  ['Publicidad','/publicidad','action=getpaneldata'],
  ['Farmacias','/farmacias',"action:'getPanelData'"],
 ]){
  assert.ok(html.includes(path),'HTML sin ruta '+name);
  assert.ok(html.includes(action),'HTML sin acción de carga '+name);
  assert.ok(worker.includes('"/'+path.slice(1)+'"'),'Worker sin ruta '+name);
 }
});
test('las vistas principales siguen presentes',()=>{
 for(const tab of ['modificar-datos','eventos','eventos-free','actividades','promos','publicidad','turnos-farma','efemerides']){
  assert.ok(html.includes('id="tab-'+tab+'"'),'Falta pestaña '+tab);
 }
});
test('permisos devuelve configuracion_funcionalidades al HTML',()=>{
 const begin=worker.indexOf('async function routePanelV10(ctx)');
 const end=worker.indexOf('// reconstruccion/worker/modules/promos-panel-v3.js',begin);
 assert.ok(begin>=0&&end>begin);
 const route=worker.slice(begin,end);
 assert.match(route,/action === "permisos_panel"/);
 assert.match(route,/configuracion_funcionalidades:packet\?\.configuracion_funcionalidades/);
 assert.match(html,/parametrosFuncionales170=j\.configuracion_funcionalidades/);
});
test('el paquete maestro conserva datos y parámetros sin listas fijas de campos',()=>{
 assert.match(worker,/async function commerceMaster205/);
 assert.match(worker,/response=await commercePanelDataV3/);
 assert.match(worker,/advertiser\.configuracion_funcionalidades=gldConfiguracionPanel205/);
 assert.match(worker,/return response/);
 for(const fn of ['eventsPanelDataV2','actividadesPanelData','promosPanelDataV2','publicidadPanelDataV2']){
  const ix=worker.indexOf('async function '+fn);
  assert.ok(ix>=0&&worker.slice(ix,ix+1000).includes('commerceMaster205({db,cache,advertiserId,includeCatalogs:false})'),fn+' no comparte el paquete');
 }
});
test('el paquete usa la copia durable y no vence a los dos minutos',async()=>{
 const begin=worker.indexOf('async function commerceMaster205(');
 const end=worker.indexOf('\n/**',begin);
 assert.ok(begin>=0&&end>begin);
 const source=worker.slice(begin,end);
 assert.match(source,/const response=await db\.commerceMasterRead209\(advertiserId\)/);
 assert.doesNotMatch(worker,/COMMERCE_MASTER_TTL205|commerceMasterInvalidate205/);
 assert.doesNotMatch(source,/Date\.now\(|\.put\(|\.patch\(|\.delete\(|commerceMasterPrepare/);
 const calls=[];
 const durable={success:true,advertiser:{datos:{nombre:'Ficha persistida'},administracion:{nivel:4}}};
 const read=new Function('httpError','getCommerceCatalogs','gldFuncPacket166','gldPrestacionesCatalogo200','active3','gldConfiguracionPanel205',source+';return commerceMaster205;')(
  (message,status)=>Object.assign(Error(message),{status}),
  async()=>{calls.push('catalogs');return {panel_function_rules210:{revision:9,reglas:{}}};},
  async()=>{throw Error('No debe consultar reglas si ya están en el catálogo');},
  ()=>[],()=>true,()=>({EVENTOS:{activo:true}})
 );
 const db={commerceMasterRead209:async aid=>{calls.push(aid);return structuredClone(durable);},get:async()=>{throw Error('Lectura directa no permitida');}};
 const cache={put:async()=>{throw Error('Escritura redundante');}};
 assert.deepEqual(await read({db,cache,advertiserId:'A',includeCatalogs:false}),durable);
 assert.deepEqual(calls,['A']);
 const now=Date.now;Date.now=()=>now()+121000;
 try{
  const response=await read({db,cache,advertiserId:'A'});
  assert.equal(response.advertiser.datos.nombre,'Ficha persistida');
  assert.equal(response.advertiser.configuracion_revision,9);
  assert.deepEqual(calls,['A','A','catalogs']);
 }finally{Date.now=now;}
 const missing={success:false};
 assert.deepEqual(await read({db:{commerceMasterRead209:async()=>missing},cache,advertiserId:'A'}),missing);
 await assert.rejects(read({db:{},cache,advertiserId:'A'}),{status:503});
});

test('abrir un catálogo no hace escrituras KV aunque falte el parámetro general',async()=>{
 const begin=worker.indexOf('async function getCommerceCatalogs(cache)');
 const end=worker.indexOf('async function getEventosCatalogs(cache)',begin);
 assert.ok(begin>=0&&end>begin);
 const scopeStart=worker.indexOf('const EFEM_LEGACY251='),scopeEnd=worker.indexOf('/** @param {GLDEfemPermissionAdmin231',scopeStart);
 assert.ok(scopeStart>=0&&scopeEnd>scopeStart);
 const getCommerceCatalogs=new Function('KEYS','const active2=row=>row.activo!==false;'+worker.slice(scopeStart,scopeEnd)+worker.slice(begin,end)+'return getCommerceCatalogs;')({commerce:'catalogs:commerce:v1'});
 const operations=[];
 const cache={
  get:async key=>{
   operations.push(['get',key]);
   if(key==='catalogs:commerce:v1')return {niveles_anunciante:[]};
   return {niveles_anunciante:[{nivel_id:'CONFIG_GENERAL_ANUNCIANTES',descripcion:500}]};
  },
  put:async key=>operations.push(['put',key])
 };
 const response=await getCommerceCatalogs(cache);
 assert.ok(response.niveles_anunciante.some(row=>row.nivel_id==='CONFIG_GENERAL_ANUNCIANTES'));
 assert.ok(!operations.some(([op])=>op==='put'),'Leer una configuración no debe escribir KV');
});

test('acciones visibles de ficha, sedes y efemérides se actualizan con la autorización',()=>{
 const start=html.indexOf('  function actualizarAccionesPanel155()');
 const end=html.indexOf("  document.addEventListener('click'",start);
 assert(start>0&&end>start);
 const style={},draft={checked:false};
 const document={getElementById:id=>id==='efem-borrador'?draft:style};
 const render=new Function('document','relacionPermiteAccion155',
  'const accionesControles155={},guardarAcciones155={};'+html.slice(start,end)+';actualizarAccionesPanel155();');
 render(document,()=>false);
 for(const selector of ['.btn-agregar-sede','.btn-duplicar-sede','.btn-eliminar-sede','#btnReactivarAnuncio','#btnDesactivarAnuncio','#btnRenovarAnuncio'])assert(style.textContent.includes(selector));
 assert(draft.disabled&&draft.checked);
 render(document,()=>true);
 assert.equal(style.textContent,'');
 assert.equal(draft.disabled,false);
});


test('el formulario recibe las prestaciones de la ficha sin otra solicitud y conserva las relaciones por sede',()=>{
 const begin=html.indexOf('commerceCatalogs = {',html.indexOf('const rawDatos = rawResponse.advertiser'));
 const end=html.indexOf('};',begin);
 assert.ok(begin>0&&end>begin);
 const rawDatos={prestaciones:[{prestacion_id:'wifi',nombre:'Wi-Fi',grupo:'Generales'}]};
 const catalog=new Function('rawDatos','territorio','let '+html.slice(begin,end+2)+';return commerceCatalogs;')(rawDatos,{ciudades:[]});
 assert.deepEqual(catalog.prestaciones,rawDatos.prestaciones);
 const shared=readFileSync(resolve(root,'plataforma/commerce-form.js'),'utf8');
 const scope={};new Function('globalThis',shared)(scope);
 const escape=value=>String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
 const catalogs={...catalog,niveles_anunciante:[{nivel_id:'CONFIG_GENERAL_ANUNCIANTES'}],prestaciones:[...catalog.prestaciones,{prestacion_id:'rampa',nombre:'Rampa',grupo:'Accesibilidad'}]};
 const api=scope.GLD_COMMERCE_FORM.create({htmlEscape:escape,current:()=>({catalogs})});
 const markup=api.buildCommerceFieldsMarkup({}, {}, [{servicios_iconos:'wifi,retirada'}]);
 assert.match(markup,/<summary>Generales<\/summary>/);assert.match(markup,/<summary>Accesibilidad<\/summary>/);
 assert.match(markup,/name="servicios_iconos_opcion" value="wifi" checked/);
 assert.ok(markup.indexOf('<summary>Acciones</summary>')<markup.indexOf('<strong>Prestaciones</strong>'));
 assert.ok(markup.indexOf('<strong>Prestaciones</strong>')<markup.indexOf('<summary>Actividades clave</summary>'));
 assert.ok(markup.indexOf('<summary>Actividades clave</summary>')<markup.indexOf('<summary>Nodos</summary>'));
 assert.ok(markup.indexOf('<summary>Nodos</summary>')<markup.indexOf('Teléfonos y contacto'));
 assert.doesNotMatch(markup,/Las acciones están disponibles dentro de Prestaciones/);
 assert.doesNotMatch(shared,/\bfetch\s*\(/);
});

test('prestaciones: grupos estables, orden alfabético y tarjetas históricas sin nuevas duplicaciones',()=>{
 const shared=readFileSync(resolve(root,'plataforma/commerce-form.js'),'utf8');
 const scope={};new Function('globalThis',shared)(scope);
 const row=(prestacion_id,nombre,grupo='Generales',activo=true)=>({prestacion_id,nombre,grupo,activo});
 const prestaciones=[
  row('wifi','Wi-Fi'),row('otro_z','Zeta','Zona futura'),row('menu','Menú infantil','Gastronomía'),
  row('tarjetas','Tarjetas de crédito o débito'),row('rampa','Rampa','Accesibilidad'),
  row('credito','Otra opción','Área futura'),row('tarjetas_debito','Tarjetas de débito'),
  row('aloj','Recepción 24 h','Alojamiento turístico'),row('efectivo','Efectivo'),
  row('tarjetas_credito','Tarjetas de crédito'),row('acceso','Acceso sin escalones','Accesibilidad')
 ];
 const catalogs={segmentos:[],categorias:[],ciudades:[],niveles_anunciante:[{nivel_id:'CONFIG_GENERAL_ANUNCIANTES'}],prestaciones};
 const api=scope.GLD_COMMERCE_FORM.create({htmlEscape:String,current:()=>({catalogs})});
 const render=servicios_iconos=>api.buildCommerceFieldsMarkup({}, {}, [{servicios_iconos}]);
 const fresh=render('');
 assert.deepEqual([...fresh.matchAll(/<summary>(Generales|Accesibilidad|Gastronomía|Alojamiento turístico|Área futura|Zona futura)<\/summary>/g)].map(m=>m[1]),['Generales','Accesibilidad','Gastronomía','Alojamiento turístico','Área futura','Zona futura']);
 assert.deepEqual([...fresh.matchAll(/name="servicios_iconos_opcion" value="([^"]+)"/g)].map(m=>m[1]),['efectivo','tarjetas_credito','tarjetas_debito','wifi','acceso','rampa','menu','aloj','credito','otro_z']);
 assert.doesNotMatch(fresh,/name="servicios_iconos_opcion" value="tarjetas"/);
 const historic=render('tarjetas,wifi,retirada');
 assert.doesNotMatch(historic,/name="servicios_iconos_opcion" value="tarjetas"/);
 assert.match(historic,/name="servicios_iconos" value="tarjetas,wifi,retirada"/);
 assert.doesNotMatch(historic,/value="tarjetas_(?:credito|debito)" checked/);
 const save=(prev,shown,selected)=>{
  const card={querySelector:q=>q==='[name="servicios_iconos"]'?{value:prev}:null,querySelectorAll:q=>q==='[name="servicios_iconos_opcion"]'?shown.map(value=>({value})):q==='[name="servicios_iconos_opcion"]:checked'?selected.map(value=>({value})):[]};
  return api.buildCommerceSedesPayload({querySelector:()=>null,querySelectorAll:()=>[card]},false).sedes[0].servicios_iconos;
 };
 assert.equal(save('tarjetas,wifi,retirada',['tarjetas_credito','tarjetas_debito','wifi'],['wifi']),'tarjetas,wifi,retirada');
 assert.equal(save('tarjetas,wifi,retirada',['tarjetas_credito','tarjetas_debito','wifi'],['tarjetas_debito','wifi']),'wifi,retirada,tarjetas_debito');
 assert.equal(save('tarjetas,tarjetas_credito,wifi',['tarjetas_credito','tarjetas_debito','wifi'],['tarjetas_credito']),'tarjetas,tarjetas_credito');
 assert.equal(save('tarjetas,tarjetas_credito',['tarjetas_credito','tarjetas_debito'],[]),'');
 assert.equal(save('',['tarjetas_credito','tarjetas_debito'],['tarjetas_credito']),'tarjetas_credito');
 catalogs.prestaciones=prestaciones.map(x=>x.prestacion_id==='tarjetas_credito'?{...x,activo:false}:x);
 assert.doesNotMatch(render(''),/name="servicios_iconos_opcion" value="tarjetas"/);
 assert.doesNotMatch(render('tarjetas'),/name="servicios_iconos_opcion" value="tarjetas"/);
 assert.doesNotMatch(shared,/\bfetch\s*\(/);
});
