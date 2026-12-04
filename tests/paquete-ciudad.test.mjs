import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { prepareCityBooks } from '../scripts/preparar-paquete-ciudad.mjs';
import bookTools from '../plataforma/paquete-ciudad.js';

const { client, lists } = bookTools;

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
test('reconexión: un fallo de índice se reintenta bajo demanda sin contaminar la copia verificada',async()=>{
 const {runInNewContext}=await import('node:vm');
 const source=await readFile(new URL('../plataforma/paquete-ciudad.js',import.meta.url),'utf8');
 const start=source.indexOf("  const verificationKey='gld-publicaciones-revalidar-desde'");
 const end=source.lastIndexOf('})(globalThis);');
 assert(start>=0&&end>start);
 let time=1000,respond=false;
 const calls=[];
 const old={city:'DOL',revision:1,confirmedCutoff:1,modules:{}};
 const fresh={city:'DOL',revision:2,confirmedCutoff:1000,modules:{}};
 const root={sessionStorage:{getItem:()=>1000},navigator:{onLine:true},addEventListener(){},
  fetch:async(path,options)=>{
   calls.push([path,options.cache]);
   if(!respond)throw Error('transitorio');
   return Response.json({cutoff:1000,manifest:{DOL:{key:'RE9M',revision:2}}});
  }};
 runInNewContext(source.slice(start,end),{
  root,Date:{now:()=>time},AbortSignal,Map,validRevision:Number.isSafeInteger,
  localBooks:()=>({get:async()=>old}),
  client:({manifest})=>({get:async city=>manifest(city)?.revision===2?fresh:old}),
  validBook:()=>true,withoutStalePublications:book=>({city:book.city,stale:true,modules:{}}),
  replaceWithVerifiedRows:()=>null,moduleFrom:()=>null
 });
 const loader=root.GLD_PAQUETE_CIUDAD;
 assert.equal((await loader.get('DOL')).confirmedCutoff,old.confirmedCutoff);
 assert.equal((await loader.get('DOL')).confirmedCutoff,old.confirmedCutoff);
 assert.equal(calls.length,1);
 time+=15000;respond=true;
 const [a,b]=await Promise.all([loader.get('DOL'),loader.get('DOL')]);
 assert.equal(a,fresh);assert.equal(b,fresh);
 assert.equal(await loader.get('DOL'),fresh);
 assert.deepEqual(calls,Array.from({length:2},()=>['https://login.liqkoargentina.workers.dev/publication/confirmed','no-store']));
});
test('reconexión: un fallo del paquete se recupera sin volver a leer el índice',async()=>{
 const {runInNewContext}=await import('node:vm');
 const source=await readFile(new URL('../plataforma/paquete-ciudad.js',import.meta.url),'utf8');
 const start=source.indexOf("  const verificationKey='gld-publicaciones-revalidar-desde'");
 const end=source.lastIndexOf('})(globalThis);');
 assert(start>=0&&end>start);
 let time=1000,respond=false;
 const calls=[];
 let packageReads=0;
 const old={city:'DOL',revision:1,confirmedCutoff:1,modules:{}};
 const fresh={city:'DOL',revision:2,confirmedCutoff:1000,modules:{}};
 const root={sessionStorage:{getItem:()=>1000},navigator:{onLine:true},addEventListener(){},
  fetch:async(path,options)=>{
   calls.push([path,options.cache]);
   return Response.json({cutoff:1000,manifest:{DOL:{key:'RE9M',revision:2}}});
  }};
 runInNewContext(source.slice(start,end),{
  root,Date:{now:()=>time},AbortSignal,Map,validRevision:Number.isSafeInteger,
  localBooks:()=>({get:async()=>old}),
  client:({manifest})=>({get:async city=>{
   packageReads++;
   assert.equal(manifest(city).revision,2);
   return respond?fresh:{...old,stale:true};
  }}),
  validBook:()=>true,withoutStalePublications:book=>({city:book.city,stale:true,modules:{}}),
  replaceWithVerifiedRows:()=>null,moduleFrom:()=>null
 });
 const loader=root.GLD_PAQUETE_CIUDAD;
 assert.equal((await loader.get('DOL')).confirmedCutoff,old.confirmedCutoff);
 assert.equal((await loader.get('DOL')).confirmedCutoff,old.confirmedCutoff);
 assert.equal(calls.length,1);
 assert.equal(packageReads,1);
 time+=15000;respond=true;
 const [a,b]=await Promise.all([loader.get('DOL'),loader.get('DOL')]);
 assert.equal(a,fresh);assert.equal(b,fresh);
 assert.equal(await loader.get('DOL'),fresh);
 assert.deepEqual(calls,[['https://login.liqkoargentina.workers.dev/publication/confirmed','no-store']]);
 assert.equal(packageReads,2);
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
 const calls=[];
 const mask=async family=>{
  calls.push(family);
  return {success:true,events:[{evento_id:'con-visibilidad-por-verificar'}]};
 };
 const verify=(source,family)=>bookTools.readEdition(source,family,undefined,()=>mask(family));
 for(const family of ['events','promos','activities'])assert(await verify({...book,needsVerification:previous},family));
 assert.deepEqual(calls,['events']);
 for(const family of ['events','promos','activities'])assert.equal(await verify(null,family),null);
 assert.deepEqual(calls,['events']);
});
test('P4-0006: Promociones no incorpora altas ni ediciones desde la comprobación en vivo',async()=>{
 const local=initial('dolores');
 local.modules.promos.promos=[
  {promo_id:'estable',promo:'Edición diaria'},
  {promo_id:'retirada',promo:'Baja urgente'},
  {promo_id:'restringida',promo:'Antes visible'}
 ];
 const visible={
  success:true,promos:[
   {promo_id:'estable',promo:'Edición ordinaria posterior'},
   {promo_id:'nueva',promo:'Alta ordinaria posterior'},
   {promo_id:'restringida',bloqueado18:true}
  ]
 };
 let calls=0;
 const mask=async()=>{calls++;return visible;};
 assert.equal(await bookTools.readEdition(null,'promos',undefined,mask),null);
 assert.equal(await bookTools.readEdition({modules:{},needsVerification:{}},'promos',undefined,mask),null);
 assert.equal(await bookTools.readEdition(local,'promos',undefined,mask),local.modules.promos);
 assert.equal(calls,0);
 const previous=await bookTools.readEdition({modules:{},stale:true,needsVerification:local},'promos',undefined,mask);
 assert.deepEqual(previous.promos,[{promo_id:'estable',promo:'Edición diaria'}]);
 assert.equal(calls,1);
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


test('Farmacias calcula el día de la edición local con turnos superpuestos y cambio a medianoche', async () => {
  await import('../plataforma/farmacias-ciclo.js');
  const sedes = ['A', 'B', 'C'].map(sede_id => ({ sede_id, nombre_sede: sede_id }));
  const participantes = sedes.map(({ sede_id }, i) => ({ sede_id, orden: i + 1 }));
  const cycle = { ciclo_id: 'C', fecha_inicio: '2026-12-02', hora_inicio: '12:00',
    duracion_horas: 12, farmacias_por_turno: 2, sedes, participantes };
  const now = Date.parse('2026-12-03T12:00:00-03:00');
  const packet = { ciclos: [cycle] };
  const { turnsOnDate } = globalThis.GLDFarmCycle;
  const rows = turnsOnDate(packet, '2026-12-03', now);
  assert.deepEqual(rows.map(row => [row.sede_id, row.hora_desde, row.en_turno_ahora]),
    [['A', '00:00', false], ['C', '00:00', false], ['B', '12:00', true], ['C', '12:00', true]]);
  const crossMidnight = turnsOnDate({ ciclos: [{ ...cycle, duracion_horas: 24 }] },
    '2026-12-03', now);
  assert.deepEqual(crossMidnight.map(row => row.fecha_desde),
    ['2026-12-02', '2026-12-02', '2026-12-03', '2026-12-03']);
  assert.deepEqual(turnsOnDate(packet, '2026-12-01', now), []);
});

test('la verificación online de una edición vigente retira filas sin sustituir los valores publicados',async()=>{
 const publication={success:true,promos:[
  {promo_id:'visible',titulo:'Contenido publicado'},
  {promo_id:'revocada',titulo:'Contenido retirado'},
  {promo_id:'adulto',bloqueado18:true},
  {promo_id:'restringida',titulo:'Antes público'},
 ]};
 const book={modules:{promos:publication}};
 const mask=async()=>({success:true,promos:[
  {promo_id:'visible',titulo:'Edición posterior'},
  {promo_id:'nueva',titulo:'Incorporación posterior'},
  {promo_id:'adulto',bloqueado18:true},
  {promo_id:'restringida',bloqueado18:true},
 ]});
 const result=await bookTools.readEdition(book,'promos',undefined,mask,true);
 assert.deepEqual(result.promos,[publication.promos[0],publication.promos[2]]);
});

test('una copia nueva incompleta conserva la última confirmada y su fecha real',async()=>{
 const oldCut=Date.UTC(2026,11,1,4),newCut=Date.UTC(2026,11,4,4);
 const prior={...initial('dolores'),confirmedCutoff:oldCut};
 let stored=prior,writes=0;
 const api=client({manifest:()=>({key:'dolores',revision:2,deltas:[1],cutoff:newCut}),
  storage:{get:()=>stored,put:book=>{writes++;stored=book;}},
  fetchJson:async()=>({city:'dolores',revision:2,modules:{invalid:{success:true}}})
 });
 const available=await api.get('dolores');
 assert.equal(available.confirmedCutoff,oldCut);
 assert.equal(available.stale,true);
 assert.deepEqual(available.modules,prior.modules);
 assert.equal(writes,0);
 assert.equal(stored,prior);
});

test('un paquete local heredado de igual revisión se vuelve a verificar antes de usarlo',async()=>{
 const legacy=initial('dolores');
 const cutoff=Date.UTC(2026,11,4,4);
 const path=[];
 let stored=legacy;
 const api=client({manifest:()=>({key:'dolores',revision:1,deltas:[],cutoff}),
  storage:{get:()=>stored,put:book=>{stored=book;}},
  fetchJson:async file=>{path.push(file);return structuredClone(legacy);}
 });
 assert.equal((await api.get('dolores')).confirmedCutoff,cutoff);
 assert.equal(stored.confirmedCutoff,cutoff);
 assert.equal(path.length,1);
});

test('una baja ya comprobada no reaparece al quedarse sin conexión ni al volver a abrir',async()=>{
 const {runInNewContext}=await import('node:vm');
 const source=(await readFile(new URL('../plataforma/paquete-ciudad.js',import.meta.url),'utf8'))
   .replace('const storage=localBooks();','const storage=fixtureStorage;');
 const cutoff=Date.UTC(2026,11,4,4);
 const published=initial('DOL');
 published.modules.promos.promos=[{promo_id:'vigente'},{promo_id:'retirada'}];
 let stored={...published,confirmedCutoff:cutoff};
 const fixtureStorage={
  get:async()=>structuredClone(stored),
  put:async book=>{stored=structuredClone(book);},
  rememberVetoes:async book=>{stored=structuredClone(book);},
 };
 const start=online=>{
  const context={fixtureStorage,navigator:{onLine:online},sessionStorage:{getItem:()=>null},addEventListener(){},
    AbortSignal,fetch:async url=>{
     assert.equal(url,'https://login.liqkoargentina.workers.dev/publication/confirmed');
     return Response.json({cutoff,manifest:{DOL:{key:'RE9M',revision:1,deltas:[]}}});
    }};
  runInNewContext(source,context);
  return context;
 };
 const page=start(true);
 const visible=await page.GLD_PAQUETE_CIUDAD.readEdition('DOL','promos',undefined,async()=>({success:true,promos:[{promo_id:'vigente'}]}));
 assert.deepEqual(Array.from(visible.promos,row=>row.promo_id),['vigente']);
 page.navigator.onLine=false;
 const offline=await page.GLD_PAQUETE_CIUDAD.readEdition('DOL','promos',undefined,async()=>assert.fail('Sin conexión'));
 assert.deepEqual(Array.from(offline.promos,row=>row.promo_id),['vigente']);
 const restored=await start(false).GLD_PAQUETE_CIUDAD.readEdition('DOL','promos',undefined);
 assert.deepEqual(Array.from(restored.promos,row=>row.promo_id),['vigente']);
 assert.equal(stored.modules.promos.promos.length,2,'El paquete íntegro sigue disponible para aplicar un delta');
});

test('una ciudad retirada del índice confirmado permanece retirada fuera de línea',async()=>{
 const {runInNewContext}=await import('node:vm');
 const source=(await readFile(new URL('../plataforma/paquete-ciudad.js',import.meta.url),'utf8'))
   .replace('const storage=localBooks();','const storage=fixtureStorage;');
 const cutoff=Date.UTC(2026,11,4,4);
 let cached={...initial('DOL'),confirmedCutoff:cutoff-86400000};
 let retirements=0;
 const fixtureStorage={
  get:async()=>cached,
  retire:async(city,stamp)=>{assert.equal(city,'DOL');assert.equal(stamp,cutoff);retirements++;cached=undefined;},
 };
 const open=online=>{
  const context={fixtureStorage,navigator:{onLine:online},sessionStorage:{getItem:()=>null},addEventListener(){},
   AbortSignal,fetch:async()=>Response.json({cutoff,manifest:{}})};
  runInNewContext(source,context);
  return context.GLD_PAQUETE_CIUDAD;
 };
 const online=open(true);
 assert.equal(await online.get('DOL'),null);
 assert.equal(await online.get('DOL'),null);
 assert.equal(retirements,1);
 assert.equal(await open(false).get('DOL'),null);
});

test('un navegador sin copia obtiene la última edición válida si Hosting no la sirve',async()=>{
  const {runInNewContext}=await import('node:vm');
  const source=await readFile(new URL('../plataforma/paquete-ciudad.js',import.meta.url),'utf8');
  const cutoff=Date.UTC(2026,11,4,4),previous=cutoff-7*86400000;
  const book={...initial('DOL'),confirmedCutoff:previous,stale:true};
  book.modules.guide.results=[{anunciante_id:'VIGENTE',nombre:'Edición anterior'}];
  const requests=[];
  const env={navigator:{onLine:true},sessionStorage:{getItem:()=>null},addEventListener(){},AbortSignal,
    async fetch(url){
      requests.push(url);
      if(url.endsWith('/publication/confirmed'))return Response.json({cutoff,manifest:{DOL:{key:'RE9M',revision:2,deltas:[]}}});
      if(url.endsWith('/completo-2.json'))return new Response(null,{status:503});
      assert.match(url,/\/publication\/confirmed\?ciudad_id=DOL$/);
      return Response.json(book);
    }};
  runInNewContext(source,env);
  const restored=await env.GLD_PAQUETE_CIUDAD.get('DOL');
  assert.equal(restored.confirmedCutoff,previous);
  assert.equal(restored.modules.guide.results[0].anunciante_id,'VIGENTE');
  assert.equal(requests.length,3);
});
