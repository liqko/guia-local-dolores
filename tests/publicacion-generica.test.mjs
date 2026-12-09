import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {pathToFileURL} from 'node:url';
import bookTools from '../plataforma/paquete-ciudad.js';
import {aplicarCorte} from '../scripts/aplicar-corte-paquetes-ciudad.mjs';
import {source as workerSource} from './observabilidad/worker-source.mjs';
const worker=await import('data:text/javascript;base64,'+Buffer.from(workerSource).toString('base64'));
const {applyDelta,validBook,legacySchema,client}=bookTools;
const canonicalEmployment=worker.PUBLIC_FEATURES191.employment.rebuild;
const oldBook=city=>({city,revision:1,modules:Object.fromEntries(Object.entries(bookTools.lists).map(([name,[field]])=>[name,{success:true,[field]:[]}]))});
const readAt=root=>async path=>JSON.parse(await readFile(join(root,path),'utf8'));
async function stage(t){const root=await mkdtemp(join(tmpdir(),'gld-generic-'));t.after(()=>rm(root,{recursive:true,force:true}));await mkdir(join(root,'plataforma'));await writeFile(join(root,'plataforma/territorio-cache.js'),'const paquetes=/* GLD_CITY_BOOKS */ {};');return root;}
function actors(t,raw){
 worker.PUBLIC_FEATURES191.employment.rebuild=async()=>{};
 const actors=new Map();
 const env={GLD_CITY_BOOK_CAPTURE:'1',GLD_CACHE_KV:{get:async key=>raw.has(key)?JSON.stringify(raw.get(key)):null,put:async(key,value)=>raw.set(key,JSON.parse(value)),list:async({prefix})=>({keys:[...raw.keys()].filter(name=>name.startsWith(prefix)).map(name=>({name})),list_complete:true})}};
 env.GLD_PUBLIC_CACHE={idFromName:name=>name,get(name){if(!actors.has(name)){
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  actors.set(name,new worker.GldPublicCache119({storage:{sql:{exec(sql,...args){const stmt=db.prepare(sql);if(stmt.columns().length){const rows=stmt.all(...args);return Object.assign(rows,{rowsRead:rows.length});}stmt.run(...args);return [];}},transactionSync(fn){db.exec('BEGIN');try{const r=fn();db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}}}},env));
 }return {fetch:req=>actors.get(name).fetch(req)};}};
 const set=async(key,field,rows)=>{const stub=env.GLD_PUBLIC_CACHE.get('public-city-v119:'+key);const call=async body=>{const r=await stub.fetch(new Request('https://test.invalid',{method:'POST',body:JSON.stringify({key,...body})}));const j=await r.json();assert.equal(r.status,200,j.error);return j;};const {value:base}=await call({op:'get'});await call({op:'put',base,value:{[field]:rows}});};
 return {env,set,cache:{get:async key=>raw.get(key)||null}};
}
test('un tipo nuevo viaja del registro de origen al publicador y al lector sin editar esas piezas',async t=>{
 const cutoff=Date.parse('2026-11-12T04:00:00Z');let now=cutoff-1000;t.mock.method(Date,'now',()=>now);
 const raw=new Map([['territorio:public:v1',{ciudades:[{ciudad_id:'DOL'}]}],['catalogs:publicidad:v1',{ubicaciones:[{modulo:'INMUEBLES',ubicacion_id:'nueva'}]}]]);
 const {env,set,cache}=actors(t,raw);
 worker.PUBLIC_FEATURES191.inmuebles={store:{prefix:'inmuebles:city:v1:',module:'inmuebles',field:'ofertas',id:'inmueble_id',collection:'inmuebles'},field:'ofertas',id:'inmueble_id',metadata:[],project:async({cache,city})=>({success:true,ofertas:(await cache.get('inmuebles:city:v1:'+city))?.ofertas||[]})};
 t.after(()=>delete worker.PUBLIC_FEATURES191.inmuebles);
 await set('inmuebles:city:v1:DOL','ofertas',[{inmueble_id:'casa-ensayo',titulo:'Proyección pública de ensayo'}]);
 await set('efemerides:city:v2:DOL','efemerides',[{efemeride_id:'dia-ensayo',nombre:'Calendario de ensayo',tipo_fecha:'FIJA',mes:11,dia:12}]);
 const job={empleo_id:'empleo-ensayo',tipo:'OFREZCO',nombre:'Aviso de ensayo',puesto:'Administración',tags:[],ciudad_id:'DOL',ciudad_ids:['DOL'],desde:new Date(cutoff-86400000).toISOString(),hasta:new Date(cutoff+3600000).toISOString(),estado_moderacion:'PUBLICADO',contacto:{email:'publico@example.test'},suscriptor_id:'NO_PUBLICAR',contacto_privado:{email:'NO_PUBLICAR'}};
 await set('employment:city:v1:DOL','rows',[job,{...job,empleo_id:'pendiente',estado_moderacion:'PENDIENTE'},{...job,empleo_id:'adulto',contenido_adulto:true,revision_adulto:'APROBADO',nombre:'NO_PUBLICAR_ADULTO'}]);
 now=cutoff+1000;
 const cut=await worker.exportCityBookCut({env,cache,after:cutoff-86400000,cutoff,known:['DOL'],report:{}});
 assert(cut.schema.inmuebles);assert(cut.schema.ads_inmuebles);assert(cut.schema.ephemerides);assert(cut.schema.employment);
 assert(!JSON.stringify(cut).includes('NO_PUBLICAR'));assert(!JSON.stringify(cut).includes('"empleo_id":"pendiente"'));
 assert.equal(cut.cities[0].replacements.employment.rows.length,2);
 const previous={cutoff:cut.after,manifest:{DOL:{key:Buffer.from('DOL').toString('base64url'),revision:1,deltas:[]}}};
 const root=await stage(t),book=oldBook('DOL');
 const result=await aplicarCorte({previous,source:cut,readPublished:async()=>book,stage:root});
 const base='plataforma/paquetes-ciudad/'+result.manifest.DOL.key+'/';
 const published=await readAt(root)(base+'completo-2.json'),delta=await readAt(root)(base+'cambios-1-2.json');
 assert(validBook(published,'DOL'));assert.deepEqual(applyDelta(book,delta),published);assert.equal(published.modules.inmuebles.ofertas.length,1);
 const storage=new Map([['DOL',book]]),requests=[];
 const open=()=>client({manifest:()=>result.manifest.DOL,storage:{get:c=>storage.get(c),put:b=>storage.set(b.city,b)},fetchJson:async p=>{requests.push(p);return readAt(root)(p);}});
 assert.deepEqual(await open().get('DOL'),published);assert.equal(requests.length,1);assert.match(requests[0],/cambios-1-2/);
 await open().get('DOL');assert.equal(requests.length,1);
 assert.equal((await open().module('DOL','ads','INMUEBLES')).publicidades.length,0);
 // Sin editar ni guardar un empleo, su vencimiento debe generar una baja pública.
 now=cutoff+86400000+1000;
 const next=await worker.exportCityBookCut({env,cache,after:cutoff,cutoff:cutoff+86400000,known:['DOL'],knownSchema:cut.schema,report:{}});
 assert.equal(next.cities[0].replacements.employment.rows.length,0);
});
test('el contrato rechaza claves peligrosas, metadatos no declarados y cambios incompatibles',()=>{
 const book={...oldBook('DOL'),schema:legacySchema()};
 assert.throws(()=>applyDelta(book,{city:'DOL',from:1,revision:2,changes:{ads:{upsert:[],remove:[],metadata:{privado:'reservado'}}}}),/Metadatos/);
 assert(!validBook({...book,schema:JSON.parse('{"__proto__":{"field":"rows","id":"id","metadata":[]}}')},'DOL'));
 assert.throws(()=>applyDelta(book,{city:'DOL',from:1,revision:2,schema:{...legacySchema(),events:{field:'otra',id:'id',metadata:[]}},changes:{}}),/incompatible/);
});

test('la migración de Empleo lee la fuente una vez y excluye privados y no aprobados',async()=>{
 let reads=0;const packets=new Map();
 const row={empleo_id:'publicado',estado_moderacion:'PUBLICADO',hasta:'2040-01-01',ciudad_ids:['DOL','BAL'],contacto:{email:'publico@example.test'},contacto_privado:{email:'reservado'},suscriptor_id:'reservado'};
 await canonicalEmployment({db:{listCollection:async c=>{assert.equal(c,'empleos');reads++;return [row,{...row,empleo_id:'pendiente',estado_moderacion:'PENDIENTE'}];}},cache:{put:async(k,v)=>packets.set(k,v)}});
 assert.equal(reads,1);assert.equal(packets.size,2);assert.equal(packets.get('employment:city:v1:DOL').rows.length,1);assert(!JSON.stringify([...packets]).includes('reservado'));
});
test('un origen preparado después del cierre no inventa historia del corte anterior',async t=>{
 const cutoff=Date.parse('2026-11-12T04:00:00Z');let now=cutoff+1000;t.mock.method(Date,'now',()=>now);
 const raw=new Map(),{env}=actors(t,raw),record='EMP-'+('a'.repeat(32)),id=record+'__11111111-1111-1111-1111-111111111111';let rebuilt=0;
 worker.PUBLIC_FEATURES191.employment.rebuild=async({cache,env})=>{rebuilt++;env.__gldRequestReport119.source_versions119={['empleos/'+record]:'2026-11-10T00:00:00.000000000Z'};await cache.put('employment:city:v1:DOL',{version:1,ciudad_id:'DOL',rows:[{empleo_id:id,estado_moderacion:'PUBLICADO',hasta:'2040-01-01',ciudad_ids:['DOL']}]});};
 const actor=env.GLD_PUBLIC_CACHE.get('public-city-v119:employment:city:v1:DOL');
 const call=async body=>{const r=await actor.fetch(new Request('https://test.invalid',{method:'POST',body:JSON.stringify({key:'employment:city:v1:DOL',...body})}));return {status:r.status,data:await r.json()};};
 assert.equal((await call({op:'get'})).status,200);
 const early=await call({op:'city-book-read',to:Math.floor((cutoff-4*3600000)/86400000)});
 assert.equal(early.status,503);assert.match(early.data.error,/corte posterior/);
 now=cutoff+86400000+1000;
 const ready=await call({op:'city-book-read',to:Math.floor((cutoff+86400000-4*3600000)/86400000)});
 assert.equal(ready.status,200);assert.equal(ready.data.value.rows.length,1);assert.equal(rebuilt,1);
});

test('los anuncios vencen en la copia local respetando contrato, pieza y contenido vinculado',()=>{
 const window=worker.publicityWindow191({vigente_hasta:'2000-01-01'},{reglas_version:147,vigente_desde:'2026-11-01',vigente_hasta:'2026-11-30'},'2026-11-12');
 assert.equal(window.public_until,Date.parse('2026-11-13T02:59:59.999Z'));
 assert.equal(bookTools.visibleAt(window,{from:'public_from',until:'public_until'},Date.parse('2026-11-13T02:59:59Z')),true);
 assert.equal(bookTools.visibleAt(window,{from:'public_from',until:'public_until'},Date.parse('2026-11-13T03:00:00Z')),false);
 assert.equal(bookTools.visibleAt(window,{from:'public_from',until:'public_until'},Date.parse('2026-10-31T20:00:00Z')),false);
 assert.equal(bookTools.visibleAt({},undefined),true);
});

test('un corte bloqueado conserva la edición válida y rechaza publicar el estado posterior',async t=>{
 const cutoff=Date.parse('2026-11-27T04:00:00Z');let now=cutoff-1000;t.mock.method(Date,'now',()=>now);
 const raw=new Map([['territorio:public:v1',{ciudades:[{ciudad_id:'DOL'}]}]]);
 const {env,set,cache}=actors(t,raw);
 const key='guide:city:v1:DOL';
 await set(key,'anunciantes',[{anunciante_id:'ficha',nombre:'Antes'}]);
 const root=await stage(t),book=oldBook('DOL');
 const previous={cutoff:cutoff-86400000,manifest:{DOL:{key:'RE9M',revision:1,deltas:[]}}};
 await aplicarCorte({previous,source:{after:previous.cutoff,cutoff:previous.cutoff,complete:true,cities:[]},readPublished:async()=>book,stage:root,forceStage:true});
 const index='plataforma/paquetes-ciudad/publicacion.json';
 const installed=await readAt(root)(index);
 now=cutoff+60000;
 await set(key,'anunciantes',[{anunciante_id:'ficha',nombre:'Después'}]);
 const shared=env.GLD_PUBLIC_CACHE.get('city-book-shared-v1');
 const mark=()=>shared.fetch(new Request('https://test.invalid',{method:'POST',body:JSON.stringify({op:'city-book-mark-shared',kind:'ads'})}));
 assert.equal((await mark()).status,200);
 const args={env,cache,after:previous.cutoff,cutoff,known:['DOL'],report:{}};
 await assert.rejects(worker.exportCityBookCut(args),/después del cierre/);
 await assert.rejects(worker.exportCityBookCut({...args,recoverCurrent:true}),/posteriores al corte autorizado/);
 await assert.rejects(aplicarCorte({previous,source:{after:previous.cutoff,cutoff,recoveredAt:now,complete:true,cities:[]},readPublished:async()=>book,stage:root}),/datos actuales no autorizada/);
 assert.deepEqual(await readAt(root)(index),installed);

 now=cutoff+86400000+1000;
 let triggered=false;
 const racingCache={get:async key=>{if(!triggered){triggered=true;await mark();}return cache.get(key);}};
 await assert.rejects(worker.exportCityBookCut({...args,cutoff:cutoff+86400000,cache:racingCache}),/durante el corte/);
});

test('las rutas directas usan la última revisión confirmada y el estado presente sólo retira',async t=>{
 const cutoff=Date.parse('2026-11-27T04:00:00Z');
 t.mock.method(Date,'now',()=>cutoff+60000);
 const raw=new Map([['territorio:public:v1',{ciudades:[{ciudad_id:'DOL'}]}]]);
 const {env,set,cache}=actors(t,raw);
 const job=(empleo_id,nombre)=>({empleo_id,nombre,estado_moderacion:'PUBLICADO',desde:'2026-11-25',hasta:'2026-12-20',ciudad_ids:['DOL']});
 // El estado presente es la copia operativa del actor; la confirmación no reconstruye desde KV.
 await set('employment:city:v1:DOL','rows',[job('vigente','Edición posterior'),job('nuevo','Alta posterior')]);
 const coordinator=env.GLD_PUBLIC_CACHE.get('city-book-shared-v1');
 const commit=await coordinator.fetch(new Request('https://test.invalid',{method:'POST',body:JSON.stringify({
  op:'city-book-commit',cutoff,gh_summary:{cutoff,revisions:{DOL:7},cities:{DOL:{revision:7,eventos_vip:[],eventos_free:[],actividades:[],publicidad:[]}}}
 })}));
 assert.equal(commit.status,200,await commit.text());
 const fetches=[];
 const read=async url=>{
  fetches.push(url);
  // El lector vigente valida la edición completa, no sólo el módulo solicitado.
  const book=oldBook('DOL');
  book.revision=7;
  book.schema={...legacySchema(),employment:{field:'rows',id:'empleo_id',metadata:[]}};
  book.modules.employment={success:true,rows:[job('vigente','Edición confirmada'),job('revocado','Revocado')]};
  assert(validBook(book,'DOL'));
  return Response.json(book);
 };
 const open=(query,provider=read)=>{
  const url=new URL('https://test.invalid/empleo/publicas?ciudad_id=DOL'+query);
  return worker.routeCityDistribution232({path:url.pathname,url,request:new Request(url),env,cache,report:{operations:{}}},provider);
 };
 const result=await open('');
 assert.deepEqual((await result.json()).rows.map(row=>[row.empleo_id,row.nombre]),[['vigente','Edición confirmada']]);
 assert.match(fetches[0],/RE9M\/completo-7\.json$/);
 assert.deepEqual(await (await open('&vista=visibilidad')).json(),{success:true,rows:[{empleo_id:'vigente'}]});
 await assert.rejects(open('',async()=>Response.json({city:'DOL',revision:7,modules:{employment:{success:true,rows:[]}}})),/confirmada es inválida/);
 await assert.rejects(open('',async()=>Response.json({city:'DOL',revision:8})),/confirmada es inválida/);
 await assert.rejects(open('',async()=>new Response('',{status:404})),/confirmada no está disponible/);
});

test('la compuerta antecede al despacho de Empleo y el corte ordinario tiene un solo ejecutor',async()=>{
 const app=workerSource.slice(workerSource.indexOf('var app_main_v35_default ='));
 const gate=app.indexOf('await routeCityDistribution232(ctx)');
 assert(gate>=0&&gate<app.indexOf('await routeEmpleo109(ctx)')&&gate<app.indexOf('await routePublicV12('));
 const compiler=workerSource; // Verificar la autoridad en la fuente ejecutada, no en un compilador histórico.
 assert.match(compiler,/Number\(WORKER_VERSION\)>=232\|\|env\.GLD_CUT_EXECUTOR==='cloudflare'/);
 assert.match(compiler,/event_name!=='workflow_dispatch'/);
 assert.match(compiler,/hostingCoord223\(env,\{action:'check',owner,token\}\)/);
 const runtime=await readFile(new URL('../scripts/publicacion-worker-runtime.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(runtime,/recoverCurrent|read-public-recovery/);
});
