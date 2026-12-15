import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { prepareCityBooks } from '../scripts/preparar-paquete-ciudad.mjs';
import bookTools from '../plataforma/paquete-ciudad.js';

const { client, lists, validPublicationIndex } = bookTools;

function initial(city) {
  return { city, revision: 1, modules: Object.fromEntries(
    Object.entries(lists).map(([name, [field]]) => [name, { success: true, [field]: [] }]),
  ) };
}

test('primera apertura, recarga vigente, un lote de veinte altas, edición y baja', async t => {
  const root = await mkdtemp(join(tmpdir(), 'guia-ciudad-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'plataforma'));
  const catalog = join(root, 'plataforma', 'territorio-cache.js');
  const source = await readFile(new URL('../plataforma/territorio-cache.js', import.meta.url), 'utf8');
  const dolores = initial('dolores');
  const tandil = initial('tandil');
  dolores.modules.events.events = Array.from({ length: 6980 }, (_, i) => ({ evento_id: 'existente-' + i }));
  dolores.modules.events.data = dolores.modules.events.events;
  const newRows = Array.from({ length: 20 }, (_, i) => ({ evento_id: 'nuevo-' + i, nombre: 'Alta ' + i }));
  const batch = { city: 'dolores', from: 1, revision: 2,
    changes: { events: { upsert: newRows, remove: [] } } };

  const storage = new Map();
  const requests = [];
  let manifest;
  const open = () => client({
    manifest: city => manifest[city],
    storage: { get: city => storage.get(city), put: book => storage.set(book.city, book) },
    async fetchJson(path) {
      requests.push(path);
      return JSON.parse(await readFile(join(root, path.slice(1)), 'utf8'));
    },
  });
  async function publish(batches) {
    await writeFile(catalog, source);
    manifest = await prepareCityBooks({ initial: [dolores, tandil], batches }, root);
  }
  await publish([]);
  const first = open();
  const copies = await Promise.all(Array.from({ length: 6 }, () => first.get('dolores')));
  assert(copies.every(copy => copy.modules.events.events.length === 6980));
  assert.equal(copies[0].modules.events.data, undefined);
  assert.equal(requests.length, 1);
  assert.match(requests.pop(), /completo-1\.json$/);
  assert.equal((await open().get('dolores')).revision, 1);
  assert.equal(requests.length, 0);

  await publish([batch]);
  const updated = await open().get('dolores');
  assert.equal(updated.modules.events.events.length, 7000);
  assert.equal(requests.length, 1);
  const deltaPath = requests.pop();
  assert.match(deltaPath, /cambios-1-2\.json$/);
  const payload = JSON.parse(await readFile(join(root, deltaPath.slice(1)), 'utf8'));
  assert.deepEqual(Object.keys(payload.changes), ['events']);
  assert.deepEqual(payload.changes.events.upsert, newRows);
  assert.equal((await open().get('dolores')).revision, 2);
  assert.equal(requests.length, 0);

  const noChanges = { city: 'dolores', from: 2, revision: 3, changes: {} };
  await publish([batch, noChanges]);
  assert.equal(manifest.dolores.revision, 2);
  assert.equal((await open().get('dolores')).revision, 2);
  assert.equal(requests.length, 0);

  const edited = { ...newRows[0], nombre: 'Editado' };
  await publish([batch, noChanges, { city: 'dolores', from: 3, revision: 4,
    changes: { events: { upsert: [edited], remove: [newRows[1].evento_id] } } }]);
  const latest = await open().get('dolores');
  assert.equal(latest.modules.events.events.length, 6999);
  assert.deepEqual(latest.modules.events.events.at(-19), edited);
  assert.match(requests.pop(), /cambios-2-4\.json$/);
  storage.set('dolores', dolores);
  assert.equal((await open().get('dolores')).revision, 4);
  assert.match(requests.pop(), /cambios-1-4\.json$/);
  assert.equal((await open().get('tandil')).modules.events.events.length, 0);
  assert.match(requests.pop(), /completo-1\.json$/);
  assert.equal(await open().get('sin-publicacion'), null);
  assert.equal(requests.length, 0);
});

test('el mismo lector adopta una nueva edición una vez y la comparte entre secciones',async()=>{
 const copies=new Map(),requests=[];let revision=1;
 const original=initial('dolores');original.modules.guide.results=[{anunciante_id:'A',nombre:'Anterior'}];
 const updated={city:'dolores',from:1,revision:2,changes:{guide:{upsert:[{anunciante_id:'A',nombre:'Actualizado'}],remove:[]}}};
 const api=client({manifest:()=>({key:'dolores',revision,deltas:[1]}),storage:{get:city=>copies.get(city),put:book=>copies.set(book.city,book)},fetchJson:async path=>{requests.push(path);return path.includes('completo')?original:updated;}});
 assert.equal((await api.get('dolores')).revision,1);revision=2;
 const [book,guide,events]=await Promise.all([api.get('dolores'),api.module('dolores','guide'),api.module('dolores','events')]);
 assert.equal(book.revision,2);assert.equal(guide.results[0].nombre,'Actualizado');assert.deepEqual(events.events,[]);
 assert.equal(requests.length,2,'una descarga inicial y una de cambios, no una por sección');
 for(let i=0;i<20;i++)await api.get('dolores');assert.equal(requests.length,2);
});

test('quinientas fichas en el mismo paquete se reutilizan sin una solicitud por ficha o sección',async()=>{
 const book=initial('dolores');book.modules.guide.results=Array.from({length:500},(_,i)=>({anunciante_id:'A'+i,nombre:'Anunciante '+i,descripcion:'Descripción completa de ensayo '+i}));
 const copies=new Map();let downloads=0;const make=()=>client({manifest:()=>({key:'dolores',revision:1,deltas:[]}),storage:{get:city=>copies.get(city),put:packet=>copies.set(packet.city,packet)},fetchJson:async()=>{downloads++;return book;}});
 const api=make();await Promise.all(Object.keys(lists).map(name=>api.module('dolores',name)));
 const cached=await api.module('dolores','guide');for(const row of cached.results)assert(row.nombre);
 assert.equal(downloads,1);assert.equal(cached.results.length,500);
 await make().module('dolores','guide');assert.equal(downloads,1,'volver a entrar reutiliza la copia persistente');
});

test('el fallo de una descarga anterior no elimina una nueva descarga en curso',async()=>{
 const original=initial('dolores'),copies=new Map([['dolores',original]]);let revision=2,rejectOld,resolveNew;const requests=[];
 const api=client({manifest:()=>({key:'dolores',revision,deltas:[]}),storage:{get:city=>copies.get(city),put:book=>copies.set(book.city,book)},fetchJson:path=>{requests.push(path);return new Promise((resolve,reject)=>{if(path.includes('completo-2'))rejectOld=reject;else resolveNew=resolve;});}});
 const old=api.get('dolores');await Promise.resolve();revision=3;const newer=api.get('dolores');await Promise.resolve();
 rejectOld(Error('interrupción'));await Promise.resolve();
 assert.strictEqual(api.get('dolores'),newer,'se conserva la descarga más nueva');
 resolveNew({...initial('dolores'),revision:3});
 const [recovered,current]=await Promise.all([old,newer]);
 assert.equal(current.revision,3);
 assert.strictEqual(recovered,current,'la lectura anterior adopta la misma copia vigente');
 assert.equal(requests.length,2);
});

test('P4-0006: delta ausente o inválido recupera una sola copia estática para todos los módulos',async()=>{
 for(const fail of ['404','wrong-city','wrong-revision']){
  const original=initial('dolores'),current={...initial('dolores'),revision:2};
  current.modules.events.events=[{evento_id:'E2'}];current.modules.promos.promos=[{promo_id:'P2'}];
  const copies=new Map([['dolores',original]]),requests=[];let writes=0;
  const api=client({manifest:()=>({key:'dolores',revision:2,deltas:[1]}),
   storage:{get:city=>copies.get(city),put:book=>{writes++;copies.set(book.city,book);}},
   fetchJson:async path=>{requests.push(path);if(path.includes('cambios')){
    if(fail==='404')throw Error('404');
    return {city:fail==='wrong-city'?'tandil':'dolores',from:1,revision:fail==='wrong-revision'?3:2,changes:{}};
   }return current;}});
  const [events,promos,book]=await Promise.all([api.module('dolores','events'),api.module('dolores','promos'),api.get('dolores')]);
  assert.equal(book.revision,2);assert.equal(events.events[0].evento_id,'E2');assert.equal(promos.promos[0].promo_id,'P2');
  assert.equal(requests.length,2);assert.equal(writes,1);
  await api.get('dolores');assert.equal(requests.length,2);
 }
});

test('P4-0006: dos archivos fallidos no reemplazan una copia válida y permiten reintento',async()=>{
 const original=initial('dolores'),current={...initial('dolores'),revision:2};
 let fail=true,requests=0,writes=0;const copies=new Map([['dolores',original]]);
 const api=client({manifest:()=>({key:'dolores',revision:2,deltas:[1]}),
  storage:{get:city=>copies.get(city),put:book=>{writes++;copies.set(book.city,book);}},
  fetchJson:async path=>{requests++;if(fail||path.includes('cambios'))throw Error('offline');return current;}});
 const stale=await api.get('dolores');
 assert.equal(stale.revision,1);assert.equal(stale.stale,true);
 assert.deepEqual(Object.keys(stale.modules),['events','promos','activities','pharmacy']);
 assert.equal(copies.get('dolores'),original);
 assert.equal(writes,0);assert.equal(requests,2);
 fail=false;assert.equal((await api.get('dolores')).revision,2);assert.equal(writes,1);assert.equal(requests,4);
});

test('Paso 4 transversal: respuesta publica antigua no pisa ni muestra una version nueva',async()=>{
 const copies=new Map(), requests=[];
 let revision=2, resolveOld, resolveNew;
 const newerBook={...initial('dolores'),revision:3};
 newerBook.modules.guide.results=[{anunciante_id:'A',nombre:'Version vigente'}];
 const previousBook={...initial('dolores'),revision:2};
 previousBook.modules.guide.results=[{anunciante_id:'A',nombre:'Version anterior'}];
 const api=client({
  manifest:()=>({key:'dolores',revision,deltas:[]}),
  storage:{get:city=>copies.get(city),put:book=>copies.set(book.city,book)},
  fetchJson:path=>new Promise(resolve=>{requests.push(path);
   if(path.includes('completo-2'))resolveOld=resolve;
   else if(path.includes('completo-3'))resolveNew=resolve;
   else throw Error('Archivo inesperado '+path);
  })
 });
 const old=api.module('dolores','guide');
 for(let i=0;i<10&&!resolveOld;i++)await Promise.resolve();
 assert.equal(typeof resolveOld,'function');
 revision=3;
 const current=api.module('dolores','guide');
 for(let i=0;i<10&&!resolveNew;i++)await Promise.resolve();
 assert.equal(typeof resolveNew,'function');
 resolveNew(newerBook);
 assert.equal((await current).results[0].nombre,'Version vigente');
 resolveOld(previousBook);
 assert.equal((await old).results[0].nombre,'Version vigente');
 assert.equal(copies.get('dolores').revision,3);
 assert.equal(requests.length,2,'solo una descarga por revision');
});

test('E3: fallo de revisión anterior no devuelve datos obsoletos ni descarga un delta innecesario',async()=>{
 const old=initial('dolores'),latest={...initial('dolores'),revision:3};
 let revision=2,rejectOld,requests=[];
 const api=client({manifest:()=>({key:'dolores',revision,deltas:[1]}),
  storage:{get:()=>old,put:()=>{}},fetchJson:path=>{requests.push(path);
   if(path.includes('1-2'))return new Promise((_,reject)=>{rejectOld=reject;});
   return {...latest};}});
 const first=api.get('dolores');for(let i=0;i<10&&!rejectOld;i++)await Promise.resolve();
 assert.equal(typeof rejectOld,'function');revision=3;
 // El delta nuevo es deliberadamente inválido: debe recuperar el completo.
 const current=await api.get('dolores');assert.equal(current.revision,3);
 rejectOld(Error('red'));assert.equal((await first).revision,3);
 assert.equal(requests.length,3);assert(!requests.some(x=>x.includes('completo-2')));
});

test('E3: retiro del índice durante lectura local no devuelve una ciudad retirada',async()=>{
 let active=true,finish;let downloads=0;
 const api=client({manifest:()=>active?{key:'dolores',revision:1,deltas:[]}:null,
  storage:{get:()=>new Promise(resolve=>{finish=resolve;}),put:()=>{}},fetchJson:()=>{downloads++;}});
 const first=api.get('dolores');active=false;finish(initial('dolores'));
 assert.equal(await first,null);assert.equal(downloads,0);
});

test('E3: revisión cambia durante persistencia y el consumidor recibe la vigente',async()=>{
 let revision=1,finish,downloads=0;
 const api=client({manifest:()=>({key:'dolores',revision,deltas:[]}),
  storage:{get:()=>null,put:book=>book.revision===1?new Promise(resolve=>{finish=resolve;}):undefined},
  fetchJson:path=>{downloads++;return {...initial('dolores'),revision:Number(path.match(/completo-(\d+)/)[1])};}});
 const first=api.get('dolores');for(let i=0;i<20&&!finish;i++)await Promise.resolve();
 assert.equal(typeof finish,'function');revision=2;
 assert.equal((await api.get('dolores')).revision,2);finish();
 assert.equal((await first).revision,2);assert.equal(downloads,2);
});
test('distribuidor común: reintento, concurrencia, aislamiento, delta y confirmación sin Hosting',async()=>{
 const {confirmedClient}=bookTools;
 let time=1000,respond=false,connected=true,revision=1,withdrawn=false;
 const calls=[],persisted=new Map();
 const token=(revision,withdrawn)=>String(revision+(withdrawn?4:0)).repeat(64);
 const edition=city=>({...initial(city),revision,confirmedCutoff:1000,validator:token(revision,withdrawn),hasVetoes:withdrawn,stale:false});
 const api=()=>confirmedClient({clock:()=>time,offline:()=>!connected,storage:{get:city=>persisted.get(city),put:book=>persisted.set(book.city,book)},fetchJson:async(path,options)=>{
   const url=new URL(path),city=url.searchParams.get('ciudad_id');calls.push(url);
   assert.equal(url.origin,'https://login.liqkoargentina.workers.dev');assert.equal(url.pathname,'/publication/confirmed');assert.equal(options.cache,'no-store');
   if(!respond)throw Error('transitorio');
   const {modules,...metadata}=edition(city);
   if(url.searchParams.get('known')===metadata.validator)return {...metadata,unchanged:true};
   if(revision===2&&url.searchParams.get('from')==='1')return {...metadata,delta:{city,from:1,revision:2,changes:{guide:{upsert:[{anunciante_id:'new'}],remove:[]}}}};
   return {...metadata,modules};
 }});
 let loader=api();
 assert.equal((await loader.get('DOL')).stale,true);
 assert.equal((await loader.get('DOL')).stale,true);assert.equal(calls.length,1);
 time+=15000;respond=true;
 const [a,b]=await Promise.all([loader.get('DOL'),loader.get('DOL')]);assert.equal(a,b);assert.equal(a.city,'DOL');assert.equal(calls.length,2);
 assert.equal((await loader.get('BAL')).city,'BAL');assert.equal(calls.length,3);
 loader=api();assert.equal((await loader.get('DOL')).revision,1);assert.equal(calls.at(-1).searchParams.get('known'),token(1,false));
 revision=2;loader=api();assert.deepEqual((await loader.get('DOL')).modules.guide.results,[{anunciante_id:'new'}]);assert.equal(calls.at(-1).searchParams.get('from'),'1');
 withdrawn=true;loader=api();assert.deepEqual((await loader.get('DOL')).modules.guide.results,[]);assert.equal(persisted.get('DOL').hasVetoes,true);
 loader=api();await loader.get('DOL');assert.equal(calls.at(-1).searchParams.has('from'),false);
 connected=false;loader=api();const count=calls.length;assert.deepEqual((await loader.get('DOL')).modules,{});assert.equal(calls.length,count);
 connected=true;time+=15000;assert.equal((await loader.get('DOL')).stale,false);
});
test('distribuidor común: un delta inválido sólo recupera el completo confirmado, nunca otra ciudad',async()=>{
 const old={...initial('DOL'),confirmedCutoff:1000,validator:'a'.repeat(64),hasVetoes:false,stale:false};
 let stored=old;const calls=[];
 const api=bookTools.confirmedClient({offline:()=>false,storage:{get:()=>stored,put:book=>{stored=book;}},fetchJson:async path=>{
  calls.push(path);
  if(calls.length===1)return {city:'DOL',revision:2,confirmedCutoff:1000,validator:'b'.repeat(64),hasVetoes:false,stale:false,delta:{city:'BAL',from:1,revision:2,changes:{}}};
  return {...initial('BAL'),revision:2,confirmedCutoff:1000,validator:'b'.repeat(64),hasVetoes:false,stale:false};
 }});
 assert.equal((await api.get('DOL')).stale,true);assert.equal(calls.length,2);assert.equal(stored,old);
});
test('P4-0006: fallo de transporte de delta evita descargar el paquete completo',async()=>{
 const previous=initial('dolores'),next={...initial('dolores'),revision:2};
 const requests=[];
 let connected=false,writes=0;
 const api=client({manifest:()=>({key:'dolores',revision:2,deltas:[1]}),
  storage:{get:()=>previous,put:()=>{writes++;}},
  fetchJson:async path=>{
   requests.push(path);
   if(!connected)throw Object.assign(Error('sin red'),{transportUnavailable:true});
   assert.match(path,/cambios-1-2/);
   return {city:next.city,from:1,revision:2,changes:{}};
  }});
 const offline=await api.get('dolores');
 assert.equal(offline.stale,true);
 assert.deepEqual(Object.keys(offline.modules),['events','promos','activities','pharmacy']);
 assert.equal(requests.length,1);
 assert.equal(writes,0);
 connected=true;
 assert.equal((await api.get('dolores')).revision,2);
 assert.equal(requests.length,2);
 assert.equal(writes,1);
});
test('P4-0006: una lista vacía no necesita verificación de bajas al reconectar',async()=>{
 const previous=initial('dolores');
 previous.modules.events.events.push({evento_id:'con-visibilidad-por-verificar'});
 const api=client({manifest:()=>({key:'dolores',revision:2,deltas:[]}),
  storage:{get:()=>previous,put:()=>assert.fail('No se reemplaza la edición guardada')},
  fetchJson:async()=>{throw Error('sin red');}});
 const book=await api.get('dolores');
 assert.equal(book.stale,true);
 assert.equal(book.modules.events,undefined);
 assert.equal(book.modules.ads,undefined);
 assert.equal(book.modules.guide,undefined);
 assert.deepEqual(book.modules.promos,{success:true,promos:[]});
 assert.deepEqual(book.modules.activities,{success:true,actividades:[]});
 const source=await readFile(new URL('../plataforma/anunciantes.html',import.meta.url),'utf8');
 const flow=source.slice(source.indexOf('    async function obtenerEventosPromise('),source.indexOf('    async function obtenerBannersPromise('));
 assert(flow.length>0);
 async function requestsFor(edition){
  const calls=[];
  const run=Function('gldPaquetePublico','requirePublicModule','obtenerModuloProtegido',
    'EVENTS_WEBAPP_URL','PROMOS_ENDPOINT','ACTIVIDADES_ENDPOINT',flow+
    ';return Promise.allSettled([obtenerEventosPromise("dolores"),obtenerPromosPromise("dolores"),obtenerActividadesPromise("dolores")]);');
  const results=await run(async()=>edition,(packet,family)=>{const data=packet?.modules?.[family];if(!data)throw Error('no vigente');return data;},async endpoint=>{calls.push(endpoint);return {success:true};},
    '/events-new','/promos','/actividades');
  return {calls,results};
 }
 const missing=await requestsFor({...book,modules:{pharmacy:book.modules.pharmacy}});
 assert.deepEqual(missing.calls,[]);assert(missing.results.every(r=>r.status==='rejected'));
 const partial=await requestsFor(book);assert.deepEqual(partial.calls,[]);assert.deepEqual(partial.results.map(r=>r.status),['rejected','fulfilled','fulfilled']);
 const protectedRead=await requestsFor(null);assert.deepEqual(protectedRead.calls,['/events-new','/promos','/actividades']);

});
test('P4-0006: reconexión descarta filas restringidas y preserva la edición de las visibles',()=>{
 const previous=initial('dolores');
 previous.modules.guide.results=['estable','restringida','anidada','retirada'].map(anunciante_id=>({anunciante_id,nombre:'Edición local'}));
 const live={success:true,results:[
  {anunciante_id:'estable',nombre:'Cambio ordinario'},
  {anunciante_id:'restringida',bloqueado18:true},
  {anunciante_id:'restringida'},
  {anunciante_id:'anidada',sedes:[{bloqueado18:true}]},
  {anunciante_id:'nueva'}
 ]};
 const result=bookTools.replaceWithVerifiedRows({needsVerification:previous},'guide',live);
 assert.deepEqual(result.results,[{anunciante_id:'estable',nombre:'Edición local'}]);
 assert.equal(previous.modules.guide.results.length,4);
});

test('reconexión y restauración registran la revalidación antes de recargar',async()=>{
 const {runInNewContext}=await import('node:vm');
 const source=await readFile(new URL('../plataforma/paquete-ciudad.js',import.meta.url),'utf8');
 const start=source.indexOf("  const verificationKey='gld-publicaciones-revalidar-desde'");
 const end=source.indexOf('  const storage=localBooks();',start);
 assert(start>=0&&end>start);
 const listeners=new Map(),calls=[];
 const root={
  navigator:{onLine:false},
  sessionStorage:{getItem:()=>null,setItem:(key,value)=>calls.push([key,value])},
  location:{reload(){assert.equal(this,root.location);calls.push('recarga');}},
  addEventListener:(type,fn)=>listeners.set(type,fn)
 };
 runInNewContext(source.slice(start,end),{
  root,Date:{now:()=>1234}
 });
 listeners.get('online')();
 assert.deepEqual(calls,[]);
 root.navigator.onLine=true;
 listeners.get('pageshow')({persisted:false});
 assert.deepEqual(calls,[]);
 listeners.get('online')();
 listeners.get('pageshow')({persisted:true});
 assert.deepEqual(calls,[['gld-publicaciones-revalidar-desde','1234'],'recarga',['gld-publicaciones-revalidar-desde','1234'],'recarga']);
});

test('P4-0006: dos cortes sin cambios, confirmación mínima y sin reescritura del paquete',async()=>{
 const {confirmedClient,acceptConfirmed}=bookTools;
 const cutoff=Date.parse('2026-12-07T04:00:00Z');let now=cutoff-1,requests=0,full=0,puts=0,confirmations=0,stored;
 const edition=initial('dolores');edition.modules.guide.results=[{anunciante_id:'A',nombre:'Sin cambios'}];
 const api=confirmedClient({clock:()=>now,offline:()=>false,storage:{get:()=>stored,put:b=>{puts++;stored=b;},confirm:b=>{confirmations++;assert.equal(b.modules,stored.modules);stored={...stored,confirmedCutoff:b.confirmedCutoff};}},fetchJson:async url=>{
  requests++;
  const known=new URL(url).searchParams.get('known'),metadata={city:'dolores',revision:edition.revision,confirmedCutoff:Math.floor((now-4*3600000)/86400000)*86400000+4*3600000,stale:false,hasVetoes:false,validator:'a'.repeat(64)};
  if(known===metadata.validator)return {...metadata,unchanged:true};
  full++;return {...edition,...metadata};
 }});
 const first=await api.get('dolores');
 await Promise.all(Array.from({length:20},()=>api.get('dolores')));
 assert.equal(requests,1);
 for(const day of [cutoff,cutoff+86400000]){
  now=day;
  const [a,b]=await Promise.all([api.get('dolores'),api.get('dolores')]);
  assert.equal(a.confirmedCutoff,day);assert.equal(a,b);assert.equal(a.modules,first.modules);
 }
 assert.equal(requests,3);assert.equal(full,1);assert.equal(puts,1);assert.equal(confirmations,2);
 assert.throws(()=>acceptConfirmed('dolores',{...stored,modules:undefined,confirmedCutoff:cutoff,unchanged:true},stored),/Retroceso/);
 assert.throws(()=>acceptConfirmed('dolores',{...stored,modules:undefined,hasVetoes:true,unchanged:true},stored));
});

test('PR130: sesión sin sondeo, veto de misma revisión al reingresar y copia offline',async()=>{
 const {confirmedClient}=bookTools;
 let now=Date.parse('2026-12-08T12:00:00Z'),online=true,calls=0,stored,withdrawn=false;
 const open=()=>confirmedClient({clock:()=>now,offline:()=>!online,storage:{get:()=>stored,put:b=>{stored=b;}},fetchJson:async url=>{
  calls++;const token=(withdrawn?'b':'a').repeat(64),meta={city:'DOL',revision:1,confirmedCutoff:1000,validator:token,hasVetoes:withdrawn,stale:false};
  if(new URL(url).searchParams.get('known')===token)return {...meta,unchanged:true};
  const book=initial('DOL');book.modules.guide.results=withdrawn?[]:[{anunciante_id:'visible'}];return {...book,...meta};
 }});
 const loader=open();
 assert.equal((await loader.get('DOL')).modules.guide.results.length,1);
 withdrawn=true;now+=3600000;
 await Promise.all(Array.from({length:20},()=>loader.get('DOL')));assert.equal(calls,1);
 const reopened=open();
 const [a,b]=await Promise.all([reopened.get('DOL'),reopened.get('DOL')]);
 assert.equal(a,b);assert.equal(calls,2);assert.equal(a.revision,1);assert.equal(a.hasVetoes,true);assert.deepEqual(a.modules.guide.results,[]);
 online=false;now+=3600000;
 assert.deepEqual((await reopened.get('DOL')).modules,{});assert.equal(calls,2);
});

test('PR130: lector raíz no programa consultas de fondo ni de visibilidad',async()=>{
 const source=await readFile(new URL('../plataforma/paquete-ciudad.js',import.meta.url),'utf8');
 assert(!/\b(?:setTimeout|setInterval|scheduleActive|checkActive|activeCheckInterval|visibilitychange)\b/.test(source));
 assert(source.includes("listen('online',recheck)"));
 assert(source.includes("listen('pageshow',event=>{if(Reflect.get(event,'persisted'))recheck();})"));
});

test('PR130: distribuidor confirmado a escala, dos ciudades y diferencia acotada',async t=>{
 const {confirmedClient}=bookTools,cutoff=Date.parse('2026-12-08T04:00:00Z');
 const books=new Map(),stored=new Map(),requests=[],sizes=[];
 for(const city of ['DOL','BAL']){
  const book=initial(city);book.modules.events.events=Array.from({length:6980},(_,i)=>({evento_id:city+'-E'+i,nombre:'Evento de ensayo '+i,descripcion:'Descripción de prueba '.repeat(8)}));
  book.modules.guide.results=Array.from({length:500},(_,i)=>({anunciante_id:city+'-A'+i,nombre:'Anunciante '+i}));
  books.set(city,book);
 }
 const upsert=Array.from({length:20},(_,i)=>({evento_id:'DOL-N'+i,nombre:'Alta '+i}));
 const delta={city:'DOL',from:1,revision:2,changes:{events:{upsert,remove:[]}}};
 const open=()=>confirmedClient({clock:()=>cutoff+1000,offline:()=>false,storage:{get:city=>stored.get(city),put:book=>stored.set(book.city,book)},fetchJson:async path=>{
  const url=new URL(path),city=url.searchParams.get('ciudad_id'),book=books.get(city);
  assert.equal(url.pathname,'/publication/confirmed');
  const meta={city,revision:book.revision,confirmedCutoff:cutoff,validator:(city==='DOL'?(book.revision===1?'a':'b'):'c').repeat(64),hasVetoes:false,stale:false};
  let response;
  if(url.searchParams.get('known')===meta.validator)response={...meta,unchanged:true};
  else if(city==='DOL'&&book.revision===2&&url.searchParams.get('from')==='1')response={...meta,delta};
  else response={...book,...meta};
  requests.push(city);sizes.push(Buffer.byteLength(JSON.stringify(response)));return response;
 }});
 const first=open(),copies=await Promise.all(Array.from({length:20},()=>first.get('DOL')));
 assert(copies.every(copy=>copy===copies[0]));assert.equal(copies[0].modules.events.events.length,6980);assert.equal(copies[0].modules.guide.results.length,500);assert.deepEqual(requests,['DOL']);
 assert.equal((await first.get('BAL')).modules.events.events[0].evento_id,'BAL-E0');
 const before=await open().get('DOL');assert.equal(before.revision,1);
 books.set('DOL',bookTools.applyDelta(books.get('DOL'),delta));
 const updated=await open().get('DOL');assert.equal(updated.modules.events.events.length,7000);
 assert.equal(updated.modules.guide.results.length,500);
 assert.equal(stored.get('BAL').revision,1);assert.equal(stored.get('BAL').modules.events.events.length,6980);
 assert.deepEqual(requests,['DOL','BAL','DOL','DOL']);
 assert(sizes[2]<sizes[0]/100);assert(sizes[3]<sizes[0]/100);
 t.diagnostic(JSON.stringify({scaleConfirmed:{eventsBefore:6980,eventsAfter:7000,advertisersPerCity:500,cities:2,concurrentConsumers:20,fullBytes:sizes[0],confirmationBytes:sizes[2],deltaBytes:sizes[3],requests:requests.length}}));
});

test('PR130: contingencia autónoma sólo con huella previa y nunca como edición vigente',async()=>{
 const {confirmedClient,historicalGuideDigest,recoverHistoricalGuide}=bookTools,book=initial('DOL');
 book.modules.guide.results=[{anunciante_id:'A',nombre:'Autorizado'}];
 const proof={city:['confirmation','DOL'],revision:book.revision,validator:'a'.repeat(64),confirmedCutoff:1000,guideDigest:await historicalGuideDigest(book),hasVetoes:false};
 let paths=[],history;
 const fetchJson=async path=>{paths.push(path);if(path.startsWith('https:'))throw Object.assign(Error('503'),{transportUnavailable:true});return book;};
 const open=storage=>confirmedClient({clock:()=>10000,offline:()=>false,storage,fetchJson});
 const result=await open({get:()=>null,put:()=>assert.fail('no almacenar respaldo como vigente'),getProof:()=>proof,putHistorical:b=>{history=b;}}).get('DOL');
 assert.deepEqual(result.modules,{});assert.equal(result.stale,true);assert.equal(history.historical,true);assert.equal(history.stale,true);assert.deepEqual(Object.keys(history.modules),['guide']);assert.equal(history.modules.guide.results[0].nombre,'Autorizado');
 assert.deepEqual(paths.map(x=>x.split('?')[0]),['https://login.liqkoargentina.workers.dev/publication/confirmed','/plataforma/paquetes-ciudad/RE9M/completo-1.json']);
 paths=[];assert.equal(await recoverHistoricalGuide('DOL',null,fetchJson),null);assert.deepEqual(paths,[]);
 const revoked=structuredClone(book);revoked.modules.guide.results=[];
 const vetoProof={...proof,hasVetoes:true,guideDigest:await historicalGuideDigest(revoked)};
 assert.equal(await recoverHistoricalGuide('DOL',vetoProof,async()=>book),null,'Hosting no restablece un registro retirado por veto conocido');
 assert.equal(await recoverHistoricalGuide('DOL',proof,async()=>({...book,city:'BAL'})),null);
 assert.equal(await recoverHistoricalGuide('DOL',proof,async()=>({...book,revision:2})),null);
 paths=[];history=null;await open({get:()=>({...book,confirmedCutoff:1000,validator:proof.validator,hasVetoes:false,stale:false}),put:()=>assert.fail(),getProof:()=>proof,putHistorical:()=>assert.fail()}).get('DOL');assert.equal(paths.length,1,'si existe copia local no descargar respaldo');
 paths=[];await open({get:()=>null,put:()=>assert.fail(),getProof:()=>null,putHistorical:()=>assert.fail()}).get('DOL');assert.equal(paths.length,1,'sin prueba previa, no aceptar Hosting');
});

test('PR130: Gran Hermano autoriza y ejecuta por el publicador existente',async()=>{
 const source=await readFile(new URL('../plataforma/administracion.html',import.meta.url),'utf8');
 assert(source.includes("box.hidden=GH_ADMIN_ACCESS?.rol!=='SUPERADMIN_PRINCIPAL'"));
 assert(source.includes("ghAdminRequest_('/publication/exceptions',payload,action==='consultar'?'GET':'POST')"));
 assert(source.includes("payload={action:'autorizar',confirmar:true,scope:[{city,module,ids}],reason,until:Date.now()+minutes*60000}"));
 assert(!source.includes('actions/workflows/firebase-hosting-merge.yml'));
 assert(source.includes("payload={action:'ejecutar',confirmar:true,exception}"));
 assert(!source.includes('api.github.com/repos/liqko/guia-local-dolores/actions/workflows'));
});

test('PR130: autorización urgente ejecuta la ruta administrativa real sin adelantar publicaciones',async()=>{
 const {runInNewContext}=await import('node:vm');
 const html=await readFile(new URL('../plataforma/administracion.html',import.meta.url),'utf8');
 const api=html.match(/const API='([^']+)'/)[1],start=html.indexOf('function ghUrgencia235Preparar(){'),end=html.indexOf('function ghMostrarIndicadoresInicio195',start);
 const nodes=new Map(['235','Ciudad','Modulo','Ids','Motivo','Minutos','Autorizar','Consultar','Revocar','Estado','Ejecucion','Scope','Ejecutar'].map(key=>['ghUrgencia'+key,{value:'',dataset:{},hidden:true,disabled:false,textContent:'',addEventListener(){}}]));
 for(const [key,value] of Object.entries({Ciudad:'DOL',Modulo:'promos',Ids:'p1\\np2',Motivo:'Corrección urgente',Minutos:'60'}))nodes.get('ghUrgencia'+key).value=value.replace('\\n','\n');
 const calls=[],role={rol:'ADMIN_LOCAL'},scope=[{city:'DOL',module:'promos',ids:['p1','p2']}];
 const current={id:'exception-fixture',until:Date.now()+3600000,scope:JSON.stringify([JSON.stringify(['DOL','promos',['p1','p2']])])};
 const sandbox={GH_ADMIN_ACCESS:role,document:{getElementById:id=>nodes.get(id)},confirm:()=>true,Date,JSON,ghAdminRequest_:async(path,data,method)=>{calls.push({url:api+path,data,method});return data.action==='ejecutar'?{success:true,publication:{status:'confirmed'}}:{success:true,current:data.action==='revocar'?null:current};}};
 const handler=runInNewContext(html.slice(start,end)+'\n;({run:ghUrgencia235,prepare:ghUrgencia235Preparar})',sandbox);
 handler.prepare();assert.equal(nodes.get('ghUrgencia235').hidden,true);await handler.run('autorizar');assert.equal(calls.length,0);
 role.rol='SUPERADMIN_PRINCIPAL';handler.prepare();assert.equal(nodes.get('ghUrgencia235').hidden,false);
 await handler.run('autorizar');assert.equal(calls[0].url,'https://login.liqkoargentina.workers.dev/superadmin/publication/exceptions');assert.equal(calls[0].method,'POST');assert.deepEqual(JSON.parse(JSON.stringify(calls[0].data.scope)),scope);assert.equal(calls[0].data.confirmar,true);assert.deepEqual(JSON.parse(nodes.get('ghUrgenciaScope').value),scope);
 await handler.run('ejecutar');assert.deepEqual(JSON.parse(JSON.stringify(calls[1].data)),{action:'ejecutar',confirmar:true,exception:'exception-fixture'});assert.match(nodes.get('ghUrgenciaEstado').textContent,/confirmada/);
 await handler.run('revocar');assert.equal(calls[2].data.action,'revocar');assert.equal(nodes.get('ghUrgenciaEjecucion').hidden,true);
});

test('PR130: urgente sin diferencias no activa Hosting ni llama commit directo',async()=>{
 const {runInNewContext}=await import('node:vm'),source=await readFile(new URL('../scripts/publicar-urgencia.mjs',import.meta.url),'utf8');
 const start=source.indexOf('try{\n await mkdir(stage'),end=source.indexOf('}finally{try{await coord',start);
 assert(start>=0&&end>start);
 const calls=[],sandbox={stage:'stage',urgentScope:[{city:'DOL',module:'promos',ids:['P']}],planPath:'plan',ghSummaryPath:'summary',lease:{token:'lease'},operations:[],mkdir:async()=>{},publicarPaquetes:async input=>{calls.push(input.mode);return {changed:false,cutoff:1000};},readFile:()=>assert.fail('Sin cambios no leer resumen o plan'),coord:()=>assert.fail('Sin cambios no activar'),deployHosting:()=>assert.fail('Sin cambios no publicar'),console:{log(){}}};
 await runInNewContext('(async()=>{'+source.slice(start+4,end)+'})()',sandbox);
 assert.deepEqual(calls,['urgent']);
});

test('PR130: respaldo transversal con prueba individual, sin restaurar vetos ni habilitar módulos vivos',async()=>{
 const {historicalModuleDigests,recoverHistoricalGuide,confirmedClient}=bookTools;
 const book=initial('DOL');
 book.schema={...bookTools.legacySchema(),employment:{field:'rows',id:'empleo_id',metadata:[]},ephemerides:{field:'efemerides',id:'efemeride_id',metadata:[]},ads_eventos:{field:'publicidades',id:'publicidad_id',metadata:[],family:'ads',context:'EVENTOS'}};
 book.modules.employment={success:true,rows:[{empleo_id:'J',puesto:'Histórico'}]};
 book.modules.ephemerides={success:true,efemerides:[{efemeride_id:'F',nombre:'Fecha'}]};
 book.modules.ads_eventos={success:true,publicidades:[{publicidad_id:'A',titulo:'Histórico'}]};
 book.modules.events.events=[{evento_id:'E',titulo:'Antes'}];
 const proof={city:['confirmation','DOL'],revision:book.revision,validator:'a'.repeat(64),confirmedCutoff:1000,guideDigest:await bookTools.historicalGuideDigest(book),moduleDigests:await historicalModuleDigests(book),hasVetoes:false};
 const raw=structuredClone(book);raw.modules.events.events.push({evento_id:'VETO',titulo:'No autorizado'});
 const result=await recoverHistoricalGuide('DOL',proof,async()=>raw);
 assert.equal(result.historical,true);assert.equal(result.stale,true);
 assert.deepEqual(Object.keys(result.modules).sort(),Object.keys(book.modules).filter(name=>name!=='events').sort());
 assert.equal(result.modules.events,undefined);
 let downloads=0;
 const open=confirmedClient({offline:()=>false,clock:()=>10000,storage:{get:()=>null,put:()=>assert.fail(),getProof:()=>proof,getHistorical:()=>result,putHistorical:()=>assert.fail()},fetchJson:async path=>{if(path.startsWith('https:'))throw Object.assign(Error('503'),{transportUnavailable:true});downloads++;return raw;}});
 assert.deepEqual((await open.get('DOL')).modules,{});assert.equal(downloads,0);
});

test('PR130: el ejecutor directo vincula excepción, exporta sólo alcance, activa con prueba y recupera confirmación',async()=>{
 const {runInNewContext}=await import('node:vm');
 const code=await readFile(new URL('../worker/worker.txt',import.meta.url),'utf8');
 const start=code.indexOf('async function executeUrgent235('),end=code.indexOf('/** @param {Request} request @param {GLDHostingEnv231 & GLDRecord228} env @param {GLDReport228} report */',start);
 assert(start>=0&&end>start);
 const scope=[{city:'DOL',module:'promos',ids:['P']}],calls=[];
 let changed=true,allowed=true,busy=false,activated=false,failAfter=false;
 const permission={id:'exception-fixture',scope:JSON.stringify([JSON.stringify(['DOL','promos',['P']])])};
 const sandbox={URL,Error,JSON,hostingConfig223:()=>true,observeHosting223:(_action,run)=>run(()=>{}),hostingToken223:async()=>'hosting-fixture',
  hostingCoord223:async(_env,input)=>{calls.push(input);switch(input.action){case 'exception-status':return activated?{current:null,history:[{id:permission.id,kind:'activated',value:{version:'new'}}]}:{current:permission,history:[]};case 'acquire':return busy?{busy:true}:{token:'lease'};case 'activate':assert.equal(input.requireException,true);assert.equal(input.token,'lease');assert.equal(input.files[0][0],'/stage/package');activated=true;if(failAfter)throw Error('respuesta perdida');return {ok:true};default:return {ok:true};}},
  handleCityBookCut223:async({data})=>{assert.equal(data.op,'urgent');assert.equal(JSON.stringify(data.scope),JSON.stringify(scope));return {success:true};},
  GLD_PUBLICADOR223:{createWebPublisher:()=>({inspectHostingVersion:async()=> 'base',publicarPaquetes:async({urgentScope,read,baseVersion})=>{assert.equal(JSON.stringify(urgentScope),JSON.stringify(scope));assert.equal(baseVersion,'base');await read('https://login.liqkoargentina.workers.dev/internal/city-books',{body:JSON.stringify({op:'urgent',scope,cutoff:1000})});return {changed,cutoff:1000};},io:{readFile:async()=>JSON.stringify({cutoff:1000})},deployHosting:async({release})=>{await release({expected:'base',version:'new',files:[['/stage/package','prepared']]});return {version:'new'};}})}
 };
 const run=runInNewContext(code.slice(start,end)+'\n;executeUrgent235',sandbox);
 const authorize=async()=>{if(!allowed)throw Error('permiso revocado');};
 const execute=()=>run({},permission.id,{},authorize);
 changed=false;assert.equal((await execute()).status,'unchanged');assert(!calls.some(x=>x.action==='activate'));assert.equal(calls.at(-1).action,'release');
 assert.equal(calls.find(x=>x.action==='exception-scope').exception,permission.id);
 changed=true;allowed=false;await assert.rejects(execute(),/permiso revocado/);assert(!calls.some(x=>x.action==='activate'));
 allowed=true;busy=true;assert.equal((await execute()).status,'pending');busy=false;
 failAfter=true;await assert.rejects(execute(),/respuesta perdida/);assert.equal((await execute()).status,'confirmed');assert.equal(calls.filter(x=>x.action==='activate').length,1);
 await assert.rejects(run({},'otra-excepcion',{},authorize),/no está vigente/);
});

test('PR130: núcleo rechaza diferencias urgentes de otro registro',async t=>{
 const {aplicarCorte}=await import('../scripts/publicacion-runtime-node.mjs');
 const book=initial('DOL'),cutoff=Date.UTC(2026,11,8,4),stage=await mkdtemp(join(tmpdir(),'gld-scope-'));t.after(()=>rm(stage,{recursive:true,force:true}));
 const previous={cutoff,manifest:{DOL:{key:'RE9M',revision:1,deltas:[]}}};
 const source={cutoff,after:cutoff,urgent:true,complete:true,cities:[{city:'DOL',from:1,changes:{promos:{upsert:[{promo_id:'OTRO'}],remove:[]}}}]};
 await assert.rejects(aplicarCorte({previous,source,stage,urgentScope:[{city:'DOL',module:'promos',ids:['P']}],readPublished:async()=>book}),/excede el alcance/);
});

test('distribuidor: catálogo comercial confirmado se recibe sólo cuando cambia su huella',async()=>{
 const {createHash}=await import('node:crypto');
 const hash=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
 const books=new Map(),requests=[];let saved=null,catalogWrites=0,cutoff=1000,bodies=0,invalid=false,legacy=false;
 let data={success:true,terminos_busqueda:[{termino_id:'t1',nombre:'Carnicería',sinonimos:'carnicerías',tipo:'servicio'}]};
 const storage={get:city=>books.get(city),put:book=>books.set(book.city,book),getCommercial:()=>saved,putCommercial:c=>{saved=c;catalogWrites++;}};
 const open=()=>bookTools.confirmedClient({storage,offline:()=>false,clock:()=>cutoff,fetchJson:async path=>{
  const url=new URL(path),city=url.searchParams.get('ciudad_id'),known=url.searchParams.get('catalog_known'),revision=hash(data);
  requests.push(url);assert.equal(url.pathname,'/publication/confirmed');
  const {modules,...base}={...initial(city),confirmedCutoff:cutoff,validator:'a'.repeat(64),hasVetoes:false,stale:false};
  let commercial=null;
  if(!legacy){commercial={revision,cutoff};if(known!==revision){bodies++;commercial.data=invalid?{...data,terminos_busqueda:[]}:data;}}
  return {...base,commercial,...(url.searchParams.get('known')===base.validator?{unchanged:true}:{modules})};
 }});
 let api=open();
 const both=await Promise.all([api.get('DOL'),api.get('DOL')]);assert.equal(both[0],both[1]);
 assert.deepEqual(both[0].commercialCatalog,data);assert.equal(requests.length,1);assert.equal(bodies,1);assert.equal(catalogWrites,1);
 assert.deepEqual((await api.get('BAL')).commercialCatalog,data);assert.equal(requests.length,2);assert.equal(bodies,1);
 assert.deepEqual((await open().get('DOL')).commercialCatalog,data);assert.equal(requests.length,3);assert.equal(bodies,1);assert.equal(catalogWrites,1);
 cutoff++;data={...data,terminos_busqueda:[]};
 assert.deepEqual((await open().get('DOL')).commercialCatalog,data);assert.equal(requests.length,4);assert.equal(bodies,2);assert.equal(catalogWrites,2);
 cutoff++;data={...data,terminos_busqueda:[{nombre:'nuevo'}]};invalid=true;
 assert.equal((await open().get('DOL')).commercialCatalog,null);assert.equal(requests.length,5);assert.equal(catalogWrites,2);
 invalid=false;legacy=true;
 assert.equal((await open().get('DOL')).commercialCatalog,null);assert.equal(requests.length,6);assert.equal(catalogWrites,2);
 legacy=false;saved={...saved,data:{success:true,terminos_busqueda:[{nombre:'alterado'}]}};
 assert.deepEqual((await open().get('DOL')).commercialCatalog,data);assert.equal(requests.length,7);assert.equal(requests.at(-1).searchParams.get('catalog_known'),'');assert.equal(catalogWrites,3);
});
