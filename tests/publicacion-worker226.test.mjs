import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const artifact=process.env.GLD_CUT_WORKER??'entregas/worker226.mjs';
const worker=await import('../'+artifact);
const confirmedOnly=artifact.endsWith('worker232.mjs');
test('Worker integrado: versión y Cron inactivo por defecto, sin bindings ni publicaciones',async()=>{
 const env=new Proxy({}, {get(_,key){if(key==='GLD_CUT_EXECUTOR')return undefined;throw Error('No debe acceder a '+String(key));}});
 assert.equal(await worker.default.scheduled({scheduledTime:Date.now()},env),undefined);
 const s=await readFile(artifact,'utf8');
 const version=artifact.match(/(?:^|[\\/])worker([1-9]\d*)\.mjs$/);
 assert.ok(version,'El nombre del compilado debe identificar la versión del Worker');
 assert.ok(s.includes("WORKER_VERSION = '"+version[1]+"'"),'La versión interna debe coincidir con el compilado');assert.match(s,/HostingCoordinator223/);assert.match(s,/runCloudflareCut223/);
});
test('Cron no arranca con configuración incompleta',async()=>{
 await assert.rejects(worker.default.scheduled({scheduledTime:Date.now()},{GLD_CUT_EXECUTOR:'cloudflare'}),/Activación incompleta/);
});

import {DatabaseSync} from 'node:sqlite';
import {generateKeyPairSync,createHash,createHmac} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createWebPublisher} from '../scripts/publicacion-runtime-web.mjs';
const DAY=86400000,cutoff=Date.UTC(2026,10,28,4),prefix='sites/anunciantes-guialocal',index='/plataforma/paquetes-ciudad/publicacion.json',territoryPath='/plataforma/territorio-cache.js';
async function fixture(t,{privateFail=false,releaseFailure='',territoryFail=false,territoryChanged=false,sameCut=false,foreignSwap=false,corruptDistributed=false,tamperFinalized=false,interruptAfterConfirmation=false,noticeDelivery}={}){
 let clock=cutoff+1000,alarm=null,seq=0,live=prefix+'/versions/base',posts=0,actual=0,reads=0,privateReads=0,created=0;
 let failPrivate=privateFail,failRelease=releaseFailure,failTerritory=territoryFail;
 t.mock.method(Date,'now',()=>clock);
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const map=new Map(),versions=new Map(),bodies=new Map(),actorStates=new Map();
 const m={sqlRead:0,sqlWrite:0,kvGet:0,kvPut:0,kvDelete:0,kvList:0,storageRead:0,storageWrite:0,alarmSet:0,alarmDelete:0,workerCron:0,doStub:0,alarmFire:0,hostingGet:0,hostingHead:0,hostingBytes:0,hostingApi:0,hostingApiResponseBytes:0,hostingUploadBytes:0,oauth:0,firestoreCalls:0};
 const storage={sql:{exec(s,...args){
 if(interruptAfterConfirmation&&s.startsWith('INSERT INTO hosting_lease223')&&JSON.parse(args[0]).intent?.authorized){
  interruptAfterConfirmation=false;throw Error('Interrupción después de confirmar SQLite');
 }
 const p=db.prepare(s);if(p.columns().length){const rows=p.all(...args);m.sqlRead+=rows.length;return Object.assign(rows,{rowsRead:rows.length,rowsWritten:0});}const r=p.run(...args);m.sqlWrite+=r.changes;return Object.assign([],{rowsRead:0,rowsWritten:r.changes});}},transactionSync(fn){db.exec('BEGIN');try{const r=fn();db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}},get:async k=>{m.storageRead++;return map.get(k);},put:async(k,v)=>{m.storageWrite++;map.set(k,v);},delete:async k=>{m.storageWrite++;map.delete(k);},getAlarm:async()=>alarm,setAlarm:async at=>{m.alarmSet++;alarm=at;},deleteAlarm:async()=>{m.alarmDelete++;alarm=null;}};
 const state={storage};
 const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const territory={success:true,version:1,paises:[],provincias:[],ciudades:[]};
 const raw=new Map(Object.entries({'admin:index:subscribers:v2':{version:2,results:[{id:'secret',suscriptor_id:'secret',nombre:'PRIVADO',fecha_nacimiento:'1990-01-01',activo:true}]},'admin:index:advertisers:v2':{version:2,results:[]},'territorio:admin:v1':territory,'territorio:public:v1':territory,'admin:gh:fixed:v169':{version:169,catalogos:{},reglas:{revision:0,reglas:{}},precios:{revision:0,precios:{}}}}));
 raw.set('catalogs:commerce:v1',{segmentos:[],categorias:[],actividades_clave:[],acciones:[],nodos:[],niveles_anunciante:[],prestaciones:[]});
 raw.set('admin:catalogs:v2',{niveles_anunciante:[]});
 raw.set('catalogs:planes-prices:v1',{precios:{niveles:{},funcionalidades:{}}});
 raw.set('admin:functional-settings:v1',{reglas:{}});
 const pairs=[['eventos','estado_moderacion','PENDIENTE'],['eventos','estado_moderacion','REVISION'],['actividades','aprobado',false],['solicitudes_anunciante','estado','PENDIENTE'],...['anunciantes','publicidades','promos','empleos'].map(c=>[c,'estado_moderacion','PENDIENTE']),...['empleos','promos','anunciantes','eventos','actividades','publicidades'].map(c=>[c,'revision_adulto','PENDIENTE']),...['PENDIENTE','EN_ATENCION'].map(v=>['solicitudes_soporte','estado',v])];
 for(const [c,f,v]of pairs){const k='panel:query:v48:'+c+':'+(c==='solicitudes_soporte'||['estado_moderacion','ciudad_id','aprobado','revision_adulto'].includes(f)?f+':':'')+encodeURIComponent(String(v));raw.set(k,{version:48,data:[],revision:''});}
 const env={GLD_CUT_EXECUTOR:'cloudflare',GLD_HOSTING_COORDINATION:'1',GLD_CITY_BOOK_CAPTURE:'1',GLD_HOSTING_CLIENT_EMAIL:'fixture@example.test',GLD_HOSTING_PRIVATE_KEY:privateKey.export({type:'pkcs8',format:'pem'}),SERVER_SECRET:'fixture',
 GLD_CACHE_KV:{async get(k){m.kvGet++;if(k==='admin:index:subscribers:v2'){privateReads++;if(failPrivate)throw Error('private unavailable');}if(k==='territorio:public:v1'&&failTerritory)throw Error('territory unavailable');return raw.has(k)?JSON.stringify(raw.get(k)):null;},async put(k,v){m.kvPut++;raw.set(k,JSON.parse(v));},async delete(k){m.kvDelete++;raw.delete(k);},async list({prefix}){m.kvList++;return {keys:[...raw.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true};}}};
 if(noticeDelivery)env.GLD_PUBLICATION_NOTICES={fetch:noticeDelivery};
 let actor=new worker.GldPublicCache119(state,env);
 env.GLD_PUBLIC_CACHE={idFromName:n=>n,get:n=>{if(n==='private-access-v201:principal')return {fetch:async()=>Response.json({value:{policy:null,state:{version:0}}})};assert.equal(n,'city-book-shared-v1');return {fetch:r=>{m.doStub++;return actor.fetch(r);}};}};
 const template=(await readFile('plataforma/territorio-cache.js','utf8'));
 const web=createWebPublisher({initial:[['/stage/plataforma/territorio-cache.js',template]]});
 await web.preparePublicTerritory({file:'/stage/plataforma/territorio-cache.js',read:async()=>Response.json(territoryChanged?{...territory,version:2}:territory)});
 const terr=(await web.io.readFile('/stage/plataforma/territorio-cache.js','utf8')).replace('/* GLD_CITY_BOOKS */ {}','/* GLD_CITY_BOOKS */ JSON.parse("{}")');
 const hashOf=b=>createHash('sha256').update(b).digest('hex');
 const stored=(body)=>{const bytes=gzipSync(body),hash=hashOf(bytes);bodies.set(hash,bytes);return hash;};
 const files=new Map([[index,stored(JSON.stringify({cutoff:sameCut?cutoff:cutoff-DAY,manifest:{}}))],[territoryPath,stored(terr)],['/plataforma/administracion.html',stored('SOFTWARE EXISTENTE')],['/sitemap.xml',stored('SEO EXISTENTE')]]);
 versions.set(live,{status:'FINALIZED',files,config:{cleanUrls:true}});

 const reply=(v,status=200)=>Response.json(v,{status});
 const hostFetch=async(input,opt={})=>{
  const u=new URL(input instanceof Request?input.url:input),method=opt.method??'GET';
  reads++;
  if(u.hostname==='oauth2.googleapis.com'){assert.equal(method,'POST');return reply({access_token:'fixture-token',expires_in:3600});}
  if(u.hostname==='anunciantes-guialocal.web.app'){
   if(corruptDistributed&&actual>0&&u.pathname===territoryPath)return new Response('copia truncada');
   const h=versions.get(live).files.get(u.pathname);if(!h)return new Response(null,{status:404});
   // Otra publicación activa una versión distinta justo después de que el corte leyó el índice.
   if(foreignSwap&&u.pathname===index){foreignSwap=false;const foreign=prefix+'/versions/ajena';versions.set(foreign,{status:'FINALIZED',files:new Map([...versions.get(live).files,[index,stored(JSON.stringify({cutoff:cutoff-DAY,manifest:{},ajena:true}))]]),config:{cleanUrls:true}});live=foreign;}
   const b=gunzipSync(bodies.get(h));// ETag débil y ajeno al contenido: el corte debe ignorarlo y calcular la huella del contenido.
   return new Response(method==='HEAD'?null:b,{headers:{etag:'W/"'+'0'.repeat(64)+'-br"'}});
  }
  if(u.hostname==='upload-firebasehosting.googleapis.com'){const hash=u.pathname.split('/').at(-1);const b=Buffer.from(opt.body);assert.equal(hashOf(b),hash);bodies.set(hash,b);return new Response('');}
  assert.equal(u.hostname,'firebasehosting.googleapis.com','No se permite tráfico externo de la simulación');
  assert.equal(opt.headers.Authorization,'Bearer fixture-token');
  const p=u.pathname.replace('/v1beta1/','');
  if(p===prefix+'/channels/live/releases'){
   if(method==='GET')return reply({releases:[{version:{name:live}}]});
   if(method==='POST'){posts++;const v=u.searchParams.get('versionName');assert.equal(versions.get(v)?.status,'FINALIZED');
    if(confirmedOnly&&versions.get(v).files.get(index)!==versions.get(live).files.get(index)){
     const staged=JSON.parse(gunzipSync(bodies.get(versions.get(v).files.get(index))).toString());
     const confirmed=db.prepare('SELECT cutoff FROM city_book_state WHERE slot=1').get();
     assert.equal(confirmed.cutoff,staged.cutoff,'El Worker confirma antes de que Firebase exponga el archivo');
    }
    if(failRelease==='before'||failRelease==='always-before'){if(failRelease==='before')failRelease='';throw Error('transport before activation');}
    if(live!==v){live=v;actual++;}
    if(failRelease==='after'){failRelease='';throw Error('transport after activation');}
    return reply({version:{name:v}});
   }
  }
  if(p===prefix+'/versions'&&method==='POST'){const name=prefix+'/versions/candidate'+(++seq);created++;versions.set(name,{status:'CREATED',files:new Map(),config:JSON.parse(opt.body).config});return reply({name});}
  if(p.endsWith('/files')){const v=versions.get(p.slice(0,-6));assert(v);return reply({files:[...v.files].map(([path,hash])=>({path,hash}))});}
  if(p.endsWith(':populateFiles')){const v=versions.get(p.slice(0,-14));assert(v);for(const [path,h]of Object.entries(JSON.parse(opt.body).files))v.files.set(path,h);return reply({uploadRequiredHashes:[...new Set([...v.files.values()].filter(h=>!bodies.has(h)))],uploadUrl:'https://upload-firebasehosting.googleapis.com/upload'});}
  const v=versions.get(p);assert(v,'Unknown Hosting operation '+method+' '+p);
  if(method==='PATCH'){v.status=JSON.parse(opt.body).status;if(tamperFinalized)v.files.set(index,stored('{}'));return reply({status:v.status});}
  if(method==='GET')return reply({status:v.status,config:v.config});
  assert.fail(method+' '+p);
 };
 t.mock.method(globalThis,'fetch',async(input,opt={})=>{
  const u=new URL(input instanceof Request?input.url:input),method=opt.method??'GET';
  if(u.hostname==='oauth2.googleapis.com')m.oauth++;
  if(u.hostname==='firestore.googleapis.com'){m.firestoreCalls++;throw Error('Fixture: Firestore no autorizado');}
  if(u.hostname==='anunciantes-guialocal.web.app'){if(method==='HEAD')m.hostingHead++;else m.hostingGet++;}
  if(u.hostname==='firebasehosting.googleapis.com'||u.hostname==='upload-firebasehosting.googleapis.com')m.hostingApi++;
  if(u.hostname==='upload-firebasehosting.googleapis.com')m.hostingUploadBytes+=Buffer.byteLength(opt.body);
  const r=await hostFetch(input,opt);
  const bytes=(await r.clone().arrayBuffer()).byteLength;
  if(u.hostname==='anunciantes-guialocal.web.app')m.hostingBytes+=bytes;
  if(u.hostname==='firebasehosting.googleapis.com'||u.hostname==='upload-firebasehosting.googleapis.com')m.hostingApiResponseBytes+=bytes;
  return r;
 });
 const coord=async input=>{const res=await actor.fetch(new Request('https://hosting-coordinator.internal/',{method:'POST',body:JSON.stringify(input)}));const data=await res.json();assert.equal(res.status,200,data.error);return data;};
 const run=(at=clock)=>{clock=at;m.workerCron++;return worker.default.scheduled({scheduledTime:clock},env);};
 const fire=async at=>{assert(alarm!==null,'Debe quedar alarma persistida');clock=at??Math.max(clock,alarm);alarm=null;m.alarmFire++;return actor.alarm();};
 const stateOf=async stamp=>(await coord({action:'status',cutoff:stamp})).state;
 const indexOf=()=>JSON.parse(gunzipSync(bodies.get(versions.get(live).files.get(index))).toString());
 return {run,fire,coord,stateOf,indexOf,alarm:()=>alarm!==null&&alarm>=Math.floor((clock-4*3600000)/DAY)*DAY+4*3600000+DAY?null:alarm,watchdog:()=>alarm,clock:()=>clock,restart:()=>{actor=new worker.GldPublicCache119(state,env);},setPrivateFail:v=>failPrivate=v,setTerritoryFail:v=>failTerritory=v,setCorruptDistributed:v=>corruptDistributed=v,
  makeUrgentCandidate(){const expected=live,version=prefix+'/versions/urgent'+(++seq);versions.set(version,{status:'FINALIZED',files:new Map(versions.get(live).files),config:{cleanUrls:true}});return {expected,version};},setReleaseFailure:v=>failRelease=v,
  async seedInstalledBooks(books){
   const manifest=Object.fromEntries(books.map(book=>[book.city,{key:Buffer.from(book.city).toString('base64url'),revision:book.revision,deltas:[]}]));
   const revisions=Object.fromEntries(books.map(book=>[book.city,book.revision]));
   const cities=Object.fromEntries(books.map(book=>[book.city,{revision:book.revision,eventos_vip:[],eventos_free:[],actividades:[],publicidad:[]}]));
   const commit=await actor.fetch(new Request('https://public-cache.internal/',{method:'POST',body:JSON.stringify({op:'city-book-commit',cutoff,gh_summary:{cutoff,manifest,revisions,cities}})}));
   assert.equal(commit.status,200,await commit.text());
   await coord({action:'status',cutoff});
   const phase={phase:'done',nextAt:0,attempts:1};
   db.prepare('INSERT INTO hosting_cut223(cutoff,value) VALUES(?,?)').run(cutoff,JSON.stringify({cutoff,public:phase,private:phase}));
   const hosted=versions.get(live).files;
   hosted.set(index,stored(JSON.stringify({cutoff,manifest})));
   for(const book of books)hosted.set('/plataforma/paquetes-ciudad/'+manifest[book.city].key+'/completo-'+book.revision+'.json',stored(JSON.stringify(book)));
   return {manifest,
    replace(path,body){const previous=hosted.get(path);hosted.set(path,stored(body));return ()=>hosted.set(path,previous);},
    rows:()=>db.prepare('SELECT path,part,body FROM hosting_cut_files223 WHERE cutoff=0 ORDER BY path,part').all(),
   };
  },
  setCommercial:async label=>{
   raw.set('catalogs:commerce:v1',{...raw.get('catalogs:commerce:v1'),segmentos:[{segmento_id:label}],categorias:[{categoria_id:label}],terminos_busqueda:[{termino_id:label,nombre:label==='A'?'facturas':'panadería',tipo:'producto',sinonimos:'medialunas',relacionados:'panadería',activo:true},{termino_id:'oculto',nombre:'No publicar',tipo:'servicio',activo:false}]});
   raw.set('catalogs:planes-prices:v1',{precios:{niveles:{1:{importe:label==='A'?100:200,publico:true}}}});
   raw.set('admin:functional-settings:v1',{reglas:{EVENTOS:{activas_max:label==='A'?2:3}}});
   const marked=await actor.fetch(new Request('https://public-cache.internal/',{method:'POST',body:JSON.stringify({op:'city-book-mark-shared',kind:'commercial'})}));
   assert.equal(marked.status,200);
  },
  loseCommercial:()=>db.prepare("DELETE FROM hosting_cut_files223 WHERE cutoff=0 AND path='/confirmed/catalog/'||(SELECT json_extract(metadata,'$.catalogRevision') FROM city_book_gh_summary219 WHERE slot=1)").run(),
  sql:db,
  metrics:()=>({...m,posts,actual,created}),counts:()=>({posts,actual,created,reads,privateReads}),assertSoftware(){for(const key of ['/plataforma/administracion.html','/sitemap.xml'])assert.equal(versions.get(live).files.get(key),files.get(key));for(const [path,hash]of versions.get(live).files)assert(!gunzipSync(bodies.get(hash)).toString().includes('PRIVADO'));},env};
}
test('Worker 232 bloquea la URL directa si el archivo finalizado difiere de la preparación',async t=>{
 if(!confirmedOnly)return;
 const f=await fixture(t,{tamperFinalized:true});
 const state=await f.run();
 assert.equal(state.public,'pending');
 assert.equal(f.counts().posts,0);
 assert.equal(f.indexOf().cutoff,cutoff-DAY);
 assert.match((await f.stateOf(cutoff)).public.error,/huella/);
});
test('Worker 232 retoma una confirmación persistida antes del POST de Hosting',async t=>{
 if(!confirmedOnly)return;
 const f=await fixture(t,{interruptAfterConfirmation:true});
 assert.equal((await f.run()).public,'pending');
 assert.equal(f.counts().posts,0);
 const confirmed=await worker.default.fetch(new Request('https://test.invalid/publication/confirmed'),f.env);
 assert.equal((await confirmed.json()).cutoff,cutoff);
 f.restart();
 await f.fire(cutoff+21*60000);
 assert.equal(f.counts().posts,1);
 assert.equal((await f.stateOf(cutoff)).public.phase,'done');
});
test('Worker 232 rescata automáticamente la última copia aprobada si KV difiere',async t=>{
 if(!confirmedOnly)return;
 const f=await fixture(t);
 const payload=JSON.parse(await readFile('scripts/catalogo-comercial-232-confirmado.json','utf8'));
 const reads=[];
 const kv=f.env.GLD_CACHE_KV,get=kv.get.bind(kv);
 kv.get=async key=>{reads.push(key);return get(key);};
 const url='https://preview.invalid/catalogs/public/guide';
 const cold=await worker.default.fetch(new Request(url),f.env);
 assert.equal(cold.status,200);
 assert.deepEqual(await cold.json(),payload);
 assert.deepEqual(reads.sort(),['admin:catalogs:v2','admin:functional-settings:v1','catalogs:commerce:v1','catalogs:planes-prices:v1'].sort());
 assert.equal(f.metrics().firestoreCalls,0);
 assert.equal(f.metrics().hostingGet,0);
 const who=Buffer.from(JSON.stringify({sid:'principal',rol:'SUPERADMIN_PRINCIPAL',persistent:true})).toString('base64url');
 const signature=createHmac('sha256',f.env.SERVER_SECRET).update(who).digest('base64url');
 const approve=huella=>worker.default.fetch(new Request('https://preview.invalid/superadmin/publication/daily-recovery',{
  method:'POST',headers:{Authorization:'Bearer '+who+'.'+signature},body:JSON.stringify({confirmar:true,accion:'incorporar_catalogo',huella})
 }),f.env);
 const exact=createHash('sha256').update(JSON.stringify(payload)).digest('hex');
 assert.equal((await approve('0'.repeat(64))).status,409);
 const approved=await approve(exact);assert.equal(approved.status,200,await approved.clone().text());
 assert.equal((await approve(exact)).status,200);
 f.restart();
 const count=reads.length;
 const read=await worker.default.fetch(new Request(url),f.env);
 assert.equal(reads.length,count);
 assert.equal(read.status,200);
 assert.equal(read.headers.get('X-GLD-Publication-Cutoff'),null);
 assert.equal(read.headers.get('X-GLD-Commercial-Approved-At'),String(f.clock()));
 assert.deepEqual(await read.json(),payload);
 await f.run();
 const ordinary=await worker.default.fetch(new Request('https://preview.invalid/catalogs/public/guide'),f.env);
 assert.equal(ordinary.headers.get('X-GLD-Publication-Cutoff'),String(cutoff));
});
test('Worker 232 sirve el catálogo comercial íntegro por corte y vuelve al respaldo si falla el vigente',async t=>{
 if(!confirmedOnly)return;
 const f=await fixture(t);
 const url='https://worker.invalid/catalogs/public/guide';
 const request=()=>worker.default.fetch(new Request(url),f.env);
 const commercial=async stamp=>{
  const before=f.metrics();
  const response=await request();
  assert.equal(response.status,200,await response.clone().text());
  assert.equal(response.headers.get('X-GLD-Publication-Cutoff'),String(stamp));
  const after=f.metrics();
  for(const field of ['kvGet','kvPut','firestoreCalls','hostingGet','hostingApi'])assert.equal(after[field],before[field],field);
  return response.json();
 };
 assert.equal((await request()).status,200);
 // El primer corte sólo puede incluir la configuración preparada antes del cierre.
 await f.run();
 assert.equal((await commercial(cutoff)).segmentos.length,0);
 await f.setCommercial('A');
 assert.equal((await commercial(cutoff)).segmentos.length,0);
 await f.run(cutoff+DAY+1000);
 const a=await commercial(cutoff+DAY);
 assert.equal(a.segmentos[0].segmento_id,'A');
 assert.equal(a.categorias[0].categoria_id,'A');
 assert.equal(a.precios.niveles['1'],100);
 assert.deepEqual(a.terminos_busqueda,[{termino_id:'A',nombre:'facturas',tipo:'producto',sinonimos:'medialunas',relacionados:'panadería',referencia_id:''}]);
 assert.equal(a.funcionalidades_parametros.EVENTOS.activas_max,2);
 await f.setCommercial('B');
 assert.deepEqual(await commercial(cutoff+DAY),a);
 await f.run(cutoff+2*DAY+1000);
 const b=await commercial(cutoff+2*DAY);
 assert.equal(b.precios.niveles['1'],200);
 assert.equal(b.terminos_busqueda[0].termino_id,'B');
 f.restart();
 f.loseCommercial();
 assert.deepEqual(await commercial(cutoff+DAY),a);
});
test('Worker 232 incorpora las copias instaladas de forma reanudable y conserva exactamente sus datos',async t=>{
 if(!confirmedOnly)return;
 const f=await fixture(t);
 const moduleFields={guide:'results',events:'events',promos:'promos',activities:'actividades',ads:'publicidades',pharmacy:'ciclos'};
 const city=city=>({city,revision:1,modules:Object.fromEntries(Object.entries(moduleFields).map(([name,field])=>[name,{success:true,[field]:[]}]))});
 const a=city('DOL'),b=city('BAL');
 const row={anunciante_id:'seguro',nombre:''};
 a.modules.guide.results.push(row);
 const lead=JSON.stringify(a).indexOf('"nombre":"')+'"nombre":"'.length;
 row.nombre='a'.repeat(65535-lead)+'🌊 después del límite SQLite';
 const source=await f.seedInstalledBooks([a,b]);
 const run=()=>f.coord({action:'manual-run',by:'principal'});
 const restoreIndex=source.replace(index,JSON.stringify({cutoff:cutoff+DAY,manifest:source.manifest}));
 await assert.rejects(run(),/Hosting no coincide/);
 assert.equal(source.rows().length,0);
 restoreIndex();
 const bPath='/plataforma/paquetes-ciudad/'+source.manifest.BAL.key+'/completo-1.json';
 const restoreBook=source.replace(bPath,'{"city":"BAL","revision":1}');
 await assert.rejects(run(),/Archivo de edición inválido/);
 assert(!source.rows().some(row=>row.path==='/confirmed/previous.json'));
 restoreBook();
 f.restart();
 assert.equal((await run()).result.ok,true);
 const result=source.rows();
 const restored=result.filter(row=>row.path==='/confirmed/city/'+source.manifest.DOL.key+'/1'&&row.part>=0).map(row=>row.body).join('');
 assert.equal(restored,JSON.stringify(a));
 assert.equal(result.filter(row=>row.path.startsWith('/confirmed/city/')&&row.part===-1).length,2);
 assert.equal(result.find(row=>row.path==='/confirmed/previous.json').body,'null');
 // El índice embebido puede seguir en una revisión previa tras una urgencia.
 const territory=await worker.default.fetch(new Request('https://worker.invalid/territory/public'),f.env);
 assert.equal(territory.status,200);
 assert.equal(territory.headers.get('X-GLD-Publication-Cutoff'),String(cutoff));
 const before=f.metrics();
 assert.equal((await run()).result.ok,true);
 assert.deepEqual(source.rows(),result);
 const after=f.metrics();
 assert.equal(after.posts,0);
 assert.equal(after.hostingGet,before.hostingGet);
 assert.equal(after.hostingApi,before.hostingApi);
});
test('Worker compilado con Cron activo: corte real simulado y alarma retirada; llamadas concurrentes no duplican',async t=>{
 const f=await fixture(t);
 const reports=await Promise.all([f.run(),f.run()]);assert(reports.every(x=>x.public==='done'&&x.private==='done'));
 assert.equal(f.indexOf().cutoff,cutoff);assert.equal(f.counts().actual,1);assert.equal(f.counts().created,1);assert.equal(f.alarm(),null);
 const before=f.metrics();await f.run();const after=f.metrics();
 for(const key of ['hostingApi','hostingGet','hostingHead','hostingUploadBytes','firestoreCalls','kvGet','kvPut','alarmSet','posts']){
  assert.equal(after[key],before[key],key+' debe quedar intacto al repetir el corte confirmado');
 }
 f.assertSoftware();
});
test('Worker 232 reintenta el aviso de fallo y acredita después el aviso de resolución',async t=>{
 if(!artifact.endsWith('worker232.mjs'))return;
 const calls=[];
 const f=await fixture(t,{territoryChanged:true,corruptDistributed:true,noticeDelivery:async request=>{
  const event=await request.json();
  assert.equal(request.headers.get('Idempotency-Key'),event.id);
  calls.push(event);
  return calls.length===1?new Response(null,{status:503}):Response.json({delivered:true,id:calls.length===2?'otro-aviso':event.id,receipt:'recepcion-'+calls.length});
 }});
 assert.equal((await f.run()).public,'pending');
 assert.deepEqual(calls.map(x=>[x.part,x.kind]),[['public','failed']]);
 const queued=(await f.coord({action:'manual-status'})).notices;
 assert.equal(queued.pending.id,calls[0].id);
 assert.equal(queued.lastConfirmed,null);
 f.setCorruptDistributed(false);
 f.restart();
 await f.fire();
 assert.equal((await f.stateOf(cutoff)).public.phase,'done');
 assert.deepEqual(calls.map(x=>[x.part,x.kind]),[['public','failed'],['public','failed']]);
 await f.fire();
 assert.deepEqual(calls.map(x=>[x.part,x.kind]),[['public','failed'],['public','failed'],['public','failed'],['public','resolved']]);
 assert.equal(calls[0].id,calls[1].id);
 assert.equal(calls[0].id,calls[2].id);
 await f.run();
 assert.equal(calls.length,4);
 f.restart();
 const confirmed=(await f.coord({action:'manual-status'})).notices;
 assert.equal(confirmed.pending,null);
 assert.deepEqual(confirmed.lastConfirmed,{id:calls[3].id,cutoff,part:'public',kind:'resolved',receipt:'recepcion-4',confirmed_at:f.clock()});
});
test('Worker 232 conserva SQLite confirmado si Hosting responde truncado y reintenta sin reactivar',async t=>{
 if(!artifact.endsWith('worker232.mjs'))return;
 const f=await fixture(t,{territoryChanged:true,corruptDistributed:true});
 const first=await f.run();
 assert.equal(first.public,'pending');
 assert.equal((await f.stateOf(cutoff)).public.phase,'released');
 assert.equal(f.counts().posts,1);
 assert(f.alarm());
 const unbound=(await f.coord({action:'manual-status'})).notices;
 assert.equal(unbound.pending.kind,'failed');
 assert.equal(unbound.pending.attempts,0);
 assert.equal(unbound.lastConfirmed,null);
 assert.deepEqual(unbound.incidents,[{cutoff,part:'public',at:f.clock(),resolved_at:null}]);
 assert.equal((await worker.default.fetch(new Request('https://test.invalid/territory/public'),f.env)).status,200);
 f.setCorruptDistributed(false);
 f.restart();
 await f.fire();
 assert.equal((await f.stateOf(cutoff)).public.phase,'done');
 assert.equal(f.counts().posts,1);
 assert.equal(f.metrics().firestoreCalls,0);
 const status=await f.coord({action:'manual-status'});
 assert.equal(status.notices.incidents[0].resolved_at,f.clock());
 const confirmed=await worker.default.fetch(new Request('https://test.invalid/territory/public'),f.env);
 assert.equal(confirmed.status,200);
 assert.equal(confirmed.headers.get('X-GLD-Publication-Cutoff'),String(cutoff));
 const initial=await confirmed.json();
 f.setTerritoryFail(true);
 await f.run(cutoff+DAY+1000);
 const retained=await worker.default.fetch(new Request('https://test.invalid/territory/public'),f.env);
 assert.equal(retained.headers.get('X-GLD-Publication-Cutoff'),String(cutoff));
 assert.deepEqual(await retained.json(),initial);
});
test('Worker 232 recupera un cron omitido con la alarma persistida del corte siguiente',async t=>{
 if(!artifact.endsWith('worker232.mjs'))return;
 const f=await fixture(t);
 await f.run();
 assert.equal(f.watchdog(),cutoff+DAY+60000);
 f.restart();
 await f.fire();
 assert.equal((await f.stateOf(cutoff+DAY)).public.phase,'done');
 assert.equal((await f.stateOf(cutoff+DAY)).private.phase,'done');
 assert.equal(f.watchdog(),cutoff+2*DAY+60000);
 assert.equal(f.metrics().workerCron,1);
 const missed=(await f.coord({action:'manual-status'})).notices.incidents;
 assert.deepEqual(missed.map(({cutoff:stamp,resolved_at})=>[stamp,resolved_at]),[
  [cutoff+DAY,f.clock()],[cutoff+DAY,f.clock()]
 ]);
});
test('Worker compilado: falla privada y pérdida de respuesta pública, reinicio y cambio de día recuperan sin repetir versión',async t=>{
 const f=await fixture(t,{privateFail:true,releaseFailure:'after'});await f.run();
 assert.equal((await f.stateOf(cutoff)).public.phase,'finalized');assert.equal((await f.stateOf(cutoff)).private.phase,'pending');assert.equal(f.counts().posts,1);assert(f.alarm());
 f.restart();f.setPrivateFail(false);await f.fire(cutoff+DAY+1000);
 assert.equal((await f.stateOf(cutoff)).public.phase,'done');assert.equal((await f.stateOf(cutoff+DAY)).public.phase,'done');assert.equal((await f.stateOf(cutoff+DAY)).private.phase,'done');
 assert.equal(f.counts().posts,2,'una activación lógica por día');assert.equal(f.indexOf().cutoff,cutoff+DAY);assert.equal(f.alarm(),null);f.assertSoftware();
});
test('Worker compilado: alarma automática tras error previo a activar, conserva borrador y permite propietario posterior',async t=>{
 const f=await fixture(t,{releaseFailure:'before'});await f.run();assert(f.alarm());assert.equal(f.counts().actual,0);
 assert.equal((await f.coord({action:'acquire',owner:'gh:45:code'})).busy,true);
 f.restart();await f.fire(cutoff+21*60000);
 assert.equal(f.counts().actual,1);assert.equal(f.counts().created,1);assert.equal((await f.stateOf(cutoff)).public.phase,'done');
 const acquired=await f.coord({action:'acquire',owner:'gh:46:code'});assert(acquired.token);await f.coord({action:'release',owner:'gh:46:code',token:acquired.token});f.assertSoftware();
});
test('Worker compilado: presupuesto de tres intentos; sin consultas periódicas una vez agotado',async t=>{
 const f=await fixture(t,{territoryFail:true,privateFail:true});await f.run();
 let count=0;while(f.alarm()!==null&&count++<8)await f.fire();
 const s=await f.stateOf(cutoff);assert.equal(s.private.attempts,3);assert.equal(s.public.attempts,3);assert.equal(f.alarm(),null);assert.equal(f.counts().posts,0);assert.equal(f.indexOf().cutoff,cutoff-DAY);
});
test('Worker compilado: identidad externa inválida no accede a coordinación ni corte',async t=>{
 const f=await fixture(t);
 for(const path of ['/internal/hosting-coordination','/internal/city-books']){const resp=await worker.default.fetch(new Request('https://login.liqkoargentina.workers.dev'+path,{method:'POST',body:JSON.stringify({action:'wake',op:'urgent',cutoff})}),f.env);assert.equal(resp.status,401);}
 assert.equal(f.counts().reads,0);assert.equal(f.alarm(),null);
});

test('Worker compilado: urgencia activada, respuesta perdida y propietario desaparecido; confirma sin otro POST',async t=>{
 const f=await fixture(t);await f.run();
 const owner='gh:900:urgent',lease=await f.coord({action:'acquire',owner});assert(lease.token);
 const args=f.makeUrgentCandidate();f.setReleaseFailure('after');
 await assert.rejects(f.coord({action:'activate',owner,token:lease.token,...args,urgentSummary:{cutoff,revisions:{},cities:{}}}));
 const sent=f.counts().posts;assert(f.alarm());f.restart();await f.fire(cutoff+21*60000);assert.equal(f.counts().posts,sent);
 const next=await f.coord({action:'acquire',owner:'gh:901:code'});assert(next.token);await f.coord({action:'release',owner:'gh:901:code',token:next.token});
});

for(const scenario of ['normal','sin-cambios','repetido','recuperado','fallos'])test('economia '+scenario,async t=>{
 const f=await fixture(t,{territoryChanged:scenario==='normal',sameCut:scenario==='repetido',releaseFailure:scenario==='recuperado'?'after':'',privateFail:scenario==='fallos',territoryFail:scenario==='fallos'});
 await f.run();
 if(scenario==='recuperado'){f.restart();await f.fire(cutoff+21*60000);}
 if(scenario==='fallos'){let n=0;while(f.alarm()!==null&&n++<12)await f.fire();assert.equal(f.alarm(),null);}
 const metrics=f.metrics();console.log('ECONOMIA '+scenario+' '+JSON.stringify(metrics));
 if(scenario==='fallos'){assert.equal(metrics.posts,0);assert.equal(metrics.actual,0);}
 else if(scenario==='normal')assert(metrics.hostingUploadBytes>55,'Debe cambiar realmente catálogo territorial');
 else {const state=await f.stateOf(cutoff);assert.equal(state.private.phase,'done');assert.equal(state.public.phase,'done');}
});

test('economia fallo-tardio',async t=>{
 const f=await fixture(t,{territoryChanged:true,releaseFailure:'always-before'});
 await f.run();
 let n=0;while(f.alarm()!==null&&n++<12)await f.fire();
 assert.equal(f.alarm(),null,'El presupuesto no permite alarmas indefinidas');
 const m=f.metrics();console.log('ECONOMIA fallo-tardio '+JSON.stringify(m));
 assert.equal(m.actual,0);assert.equal(m.created,1);assert.equal(f.indexOf().cutoff,cutoff-DAY);
 f.restart();f.setReleaseFailure('');await f.run(cutoff+DAY+1000);
 assert.equal((await f.stateOf(cutoff)).public.phase,confirmedOnly?'done':'superseded');
 assert.equal((await f.stateOf(cutoff+DAY)).public.phase,'done');
 assert.equal((await f.stateOf(cutoff+DAY)).private.phase,'done');
 assert.equal(f.indexOf().cutoff,cutoff+DAY);
 assert.equal(f.counts().posts,m.posts+(confirmedOnly?2:1),'Se recupera primero la edición ya confirmada');
 assert.equal(f.alarm(),null);f.assertSoftware();
});

test('Worker 229: el corte ignora el ETag (débil y sin relación con el contenido) y no consulta encabezados',async t=>{
 const f=await fixture(t,{territoryChanged:true});const r=await f.run();
 assert.equal(r.public,'done');assert.equal(f.indexOf().cutoff,cutoff);assert.equal(f.metrics().hostingHead,0);assert.equal(f.counts().posts,1);f.assertSoftware();
});
test('Worker 229: cambio de versión activa durante la preparación no reemplaza la edición vigente y se rehace sobre la nueva',async t=>{
 const f=await fixture(t,{territoryChanged:true,foreignSwap:true});await f.run();
 const s=await f.stateOf(cutoff);assert.equal(s.public.phase,'pending');assert.match(s.public.error,/Cambió el índice/);
 assert.equal(f.counts().posts,0);assert.equal(f.counts().created,0);assert.equal(f.indexOf().ajena,true,'la edición vigente queda intacta');
 await f.fire();
 assert.equal((await f.stateOf(cutoff)).public.phase,'done');assert.equal(f.indexOf().cutoff,cutoff);assert.equal(f.indexOf().ajena,undefined);assert.equal(f.counts().posts,1);f.assertSoftware();
});
test('Worker 229: reintentos agotados; recuperación manual independiente, sin repetir etapas confirmadas',async t=>{
 const f=await fixture(t,{territoryFail:true,privateFail:true});await f.run();
 let n=0;while(f.alarm()!==null&&n++<8)await f.fire();
 assert.equal(f.alarm(),null);assert.equal((await f.stateOf(cutoff)).public.attempts,3);
 const status=await f.coord({action:'manual-status'});assert.equal(status.state.public.phase,'pending');assert.equal(status.lastConfirmed,null);assert.match(status.state.public.error,/territory unavailable/);
 f.setTerritoryFail(false);f.setPrivateFail(false);f.restart();
 const before=f.metrics(),privateReads=f.counts().privateReads;
 const done=await f.coord({action:'manual-run',by:'principal@guia.test'});
 const after=f.metrics(),delta=Object.fromEntries(Object.keys(after).map(k=>[k,after[k]-before[k]]));console.log('ECONOMIA manual '+JSON.stringify(delta));
 assert.equal(done.result.ok,!confirmedOnly,done.result.message);assert.equal(done.state.public.phase,'done');assert.equal(done.state.private.phase,confirmedOnly?'pending':'done');
 if(confirmedOnly)assert.equal(f.counts().privateReads,privateReads,'No reconstruye una copia privada fuera del corte');
 assert.equal(done.lastConfirmed.cutoff,cutoff);assert.equal(done.state.manual.by,'principal@guia.test');assert.equal(done.state.manual.result.ok,!confirmedOnly);
 assert.equal(f.indexOf().cutoff,cutoff);assert.equal(f.counts().posts,1);assert.equal(delta.firestoreCalls,0);
 const again=await f.coord({action:'manual-run',by:'principal@guia.test'});
 if(confirmedOnly)assert.match(again.result.message,/Falta una edición privada íntegra/);else assert.equal(again.result.message,'No hay actualizaciones pendientes.');assert.equal(f.counts().posts,1);f.assertSoftware();
});
test('Worker 229: recuperaciones manuales simultáneas y con el programador usan el mismo coordinador sin duplicar',async t=>{
 const f=await fixture(t,{territoryFail:true});await f.run();
 let n=0;while(f.alarm()!==null&&n++<8)await f.fire();
 f.setTerritoryFail(false);
 const results=await Promise.all([f.coord({action:'manual-run',by:'a'}),f.coord({action:'manual-run',by:'b'}),f.run()]);
 assert.equal((await f.stateOf(cutoff)).public.phase,'done');assert.equal(f.counts().posts,1);assert.equal(f.counts().created,1);
 if(confirmedOnly)assert.equal((await f.stateOf(cutoff)).private.phase,'pending');
 else assert(results.slice(0,2).some(r=>r.result.ok||r.busy));
 f.assertSoftware();
});
test('Worker 229: interrupción tras activar durante la recuperación manual; el reintento confirma sin otra activación',async t=>{
 const f=await fixture(t,{territoryFail:true});await f.run();
 let n=0;while(f.alarm()!==null&&n++<8)await f.fire();
 f.setTerritoryFail(false);f.setReleaseFailure('after');
 const first=await f.coord({action:'manual-run',by:'principal'});
 assert.equal(first.result.ok,false);assert.equal(f.counts().posts,1);assert.equal(f.counts().actual,1);
 f.restart();
 const second=await f.coord({action:'manual-run',by:'principal'});
 assert.equal(second.result.ok,!confirmedOnly,second.result.message);
 assert.equal(second.state.public.phase,'done');
 assert.equal(f.counts().posts,1,'no repite la activación');assert.equal(f.indexOf().cutoff,cutoff);f.assertSoftware();
});
test('Worker 229: activaciones agotadas sin efecto; la recuperación manual respeta la ventana de la petición previa y luego desbloquea',async t=>{
 const f=await fixture(t,{territoryChanged:true,releaseFailure:'always-before'});await f.run();
 let n=0;while(f.alarm()!==null&&n++<12)await f.fire();
 assert.equal(f.alarm(),null);assert.equal(f.counts().actual,0);
 const postsBefore=f.counts().posts;f.setReleaseFailure('');f.restart();
 const first=await f.coord({action:'manual-run',by:'principal'});
 assert.equal(first.result.ok,false);
 {
  assert.match(first.result.message,/todavía puede completarse/);assert.equal(f.counts().posts,postsBefore,'no reenvía dentro de la ventana');
  assert(f.alarm()!==null&&f.alarm()>f.clock());
  let k=0;while(f.alarm()!==null&&k++<6)await f.fire();
 }
 const s=await f.stateOf(cutoff);
 assert.equal(s.public.phase,'done');assert.equal(f.indexOf().cutoff,cutoff);assert.equal(f.counts().posts,postsBefore+1);f.assertSoftware();
});
test('Worker 229: la recuperación manual no reactiva un despliegue de código agotado',async t=>{
 const f=await fixture(t,{territoryFail:true});await f.run();
 const owner='gh:900:code',lease=await f.coord({action:'acquire',owner});assert(lease.token);
 const args=f.makeUrgentCandidate();f.setReleaseFailure('always-before');
 await assert.rejects(f.coord({action:'activate',owner,token:lease.token,...args}));
 let n=0;while(f.alarm()!==null&&n++<20)await f.fire();
 const posts=f.counts().posts;f.setReleaseFailure('');f.setTerritoryFail(false);f.restart();
 const r=await f.coord({action:'manual-run',by:'principal'});
 assert.equal(r.result.ok,false);assert.equal(f.counts().posts,posts,'no reenvía la versión de código');assert.equal(f.counts().actual,0);
 let k=0;while(f.alarm()!==null&&k++<20)await f.fire();
 assert.equal(f.counts().posts,posts,'tampoco al vencer la ventana');
});
test('Worker 229: la recuperación manual exige sesión y es exclusiva del administrador principal',async t=>{
 const f=await fixture(t);
 for(const method of ['GET','POST']){const resp=await worker.default.fetch(new Request('https://login.liqkoargentina.workers.dev/superadmin/publication/daily-recovery',{method,...(method==='POST'?{body:'{"confirmar":true}'}:{})}),f.env);assert.equal(resp.status,401);}
 const s=await readFile(artifact,'utf8');assert.match(s,/daily-recovery'\)return hostingRecoveryRoute229\(request,env\);/);assert.match(s,/async function hostingRecoveryRoute229\(request,env\)\{\n const auth=await requireAdmin\(env,request\);[^\n]*\n if\(auth\.rol!=='SUPERADMIN_PRINCIPAL'\)/);
 assert.equal(f.counts().posts,0);
});

test('Worker 232 conserva identificadores reales de Guía y aplica vetos sin publicar altas nuevas',()=>{
 if(!confirmedOnly)return;
 const published=[{id:'vigente',nombre:'Publicado'},{id:'revocado'},{id:'restringido'},{id:'conflicto',anunciante_id:'otro'},{id:'adulto',bloqueado18:true}];
 const current=[{id:'vigente',nombre:'No publicar cambio vivo'},{anunciante_id:'restringido',bloqueado18:true},{id:'conflicto'},{id:'nuevo'},{anunciante_id:'adulto',bloqueado18:true}];
 assert.deepEqual(worker.retainAuthorizedRows232(published,current,'anunciante_id'),[published[0],published[4]]);
 assert.deepEqual(worker.retainAuthorizedRows232([{id:'a'}],[{id:'a'}],'promo_id'),[]);
});

 test('232 rechaza fichas administrativas vacías y exige ambos registros y sus relaciones',()=>{
 if(!confirmedOnly)return;
 const full={success:true,anunciante:{nombre:'ACP'},administracion:{nivel:3},sedes:[],relaciones:[],revision_titularidad:null};
 assert.equal(worker.validGhDetail232(full),true);
 for(const invalid of [{...full,anunciante:{}},{...full,administracion:{}},{...full,sedes:undefined},{...full,success:false}])assert.equal(worker.validGhDetail232(invalid),false);
 });
