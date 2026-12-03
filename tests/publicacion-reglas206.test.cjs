// Contrato de publicación transversal. Ejecuta las funciones REALES del Worker206.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const worker=fs.readFileSync(require('node:path').join(__dirname,'../worker/worker.txt'),'utf8');
const activityPage=fs.readFileSync(require('node:path').join(__dirname,'../plataforma/actividades.html'),'utf8');
function extract(name){
 const start=worker.indexOf('function '+name+'(');
 assert(start>=0,'Falta '+name);
 // Los contratos de parámetros pueden contener llaves antes del cuerpo ejecutable.
 const declaration=worker.slice(start).replace(/\/\*\*[\s\S]*?\*\//g,'');
 const open=declaration.indexOf('{');
 let depth=0;
 for(let i=open;i<declaration.length;i++){
  if(declaration[i]==='{')depth++;else if(declaration[i]==='}'&&--depth===0)return declaration.slice(0,i+1);
 }
 throw Error('Función incompleta: '+name);
}
const stubs=`
const adultFlag=v=>v===true||v===1||['SI','SÍ','TRUE','1'].includes(String(v||'').toUpperCase());
const bool4=v=>v===true||v===1;const bool8=v=>v===true||v===1;
const bool7=v=>v===true||v===1;
const text16=v=>String(v??'');const text14=v=>String(v??'');
const isWithinValidity=p=>!p.vigente_hasta||p.vigente_hasta>='2026-11-14';
const isPaused=p=>p.pausado===true||p.estado==='PAUSADA';
const promoPendingV91=p=>p.estado_moderacion==='PENDIENTE';
`;
const selected=['publicationAuthority','gldPublicacionAdmisible206','isPublic3','published','visible'];
const funcs=Function(stubs+selected.map(extract).join('\n')+'\nreturn {'+selected.join(',')+'};')();
const when=Date.parse('2026-11-14T12:00:00Z');
const activity={estado:'ACTIVA',activo:true,aprobado:false,estado_moderacion:'PUBLICADO',vigente_desde:'2026-11-01',vigente_hasta:'2026-11-30'};
test('actividad ACTIVA sin veto no necesita aprobación manual histórica',()=>{
 assert.equal(funcs.isPublic3(activity,when),true);
 assert.equal(funcs.isPublic3({...activity,aprobado:true},when),true);
});
for(const [field,value] of [['estado','PAUSADA'],['estado','BORRADOR'],['estado_moderacion','PENDIENTE'],['estado_moderacion','RECHAZADA'],['suspendido',true],['eliminado',true]]){
 test('actividad bloqueada por '+field+'='+value,()=>assert.equal(funcs.isPublic3({...activity,[field]:value},when),false));
}
test('la vigencia limita publicación de actividad',()=>{
 assert.equal(funcs.isPublic3({...activity,vigente_desde:'2026-11-15'},when),false);
 assert.equal(funcs.isPublic3({...activity,vigente_hasta:'2026-11-13'},when),false);
});
test('contenido adulto no aprobado NO se publica',()=>{
 assert.equal(funcs.isPublic3({...activity,contenido_adulto:'SI'},when),false);
 assert.equal(funcs.isPublic3({...activity,contenido_adulto:'SI',revision_adulto:'APROBADO'},when),true);
});
test('eventos Free y VIP usan la misma política de moderación',()=>{
 for(const nivel of ['FREE','VIP']){
  assert.equal(funcs.published({nivel,estado:'ACTIVA'}),true);
  assert.equal(funcs.published({nivel,estado:'ACTIVA',estado_moderacion:'PENDIENTE'}),false);
  assert.equal(funcs.published({nivel,estado:'ACTIVA',pausado:true}),false);
 }
});
test('promociones activas y pendientes/rechazadas',()=>{
 assert.equal(funcs.visible({estado:'ACTIVA'}),true);
 assert.equal(funcs.visible({estado:'ACTIVA',estado_moderacion:'PENDIENTE'}),false);
 assert.equal(funcs.visible({estado:'ACTIVA',estado_moderacion:'RECHAZADA'}),false);
});
test('publicidad pública V3 conserva autorización comercial y moderación',()=>{
 const publicV3=worker.slice(worker.indexOf('async function publicidadPublicaV3('),worker.indexOf('// reconstruccion/worker/routes/public-v9.js'));
 assert.match(publicV3,/\.filter\((?:p|\(\/\*\* @type \{GLDRecord228\} \*\/ p\))=>gldPublicacionAdmisible206\(p\)/);
 assert.match(publicV3,/bool9\(p\.aprobado\)/);
 assert.equal(funcs.gldPublicacionAdmisible206({estado:'ACTIVA',aprobado:true,estado_moderacion:'PENDIENTE'}),false);
 assert.equal(funcs.gldPublicacionAdmisible206({estado:'ACTIVA',aprobado:true,estado_moderacion:'RECHAZADO'}),false);
});
test('circuito actividades comparte versión de paquete entre guardar y leer',()=>{
 const save=worker.slice(worker.indexOf('async function syncActivityPreparedV2('),worker.indexOf('async function getActivitiesCityV2('));
 const read=worker.slice(worker.indexOf('async function getActivitiesCityV2('),worker.indexOf('async function rebuildActivitiesAllV2('));
 assert.match(save,/activityCityKeyV2\(cityId\)/);
 assert.match(read,/activityCityKeyV2\(city\)/);
});
test('Actividades lee la edición y usa el Worker únicamente para verificar visibilidad sin concesión +18',async()=>{
 const start=activityPage.indexOf('async function iniciarModuloActividades()');
 const end=activityPage.indexOf('      if(!response',start);
 assert(start>=0&&end>start);
 const calls=[];
 const read=Function('window','ciudadContexto','updateHeading','WEBAPP_URL','fetchJsonConTimeout',
  activityPage.slice(start,end)+'return response; } catch(error) { throw error; } } return iniciarModuloActividades;');
 const published={success:true,actividades:[{actividad_id:'a',nombre:'Publicado'}]};
 let recover=false;
 const window={GLD_PAQUETE_CIUDAD:{readEdition:async(city,family,context,visibility)=>{
  assert.equal(city,'DOL');assert.equal(family,'activities');assert.equal(context,undefined);
  if(recover)await visibility();
  return published;
 }}};
 const open=read(window,{ciudad_id:'DOL'},()=>{},'https://worker.invalid/actividades',async url=>{
  calls.push(new URL(url));return {success:true,actividades:[{actividad_id:'a',nombre:'Actual'}]};
 });
 assert.deepEqual(await open(),published);assert.equal(calls.length,0);
 recover=true;
 assert.deepEqual(await open(),published);assert.equal(calls.length,1);
 assert.equal(calls[0].searchParams.get('vista'),'visibilidad');
});
test('guardar, moderar y publicar actividades comparten la política automática',()=>{
 const policy=worker.slice(worker.indexOf('function publicationDbV77('),worker.indexOf('async function preparePublicationV77('));
 assert.match(policy,/patch\.aprobado=policy\.estado_moderacion!=='PENDIENTE'/);
 assert.match(policy,/patch\.estado=patch\.aprobado\?'ACTIVA':'PENDIENTE'/);
 assert.match(worker,/function gldPublicacionAdmisible206\(/);
});

test('alta -> paquete v2 -> lectura pública, pausa y rechazo, sin escritura al leer',async()=>{
 const stubs2=stubs+`
const NativeDate=globalThis.Date;
class Date extends NativeDate { constructor(...args){super(...(args.length?args:[NativeDate.parse('2026-11-14T12:00:00Z')]));} static now(){return NativeDate.parse('2026-11-14T12:00:00Z');} }
const activityCityKeyV2=id=>'activities:city:v2:'+id;
const sort5=rows=>[...rows].sort((a,b)=>String(a.nombre||'').localeCompare(String(b.nombre||'')));
const putPreparedRelationsV1=async()=>{};
const GLD_BUSINESS143={equal:(a,b)=>JSON.stringify(a)===JSON.stringify(b)};
`;
 const activityFunctions=[
   extract('publicationAuthority'),
   extract('gldPublicacionAdmisible206'),
   extract('isPublic3'),
   worker.slice(worker.indexOf('async function syncActivityPreparedV2('),worker.indexOf('async function getActivitiesCityV2(')),
   worker.slice(worker.indexOf('async function getActivitiesCityV2('),worker.indexOf('async function rebuildActivitiesAllV2('))
 ];
 assert(activityFunctions.every(x=>x.length>50),'Funciones del circuito de actividades incompletas');
 const exposed=Function(stubs2+activityFunctions.join('\n')+'\nreturn {syncActivityPreparedV2,getActivitiesCityV2};')();
 const store=new Map();let reads=0,writes=0;
 const cache={get:async k=>{reads++;return store.get(k)||null;},put:async(k,v)=>{writes++;store.set(k,v);}};
 const row={actividad_id:'ACT-PRUEBA',nombre:'TALLER STREAMING',estado:'ACTIVA',activo:true,aprobado:false,estado_moderacion:'PUBLICADO',vigente_desde:'2026-11-01',vigente_hasta:'2026-11-30'};
 const horarios=[{actividad_horario_id:'AH-1',ciudad_id:'DOLORES',activo:true}];
 await exposed.syncActivityPreparedV2({cache,activityId:row.actividad_id,next:row,horarios});
 assert.equal(store.get('activities:city:v2:DOLORES').actividades.length,1);
 writes=0;reads=0;
 const listing=await exposed.getActivitiesCityV2({cache,cityId:'DOLORES',at:when});
 assert.deepEqual(listing.actividades.map(x=>x.actividad_id),['ACT-PRUEBA']);
 assert.equal(writes,0,'Una consulta de actividades no debe escribir en KV');
 assert(reads<=2,'Una lectura pública sin anunciante asociado no necesita más de ciudad+virtual');
 await exposed.syncActivityPreparedV2({cache,activityId:row.actividad_id,current:row,next:{...row,estado:'PAUSADA'},horarios,previousCities:['DOLORES']});
 assert.equal((await exposed.getActivitiesCityV2({cache,cityId:'DOLORES',at:when})).actividades.length,0);
 await exposed.syncActivityPreparedV2({cache,activityId:row.actividad_id,current:row,next:{...row,estado_moderacion:'RECHAZADA'},horarios,previousCities:['DOLORES']});
 assert.equal((await exposed.getActivitiesCityV2({cache,cityId:'DOLORES',at:when})).actividades.length,0);
});
test('la ruta activa de guardado de Actividades usa V3 y el paquete v2',()=>{
 const v12=worker.slice(worker.indexOf('async function routePanelV12('),worker.indexOf('async function routePanelV13('));
 assert.match(v12,/activitySaveV3\(/);
 assert.match(v12,/activityActionV3\(/);
 const v3=worker.slice(worker.indexOf('async function activitySaveV3('),worker.indexOf('async function activityActionV3('));
 assert.match(v3,/syncActivityPreparedV2\(/);
});

test('no quedan rutas ni paquetes antiguos de Actividades v1/v2',()=>{
 for(const obsolete of ['activities:city:v1:', 'async function activitySaveV2(', 'async function activityActionV2(', 'async function syncActivity(', 'async function getActivitiesCity(']){
  assert.equal(worker.includes(obsolete),false,'Ruta heredada contradictoria: '+obsolete);
 }
 assert.equal((worker.match(/async function activitySaveV3\(/g)||[]).length,1);
 assert.equal((worker.match(/async function getActivitiesCityV2\(/g)||[]).length,1);
});

test('no hay una segunda ruta pública V2 de Publicidad ni predicado independiente',()=>{
 assert.equal(worker.includes('async function publicidadPublicaV2('),false);
 assert.equal(worker.includes('function isPublic4('),false);
 assert.equal(worker.includes('function isPublic2('),false);
 const v9=worker.slice(worker.indexOf('async function routePublicV9('),worker.indexOf('async function routePublicV10('));
 assert.match(v9,/publicidadPublicaV3\(/);
});
test('directorio no etiqueta como pendiente solo por aprobado falso histórico',()=>{
 const start=worker.indexOf('function directoryState102(');
 const end=worker.indexOf('function directorySafe102(',start);
 assert(start>=0&&end>start);
 const directory=Function(extract('publicationAuthority')+worker.slice(start,end)+';return directoryState102')();
 assert.equal(directory({estado:'ACTIVA',aprobado:false,estado_moderacion:'PUBLICADO'}),'ACTIVA');
 assert.equal(directory({estado:'ACTIVA',aprobado:false,estado_moderacion:'PENDIENTE'}),'PENDIENTE');
 assert.equal(directory({estado:'ACTIVA',aprobado:false,estado_moderacion:'RECHAZADA'}),'RECHAZADA');
});
test('Eventos VIP/Free, Actividades y Promociones reutilizan un único filtro de moderación',()=>{
 for(const name of ['published','isPublic3','visible']){
   assert.match(extract(name),/gldPublicacionAdmisible206\(/);
 }
});

test('no existe una ruta heredada duplicada de panel de Eventos y Publicidad',()=>{
 const legacy=worker.slice(worker.indexOf('async function routePanelV3('),worker.indexOf('async function routePanelV4('));
 const active=worker.slice(worker.indexOf('async function routePanelV4('),worker.indexOf('async function routePanelV5('));
 assert.doesNotMatch(legacy,/path === "\/events-new"/);
 assert.doesNotMatch(legacy,/path === "\/publicidad"/);
 assert.match(active,/path === "\/events-new"/);
 assert.match(active,/path === "\/publicidad"/);
 assert.equal(worker.includes('async function eventosPanelData('),false);
 assert.equal(worker.includes('async function publicidadPanelData('),false);
 assert.match(legacy,/path === "\/promos"/);
 assert.match(legacy,/path === "\/actividades"/);
 assert.match(active,/eventsPanelDataV2\(/);
 assert.match(active,/publicidadPanelDataV2\(/);
});

test('alta completa conserva el circuito previo de reclamo y alta básica',()=>{
 const route=worker.slice(worker.indexOf("if(body.action!=='solicitar_anunciante')"),worker.indexOf("const LEGACY_ADVERTISER_TERMS_V81",worker.indexOf("if(body.action!=='solicitar_anunciante')")));
 assert.match(route,/===['"]RECLAMAR['"]/);
 assert.match(route,/solicitudes_anunciante/);
 assert.match(route,/const submitted=Array\.isArray\(body\.sedes\)\?body\.sedes:null/);
 assert.match(route,/submitted\|\|\[\{ciudad_id:body\.ciudad/);
 assert.match(route,/await commitOwnership155\(\{[^\n]*creation\}/);
 assert.match(worker,/entry\('suscriptor_anunciante',id,ownershipPatch155\(/);
 assert.match(route,/syncGuideAdvertiserV2/);
 assert.match(route,/syncAdvertiserIndexV2/);
});

test('alta completa valida catálogo, ciudades y persiste cada sede sin reemplazar otras rutas',()=>{
 const route=worker.slice(worker.indexOf("if(body.action!=='solicitar_anunciante')"),worker.indexOf("const LEGACY_ADVERTISER_TERMS_V81",worker.indexOf("if(body.action!=='solicitar_anunciante')")));
 assert.match(route,/getCommerceCatalogs\(cache\)/);
 assert.match(route,/Seleccioná un segmento y categorías válidas/);
 assert.match(route,/Seleccioná una ciudad válida para la sede/);
 assert.match(route,/const sedeRows=validSedes\.map/);
 assert.match(route,/return \{advertiser:advertiserPayload,[^\n]*sedes:sedeRows\}/);
 assert.match(worker,/\.\.\.sedes\.map\((?:row|\(\/\*\* @type \{GLDRecord228\} \*\/ row\))=>entry\('anunciantes_sedes',row\.sede_id,row\)\)/);
 assert.match(route,/redes_web_comunes/);
 assert.match(worker,/alta_anunciante_completa:\s*true/);
 assert.match(worker,/if \(path === "\/catalogs\/public\/guide" && request2\.method === "GET"\)/);
});

test('pantalla de alta usa formulario completo y no envía al Worker incompatible',()=>{
 const login=fs.readFileSync(require('node:path').join(__dirname,'../plataforma/login.html'),'utf8');
 assert.match(login,/async function cargarAltaCompleta_\(/);
 assert.match(login,/buildCommerceFieldsMarkup\(\{\}, \{\}, \[\{nombre_sede:'Principal'\}\]\)/);
 assert.match(login,/buildCommerceCreationPayload\(box\)/);
 assert.match(login,/catalog\.alta_anunciante_completa!==true/);
 const form=fs.readFileSync(require('node:path').join(__dirname,'../plataforma/commerce-form.js'),'utf8');
 assert.match(login,/GLD_COMMERCE_FORM.bindCreation/);
 for(const name of ['agregar','eliminar','duplicar'])assert.match(form,new RegExp('btn-'+name+'-sede'));
});
