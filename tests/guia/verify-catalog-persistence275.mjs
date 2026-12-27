import {measureNotice} from './medir-avisos.mjs';
import assert from 'node:assert/strict';
import {generateKeyPairSync,createHmac} from 'node:crypto';
import {source} from '../observabilidad/worker-source.mjs';
import {sqliteNamespace} from './sqlite-namespace.mjs';

const w=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {withAuthCacheV58,panelSource267,withPanelCacheV48,requestDb119,executeFavoriteProjection};').toString('base64'));
const worker=w.default,{GldPublicCache119,PrivateDaily195}=w;

const rows=new Map(),values=new Map(),calls=[];
let revision=0,failNextWriteFor='',loseResponseAfterWriteFor='',failNextKvPut='';
const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const env={
 SERVER_SECRET:'test-only',
 FIREBASE_PROJECT_ID:'test',
 FIREBASE_CLIENT_EMAIL:'test@test.invalid',
 FIREBASE_PRIVATE_KEY:privateKey.export({type:'pkcs8',format:'pem'}),
 GLD_CACHE_KV:{
  async get(k){return values.get(k)??null;},
  async put(k,v){if(failNextKvPut===k){failNextKvPut='';throw Error('Interrupción simulada de KV');}values.set(k,v);},
  async delete(k){values.delete(k);},
  async list({prefix}){return {keys:[...values.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true};}
 }
};

function nextVersion(){return '2026-12-21T18:00:00.'+String(++revision).padStart(9,'0')+'Z';}
function seed(c,id,data){rows.set(c+'/'+id,{id,...data,_version:data._version||nextVersion()});}
function encode(v){
 if(v===null)return {nullValue:null};
 if(Array.isArray(v))return {arrayValue:{values:v.map(encode)}};
 if(typeof v==='object')return {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,val])=>[k,encode(val)]))}};
 if(typeof v==='boolean')return {booleanValue:v};
 if(typeof v==='number')return {integerValue:String(v)};
 return {stringValue:String(v)};
}
function decode(v){
 if('mapValue'in v)return Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,val])=>[k,decode(val)]));
 if('arrayValue'in v)return (v.arrayValue.values||[]).map(decode);
 if('nullValue'in v)return null;
 return v.stringValue??v.booleanValue??Number(v.integerValue);
}
function doc(c,id,data){
 return {
  updateTime:data._version,
  name:'projects/test/databases/(default)/documents/'+c+'/'+id,
  fields:Object.fromEntries(Object.entries(data).filter(([k])=>k!=='id'&&k!=='_version').map(([k,v])=>[k,encode(v)]))
 };
}

const originalFetch=globalThis.fetch;
globalThis.fetch=async(url,options={})=>{
 const u=new URL(String(url));
 if(u.host==='oauth2.googleapis.com')return Response.json({access_token:'test',expires_in:3600});
 assert.equal(u.host,'firestore.googleapis.com');
 const body=options.body?JSON.parse(options.body):null;
 if(u.pathname.endsWith(':batchGet'))return Response.json(body.documents.map(name=>{
  const path=name.split('/documents/')[1],[c,id]=path.split('/');
  calls.push({op:'POINT',c,id});
  return rows.has(path)?{found:doc(c,id,rows.get(path))}:{missing:name,readTime:nextVersion()};
 }));
 if(u.pathname.endsWith(':commit')){
  for(const w of body.writes){
   const name=w.delete||w.update.name,path=name.split('/documents/')[1],[c,id]=path.split('/');
   if(failNextWriteFor===c+'/'+id){failNextWriteFor='';return Response.json({error:{status:'UNAVAILABLE'}},{status:503});}
   const current=rows.get(path),pre=w.currentDocument;
   if(pre?.exists===false&&current||pre?.exists===true&&!current||pre?.updateTime&&(!current||pre.updateTime!==current._version)){
    return Response.json({error:{status:'FAILED_PRECONDITION'}},{status:409});
   }
  }
  const writeResults=[];
  for(const w of body.writes){
   const name=w.delete||w.update.name,path=name.split('/documents/')[1],[c,id]=path.split('/');
   calls.push({op:w.delete?'DELETE':'COMMIT_PATCH',c,id,pre:w.currentDocument||null});
   if(w.delete){rows.delete(path);writeResults.push({updateTime:nextVersion()});continue;}
   const patch=Object.fromEntries(Object.entries(w.update.fields).map(([k,v])=>[k,decode(v)]));
   const ver=nextVersion();
   seed(c,id,{...rows.get(path),...patch,_version:ver});
   writeResults.push({updateTime:ver});
  }
  return Response.json({writeResults});
 }
 const path=u.pathname.split('/documents/')[1],[c,id]=path.split('/').map(decodeURIComponent);
 const method=options.method||'GET';
 if(method==='GET'&&!id){
  calls.push({op:'LIST',c});
  return Response.json({documents:[...rows.entries()].filter(([key])=>key.startsWith(c+'/')).map(([key,row])=>doc(c,key.split('/')[1],row))});
 }
 if(method==='PATCH'){
  if(failNextWriteFor===c+'/'+id){failNextWriteFor='';return Response.json({error:{status:'UNAVAILABLE'}},{status:503});}
  const current=rows.get(c+'/'+id);
  const preTime=u.searchParams.get('currentDocument.updateTime');
  const preExists=u.searchParams.get('currentDocument.exists');
  if(preTime&&(!current||preTime!==current._version))return Response.json({error:{status:'FAILED_PRECONDITION'}},{status:409});
  if(preExists==='false'&&current)return Response.json({error:{status:'ALREADY_EXISTS'}},{status:409});
  if(preExists==='true'&&!current)return Response.json({error:{status:'NOT_FOUND'}},{status:404});
  calls.push({op:'PATCH',c,id,preTime,preExists});
  const patch=Object.fromEntries(Object.entries(body.fields).map(([k,v])=>[k,decode(v)]));
  const ver=nextVersion();
  seed(c,id,{...current,...patch,_version:ver});
  if(loseResponseAfterWriteFor===c+'/'+id){loseResponseAfterWriteFor='';return Response.json({error:{status:'UNAVAILABLE'}},{status:503});}
  return Response.json(doc(c,id,rows.get(c+'/'+id)));
 }
 calls.push({op:method,c,id});
 const row=rows.get(c+'/'+id);
 return row?Response.json(doc(c,id,row)):Response.json({error:{message:'not found'}},{status:404});
};

// Seed Firestore collections (bucle_magnetico exists in Firestore; virtual default 'wifi' does NOT exist in Firestore yet)
seed('prestaciones','bucle_magnetico',{prestacion_id:'bucle_magnetico',nombre:'Bucle magnético',icono:'ear',activo:true,grupo:'Accesibilidad'});
seed('categorias','CAT1',{categoria_id:'CAT1',nombre:'Gastronomía',activo:true});
seed('categorias','CAT2',{categoria_id:'CAT2',nombre:'Indumentaria',activo:true});
seed('segmentos','SEG1',{segmento_id:'SEG1',nombre:'Comercios',activo:true});
seed('actividades_clave','ACT1',{actividad_id:'ACT1',nombre:'Panadería en fuente (drift)',activo:true});
seed('funcionalidades','PUBLICIDAD',{funcionalidad_id:'PUBLICIDAD',nombre:'Publicidad',activo:true});

// Historical KV copy BEFORE Worker 267: NO catalog_source_versions267, NO catalog_complete267
const historicalPrestaciones=[{prestacion_id:'bucle_magnetico',nombre:'Bucle magnético',icono:'ear',activo:true,grupo:'Accesibilidad'}];
const historicalCategorias=[{categoria_id:'CAT1',nombre:'Gastronomía',activo:true}];
const historicalSegmentos=[{segmento_id:'SEG1',nombre:'Comercios',activo:true}];
const historicalActividades=[{actividad_id:'ACT1',nombre:'Panadería histórica',activo:true}];
const historicalFuncionalidades=[{funcionalidad_id:'PUBLICIDAD',nombre:'Publicidad',activo:true}];

values.set('config:funcionalidades:v166',JSON.stringify({revision:1,reglas:{EFEMERIDES:{nombre:'Efemérides',activo:true}}}));
values.set('admin:catalogs:v2',JSON.stringify({
 version:2,
 prestaciones:historicalPrestaciones,
 categorias:historicalCategorias,
 segmentos:historicalSegmentos,
 actividades_clave:historicalActividades,
 funcionalidades:historicalFuncionalidades,
 terminos_busqueda:[],
 terminos_busqueda_preparado:true
}));
values.set('catalogs:commerce:v1',JSON.stringify({
 prestaciones:historicalPrestaciones,
 categorias:historicalCategorias,
 segmentos:historicalSegmentos,
 actividades_clave:historicalActividades,
 terminos_busqueda:[],
 terminos_busqueda_preparado:true
}));

const territory={ciudades:[{ciudad_id:'D',ciudad_visible:'Dolores',provincia_id:'BA',pais_id:'AR'}]};
const fixed={
 version:169,private_generation267:1,
 catalogos:{nodos:[],
  prestaciones:historicalPrestaciones,
  categorias:historicalCategorias,
  segmentos:historicalSegmentos,
  actividades_clave:historicalActividades,
  terminos_busqueda:[],niveles_anunciante:[],funcionalidades:[],acciones:[],eventos_categorias:[],actividades_categorias:[],moderacion_18:[]
 },
 reglas:{revision:1,reglas:{}},
 precios:{revision:1,precios:{niveles:{},funcionalidades:{},adicionales:{}}},
 coeficientes:{revision:1,topes:{individual:100,cantidad:100,importe:100,total:100},progresivo:null},
 cobertura_publicidad_destinos:[]
};

class Actor extends GldPublicCache119 {
 async fetch(req){
  if(!this.privateDaily195){
   this.privateDaily195=new PrivateDaily195(this.state,this.env);
   const q=(sql,...args)=>this.state.storage.sql.exec(sql,...args);
   if(![...q('SELECT cutoff FROM private_subscribers_daily195 WHERE published=1')].length){
    const head={corte:1,layout267:1,preparado:true,admin:{resumen:{anunciantes:0,suscriptores:0}}};
    q('INSERT INTO private_subscribers_daily195(cutoff,value,published) VALUES(?,?,1)',1,JSON.stringify(head));
    q('INSERT INTO gh_parts267(key,value) VALUES(?,?)','fixed',JSON.stringify(fixed));
    q('INSERT INTO gh_parts267(key,value) VALUES(?,?)','territory',JSON.stringify({territory_public:territory}));
   }
  }
  return super.fetch(req);
 }
}
env.GLD_PUBLIC_CACHE=sqliteNamespace(env,Actor);

const sign=p=>{const b=Buffer.from(JSON.stringify(p)).toString('base64url');return b+'.'+createHmac('sha256',env.SERVER_SECRET).update(b).digest('base64url');};
const token=sign({sid:'ADMIN',rol:'SUPERADMIN_PRINCIPAL',persistent:true,sv:0});
const req=async(method,path,body)=>{
 const r=await worker.fetch(new Request('https://test.invalid'+path,{method,headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),env);
 return {status:r.status,body:await r.json()};
};
const readsCount=(c)=>calls.filter(x=>x.op==='POINT'&&(!c||x.c===c)).length;

try{
 // Simular el puerto ordinario con el origen prohibido, incluso con KV vacío.
 {
  const forbidden=()=>assert.fail('Acceso ordinario a la fuente');
  const record={id:'EMP',owner_id:'U'},writes=[];
  let reads=0;
  const authority={
   get:async()=>{reads++;return record;},
   getVersioned:async()=>{reads++;return {doc:record,updateTime:'2026-12-01T00:00:00Z'};},
   queryEqual:async(c,field,value)=>{assert.deepEqual([c,field,value],['empleos','owner_id','U']);return [record];}
  };
  const raw={get:forbidden,getVersioned:forbidden,queryEqual:forbidden,patch:async(c,id,patch)=>{writes.push([c,id]);return {...record,...patch};}};
  const report={operations:{}};
  const db=w.withPanelCacheV48(w.requestDb119(w.panelSource267(raw,authority),report),{},report);
  const port=w.panelSource267({...raw,listCollection:forbidden,listPage102:forbidden,getVersionedMany:forbidden},{
   ...authority,get:async()=>null,listCollection:async()=>[],listPage102:async()=>{throw Object.assign(Error(),{status:503});},getVersionedMany:async()=>[],
   queryEqual:async()=>[]
  });
  assert.equal(await port.get('suscriptor_identidades','provider-1'),null);
  assert.deepEqual(await port.listCollection('suscriptores'),[]);
  assert.deepEqual(await port.getVersionedMany('sin_indice',[]),[]);
  await assert.rejects(port.listPage102('sin_indice'),e=>e.status===503);
  const kv=new Map(),authEnv={SERVER_SECRET:'fixture',GLD_CACHE_KV:{get:async k=>kv.get(k),put:async(k,v)=>kv.set(k,v)},__gldRequestReport119:report};
  const user={id:'U',mail:'u@test.invalid',clave:'fixture-password',activo:true};
  let repairs=0,authRevision="2026-12-01T00:00:00Z";
  const auth=()=>w.withAuthCacheV58({...port,getVersioned:async()=>({doc:{mail:user.mail},updateTime:authRevision}),queryEqual:async(c,f,v)=>v===user.mail?[{id:'U',mail:v}]:[],recoverCredential267:async id=>{
   assert.equal(id,'U');repairs++;report.source_versions119={'suscriptores/U':'2026-12-01T00:00:00Z'};return user;
  }},authEnv);
  assert.equal(await auth().loginAccount('other@test.invalid','invalid'),null);
  assert.equal(await auth().loginAccount(user.mail,'wrong'),null);
  const verified=auth();
  assert.equal((await verified.loginAccount(user.mail,user.clave)).id,'U');
  assert.equal((await verified.credentialVersion('U')).doc.clave,undefined);
  await assert.rejects(auth().credentialVersion('U'),e=>e.status===503);
  authRevision='2026-12-02T00:00:00Z';
  await assert.rejects(verified.credentialVersion('U'),e=>e.status===409);
  assert.equal(repairs,1);
  assert(!JSON.stringify([...kv]).includes(user.clave));
  const key=[...kv.keys()].find(k=>k.startsWith('auth:mail:'));
  kv.set(key,JSON.stringify({version:58,deleted:true}));
  assert.equal((await auth().loginAccount(user.mail,user.clave)).id,'U');
  assert.equal(repairs,2);
  kv.set(key,JSON.stringify({version:58,data:{mail:user.mail},salt:'bad',digest:'bad'}));
  assert.equal(await auth().loginAccount(user.mail,'wrong'),null);
  assert.equal((await auth().loginAccount(user.mail,user.clave)).id,'U');
  assert.equal(repairs,3);
  authRevision='2026-12-01T00:00:00Z';
  user.clave='';kv.delete(key);
  for(let n=0;n<2;n++)assert.equal(await auth().loginAccount(user.mail,'wrong'),null);
  assert.equal(repairs,4,'La ausencia comprobada de clave no dispara consultas sucesivas');
  user.clave='new-password';authRevision='2026-12-03T00:00:00Z';
  assert.equal((await auth().loginAccount(user.mail,user.clave)).id,'U');
  assert.equal(repairs,5);
  const panel=db.panelReadDb();
  assert.deepEqual(await panel.queryEqual('empleos','owner_id','U',1),[record]);
  await assert.rejects(panel.queryEqual('sin_indice','id','U'),e=>e.status===503);
  await assert.rejects(panel.get('sin_indice','U'),e=>e.status===503);
  const revision=await db.getVersioned('empleos','EMP');
  assert.deepEqual(await panel.get('empleos','EMP'),record);
  await db.patch('empleos','EMP',{pausado:true},{updateTime:revision.updateTime});
  assert.equal(reads,1);
  assert.deepEqual(writes,[['empleos','EMP']]);
  const row={id:'F',suscriptor_id:'U',tipo:'EVENTO',referencia_id:'E',actualizado:'2026-12-25T00:00:00Z'};
  let saved;
  const favorites={sid:'U',command:{action:'list'},db:{queryEqual:async()=>[{id:'F',suscriptor_id:'U',actualizado:row.actualizado}],subscriberFavorites:async()=>[row],commitPatches:forbidden},load:async()=>null,save:async p=>{saved=p;}};
  assert.deepEqual((await w.executeFavoriteProjection(favorites)).favoritos,[row]);
  assert.equal(saved.dirty,false);
  favorites.db.subscriberFavorites=async()=>[{...row,suscriptor_id:'OTRA'}];
  await assert.rejects(w.executeFavoriteProjection(favorites),e=>e.status===503);
  favorites.db.recoverFavorites=async ids=>{assert.deepEqual(ids,['F']);return [row];};
  assert.deepEqual((await w.executeFavoriteProjection(favorites)).favoritos,[row]);
  favorites.load=async()=>saved;
  favorites.db.recoverFavorites=forbidden;
  assert.deepEqual((await w.executeFavoriteProjection(favorites)).favoritos,[row]);
 }
 // 1. Rename existing Firestore doc `bucle_magnetico` on historical KV copy (no revisions yet) via savePrestacionesBatch234
 let res=await req('POST','/superadmin/catalogs/prestaciones',{
  items:[{prestacion_id:'bucle_magnetico',nombre:'Sistema de asistencia auditiva (bucle magnético)',icono:'ear',activo:true,grupo:'Accesibilidad',esperado:{nombre:'Bucle magnético',icono:'ear',activo:true,eliminado:false,grupo:'Accesibilidad'}}]
 });
 assert.equal(res.status,200,JSON.stringify(res.body));
 assert.equal(res.body.changed,1);
 assert.equal(readsCount('prestaciones'),1,'Sólo recupera el registro afectado');
 assert.equal(readsCount('categorias'),0,'No ejecuta rebuildCatalogs sobre otras colecciones');
 assert.equal(rows.get('prestaciones/bucle_magnetico').nombre,'Sistema de asistencia auditiva (bucle magnético)');
 let adminKv=JSON.parse(values.get('admin:catalogs:v2'));
 assert(!adminKv.catalog_complete267.includes('prestaciones'));
 assert(adminKv.catalog_source_versions267['prestaciones/bucle_magnetico']);
 let ghFixed=await req('GET','/superadmin/gh/fixed');
 assert.equal(ghFixed.status,200,JSON.stringify(ghFixed.body));
 assert.equal(ghFixed.body.catalogos.prestaciones.find(x=>x.prestacion_id==='bucle_magnetico').nombre,'Sistema de asistencia auditiva (bucle magnético)','Copia privada GH actualizada inmediatamente sin corte diario');

 const publicBefore=await req('GET','/catalogs/public/guide');
 assert.equal(publicBefore.status,200,JSON.stringify(publicBefore.body));
 assert.equal(publicBefore.body.prestaciones.find(r=>r.prestacion_id==='bucle_magnetico').nombre,rows.get('prestaciones/bucle_magnetico').nombre);
 assert(!Object.hasOwn(publicBefore.body,'catalog_source_versions267'));
 // La edición territorial ya publicada debe conservar su corte al cambiar el catálogo.
 const book=env.GLD_PUBLIC_CACHE.get('city-book-shared-v1').state.storage.sql;
 const anchor={cutoff:1234,revisions:{}};
 book.exec('INSERT INTO city_book_state(slot,cutoff) VALUES(1,?)',anchor.cutoff);
 book.exec('INSERT INTO city_book_gh_summary219(slot,value,metadata,counts) VALUES(1,?,?,?)',JSON.stringify({...anchor,cities:{}}),JSON.stringify(anchor),'{}');
 // 2. Subsequent alta, modificación (incl. default virtual `wifi` aún ausente en Firestore) y baja en prestaciones -> 0 lecturas Firestore
 const readsBeforePrest=readsCount();
 res=await req('POST','/superadmin/catalogs/prestaciones',{
  items:[{prestacion_id:'rampa_nueva',nombre:'Rampa móvil',icono:'',activo:true,grupo:'Accesibilidad',esperado:null}]
 });
 assert.equal(res.status,200,JSON.stringify(res.body));
 res=await req('POST','/superadmin/catalogs/prestaciones',{
  items:[{prestacion_id:'wifi',nombre:'Wi-Fi gratuito',icono:'wifi',activo:true,grupo:'Generales',esperado:{nombre:'Wi-Fi',icono:'wifi',activo:true,eliminado:false,grupo:'Generales'}}]
 });
 assert.equal(res.status,200,JSON.stringify(res.body));
 res=await req('POST','/superadmin/catalogs/prestaciones',{
  items:[{prestacion_id:'rampa_nueva',eliminado:true,esperado:{nombre:'Rampa móvil',icono:'',activo:true,eliminado:false,grupo:'Accesibilidad'}}]
 });
 assert.equal(res.status,200,JSON.stringify(res.body));
 assert.equal(readsCount(),readsBeforePrest+1,'Una revisión virtual ausente. Altas, modificaciones y bajas ordinarias de prestaciones = 0 lecturas Firestore');
 ghFixed=await req('GET','/superadmin/gh/fixed');
 assert.equal(ghFixed.body.catalogos.prestaciones.find(x=>x.prestacion_id==='wifi').nombre,'Wi-Fi gratuito');
 assert(!rows.has('prestaciones/rampa_nueva'));
 const reopened=await req('GET','/catalogs/public/guide');
 assert.equal(reopened.status,200,JSON.stringify(reopened.body));
 const edition=JSON.parse(book.exec('SELECT metadata FROM city_book_gh_summary219 WHERE slot=1')[0].metadata);
 assert.equal(edition.cutoff,1234);
 assert.match(edition.catalogRevision,/^[a-f0-9]{64}$/);
 assert.equal(book.exec('SELECT cutoff FROM city_book_state WHERE slot=1')[0].cutoff,1234);
 assert(!reopened.body.prestaciones.some(r=>r.prestacion_id==='rampa_nueva'));
 assert.equal(reopened.body.prestaciones.find(r=>r.prestacion_id==='wifi').nombre,'Wi-Fi gratuito');
 assert(!ghFixed.body.catalogos.prestaciones.some(x=>x.prestacion_id==='rampa_nueva'));
 assert(JSON.parse(values.get('admin:catalogs:v2')).catalog_deleted276['prestaciones/rampa_nueva']);
 assert.equal((await req('POST','/superadmin/catalogs/prestaciones',{items:[{prestacion_id:'rampa_nueva',nombre:'Antigua',activo:true,grupo:'Generales',esperado:null}]})).status,409);
 // 3. Single-item saveAdminCatalogV2 on historical `categorias` -> recovers ONLY `categorias` once, then 0 reads for alta/edición/baja
 res=await req('POST','/superadmin/catalogs/categorias',{item:{categoria_id:'CAT1',nombre:'Gastronomía y Café',activo:true}});
 assert.equal(res.status,200,JSON.stringify(res.body));
 assert.equal(readsCount('categorias'),1);
 assert.equal(readsCount('segmentos'),0);
 adminKv=JSON.parse(values.get('admin:catalogs:v2'));
 assert(!adminKv.catalog_complete267.includes('categorias'));
 assert.equal(adminKv.catalog_source_versions267['categorias/CAT2'],undefined);
 rows.delete('categorias/CAT2'); // retirar la divergencia externa antes del alta ordinaria
 const readsBeforeCat=readsCount();
 res=await req('POST','/superadmin/catalogs/categorias',{item:{categoria_id:'CAT2',nombre:'Indumentaria',activo:true}});
 assert.equal(res.status,200,JSON.stringify(res.body));
 res=await req('POST','/superadmin/catalogs/categorias',{item:{categoria_id:'CAT2',nombre:'Indumentaria',activo:false}});
 assert.equal(res.status,200,JSON.stringify(res.body));
 assert.equal(readsCount(),readsBeforeCat,'Alta y baja en saveAdminCatalogV2 = 0 lecturas Firestore');
 ghFixed=await req('GET','/superadmin/gh/fixed');
 assert.equal(ghFixed.body.catalogos.categorias.find(x=>x.categoria_id==='CAT1').nombre,'Gastronomía y Café');
 assert.equal(ghFixed.body.catalogos.categorias.find(x=>x.categoria_id==='CAT2').activo,false);
 assert.equal(JSON.parse(values.get('catalogs:commerce:v1')).categorias.some(x=>x.categoria_id==='CAT2'),false,'Baja retirada de copia comercial');

 // 4. Failure after recovery on `segmentos`: recovered revisions persist so retry does NOT re-read Firestore
 failNextWriteFor='segmentos/SEG1';
 res=await req('POST','/superadmin/catalogs/segmentos',{item:{segmento_id:'SEG1',nombre:'Comercios Locales',activo:true}});
 assert.equal(res.status,503,JSON.stringify(res.body));
 assert.equal(readsCount('segmentos'),1);
 res=await req('POST','/superadmin/catalogs/segmentos',{item:{segmento_id:'SEG1',nombre:'Comercios Locales',activo:true}});
 assert.equal(res.status,200,JSON.stringify(res.body));
 assert.equal(readsCount('segmentos'),1,'El reintento reutiliza las revisiones recuperadas sin releer Firestore');

 // 4b. Historical `funcionalidades` with global EFEMERIDES rule (no EFEMERIDES doc in Firestore) recovers cleanly
 res=await req('POST','/superadmin/catalogs/funcionalidades',{item:{funcionalidad_id:'PUBLICIDAD',nombre:'Publicidad Destacada',activo:true}});
 assert.equal(res.status,200,JSON.stringify(res.body));
 assert.equal(readsCount('funcionalidades'),1);
 assert.equal(rows.get('funcionalidades/PUBLICIDAD').nombre,'Publicidad Destacada');

 // 5. Drift: reparar sólo el registro afectado, sin aplicar una mutación preparada sobre datos obsoletos.
 const writesBeforeDrift=calls.filter(x=>x.op==='PATCH'||x.op==='COMMIT_PATCH').length;
 res=await req('POST','/superadmin/catalogs/actividades_clave',{item:{actividad_id:'ACT1',nombre:'Panadería modificada',activo:true}});
 assert.equal(res.status,409,JSON.stringify(res.body));
 assert.match(res.body.message,/Se recuperaron los registros confirmados/);
 assert.equal(calls.filter(x=>x.op==='PATCH'||x.op==='COMMIT_PATCH').length,writesBeforeDrift,'Sin escrituras ante drift');
 adminKv=JSON.parse(values.get('admin:catalogs:v2'));
 assert.equal(adminKv.actividades_clave.find(x=>x.actividad_id==='ACT1').nombre,rows.get('actividades_clave/ACT1').nombre);
 assert.equal(adminKv.catalog_source_versions267['actividades_clave/ACT1'],rows.get('actividades_clave/ACT1')._version);
 assert(!adminKv.catalog_complete267.includes('actividades_clave'));
 ghFixed=await req('GET','/superadmin/gh/fixed');
 assert.equal(ghFixed.status,200,JSON.stringify(ghFixed.body));
 assert.equal(ghFixed.body.catalogos.actividades_clave.find(x=>x.actividad_id==='ACT1').nombre,rows.get('actividades_clave/ACT1').nombre);
 const readsAfterDrift=readsCount();
 res=await req('POST','/superadmin/catalogs/actividades_clave',{item:{actividad_id:'ACT1',nombre:'Panadería modificada',activo:true}});
 assert.equal(res.status,200,JSON.stringify(res.body));
 assert.equal(readsCount(),readsAfterDrift,'La nueva edición reutiliza la revisión recuperada');

 // 5b. Prestaciones: copia histórica divergente del registro solicitado y de otro no solicitado.
 const fixturePrest={prestacion_id:'prestacion_drift',nombre:'Valor anterior',icono:'',activo:true,grupo:'Generales'};
 const fixtureOther={prestacion_id:'prestacion_ajena',nombre:'Otra anterior',icono:'',activo:true,grupo:'Generales'};
 seed('prestaciones',fixturePrest.prestacion_id,{...fixturePrest,nombre:'Valor confirmado'});
 seed('prestaciones',fixtureOther.prestacion_id,{...fixtureOther,nombre:'Otra confirmada'});
 for(const key of ['admin:catalogs:v2','catalogs:commerce:v1']){
  const p=JSON.parse(values.get(key));p.prestaciones.push(fixturePrest,fixtureOther);
  if(key==='admin:catalogs:v2')p.catalog_complete267=p.catalog_complete267.filter(x=>x!=='prestaciones');
  values.set(key,JSON.stringify(p));
 }
 const payload=(nombre,esperado)=>({items:[{...fixturePrest,nombre,esperado:{nombre:esperado,icono:'',activo:true,eliminado:false,grupo:'Generales'}}]});
 const callsBeforePrestDrift=calls.length;
 res=await req('POST','/superadmin/catalogs/prestaciones',payload('Edición solicitada','Valor anterior'));
 assert.equal(res.status,409,JSON.stringify(res.body));
 assert.deepEqual(calls.slice(callsBeforePrestDrift).map(x=>[x.op,x.c,x.id]),[['POINT','prestaciones','prestacion_drift']]);
 adminKv=JSON.parse(values.get('admin:catalogs:v2'));
 assert.equal(adminKv.prestaciones.find(x=>x.prestacion_id===fixturePrest.prestacion_id).nombre,'Valor confirmado');
 assert.equal(adminKv.prestaciones.find(x=>x.prestacion_id===fixtureOther.prestacion_id).nombre,'Otra anterior');
 assert.equal(adminKv.catalog_source_versions267['prestaciones/'+fixturePrest.prestacion_id],rows.get('prestaciones/'+fixturePrest.prestacion_id)._version);
 assert.equal(adminKv.catalog_source_versions267['prestaciones/'+fixtureOther.prestacion_id],undefined);
 assert(!adminKv.catalog_complete267.includes('prestaciones'));
 ghFixed=await req('GET','/superadmin/gh/fixed');
 assert.equal(ghFixed.status,200);
 assert.equal(ghFixed.body.catalogos.prestaciones.find(x=>x.prestacion_id===fixturePrest.prestacion_id).nombre,'Valor confirmado');
 const readsAfterPrestDrift=readsCount();
 res=await req('POST','/superadmin/catalogs/prestaciones',payload('Edición solicitada','Valor confirmado'));
 assert.equal(res.status,200,JSON.stringify(res.body));
 assert.equal(readsCount(),readsAfterPrestDrift);
 assert.equal(rows.get('prestaciones/'+fixturePrest.prestacion_id).nombre,'Edición solicitada');

 // 6. 409 CAS conflict: Firestore modified out-of-band -> rejects 409, does NOT overwrite, and does NOT leave GH fixed locked
 const commercialRevision=()=>book.exec('SELECT revision FROM city_book_shared_revision WHERE slot=1')[0].revision;
 const fixedDigest=()=>book.exec("SELECT digest FROM gh_backup276 WHERE part='fixed'")[0].digest;
 const backupKey='private:backup:v276:gh:fixed',conflictBackup=values.get(backupKey),beforeConflict=commercialRevision();
 const beforeFixed=book.exec("SELECT value FROM gh_parts267 WHERE key='fixed'")[0].value;
 assert.equal(fixedDigest(),JSON.parse(conflictBackup).digest);
 rows.get('categorias/CAT1')._version=nextVersion();
 res=await req('POST','/superadmin/catalogs/categorias',{item:{categoria_id:'CAT1',nombre:'Intento obsoleto',activo:true}});
 assert.equal(res.status,409,JSON.stringify(res.body));
 assert.equal(rows.get('categorias/CAT1').nombre,'Gastronomía y Café');
 ghFixed=await req('GET','/superadmin/gh/fixed');
 assert.equal(ghFixed.status,200,'Un 409 en saveAdminCatalogV2 no deja pending267 bloqueando GH');

 rows.get('prestaciones/wifi')._version=nextVersion();
 res=await req('POST','/superadmin/catalogs/prestaciones',{
  items:[{prestacion_id:'wifi',nombre:'Wi-Fi obsoleto',icono:'wifi',activo:true,grupo:'Generales',esperado:{nombre:'Wi-Fi gratuito',icono:'wifi',activo:true,eliminado:false,grupo:'Generales'}}]
 });
 assert.equal(res.status,409,JSON.stringify(res.body));
 assert.equal(rows.get('prestaciones/wifi').nombre,'Wi-Fi gratuito');
 ghFixed=await req('GET','/superadmin/gh/fixed');
 assert.equal(ghFixed.status,200,'Un 409 en savePrestacionesBatch234 no deja pending267 bloqueando GH');

 assert.equal(commercialRevision(),beforeConflict,'Un cambio de sello no invalida la edición pública');
 assert.equal(values.get(backupKey),conflictBackup,'Sin volver a cifrar ni escribir un respaldo idéntico');
 assert.equal(fixedDigest(),JSON.parse(conflictBackup).digest);
 assert.equal(book.exec("SELECT value FROM gh_parts267 WHERE key='fixed'")[0].value,beforeFixed);
 for(const key of ['categorias/CAT1','prestaciones/wifi'])
  assert.equal(JSON.parse(values.get('admin:catalogs:v2')).catalog_source_versions267[key],rows.get(key)._version);
 // 7. True simultaneous concurrent writes serialized by catalogAction245 preserve BOTH updates and BOTH revisions with 0 reads
 const readsBeforeConcurrent=readsCount();
 const [c1,c2]=await Promise.all([
  req('POST','/superadmin/catalogs/prestaciones',{items:[{prestacion_id:'bucle_magnetico',nombre:'Asistencia auditiva (bucle)',icono:'ear',activo:true,grupo:'Accesibilidad',esperado:{nombre:'Sistema de asistencia auditiva (bucle magnético)',icono:'ear',activo:true,eliminado:false,grupo:'Accesibilidad'}}]}),
  req('POST','/superadmin/catalogs/segmentos',{item:{segmento_id:'SEG2',nombre:'Servicios',activo:true}})
 ]);
 assert.equal(c1.status,200,JSON.stringify(c1.body));
 assert.equal(c2.status,200,JSON.stringify(c2.body));
 assert.equal(commercialRevision(),beforeConflict+2,'Una marca por guardado con dos copias comerciales');
 assert.notEqual(values.get(backupKey),conflictBackup);
 assert.equal(fixedDigest(),JSON.parse(values.get(backupKey)).digest);
 assert.equal(readsCount(),readsBeforeConcurrent,'Escrituras concurrentes ordinarias = 0 lecturas Firestore');
 adminKv=JSON.parse(values.get('admin:catalogs:v2'));
 assert.equal(adminKv.catalog_source_versions267['prestaciones/bucle_magnetico'],rows.get('prestaciones/bucle_magnetico')._version);
 assert.equal(adminKv.catalog_source_versions267['segmentos/SEG2'],rows.get('segmentos/SEG2')._version);
 ghFixed=await req('GET','/superadmin/gh/fixed');
 assert.equal(ghFixed.body.catalogos.prestaciones.find(x=>x.prestacion_id==='bucle_magnetico').nombre,'Asistencia auditiva (bucle)');
 assert.equal(ghFixed.body.catalogos.segmentos.find(x=>x.segmento_id==='SEG2').nombre,'Servicios');

 // 8. Lost response after Firestore commit -> retry hits 409 and MUST keep pending267 protected (503, never stale GH data)
 const {_version:priorStamp,...priorRow}=rows.get('segmentos/SEG2');
 loseResponseAfterWriteFor='segmentos/SEG2';
 res=await req('POST','/superadmin/catalogs/segmentos',{item:{segmento_id:'SEG2',nombre:'Servicios Confirmados en Fuente',activo:true}});
 assert.equal(res.status,503,JSON.stringify(res.body));
 res=await req('POST','/superadmin/catalogs/segmentos',{item:{segmento_id:'SEG2',nombre:'Servicios Confirmados en Fuente',activo:true}});
 assert.equal(res.status,409,JSON.stringify(res.body));
 ghFixed=await req('GET','/superadmin/gh/fixed');
 assert.equal(ghFixed.status,503,'Un 409 tras respuesta perdida NO debe liberar pending267 ni mostrar datos desactualizados');
 assert.doesNotMatch(fixedDigest()||'',/^[a-f0-9]{64}$/,'Un respaldo anterior no es elegible durante un guardado incierto');
 const callsBeforeScoped=calls.length;
 const independent=await req('GET','/superadmin/catalogs/prestaciones?confirmado=1');
 assert.equal(independent.status,200,JSON.stringify(independent.body));
 assert(independent.body.results.some(x=>x.prestacion_id==='bucle_magnetico'));
 assert.equal((await req('GET','/superadmin/catalogs/segmentos?confirmado=1')).status,503,'El ámbito pendiente no puede aparecer confirmado');
 assert.equal((await req('GET','/superadmin/catalogs/prices')).status,200,'Los precios independientes no quedan bloqueados');
 assert.equal(calls.length,callsBeforeScoped,'No hay lectura directa ni recuperación al consultar otro ámbito');
 env.GLD_FIRESTORE_NOTICE_SECRET='test-only-notice-key-never-used-outside-fixture';
 const notice=async(version,row,key=env.GLD_FIRESTORE_NOTICE_SECRET)=>{
  const body=JSON.stringify({sent:Date.now(),database:'(default)',project:'test',collection:'segmentos',id:'SEG2',version,row});
  const response=await measureNotice(worker,new Request('https://test.invalid/internal/firestore-notice',{method:'POST',body,headers:{'Content-Length':String(Buffer.byteLength(body)),'X-GLD-Signature':createHmac('sha256',key).update(body).digest('hex')}}),env);
  return [response.status,await response.text()];
 };
 const { _version, ...confirmed }=rows.get('segmentos/SEG2');
 const previousCalls=calls.length;
 assert.equal((await notice(_version,confirmed,'wrong'))[0],401);
 assert.deepEqual(await notice(priorStamp,priorRow),[200,'{"applied":false}']);
 ghFixed=await req('GET','/superadmin/gh/fixed');
 assert.equal(ghFixed.status,503,'Un aviso duplicado anterior no confirma una escritura posterior incierta');
 assert.deepEqual(await notice(_version,confirmed),[200,'{"applied":true}']);
 assert.deepEqual(await notice(_version,confirmed),[200,'{"applied":false}']);
 ghFixed=await req('GET','/superadmin/gh/fixed');
 assert.equal(ghFixed.body.catalogos.segmentos.find(x=>x.segmento_id==='SEG2').nombre,confirmed.nombre);
 rows.delete('segmentos/SEG2');
 assert.deepEqual(await notice(_version,null),[200,'{"applied":true}']);
 assert.deepEqual(await notice(_version,confirmed),[200,'{"applied":false}']);
 ghFixed=await req('GET','/superadmin/gh/fixed');
 assert(!ghFixed.body.catalogos.segmentos.some(x=>x.segmento_id==='SEG2'));
 seed('segmentos','SEG2',confirmed);
 assert.deepEqual(await notice(rows.get('segmentos/SEG2')._version,confirmed),[200,'{"applied":true}']);
 assert.deepEqual(await notice(_version,null),[200,'{"applied":false}']);
 assert.equal(calls.length,previousCalls);
 const revised={...confirmed,nombre:'Cambio con interrupción'};
 seed('segmentos','SEG2',revised);
 const newer=rows.get('segmentos/SEG2')._version;
 env.GLD_PUBLIC_CACHE.failSql=sql=>sql.startsWith('INSERT INTO gh_parts267');
 try{assert.equal((await notice(newer,revised))[0],503);}
 finally{env.GLD_PUBLIC_CACHE.failSql=null;}
 assert.equal((await notice(newer,revised))[0],200);
 ghFixed=await req('GET','/superadmin/gh/fixed');
 assert.equal(ghFixed.body.catalogos.segmentos.find(x=>x.segmento_id==='SEG2').nombre,revised.nombre);
 assert.equal(calls.length,previousCalls);
 // El guardado ordinario puede caer entre la confirmación administrativa y la copia modular.
 // La reentrega vigente debe completar ambos destinos y no modificar nuevamente Firestore.
 failNextKvPut='catalogs:commerce:v1';
 res=await req('POST','/superadmin/catalogs/segmentos',{item:{segmento_id:'SEG2',nombre:'Cambio confirmado antes de caída KV',activo:true}});
 assert.equal(res.status,503,JSON.stringify(res.body));
 const {_version:interruptedStamp,...interrupted}=rows.get('segmentos/SEG2');
 assert.equal(JSON.parse(values.get('admin:catalogs:v2')).catalog_source_versions267['segmentos/SEG2'],interruptedStamp);
 assert.notEqual(JSON.parse(values.get('catalogs:commerce:v1')).segmentos.find(x=>x.segmento_id==='SEG2').nombre,interrupted.nombre);
 const callsAfterInterruption=calls.length;
 assert.deepEqual(await notice(interruptedStamp,interrupted),[200,'{"applied":false}']);
 assert.equal(JSON.parse(values.get('catalogs:commerce:v1')).segmentos.find(x=>x.segmento_id==='SEG2').nombre,interrupted.nombre);
 ghFixed=await req('GET','/superadmin/gh/fixed');
 assert.equal(ghFixed.status,200);
 assert.equal(ghFixed.body.catalogos.segmentos.find(x=>x.segmento_id==='SEG2').nombre,interrupted.nombre);
 assert.equal(calls.length,callsAfterInterruption,'La recuperación no accede a Firestore');
 const {relay}=await import('../../scripts/firestore-notices/relay.mjs');
 const role=env.GLD_PUBLIC_CACHE.get('internal-role-directory-v192');
 const roleCommand=async command=>{
  const response=await role.fetch(new Request('https://private-roles.internal/',{method:'POST',body:JSON.stringify({op:'private-roles192',...command})}));
  const result=await response.json();
  assert(response.ok,JSON.stringify(result));
  return result.value;
 };
 seed('actividades','A-CASCADE',{actividad_id:'A-CASCADE',anunciante_id:'A'});
 seed('actividad_horarios','H-CASCADE',{actividad_id:'A-CASCADE',actividad_horario_id:'H-CASCADE'});
 seed('publicidades','AD-CASCADE',{publicidad_id:'AD-CASCADE',anunciante_id:'A'});
 seed('publicidad_segmentacion','S-CASCADE',{publicidad_id:'AD-CASCADE',ciudad_id:'D'});
 seed('publicidad_media','M-CASCADE',{publicidad_id:'AD-CASCADE',media_id:'M-CASCADE'});
 seed('eventos','E-CASCADE',{evento_id:'E-CASCADE',anunciante_id:'A'});
 seed('evento_programacion','P-CASCADE',{evento_id:'E-CASCADE',evento_programacion_id:'P-CASCADE'});
 seed('evento_programacion','P-OTHER',{evento_id:'E-OTHER',evento_programacion_id:'P-OTHER'});
 assert.deepEqual(calls.filter(x=>x.op==='LIST'),[]);
 await roleCommand({kind:'prepare-publication-relations267'});
 await roleCommand({kind:'prepare-publication-records267'});
 const originalCalls=calls.length;
 const send=(url,options)=>measureNotice(worker,new Request(url,{...options,headers:{...options.headers,'Content-Length':String(Buffer.byteLength(options.body))}}),env);
 const employment='EMP-'+createHmac('sha256',env.SERVER_SECRET).update('employment:PERSONA:ADMIN').digest('base64url').slice(0,32);
 const forward=(before,after)=>relay({document:'empleos/'+employment,database:'(default)',project:'test',data:{before,after}},'https://test.invalid/internal/firestore-notice',env.GLD_FIRESTORE_NOTICE_SECRET,send);
 const absent={exists:false},snapshot=n=>({exists:true,updateTime:{seconds:1797876000,nanoseconds:n},data:()=>({empleo_id:employment,ciudad_ids:[],nombre:'Servicios',revision:n})});
 const version=()=>roleCommand({kind:'version267',collection:'empleos',id:employment});
 await forward(absent,snapshot(1));
 assert.equal((await version()).doc.revision,1);
 await forward(snapshot(1),snapshot(2));
 await forward(absent,snapshot(1));
 assert.equal((await version()).doc.revision,2);
 await forward(snapshot(2),absent);
 await forward(snapshot(1),snapshot(2));
 assert.equal((await version()).doc,null);
 assert.equal(JSON.parse(values.get('employment:record:v109:'+employment)).row,null);
 assert.equal(calls.length,originalCalls);
 for(const scope of ['admin','public'])values.set('territorio:'+scope+':v1',JSON.stringify(territory));
 const city=n=>({exists:true,updateTime:{seconds:1797876000,nanoseconds:n},data:()=>({...territory.ciudades[0],activa:true,revision:n})});
 const cityChange=(before,after)=>relay({document:'ciudades/D',database:'(default)',project:'test',data:{before,after}},'https://test.invalid/internal/firestore-notice',env.GLD_FIRESTORE_NOTICE_SECRET,send);
 await cityChange(city(1),city(2));
 const cities=()=>JSON.parse(values.get('territorio:admin:v1')).ciudades;
 assert.equal(cities()[0].revision,2);
 await cityChange(city(2),absent);
 await cityChange(city(1),city(2));
 assert.equal(cities().length,0);
 await cityChange(absent,city(3));
 assert.equal(cities()[0].revision,3);
 assert.equal(calls.length,originalCalls);

 const auxiliary=(document,data,n=4)=>relay({document,database:'(default)',project:'test',data:{before:absent,after:{...snapshot(n),data:()=>data}}},'https://test.invalid/internal/firestore-notice',env.GLD_FIRESTORE_NOTICE_SECRET,send);
 await auxiliary('planes_precios/CATALOGO',fixed.precios);
 const priceKey='catalogs:planes-prices:v1';
 assert.equal(JSON.parse(values.get(priceKey)).revision,1);
 // Una caída entre confirmación KV y SQLite no obliga a escribir de nuevo la fuente.
 const priceChange={...fixed.precios,revision:2};
 // Fallar únicamente la segunda actualización del fijo: la primera registra el pendiente.
 let fixedWrites=0;
 env.GLD_PUBLIC_CACHE.failSql=sql=>sql.startsWith('INSERT INTO gh_parts267')&&++fixedWrites===2;
 try{await assert.rejects(auxiliary('planes_precios/CATALOGO',priceChange,5),/Aviso sin confirmar 503/);}
 finally{env.GLD_PUBLIC_CACHE.failSql=null;}
 assert.equal(JSON.parse(values.get(priceKey)).revision,2);
 const noticeState=async()=>{
  const stub=env.GLD_PUBLIC_CACHE.get('firestore-notice-inbox-v276');
  const response=await stub.fetch(new Request('https://firestore-notices.internal/status'));
  assert.equal(response.status,200);const state=await response.json();
  assert.equal(state.metrics.rows_written,0);
  return state;
 };
 const pendingNotice=await noticeState();assert.equal(pendingNotice.prepared,true);assert.equal(pendingNotice.pending,1);assert.equal(pendingNotice.maxAttempts,1);
 // Sin reentrega del emisor: reinicio del actor y alarma sobre el diario persistido.
 const advanceNoticeAlarm=async()=>{
  const originalNow=Date.now;
  Date.now=()=>originalNow()+60000;
  try{env.GLD_PUBLIC_CACHE.evict('firestore-notice-inbox-v276');await env.GLD_PUBLIC_CACHE.runAlarms();}
  finally{Date.now=originalNow;}
 };
 await advanceNoticeAlarm();
 assert.equal((await noticeState()).pending,0);
 ghFixed=await req('GET','/superadmin/gh/fixed');
 assert.equal(ghFixed.status,200,JSON.stringify(ghFixed.body));
 assert.equal(ghFixed.body.precios.revision,2);
 // La baja lleva el mismo sello que la generación eliminada. Repetirla tras
 // caída SQL debe completar el fijo sin resucitar la versión anterior.
 const priceSnapshot={...snapshot(5),data:()=>priceChange};
 const deletePrice=()=>relay({document:'planes_precios/CATALOGO',database:'(default)',project:'test',data:{before:priceSnapshot,after:absent}},'https://test.invalid/internal/firestore-notice',env.GLD_FIRESTORE_NOTICE_SECRET,send);
 fixedWrites=0;
 env.GLD_PUBLIC_CACHE.failSql=sql=>sql.startsWith('INSERT INTO gh_parts267')&&++fixedWrites===2;
 try{await assert.rejects(deletePrice(),/Aviso sin confirmar 503/);}
 finally{env.GLD_PUBLIC_CACHE.failSql=null;}
 await deletePrice();
 ghFixed=await req('GET','/superadmin/gh/fixed');
 assert.equal(ghFixed.status,200,JSON.stringify(ghFixed.body));
 assert.equal(ghFixed.body.precios.revision,0);
 await auxiliary('planes_precios/CATALOGO',priceChange,5);
 assert.equal(JSON.parse(values.get(priceKey)).revision,0);
 // Catálogos auxiliares históricos sin id genérico: actualizarlos sin duplicación.
 for(const key of ['eventos','actividades'])values.set('catalogs:'+key+':v1',JSON.stringify({lugares:[{lugar_id:'D',nombre:'Anterior'}]}));
 failNextKvPut='catalogs:actividades:v1';
 await assert.rejects(auxiliary('lugares/D',{lugar_id:'D',nombre:'Dolores'}),/Aviso sin confirmar 503/);
 assert.equal(JSON.parse(values.get('catalogs:eventos:v1')).lugares.length,1);
 await advanceNoticeAlarm();
 for(const key of ['eventos','actividades']){
  const places=JSON.parse(values.get('catalogs:'+key+':v1')).lugares;
  assert.equal(places.length,1);assert.equal(places[0].nombre,'Dolores');
 }
 const placeSnapshot={...snapshot(4),data:()=>({lugar_id:'D',nombre:'Dolores'})};
 await relay({document:'lugares/D',database:'(default)',project:'test',data:{before:placeSnapshot,after:absent}},'https://test.invalid/internal/firestore-notice',env.GLD_FIRESTORE_NOTICE_SECRET,send);
 await auxiliary('lugares/D',{lugar_id:'D',nombre:'Dolores'});
 for(const key of ['eventos','actividades'])assert.equal(JSON.parse(values.get('catalogs:'+key+':v1')).lugares.length,0);
 assert.equal(calls.length,originalCalls);
 const backup=values.get(backupKey);
 assert.ok(backup&&!backup.includes('catalogos'));
 const shared=env.GLD_PUBLIC_CACHE.get('city-book-shared-v1'),sql=shared.state.storage.sql;
 const fixedBefore=sql.exec("SELECT value FROM gh_parts267 WHERE key='fixed'")[0].value;
 sql.exec("DELETE FROM gh_parts267 WHERE key='fixed'");
 env.GLD_PUBLIC_CACHE.evict('city-book-shared-v1');
 values.set(backupKey,JSON.stringify({...JSON.parse(backup),cipher:'AA'}));
 assert.equal((await req('GET','/superadmin/gh/fixed')).status,503);
 assert.equal(sql.exec("SELECT value FROM gh_parts267 WHERE key='fixed'").length,0);
 values.set(backupKey,backup);
 assert.equal((await req('GET','/superadmin/gh/fixed')).status,200);
 assert.equal(sql.exec("SELECT value FROM gh_parts267 WHERE key='fixed'")[0].value,fixedBefore);
 assert.equal(calls.length,originalCalls);
 for(const uncertain of [true,false]){
  const start=calls.length,revision=uncertain?0:1;
  if(uncertain)loseResponseAfterWriteFor='planes_precios/CATALOGO';
  else{
   fixedWrites=0;
   env.GLD_PUBLIC_CACHE.failSql=statement=>statement.startsWith('INSERT INTO gh_parts267')&&++fixedWrites===2;
  }
  const payload={revision,cambios_publicidad:{texto_comercial:[{titulo:'Recuperación',contenido:'Prueba '+revision}]}};
  try{
   const result=await req('POST','/superadmin/catalogs/prices',payload);
   assert.equal(result.status,503,JSON.stringify(result.body));
  }finally{env.GLD_PUBLIC_CACHE.failSql=null;}
  assert.equal(rows.get('planes_precios/CATALOGO').revision,revision+1);
  env.GLD_PUBLIC_CACHE.evict('city-book-shared-v1');
  await env.GLD_PUBLIC_CACHE.runAlarms();
  const recovered=await req('GET','/superadmin/gh/fixed');
  assert.equal(recovered.status,200,JSON.stringify(recovered.body));
  assert.equal(recovered.body.precios.revision,revision+1);
  assert.deepEqual(recovered.body.precios.precios.texto_comercial,payload.cambios_publicidad.texto_comercial);
  assert.deepEqual(calls.slice(start).map(x=>x.op),uncertain?['PATCH','GET']:['PATCH']);
 }
 const beforeCascade=calls.length;
 const removed=await roleCommand({kind:'commitPatches',entries:[{collection:'eventos',id:'E-CASCADE',remove:true,options:{updateTime:rows.get('eventos/E-CASCADE')._version}}]});
 assert.equal(removed.length,1);
 assert.deepEqual(calls.slice(beforeCascade).map(r=>[r.op,r.id,!!r.pre?.updateTime]),[['DELETE','E-CASCADE',true],['DELETE','P-CASCADE',true]]);
 assert.ok(rows.has('evento_programacion/P-OTHER'));
 assert.equal((await roleCommand({kind:'version267',collection:'evento_programacion',id:'P-CASCADE'})).doc,null);
 for(const [collection,id,expected] of [['actividades','A-CASCADE',['H-CASCADE']],['publicidades','AD-CASCADE',['S-CASCADE','M-CASCADE']]]){
  const start=calls.length;
  await roleCommand({kind:'commitPatches',entries:[{collection,id,remove:true,options:{updateTime:rows.get(collection+'/'+id)._version}}]});
  assert.deepEqual(calls.slice(start).map(r=>[r.op,r.id,!!r.pre?.updateTime]),[id,...expected].map(key=>['DELETE',key,true]));
 }
 // La preparación automática puede llegar antes de la alarma del diario.
 // Interrumpir el segundo PUT del precio, después del recibo y antes de
 // confirmar la copia comercial, para distinguir recuperación de relectura.
 const prepStart=calls.length;
 const priorPut=env.GLD_CACHE_KV.put;
 let priceWrites=0;
 env.GLD_CACHE_KV.put=async function(key,value,...args){
  if(key===priceKey&&++priceWrites===2)throw Error('Interrupción del PUT confirmado');
  return priorPut.call(this,key,value,...args);
 };
 const prepPayload={revision:2,cambios_publicidad:{texto_comercial:[{titulo:'Preparación automática',contenido:'Recibo confirmado'}]}};
 try{
  const result=await req('POST','/superadmin/catalogs/prices',prepPayload);
  assert.equal(result.status,503,JSON.stringify(result.body));
 }finally{env.GLD_CACHE_KV.put=priorPut;}
 assert.equal(rows.get('planes_precios/CATALOGO').revision,3);
 assert.equal(JSON.parse(values.get(priceKey)).source_pending,true);
 const pendingReceipt=sql.exec('SELECT receipt FROM commercial_intent276 WHERE key=?',priceKey)[0];
 assert.equal(JSON.parse(pendingReceipt.receipt).doc.revision,3);
 env.GLD_PUBLIC_CACHE.evict('city-book-shared-v1');
 const prepareResponse=await env.GLD_PUBLIC_CACHE.get('city-book-shared-v1').fetch(new Request('https://city-book-shared.internal/',{method:'POST',body:JSON.stringify({op:'city-book-catalog-action245',action:'prepare-commercial276',input:{},mark:true})}));
 await prepareResponse.json();
 assert.equal(sql.exec('SELECT receipt FROM commercial_intent276 WHERE key=?',priceKey).length,0,'La preparación resuelve el diario antes de recuperar otras autoridades');
 assert.equal(JSON.parse(values.get(priceKey)).revision,3);
 assert.deepEqual(calls.slice(prepStart).filter(x=>x.c==='planes_precios'&&x.id==='CATALOGO').map(x=>x.op),['PATCH'],'La preparación reutiliza el recibo, sin GET ni escritura duplicada');
 // La revisión posterior puede estar confirmada en KV, pero no en GH.
 // Un recibo anterior jamás debe cerrar el diario dejando el fijo pendiente.
 const commercialAction=async(action,input={})=>{
  const response=await env.GLD_PUBLIC_CACHE.get('city-book-shared-v1').fetch(new Request('https://city-book-shared.internal/',{method:'POST',body:JSON.stringify({op:'city-book-catalog-action245',action,input,mark:true})}));
  return response.json();
 };
 priceWrites=0;
 env.GLD_CACHE_KV.put=async function(key,value,...args){
  if(key===priceKey&&++priceWrites===2)throw Error('Interrupción del PUT confirmado');
  return priorPut.call(this,key,value,...args);
 };
 const supersededStart=calls.length;
 try{
  const result=await req('POST','/superadmin/catalogs/prices',{revision:3,cambios_publicidad:{texto_comercial:[{titulo:'Anterior',contenido:'Recibo antiguo'}]}});
  assert.equal(result.status,503,JSON.stringify(result.body));
 }finally{env.GLD_CACHE_KV.put=priorPut;}
 const oldReceipt=JSON.parse(sql.exec('SELECT receipt FROM commercial_intent276 WHERE key=?',priceKey)[0].receipt);
 assert.equal(oldReceipt.doc.revision,4);
 const latest={...oldReceipt.doc,revision:5,precios:{...oldReceipt.doc.precios,texto_comercial:[{titulo:'Posterior',contenido:'Edición confirmada'}]}};
 seed('planes_precios','CATALOGO',latest);
 const latestStamp=rows.get('planes_precios/CATALOGO')._version;
 fixedWrites=0;
 env.GLD_PUBLIC_CACHE.failSql=statement=>statement.startsWith('INSERT INTO gh_parts267')&&++fixedWrites===2;
 try{
  const interrupted=await commercialAction('commercial-notice276',{collection:'planes_precios',id:'CATALOGO',version:latestStamp,row:latest});
  assert.equal(interrupted.ok,false,JSON.stringify(interrupted));
 }finally{env.GLD_PUBLIC_CACHE.failSql=null;}
 assert.equal(JSON.parse(values.get(priceKey)).revision,5);
 assert.equal((await req('GET','/superadmin/gh/fixed')).status,503);
 env.GLD_PUBLIC_CACHE.evict('city-book-shared-v1');
 const resumed=await commercialAction('resume-commercial276');
 assert.equal(resumed.ok,true,JSON.stringify(resumed));
 const latestFixed=await req('GET','/superadmin/gh/fixed');
 assert.equal(latestFixed.status,200,JSON.stringify(latestFixed.body));
 assert.equal(latestFixed.body.precios.revision,5);
 assert.deepEqual(latestFixed.body.precios.precios.texto_comercial,latest.precios.texto_comercial);
 assert.deepEqual(calls.slice(supersededStart).filter(x=>x.c==='planes_precios').map(x=>x.op),['PATCH']);
 assert.equal(sql.exec('SELECT receipt FROM commercial_intent276 WHERE key=?',priceKey).length,0);
 // Una creación rechazada antes del commit sobre un documento retirado
 // deja un diario sin recibo. El GET de ausencia no debe borrar su lápida.
 rows.delete('planes_precios/CATALOGO');
 assert.equal((await commercialAction('commercial-notice276',{collection:'planes_precios',id:'CATALOGO',version:latestStamp,row:null})).ok,true);
 const absentBefore=calls.length;
 failNextWriteFor='planes_precios/CATALOGO';
 const failedCreate=await req('POST','/superadmin/catalogs/prices',{revision:0,cambios_publicidad:{texto_comercial:[{titulo:'No guardado',contenido:'Alta fallida'}]}});
 assert.equal(failedCreate.status,503,JSON.stringify(failedCreate.body));
 assert.equal(sql.exec('SELECT receipt FROM commercial_intent276 WHERE key=?',priceKey)[0].receipt,null);
 env.GLD_PUBLIC_CACHE.evict('city-book-shared-v1');
 const absentRecovered=await commercialAction('resume-commercial276');
 assert.equal(absentRecovered.ok,true,JSON.stringify(absentRecovered));
 const retiredPacket=JSON.parse(values.get(priceKey));
 assert.equal(retiredPacket.source_update_time,null);
 assert.equal(retiredPacket.source_deleted276,latestStamp);
 assert.equal(retiredPacket.revision,0);
 assert.equal((await commercialAction('commercial-notice276',{collection:'planes_precios',id:'CATALOGO',version:latestStamp,row:latest})).value.applied,false);
 assert.equal(JSON.parse(values.get(priceKey)).revision,0);
 assert.equal((await req('GET','/superadmin/gh/fixed')).body.precios.revision,0);
 assert.deepEqual(calls.slice(absentBefore).filter(x=>x.c==='planes_precios').map(x=>x.op),['GET']);
 env.GLD_PUBLIC_CACHE.failSql=statement=>/^(INSERT INTO|UPDATE OR IGNORE) hosting_cut_files223/.test(statement);
 try{
  const failed=await req('POST','/superadmin/catalogs/prestaciones',{items:[{prestacion_id:'rampa_final',nombre:'Rampa final',icono:'',activo:true,grupo:'Accesibilidad',esperado:null}]});
  assert.equal(failed.status,503,JSON.stringify(failed.body));
 }finally{env.GLD_PUBLIC_CACHE.failSql=null;}
 const pending=()=>sql.exec("SELECT part FROM gh_backup276 WHERE part='fixed' AND digest='publish'").length;
 assert.equal(pending(),1);
 const start=calls.length;
 env.GLD_PUBLIC_CACHE.evict('city-book-shared-v1');
 const replay=await commercialAction('resume-commercial276');
 assert.equal(replay.ok,true,JSON.stringify(replay));
 assert.equal(pending(),0);
 assert((await req('GET','/catalogs/public/guide')).body.prestaciones.some(item=>item.prestacion_id==='rampa_final'));
 assert.deepEqual(calls.slice(start),[]);
 // Un conflicto de alta, edición o baja debe actualizar las tres proyecciones antes del 409.
 const external='CAT_EXT',pathExternal='categorias/'+external;
 const editExternal=nombre=>req('POST','/superadmin/catalogs/categorias',{item:{categoria_id:external,nombre,activo:true}});
 const checkExternal=async expected=>{
  const admin=JSON.parse(values.get('admin:catalogs:v2'));
  const privateRows=(await req('GET','/superadmin/gh/fixed')).body.catalogos.categorias;
  const publicRows=(await req('GET','/catalogs/public/guide')).body.categorias;
  for(const list of [admin.categorias,privateRows,publicRows])assert.deepEqual(list.filter(r=>r.categoria_id===external).map(r=>r.nombre),expected);
  assert.equal(admin.catalog_source_versions267[pathExternal],rows.get(pathExternal)?._version);
 };
 const beginExternal=calls.length;
 for(const nombre of ['Alta externa','Modificación externa']){
  seed('categorias',external,{categoria_id:external,nombre,activo:true});
  assert.equal((await editExternal('Formulario anterior')).status,409);
  await checkExternal([nombre]);
 }
 rows.delete(pathExternal);
 assert.equal((await editExternal('No reponer')).status,409);
 await checkExternal([]);
 assert.equal((await editExternal('No reponer')).status,409);
 assert(!rows.has(pathExternal));
 assert.deepEqual(calls.slice(beginExternal).map(x=>[x.op,x.id]),Array(3).fill(['POINT',external]));
 assert.equal(JSON.parse(book.exec('SELECT metadata FROM city_book_gh_summary219 WHERE slot=1')[0].metadata).cutoff,1234);
 // Recuperación automática de respuesta perdida sin avisos ni reenvío del formulario.
 loseResponseAfterWriteFor='categorias/CAT1';
 const lost=await req('POST','/superadmin/catalogs/categorias',{item:{categoria_id:'CAT1',nombre:'Confirmada sin aviso',activo:true}});
 assert.equal(lost.status,503);
 const startLost=calls.length;
 env.GLD_PUBLIC_CACHE.evict('city-book-shared-v1');
 await env.GLD_PUBLIC_CACHE.runAlarms();
 assert.deepEqual(calls.slice(startLost).map(x=>[x.op,x.id]),[['POINT','CAT1']]);
 const reopenedCat=await req('GET','/catalogs/public/guide');
 assert.equal(reopenedCat.body.categorias.find(r=>r.categoria_id==='CAT1').nombre,'Confirmada sin aviso');
 assert.equal((await req('GET','/superadmin/gh/fixed')).body.catalogos.categorias.find(r=>r.categoria_id==='CAT1').nombre,'Confirmada sin aviso');
 await commercialAction('resume-commercial276');
 assert.equal(calls.length,startLost+1);
 const checkpointRevision=()=>JSON.parse(book.exec('SELECT metadata FROM city_book_gh_summary219 WHERE slot=1')[0].metadata).catalogRevision;
 const immediate=checkpointRevision();
 assert.notEqual(immediate,edition.catalogRevision);
 const archivePath='/confirmed/catalog/'+immediate;
 const confirmedBody=book.exec('SELECT body FROM hosting_cut_files223 WHERE cutoff=0 AND path=? AND part=-1',archivePath)[0].body;
 for(const hour of [4,16]){
  const cutoff=Date.UTC(2026,11,22,hour);
  const result=await env.GLD_PUBLIC_CACHE.get('city-book-shared-v1').fetch(new Request('https://city-book-shared.internal/',{method:'POST',body:JSON.stringify({op:'city-book-commit',archive:true,cutoff,gh_summary:{cutoff,manifest:{},cities:{},revisions:{},catalogRevision:edition.catalogRevision}})}));
  assert.equal(result.status,200,await result.text());
  assert.equal(checkpointRevision(),immediate);
  assert.equal(book.exec('SELECT body FROM hosting_cut_files223 WHERE cutoff=0 AND path=? AND part=-1',archivePath)[0].body,confirmedBody);
 }
 assert.equal(calls.length,startLost+1);
 console.log('PASS catálogos y avisos: recuperación puntual por ID sin listados, 0 lecturas ordinarias en altas/modificaciones/bajas, copia privada GH inmediata, control de drift, CAS 409 sin bloqueo, respuesta perdida protegida y concurrencia real.');
}finally{
 globalThis.fetch=originalFetch;
}
