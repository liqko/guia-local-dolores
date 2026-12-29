import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prepareCityBooks } from '../../scripts/preparar-paquete-ciudad.mjs';
import { aplicarCorte, ultimoCorte } from '../../scripts/aplicar-corte-paquetes-ciudad.mjs';
import bookTools from '../../plataforma/paquete-ciudad.js';
import {accessBinding201,setupRoles192} from './access-fixture201.mjs';

import {source} from './worker-source.mjs';
const candidateWorker = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const {GldPublicCache119}=candidateWorker;
if(candidateWorker.PUBLIC_FEATURES191)candidateWorker.PUBLIC_FEATURES191.employment.rebuild=async()=>{};
const { lists } = bookTools;
const key = 'guide:city:v1:DOLORES';

test('el corte de las 01:00 conserva el último cambio de cada ficha, incluidas las bajas', async t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  t.mock.method(Date, 'now', () => clock);
  let clock = Date.parse('2026-11-10T03:59:59Z');
  const sql = { exec(statement, ...args) {
    const prepared = db.prepare(statement);
    if (prepared.columns().length) {
      const rows = prepared.all(...args);
      return Object.assign(rows, {rowsRead: rows.length});
    }
    prepared.run(...args);
    return [];
  } };
  const state = { storage: { sql, transactionSync(fn) {
    db.exec('BEGIN');
    try { const value = fn(); db.exec('COMMIT'); return value; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  } } };
  const initialRows = Array.from({length: 6980}, (_, i) => ({id:'existente-' + i,nombre:'Ficha ' + i}));
  const env = { GLD_CITY_BOOK_CAPTURE: '1', GLD_CACHE_KV: {get: async () => JSON.stringify({anunciantes:initialRows})} };
  let actor = new GldPublicCache119(state,env);
  async function request(op, fields = {}) {
    const response = await actor.fetch(new Request('https://public-cache.internal', {
      method:'POST', body:JSON.stringify({key,op,...fields}),
    }));
    const data = await response.json();
    assert.equal(response.status,200,data.error);
    return data;
  }
  const start = Math.floor((Date.parse('2026-11-10T04:00:00Z') - 4 * 3600000) / 86400000);
  const end = start + 1;
  const rows = new Map(initialRows.map(row => [row.id,row]));
  async function put() {
    const {value:base} = await request('get');
    return request('put',{base,value:{anunciantes:[...rows.values()]}});
  }
  await put();
  clock = Date.parse('2026-11-10T15:00:00Z');
  for(let i=0;i<20;i++) rows.set('nuevo-' + i,{id:'nuevo-' + i,nombre:'Alta ' + i});
  rows.delete('existente-1');
  await put();
  rows.set('existente-2',{id:'existente-2',nombre:'Edición antes del corte'});
  await put();

  clock = Date.parse('2026-11-11T04:01:00Z');
  rows.set('existente-2',{id:'existente-2',nombre:'Edición después del corte'});
  await put();
  actor = new GldPublicCache119(state,env);
  const observed = await request('city-book-changes',{from:start,to:end});
  assert.equal(observed.changes.length,22);
  assert.equal(observed.changes.find(c=>c.id==='existente-1').value,null);
  assert.equal(observed.changes.find(c=>c.id==='existente-2').value.nombre,'Edición antes del corte');
  assert.equal(observed.metrics.legacy_gets,0);
  const plan = db.prepare('EXPLAIN QUERY PLAN SELECT id,book_history FROM entities WHERE book_day>=? ORDER BY book_day,id').all(start);
  assert.match(plan[0].detail,/SEARCH .*entities_book_day/);
  assert.deepEqual((await request('city-book-changes',{from:start-1,to:start})).changes,[]);
  assert.deepEqual((await request('city-book-changes',{from:start,to:end})).changes,observed.changes);

  const stage = await mkdtemp(join(tmpdir(),'corte-guia-'));
  t.after(() => rm(stage,{recursive:true,force:true}));
  await mkdir(join(stage,'plataforma'));
  await writeFile(join(stage,'plataforma','territorio-cache.js'),'const paquetes = /* GLD_CITY_BOOKS */ {};');
  const modules = Object.fromEntries(Object.entries(lists).map(([name,[field]])=>[name,{success:true,[field]:[]}]));
  modules.guide.results = initialRows;
  const initial = [{city:'DOLORES',revision:1,modules}];
  const changes = {guide:{upsert:observed.changes.filter(c=>c.value).map(c=>c.value),
    remove:observed.changes.filter(c=>c.value===null).map(c=>c.id)}};
  const batches = [{city:'DOLORES',from:1,revision:2,changes}];
  const manifest = await prepareCityBooks({initial,batches},stage);
  const delta = JSON.parse(await readFile(join(stage,'plataforma','paquetes-ciudad',manifest.DOLORES.key,'cambios-1-2.json')));
  assert.equal(delta.changes.guide.upsert.length,21);
  assert.deepEqual(delta.changes.guide.remove,['existente-1']);
});

test('un solo lote por ciudad combina las seis familias y conserva la separación territorial', async t => {
  const sources = {
    guide:['guide:city:v1:','anunciantes'],
    events:['events:city:v2:','events'],
    promos:['promos:city:v1:','promos'],
    activities:['activities:city:v2:','actividades'],
    ads:['publicity:city:v2:','publicidades'],
    pharmacy:['farmacias:city:v2:','ciclos'],
  };
  const stage = await mkdtemp(join(tmpdir(),'corte-ciudades-'));
  t.after(() => rm(stage,{recursive:true,force:true}));
  await mkdir(join(stage,'plataforma'));
  await writeFile(join(stage,'plataforma','territorio-cache.js'),'const paquetes = /* GLD_CITY_BOOKS */ {};');
  const beforeCut = Date.parse('2026-11-11T03:59:59Z');
  const afterCut = beforeCut + 2000;
  const from = Math.floor((beforeCut - 4 * 3600000) / 86400000);
  const to = from + 1;
  let clock = beforeCut;
  t.mock.method(Date,'now',()=>clock);
  const initial = [];
  const batches = [];

  for(const city of ['DOLORES','BALCARCE']){
    const modules = {};
    const changes = {};
    for(const [module,[prefix,field]] of Object.entries(sources)){
      const [publicField,idField]=lists[module];
      const oldRow = {[idField]:'compartido',nombre:city + ' original'};
      const newRow = {[idField]:'compartido',nombre:city + ' actualizado'};
      modules[module] = {success:true,[publicField]:[oldRow]};
      const db = new DatabaseSync(':memory:');
      t.after(()=>db.close());
      const state = {storage:{sql:{exec(statement,...args){
        const prepared=db.prepare(statement);
        return prepared.columns().length?prepared.all(...args):(prepared.run(...args),[]);
      }},transactionSync(fn){
        db.exec('BEGIN');
        try{const value=fn();db.exec('COMMIT');return value;}
        catch(error){db.exec('ROLLBACK');throw error;}
      }}};
      const key=prefix+city;
      const env={GLD_CITY_BOOK_CAPTURE:'1',GLD_CACHE_KV:{get:async()=>JSON.stringify({[field]:[oldRow]})}};
      const actor=new GldPublicCache119(state,env);
      const call=async(op,fields)=>{
        const response=await actor.fetch(new Request('https://public-cache.internal',{method:'POST',body:JSON.stringify({key,op,...fields})}));
        const data=await response.json();
        assert.equal(response.status,200,data.error);
        return data;
      };
      clock=beforeCut;
      if(city==='DOLORES'||['events','activities'].includes(module)){
        await call('put',{base:{[field]:[oldRow]},value:{[field]:[newRow]}});
      }
      clock=afterCut;
      const source=await call('city-book-changes',{from,to});
      if(source.changes.length)changes[module]={upsert:source.changes.map(row=>row.value),remove:[]};
    }
    initial.push({city,revision:1,modules});
    batches.push({city,from:1,revision:2,changes});
  }
  const published = await mkdtemp(join(tmpdir(),'corte-publicado-'));
  t.after(() => rm(published,{recursive:true,force:true}));
  await mkdir(join(published,'plataforma'));
  await writeFile(join(published,'plataforma','territorio-cache.js'),'const paquetes = /* GLD_CITY_BOOKS */ {};');
  const oldManifest = await prepareCityBooks({initial,batches:[]},published);
  const previous = {cutoff:ultimoCorte(beforeCut),manifest:oldManifest};
  const readAt = root => async path => JSON.parse(await readFile(join(root,path)));
  const {changed,manifest,cutoff} = await aplicarCorte({
    previous,
    source:{after:previous.cutoff,cutoff:ultimoCorte(afterCut),complete:true,cities:batches},
    readPublished:readAt(published),
    stage,
  });
  assert.equal(changed,true);
  assert.equal(cutoff,Date.parse('2026-11-11T04:00:00Z'));
  for(const [city,expected] of [
    ['DOLORES',Object.keys(sources)],
    ['BALCARCE',['events','activities']],
  ]){
    const dir=join(stage,'plataforma','paquetes-ciudad',manifest[city].key);
    const delta=JSON.parse(await readFile(join(dir,'cambios-1-2.json')));
    const full=JSON.parse(await readFile(join(dir,'completo-2.json')));
    assert.deepEqual(Object.keys(delta.changes),expected);
    assert.equal(Object.keys(full.modules).length,6);
    assert.ok(Object.values(delta.changes).every(change=>change.upsert[0].nombre===city+' actualizado'));
  }

  const nextDay = ultimoCorte(afterCut + 86400000);
  const previousCut = {cutoff,manifest};
  const noFetch = async () => assert.fail('Un corte sin cambios no debe leer paquetes');
  const empty = await aplicarCorte({
    previous:previousCut,source:{after:cutoff,cutoff:nextDay,complete:true,cities:[]},
    readPublished:noFetch,stage,
  });
  assert.equal(empty.changed,false);
  assert.equal(empty.cutoff,nextDay);
  await assert.rejects(aplicarCorte({
    previous:previousCut,source:{after:cutoff,cutoff:nextDay,complete:false,cities:[]},
    readPublished:noFetch,stage,
  }),/Corte incompleto/);

  const later = await mkdtemp(join(tmpdir(),'corte-siguiente-'));
  t.after(() => rm(later,{recursive:true,force:true}));
  await mkdir(join(later,'plataforma'));
  await writeFile(join(later,'plataforma','territorio-cache.js'),'const paquetes = /* GLD_CITY_BOOKS */ {};');
  const nextSource = {after:cutoff,cutoff:nextDay,complete:true,cities:[
    {city:'DOLORES',changes:{promos:{upsert:[],remove:['ya-ausente']}}},
    {city:'BALCARCE',changes:{events:{upsert:[],remove:['compartido']}}},
  ]};
  const reads = [];
  const readPublished = async path => {
    const packet = await readAt(stage)(path);
    reads.push({path,bytes:Buffer.byteLength(JSON.stringify(packet))});
    return packet;
  };
  const result = await aplicarCorte({previous:previousCut,source:nextSource,readPublished,stage:later});
  const doloresFull = '/'+manifest.DOLORES.key+'/completo-2.json';
  const completeReads = reads.filter(entry=>entry.path.endsWith(doloresFull));
  assert.deepEqual({requests:reads.length,unchangedCompleteReads:completeReads.length,unchangedCompleteBytes:completeReads.reduce((sum,r)=>sum+r.bytes,0)},{
    requests:4,unchangedCompleteReads:1,
    unchangedCompleteBytes:Buffer.byteLength(JSON.stringify(await readAt(stage)('plataforma/paquetes-ciudad'+doloresFull))),
  });
  assert.equal(result.manifest.DOLORES.revision,2);
  assert.equal(result.manifest.BALCARCE.revision,3);
  const prefix = join(later,'plataforma','paquetes-ciudad',result.manifest.BALCARCE.key);
  const combined = JSON.parse(await readFile(join(prefix,'cambios-1-3.json')));
  assert.deepEqual(combined.changes.events.remove,['compartido']);
  assert.equal(combined.changes.activities.upsert[0].nombre,'BALCARCE actualizado');

  const restored = await mkdtemp(join(tmpdir(),'corte-reincorporado-'));
  t.after(() => rm(restored,{recursive:true,force:true}));
  await mkdir(join(restored,'plataforma'));
  await writeFile(join(restored,'plataforma','territorio-cache.js'),'const paquetes = /* GLD_CITY_BOOKS */ {};');
  const restoreRow = {evento_id:'compartido',nombre:'Evento reincorporado'};
  const final = await aplicarCorte({
    previous:{cutoff:nextDay,manifest:result.manifest},
    source:{after:nextDay,cutoff:nextDay+86400000,complete:true,cities:[
      {city:'BALCARCE',changes:{events:{upsert:[restoreRow],remove:[]}}},
    ]},
    readPublished:readAt(later),
    stage:restored,
  });
  const folder = 'plataforma/paquetes-ciudad/' + final.manifest.BALCARCE.key + '/';
  const restoredDelta = await readAt(restored)(folder+'cambios-1-4.json');
  const restoredBook = await readAt(restored)(folder+'completo-4.json');
  const originalBook = await readAt(published)(folder+'completo-1.json');
  assert.deepEqual(restoredDelta.changes.events.remove,['compartido']);
  assert.deepEqual(bookTools.applyDelta(originalBook,restoredDelta),restoredBook);
});

test('el publicador procesa el corte ordinario y la diferencia urgente con el Worker aislado', async t => {
  const cloudflareAuthority=true; // Contrato vigente: Cloudflare es la única autoridad ordinaria.
  const publicRoute="if(path==='/internal/city-books')return await traced(await routeCityBookCut({request,env,report}));";
  if(cloudflareAuthority)assert(source.includes(publicRoute));
  // En el fixture, la llamada interna conserva los mismos contadores del Worker.
  const fixture=cloudflareAuthority?source.replace(publicRoute,
    "if(path==='/fixture/scheduled-cut')return await traced(await handleCityBookCut223({data:await request.json(),env,report}));"+publicRoute):source;
  const { default:worker, exportCityBookCut, cityBookIdentity, roleActor192 } = await import('data:text/javascript;base64,'+Buffer.from(fixture+'\nexport {roleActor192};').toString('base64'));
  const { publicarPaquetes } = await import('../../scripts/publicar-paquetes-ciudad.mjs');
  const { generateKeyPairSync, sign, createHmac } = await import('node:crypto');
  const { publicKey, privateKey } = generateKeyPairSync('rsa',{modulusLength:2048});
  const jwk={...publicKey.export({format:'jwk'}),kid:'test-cut',alg:'RS256'};
  const cutoff=Date.parse('2026-11-11T04:00:00Z'),after=cutoff-86400000;
  let clock=cutoff-1000;
  t.mock.method(Date,'now',()=>clock);
  const now=Math.floor(cutoff/1000);
  const claims={iss:'https://token.actions.githubusercontent.com',aud:'guialocal:publicacion-ciudades',
    repository_id:'987998657',repository_owner_id:'199677170',
    workflow_ref:'liqko/guia-local-dolores/.github/workflows/firebase-hosting-merge.yml@refs/heads/main',
    ref:'refs/heads/main',event_name:'schedule',run_id:'123',nbf:now-60,exp:now+300};
  const enc=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  function token(payload){
    const message=enc({alg:'RS256',kid:jwk.kid})+'.'+enc(payload);
    return message+'.'+sign('RSA-SHA256',Buffer.from(message),privateKey).toString('base64url');
  }
  const good=token(claims);
  const request=value=>new Request('https://worker.invalid/internal/city-books',{headers:{Authorization:'Bearer '+value}});
  assert.equal(await cityBookIdentity(request(good),async()=>Response.json({keys:[jwk]}),cutoff),true);
  assert.equal(await cityBookIdentity(request(token({...claims,ref:'refs/heads/otro'})),async()=>assert.fail('No debe pedir llaves'),cutoff),false);
  assert.equal(await cityBookIdentity(request(good+'x'),async()=>assert.fail('No debe pedir llaves'),cutoff),false);
  assert.equal(await cityBookIdentity(request(token({...claims,event_name:'push'})),async()=>assert.fail('No debe pedir llaves'),cutoff),false);

  const raw = new Map([['territorio:public:v1',{ciudades:[{ciudad_id:'DOL'},{ciudad_id:'BAL'}]}]]);
  const actors = new Map(),calls=[];
  const env={GLD_CITY_BOOK_CAPTURE:'1',GLD_CACHE_KV:{get:async key=>raw.has(key)?JSON.stringify(raw.get(key)):null,put:async(key,value)=>raw.set(key,JSON.parse(value)),list:async({prefix})=>({keys:[...raw.keys()].filter(name=>name.startsWith(prefix)).map(name=>({name})),list_complete:true})}};
  const roles=setupRoles192(t,candidateWorker);
  await roleActor192(roles.env,{kind:'prepare-authorization'});
  env.GLD_PUBLIC_CACHE={idFromName:name=>name,get(name){
    if(name==='internal-role-directory-v192')return roles.env.GLD_PUBLIC_CACHE.get(name);
    if(!actors.has(name)){
      const db=new DatabaseSync(':memory:');
      t.after(()=>db.close());
      // El coordinador usa el almacenamiento persistente del mismo Durable Object para pruebas de integridad.
      const storageValues=new Map();
      actors.set(name,new GldPublicCache119({storage:{async get(key){return structuredClone(storageValues.get(key));},async put(key,value){storageValues.set(key,structuredClone(value));},sql:{exec(sql,...args){
        const statement=db.prepare(sql);
        if(statement.columns().length){
          const rows=statement.all(...args);
          return Object.assign(rows,{rowsRead:rows.length});
        }
        const result=statement.run(...args);return Object.assign([],{rowsRead:0,rowsWritten:result.changes});
      }},transactionSync(fn){
        db.exec('BEGIN');try{const x=fn();db.exec('COMMIT');return x;}
        catch(error){db.exec('ROLLBACK');throw error;}
      }}},env));
    }
    return {async fetch(req){calls.push(await req.clone().json());return actors.get(name).fetch(req);}};
  }};
  async function set(key,field,rows){
    const actor=env.GLD_PUBLIC_CACHE.get('public-city-v119:'+key);
    const send=body=>actor.fetch(new Request('https://public-cache.internal/',{method:'POST',body:JSON.stringify({key,...body})}));
    const {value:base}=await (await send({op:'get'})).json();
    const r=await send({op:'put',base,value:{[field]:rows}});
    assert.equal(r.status,200,await r.text());
  }
  const publicRow={anunciante_id:'publico',nombre:'Visible',redes_web_comunes:{habilitado:true,instagram:'perfil'},sedes:[{sede_id:'sede',ciudad_id:'DOL',nombre_sede:'Centro',direccion:'Calle vigente al corte',telefono:'2222',telefono2:''}]};
  const farmCycle={ciclo_id:'farm-cycle',ciudad_id:'DOL',fecha_inicio:'2026-11-01',hora_inicio:'08:00',duracion_horas:24,farmacias_por_turno:1,activo:true,observaciones:'Conservar',participantes:[{sede_id:'sede',orden:1,activo:true}],sedes:[{sede_id:'sede',ciudad_id:'DOL',nombre_sede:'Centro',nombre_ref:'Visible',direccion:'Calle anterior',telefono:'1111',telefono2:'4444'}]};
  const adult={anunciante_id:'adulto',nombre:'Texto reservado',contenido_adulto:true,revision_adulto:'APROBADO'};
  const retired={anunciante_id:'retirar',nombre:'Retiro urgente'};
  const normal={anunciante_id:'normal',nombre:'Edición ordinaria anterior'};
  await set('farmacias:city:v2:DOL','ciclos',[farmCycle]);
  await set('guide:city:v1:DOL','anunciantes',[publicRow,adult,retired,normal]);
  await set('events:city:v2:VIRTUAL','events',[{evento_id:'virtual',nombre_evento:'Virtual',ciudad_id:'VIRTUAL',alcance_publicacion:{modo:'CIUDAD',ciudad_id:'BAL'}}]);
  await set('activities:city:v2:DOL','actividades',[{actividad_id:'vence',nombre:'Actividad temporal',activo:true,aprobado:true,vigente_hasta:'2026-11-11'}]);
  await set('promos:city:v1:BAL','promos',[{promo_id:'promo',promo:'Descuento',estado_moderacion:'PENDIENTE'}]);
  clock=cutoff+30000;
  await set('guide:city:v1:DOL','anunciantes',[{...publicRow,nombre:'Después del corte',sedes:[{...publicRow.sedes[0],direccion:'Dirección posterior',telefono:'3333'}]},adult,
    {anunciante_id:'alta',nombre:'Alta urgente'},{...normal,nombre:'Edición ordinaria posterior'}]);
  // La reproyección única de Eventos del Worker 224 ya se confirmó en un corte anterior: este corte cubre el camino diferencial.
  const shared=env.GLD_PUBLIC_CACHE.get('city-book-shared-v1'),sharedSql=(q,...args)=>actors.get('city-book-shared-v1').sql.exec(q,...args);
  const once=async to=>(await shared.fetch(new Request('https://public-cache.internal/',{method:'POST',body:JSON.stringify({op:'city-book-once',name:'events-retire224',to})}))).json();
  assert.equal((await once(0)).pending,true);sharedSql('UPDATE city_book_once224 SET done=1');
  calls.length=0;
  const cache={get:async key=>raw.get(key)??null};
  const report={};
  const cut=await exportCityBookCut({env,cache,after,cutoff,known:['DOL','BAL'],report});
  assert.equal(cut.complete,true);
  assert.ok(cut.cities.find(x=>x.city==='DOL').changes.guide.upsert.some(x=>x.nombre==='Visible'));
  assert.equal(JSON.stringify(cut).includes('Texto reservado'),false);
  assert.equal(JSON.stringify(cut).includes('Después del corte'),false);
  // La fila +18 completa queda preparada en el coordinador, fuera del corte distribuido.
  assert.deepEqual([...sharedSql('SELECT city,module,id,cutoff FROM city_book_protected235')].map(r=>[r.city,r.module,r.id,r.cutoff]),[['DOL','guide','adulto',cutoff]]);
  const protectedRead=async at=>(await (await shared.fetch(new Request('https://public-cache.internal/',{method:'POST',body:JSON.stringify({op:'city-book-protected-read235',city:'DOL',module:'guide',cutoff:at,ids:['adulto','publico']})}))).json()).rows;
  assert.deepEqual((await protectedRead(cutoff)).map(r=>[r.anunciante_id,r.nombre]),[['adulto','+18 · Texto reservado']]);
  assert.deepEqual(await protectedRead(cutoff-86400000),[],'un corte anterior no ve filas posteriores');
  const projected=cut.cities.find(x=>x.city==='DOL').replacements.pharmacy;
  assert.equal(projected.sede_contact_revision,234);
  const {sedes:projectedSedes,...projectedCycle}=projected.ciclos[0];
  const {sedes:oldSedes,ciudad_id:unusedCity,...expectedCycle}=farmCycle;
  assert.deepEqual(projectedCycle,expectedCycle);
  assert.equal(projectedSedes[0].direccion,'Calle vigente al corte');assert.equal(projectedSedes[0].telefono,'2222');assert.equal(projectedSedes[0].telefono2,'');
  assert.equal(JSON.stringify(projected).includes('3333'),false);
  assert.equal(calls.filter(x=>x.key==='farmacias:city:v2:DOL'&&x.op==='city-book-read').length,1);
  assert.equal(calls.filter(x=>x.key==='guide:city:v1:DOL'&&x.op==='city-book-read'&&!x.ids).length,1);
  assert.deepEqual(cut.cities.find(x=>x.city==='DOL').changes.events.upsert,[]);
  assert.equal(cut.cities.find(x=>x.city==='BAL').changes.events.upsert[0].evento_id,'virtual');
  assert.deepEqual(cut.cities.find(x=>x.city==='BAL').changes.promos.upsert,[]);
  assert.equal(cut.cities.find(x=>x.city==='DOL').changes.activities.upsert[0].actividad_id,'vence');
  assert.equal(calls.filter(x=>x.key==='events:city:v2:VIRTUAL'&&x.op==='city-book-changes').length,1);
  assert.ok(calls.some(x=>x.key==='guide:city:v1:DOL'&&x.op==='city-book-read'&&x.ids.length===4));

  assert.equal((await once(99999)).pending,false,'una vez confirmada no se reabre');
  // Primer corte del Worker 224: Eventos se reproyecta completo (sólo paquete público). Mientras ninguna edición que lo incluya se confirme
  // (publicación fallida o no confirmada), cada nuevo intento lo vuelve a incluir.
  sharedSql('DELETE FROM city_book_once224');
  for(let i=0;i<2;i++){
    const first=await exportCityBookCut({env,cache,after,cutoff,known:['DOL','BAL'],report:{}});
    for(const city of ['DOL','BAL'])assert.ok(first.cities.find(x=>x.city===city).replacements.events,'Eventos se reemplaza en '+city);
    assert.equal(first.cities.find(x=>x.city==='BAL').replacements.events.events[0].evento_id,'virtual');
    assert.equal(first.cities.find(x=>x.city==='DOL').changes.events,undefined);
  }
  const stage=await mkdtemp(join(tmpdir(),'corte-hosting-'));
  t.after(()=>rm(stage,{recursive:true,force:true}));
  await mkdir(join(stage,'plataforma'));
  await writeFile(join(stage,'plataforma','territorio-cache.js'),'const paquetes = /* GLD_CITY_BOOKS */ {};');
  const ordinaryRequest=(url,options)=>new Request(cloudflareAuthority?new URL('/fixture/scheduled-cut',url):url,options);
  if(cloudflareAuthority){
    const denied=await worker.fetch(new Request('https://worker.invalid/internal/city-books',{
      method:'POST',headers:{Authorization:'Bearer '+good},body:JSON.stringify({op:'read-public',cutoff,known:[]})
    }),env);
    assert.equal(denied.status,409);
  }
  const count={worker:0};
  const summaryPath=join(stage,'gh-summary.json');
  const staged=await publicarPaquetes({mode:'cut',stage,cutoff,privateSeparate:true,ghSummaryPath:summaryPath,identity:async()=>good,read:async (input,options)=>{
    const url=new URL(input);
    if(url.hostname.endsWith('workers.dev')){
      count.worker++;
      assert.equal(JSON.parse(options.body).op,'read-public');
      return worker.fetch(ordinaryRequest(url,options),env);
    }
    assert.match(url.pathname,/publicacion\.json$/);
    return new Response(null,{status:404});
  }});
  assert.equal(count.worker,1);
  assert.equal(staged.changed,true);
  assert.deepEqual(Object.keys(staged.manifest),['DOL','BAL']);
  const path=join(stage,'plataforma','paquetes-ciudad',staged.manifest.DOL.key,'completo-'+staged.manifest.DOL.revision+'.json');
  const stagedBook=JSON.parse(await readFile(path));
  assert.equal(stagedBook.modules.guide.results.find(x=>x.anunciante_id==='publico').nombre,'Visible');
  assert.equal(stagedBook.modules.pharmacy.ciclos[0].sedes[0].telefono,'2222');
  assert.equal(stagedBook.modules.pharmacy.ciclos[0].sedes[0].direccion,'Calle vigente al corte');
  assert.equal(stagedBook.modules.pharmacy.sede_contact_revision,234);
  const callWorker=body=>worker.fetch(ordinaryRequest('https://login.liqkoargentina.workers.dev/internal/city-books',{
    method:'POST',headers:{Authorization:'Bearer '+good,'Content-Type':'application/json'},body:JSON.stringify(body),
  }),env);
  const stagedSummary=JSON.parse(await readFile(summaryPath,'utf8'));
  assert.deepEqual(stagedSummary.cities.BAL.eventos_vip,['virtual']);assert.deepEqual(stagedSummary.cities.DOL.actividades,['vence']);
  const publishRead=async(input,options)=>{const url=new URL(input);if(url.hostname.endsWith('workers.dev'))return worker.fetch(ordinaryRequest(url,options),env);return new Response(await readFile(join(stage,url.pathname.slice(1))));};
  let commitConsumption;
  await publicarPaquetes({mode:'commit',stage,cutoff,privateSeparate:true,ghSummaryPath:summaryPath,verifyPublished:true,identity:async()=>good,read:publishRead,observe:o=>{if(o.service==='worker')commitConsumption=o.consumption;}});
  assert(commitConsumption);assert.equal(commitConsumption.firestore.read_calls,0);assert.equal(commitConsumption.firestore.write_calls,0);assert(commitConsumption.cloudflare.public_store.components.some(c=>c.operation==='city-book-commit'));
  // La primera confirmación del 235 también cierra la preparación única de filas +18 (una fila más); repetirla no escribe.
  assert.equal(commitConsumption.cloudflare.public_store.rows_written,4);
  assert.deepEqual(sharedSql("SELECT done FROM city_book_once224 WHERE name='events-retire224'").map(r=>r.done),[1]);
  assert.deepEqual(sharedSql("SELECT done FROM city_book_once224 WHERE name='adult-protected235'").map(r=>r.done),[1]);
  t.diagnostic(JSON.stringify({ghSummaryCommit:commitConsumption.cloudflare.public_store,firestore:commitConsumption.firestore,kv:commitConsumption.cloudflare.kv}));
  const invalid={...stagedSummary,revisions:{...stagedSummary.revisions,BAL:999},cities:{}};
  assert.equal((await callWorker({op:'commit-public',cutoff,gh_summary:invalid})).status,503);
  const confirmed=await (await callWorker({op:'read-public',cutoff,publishedCutoff:cutoff,known:['DOL','BAL']})).json();
  assert.deepEqual(confirmed.gh_summary.revisions,stagedSummary.revisions);assert.equal(confirmed.gh_summary.cities,undefined);
  // The same published revision requires no full-package downloads or ID transfer.
  let downloads=0;
  await publicarPaquetes({mode:'cut',stage,cutoff,privateSeparate:true,ghSummaryPath:summaryPath,identity:async()=>good,read:async(input,options)=>{const url=new URL(input);if(url.hostname.endsWith('workers.dev'))return publishRead(input,options);if(!url.pathname.endsWith('publicacion.json'))downloads++;return publishRead(input,options);}});
  assert.equal(downloads,0);assert.deepEqual(JSON.parse(await readFile(summaryPath,'utf8')).cities,{});
  let repeatConsumption;
  await publicarPaquetes({mode:'commit',stage,cutoff,privateSeparate:true,ghSummaryPath:summaryPath,identity:async()=>good,read:publishRead,observe:o=>{if(o.service==='worker')repeatConsumption=o.consumption;}});
  assert.equal(repeatConsumption.cloudflare.public_store.rows_written,0);
  t.diagnostic(JSON.stringify({ghSummaryRepeat:repeatConsumption.cloudflare.public_store}));
  const retry=await callWorker({op:'read',cutoff,publishedCutoff:cutoff,known:['DOL','BAL']});
  assert.equal(retry.status,200);
  assert.deepEqual((await retry.json()).cities,[]);
  const afterCommit=await exportCityBookCut({env,cache,after,cutoff,known:['DOL','BAL'],report:{}});
  for(const city of ['DOL','BAL'])assert.equal(afterCommit.cities.find(x=>x.city===city)?.replacements?.events,undefined,'confirmada: Eventos ya no se reproyecta en '+city);

  const urgentStage=await mkdtemp(join(tmpdir(),'urgente-hosting-'));
  t.after(()=>rm(urgentStage,{recursive:true,force:true}));
  await mkdir(join(urgentStage,'plataforma'));
  await writeFile(join(urgentStage,'plataforma','territorio-cache.js'),'const paquetes = /* GLD_CITY_BOOKS */ {};');
  const scope=[{city:'DOL',module:'guide',ids:['publico','alta','retirar','adulto']}];
  const urgentIdentity=token({...claims,event_name:'workflow_dispatch'});
  assert.equal((await worker.fetch(new Request('https://worker.invalid/internal/city-books',{
    method:'POST',body:JSON.stringify({op:'urgent',cutoff,scope}),
  }),env)).status,401);
  let initialLease,originalReleaseVersion;
  const secret='fixture-publicacion-expresa';
  const adminCall=(body,role='SUPERADMIN_PRINCIPAL')=>{
    const payload=enc({sid:role==='ADMIN_LOCAL'?'delegado-fixture':'principal-fixture',rol:role,persistent:true,...(role==='ADMIN_LOCAL'?{perfil:'ADMINISTRADOR'}:{})});
    const sig=createHmac('sha256',secret).update(payload).digest('base64url');
    return worker.fetch(new Request('https://worker.invalid/superadmin/publication/exceptions',{
      method:body?'POST':'GET',headers:{Authorization:'Bearer '+payload+'.'+sig,'Content-Type':'application/json'},
      ...(body?{body:JSON.stringify(body)}:{}),
    }),env);
  };
  const authorize=async scope=>{
    const response=await adminCall({action:'autorizar',confirmar:true,scope,reason:'Urgencia comprobada en fixture',until:clock+300000});
    assert.equal(response.status,200,await response.text());
  };
  const hostingCoordUrl='https://login.liqkoargentina.workers.dev/internal/hosting-coordination';
  const coordinateInitial=body=>worker.fetch(new Request(hostingCoordUrl,{
    method:'POST',headers:{Authorization:'Bearer '+urgentIdentity,'Content-Type':'application/json'},body:JSON.stringify(body)
  }),env);
  if(cloudflareAuthority){
    env.GLD_HOSTING_COORDINATION='1';
    const acquired=await coordinateInitial({mode:'urgent',action:'acquire'});
    assert.equal(acquired.status,200);initialLease=(await acquired.json()).token;assert(initialLease);
  }
  if(cloudflareAuthority)env.SERVER_SECRET=secret;
  const urgentRequest=(url,options)=>{
    const headers=new Headers(options.headers);
    if(initialLease)headers.set('X-GLD-Hosting-Lease',initialLease);
    return new Request(url,{...options,headers});
  };
  if(cloudflareAuthority){
    const requestScope=scope.map(entry=>({...entry,from:staged.manifest[entry.city].revision}));
    const attempt=scope=>worker.fetch(urgentRequest('https://worker.invalid/internal/city-books',{
      method:'POST',headers:{Authorization:'Bearer '+urgentIdentity},body:JSON.stringify({op:'urgent',cutoff,scope})
    }),env);
    assert.equal((await attempt(requestScope)).status,403);
    assert.equal((await adminCall({action:'autorizar',confirmar:true,scope,reason:'Validación',until:clock+300000},'SUPERADMIN')).status,401);
    assert.equal((await adminCall({action:'autorizar',confirmar:true,scope,reason:'Validación',until:clock+300000},'ADMIN_LOCAL')).status,403);
    await authorize(scope);
    assert.equal((await attempt(requestScope.map(entry=>({...entry,ids:[...entry.ids,'fuera-de-alcance']})))).status,403);
  }
  calls.length=0;
  const hostingReads=[];
  let urgentConsumption;
  const urgentSummary=join(urgentStage,'gh-summary.json');
  const urgent=await publicarPaquetes({mode:'urgent',stage:urgentStage,cutoff,urgentScope:scope,reusePublished:true,ghSummaryPath:urgentSummary,
    identity:async()=>urgentIdentity,read:async (input,options)=>{
      const url=new URL(input);
      if(url.hostname.endsWith('workers.dev')){
        const response=await worker.fetch(urgentRequest(url,options),env);
        urgentConsumption=JSON.parse(decodeURIComponent(response.headers.get('x-gld-consumption')));
        return response;
      }
      const body=await readFile(join(stage,url.pathname.slice(1)));
      hostingReads.push(body.byteLength);
      return new Response(body);
    },
  });
  assert.equal(urgent.changed,true);
  assert.deepEqual(urgent.manifest.BAL,staged.manifest.BAL);
  assert.equal(urgent.manifest.DOL.revision,staged.manifest.DOL.revision+1);
  const {key,revision}=urgent.manifest.DOL;
  const {modules}=JSON.parse(await readFile(join(urgentStage,'plataforma','paquetes-ciudad',key,'completo-'+revision+'.json')));
  assert.deepEqual(Object.fromEntries(modules.guide.results.map(row=>[row.anunciante_id,row.nombre])),{
    adulto:'Contenido +18',alta:'Alta urgente',normal:'Edición ordinaria anterior',publico:'Después del corte',
  });
  assert.equal(JSON.stringify(modules).includes('Texto reservado'),false);
  const scoped=calls.filter(call=>call.op==='city-book-read');
  assert.deepEqual(scoped.map(call=>[call.key,call.current,call.ids]),[
    ['guide:city:v1:DOL',true,['adulto','alta','publico','retirar']],
  ]);
  assert.equal(urgentConsumption.firestore.read_calls,0);
  assert.equal(urgentConsumption.firestore.write_calls,0);
  assert.equal(urgentConsumption.firestore.delete_calls,0);
  assert.equal(urgentConsumption.cloudflare.kv.get_calls,1);
  assert.equal(hostingReads.length,2);assert.deepEqual(Object.keys(JSON.parse(await readFile(urgentSummary,'utf8')).cities),['DOL']);
  t.diagnostic(JSON.stringify({
    hostingRequests:hostingReads.length,hostingBodyBytes:hostingReads.reduce((sum,size)=>sum+size,0),
    workerRequests:urgentConsumption.cloudflare.worker_requests,kv:urgentConsumption.cloudflare.kv,
    publicStore:urgentConsumption.cloudflare.public_store,
  }));
  const confirmedIndex=()=>worker.fetch(new Request('https://worker.invalid/publication/confirmed'),env);
  if(cloudflareAuthority){
    const prior=await confirmedIndex();
    assert.equal(prior.status,200);
    assert.deepEqual(await prior.json(),{cutoff,manifest:staged.manifest});
    const spend=JSON.parse(decodeURIComponent(prior.headers.get('x-gld-consumption')));
    assert.equal(spend.firestore.read_calls,0);
    assert.equal(spend.firestore.write_calls,0);
    assert.equal(spend.cloudflare.kv.get_calls,0);
    assert.equal(spend.cloudflare.public_store.calls,1);
    assert.equal(spend.cloudflare.public_store.rows_written,0);

  }
  const installed={cutoff,manifest:urgent.manifest};
  const response=await worker.fetch(urgentRequest('https://login.liqkoargentina.workers.dev/internal/city-books',{method:'POST',headers:{Authorization:'Bearer '+urgentIdentity,'Content-Type':'application/json'},body:JSON.stringify({op:'urgent',cutoff,scope:[{...scope[0],from:revision-1}]})}),env);
  assert.equal(response.status,200);
  await assert.rejects(aplicarCorte({previous:installed,source:await response.json(),stage:urgentStage,
    readPublished:()=>assert.fail('Una revisión vieja no requiere descargas')}),/revisión publicada/);


  const urgentRead=async(input,options)=>{const url=new URL(input);if(url.hostname.endsWith('workers.dev'))return worker.fetch(urgentRequest(url,options),env);const p=url.pathname.slice(1);return new Response(await readFile(join(urgentStage,p)).catch(()=>readFile(join(stage,p))));};
  if(cloudflareAuthority){
    const summary=JSON.parse(await readFile(urgentSummary,'utf8'));
    const direct=await worker.fetch(urgentRequest('https://worker.invalid/internal/city-books',{
      method:'POST',headers:{Authorization:'Bearer '+urgentIdentity},body:JSON.stringify({op:'commit-urgent',cutoff,gh_summary:summary})
    }),env);
    assert.equal(direct.status,409);
    const coordinator=actors.get('city-book-shared-v1').hostingCoordinator223;
    const {createHash}=await import('node:crypto');
    const {gzipSync}=await import('node:zlib');
    const resource='/plataforma/paquetes-ciudad';
    const walk=async root=>{
     const base=join(root,resource);
     const paths=(await readdir(base,{recursive:true,withFileTypes:true})).filter(entry=>entry.isFile());
     return Promise.all(paths.map(async entry=>{
      const filename=join(entry.parentPath,entry.name);
      return [filename.slice(root.length),await readFile(filename,'utf8')];
     }));
    };
    const urgentFiles=await walk(urgentStage);
    const hashes=files=>files.map(([path,body])=>({path,hash:createHash('sha256').update(gzipSync(body)).digest('hex')}));
    const baseFiles=await walk(stage);
    const finalFiles=[...new Map([...baseFiles,...urgentFiles])];
    env.GLD_HOSTING_CLIENT_EMAIL='fixture-hosting@example.test';
    env.GLD_HOSTING_PRIVATE_KEY=privateKey.export({type:'pkcs8',format:'pem'});
    let released=0;
    t.mock.method(globalThis,'fetch',async url=>{
      const target=new URL(url);
      if(target.hostname==='oauth2.googleapis.com')return Response.json({access_token:'fixture'});
      if(target.hostname==='firebasehosting.googleapis.com'){
       if(target.pathname.endsWith('/files'))return Response.json({files:hashes(target.pathname.includes('/versions/old/')?baseFiles:finalFiles)});
       return Response.json({status:'FINALIZED'});
      }
      assert.match(target.pathname,/^\/plataforma\/paquetes-ciudad\//);
      assert.equal(released,0);
      return new Response(await readFile(join(stage,target.pathname)));
    });
    for(const [city,{key,revision}] of Object.entries(staged.manifest)){
      const body=await readFile(join(stage,'plataforma/paquetes-ciudad',key,'completo-'+revision+'.json'),'utf8');
      const saved=await shared.fetch(new Request('https://test.invalid/',{method:'POST',body:JSON.stringify({op:'city-book-archive-save232',city,revision,body,digest:createHash('sha256').update(body).digest('hex')})}));
      assert.equal(saved.status,200,await saved.text());
    }
    originalReleaseVersion=coordinator.releaseVersion;
    coordinator.releaseVersion=async ({beforeSubmit})=>{await beforeSubmit();assert.deepEqual(await (await confirmedIndex()).json(),installed);released++;return {success:true};};
    const activation=await coordinateInitial({mode:'urgent',action:'activate',token:initialLease,
      expected:'sites/anunciantes-guialocal/versions/old',version:'sites/anunciantes-guialocal/versions/new',urgentSummary:summary,files:urgentFiles.map(([path,body])=>['/stage'+path,body])});
    assert.equal(activation.status,200,await activation.text());
    assert.equal(released,1);
    const checkpoint=await (await shared.fetch(new Request('https://test.invalid/',{method:'POST',body:JSON.stringify({op:'city-book-checkpoint'})}))).json();
    assert.equal(checkpoint.gh_summary.revisions.DOL,revision);
    assert.deepEqual(await (await confirmedIndex()).json(),installed);
    t.mock.method(globalThis,'fetch',async()=>assert.fail('Una consulta archivada no accede a Hosting ni a Firestore.'));
    const queryCity=(known,from)=>worker.fetch(new Request('https://worker.invalid/publication/confirmed?ciudad_id=DOL'+(known===undefined?'':'&known='+encodeURIComponent(known))+(from===undefined?'':'&from='+from)),env);
    calls.length=0;
    const cold=await queryCity();assert.equal(cold.status,200,await cold.clone().text());
    const firstKeys=calls.filter(call=>call.op==='get').map(call=>call.key);
    assert.equal(new Set(firstKeys).size,firstKeys.length,'Una entrega completa no puede repetir lecturas de la misma clave operativa.');
    const responseBody=await cold.clone().json();assert.equal(responseBody.revision,revision);assert.equal(responseBody.confirmedCutoff,cutoff);
    assert.equal(responseBody.modules.guide.results.find(row=>row.anunciante_id==='alta').nombre,'Alta urgente');
    // P4-0006: medir el costo íntegro de la ruta completa instalada.
    const costOf=async response=>{
      assert.equal(response.status,200);
      const cost=JSON.parse(decodeURIComponent(response.headers.get('x-gld-consumption')));
      const body=await response.clone().text();
      assert.equal(cost.firestore.read_calls,0);
      assert.equal(cost.firestore.write_calls,0);
      assert.equal(cost.cloudflare.kv.put_calls,0);
      assert.equal(cost.cloudflare.public_store.rows_written,0);
      return {bodyBytes:Buffer.byteLength(body),firestore:cost.firestore,cloudflare:cost.cloudflare};
    };
    const coldCost=await costOf(cold.clone());
    calls.length=0;
    const repeated=await queryCity();
    const repeatedCost=await costOf(repeated.clone());
    assert.deepEqual(await repeated.json(),responseBody,'Una consulta repetida no altera la edición ni sus vetos.');
    const repeatedKeys=calls.filter(call=>call.op==='get').map(call=>call.key);
    assert.equal(new Set(repeatedKeys).size,repeatedKeys.length,'No repetir claves en una nueva entrega.');
    t.diagnostic(JSON.stringify({distributionMeasured:{cold:coldCost,repeated:repeatedCost,firstKeys,repeatedKeys}}));
    // Una sola consulta pública, sin cuerpo completo cuando la edición y los vetos coinciden.
    const protocolCold=await queryCity('');
    const protocolColdCost=await costOf(protocolCold.clone()),protocolBook=await protocolCold.json();
    assert.deepEqual(protocolBook.modules,responseBody.modules);assert.match(protocolBook.validator,/^[a-f0-9]{64}$/);
    const protocolHot=await queryCity(protocolBook.validator),protocolHotCost=await costOf(protocolHot.clone());
    const acknowledgement=await protocolHot.json();assert.equal(acknowledgement.unchanged,true);assert.equal(acknowledgement.validator,protocolBook.validator);
    assert.equal(acknowledgement.city,'DOL');assert.equal(acknowledgement.revision,revision);assert(!Object.hasOwn(acknowledgement,'modules'));
    assert(protocolHotCost.bodyBytes<protocolColdCost.bodyBytes);assert(protocolHotCost.cloudflare.public_store.calls<=protocolColdCost.cloudflare.public_store.calls);
    assert(protocolHotCost.cloudflare.kv.get_calls<=protocolColdCost.cloudflare.kv.get_calls);
    const oldRevision=staged.manifest.DOL.revision;
    const oldBook=JSON.parse(await readFile(join(stage,'plataforma/paquetes-ciudad',key,'completo-'+oldRevision+'.json'),'utf8'));
    const bookTools=(await import('../../plataforma/paquete-ciudad.js')).default;
    const differential=await queryCity('',oldRevision),differenceCost=await costOf(differential.clone()),difference=await differential.json();
    assert(difference.delta,'La diferencia preparada durante la publicación debe estar archivada en Cloudflare.');
    assert.equal(difference.delta.from,oldRevision);assert.equal(difference.delta.revision,revision);
    assert.equal(difference.validator,protocolBook.validator);
    assert.deepEqual(bookTools.applyDelta(oldBook,difference.delta).modules,protocolBook.modules);
    const oldConfirmed={...oldBook,confirmedCutoff:cutoff,validator:'a'.repeat(64),hasVetoes:false,stale:false};
    const accepted=bookTools.acceptConfirmed('DOL',protocolBook);
    assert.deepEqual(bookTools.acceptConfirmed('DOL',difference,oldConfirmed),accepted);
    assert.equal(bookTools.acceptConfirmed('DOL',acknowledgement,accepted),accepted);
    assert.throws(()=>bookTools.acceptConfirmed('BAL',protocolBook));
    assert.throws(()=>bookTools.acceptConfirmed('DOL',difference,{...oldConfirmed,hasVetoes:true}));
    assert.throws(()=>bookTools.acceptConfirmed('DOL',acknowledgement,{...accepted,validator:'b'.repeat(64)}));
    assert.throws(()=>bookTools.acceptConfirmed('DOL',{...protocolBook,stale:true},accepted));
    assert.throws(()=>bookTools.acceptConfirmed('DOL',oldConfirmed,accepted));
    assert(differenceCost.bodyBytes<protocolColdCost.bodyBytes);
    assert(!JSON.stringify(difference.delta).includes('Retiro urgente'));
    const wrongBase=await queryCity('',oldRevision-1);assert.equal(wrongBase.status,200);assert.deepEqual((await wrongBase.json()).modules,protocolBook.modules);
    t.diagnostic(JSON.stringify({archivedDifference:{bodyBytes:differenceCost.bodyBytes,cloudflare:differenceCost.cloudflare}}));
    const originalClock=clock;
    try{
      assert(protocolBook.modules.activities.actividades.some(row=>row.actividad_id==='vence'));
      clock=cutoff+86400000+1000;
      const expired=await queryCity(protocolBook.validator);assert.equal(expired.status,200);
      await costOf(expired.clone());const safe=await expired.json();assert.equal(safe.revision,revision);assert.notEqual(safe.validator,protocolBook.validator);
      assert(!safe.unchanged);assert(!safe.modules.activities.actividades.some(row=>row.actividad_id==='vence'));
    }finally{clock=originalClock;}
    t.diagnostic(JSON.stringify({conditionalDistribution:{cold:protocolColdCost,hot:protocolHotCost}}));
    // Leer la edición archivada con una urgencia ajena a Farmacias no puede cambiar sus contactos ni provocar escrituras.
    for(const action of ['ciclo','turnos']){
      calls.length=0;
      const result=await worker.fetch(new Request('https://worker.invalid/farmacias?action='+action+'&ciudad_id=DOL&fecha=2026-11-11'),env);
      assert.equal(result.status,200,await result.clone().text());
      const payload=await result.json();
      const rows=action==='ciclo'?payload.ciclos.flatMap(c=>c.sedes):payload.turnos;
      assert(rows.length>0);assert(rows.every(row=>row.telefono==='2222'&&row.direccion==='Calle vigente al corte'));
      assert(!calls.some(x=>x.key==='guide:city:v1:DOL'),'lectura pública de Farmacias no consulta Guía');
      const cost=JSON.parse(decodeURIComponent(result.headers.get('x-gld-consumption')));
      assert.equal(cost.firestore.read_calls,0);assert.equal(cost.firestore.write_calls,0);assert.equal(cost.cloudflare.kv.get_calls,0);assert.equal(cost.cloudflare.kv.put_calls,0);assert.equal(cost.cloudflare.public_store.rows_written,0);
      t.diagnostic(JSON.stringify({farmaciaLectura:action,firestore:cost.firestore,kv:cost.cloudflare.kv,publicStore:cost.cloudflare.public_store}));
    }
    const activePath='/confirmed/city/'+key+'/'+revision;
    const chunks=sharedSql('SELECT part,body FROM hosting_cut_files223 WHERE cutoff=0 AND path=? AND part>=0',activePath);
    sharedSql('DELETE FROM hosting_cut_files223 WHERE cutoff=0 AND path=? AND part=0',activePath);
    const backupBody=await readFile(join(urgentStage,'plataforma/paquetes-ciudad',key,'completo-'+revision+'.json'),'utf8');
    let backupReads=0;
    t.mock.method(globalThis,'fetch',async input=>{backupReads++;assert.equal(String(input),'https://anunciantes-guialocal.web.app/plataforma/paquetes-ciudad/'+key+'/completo-'+revision+'.json');return new Response(backupBody);});
    const recovered=await queryCity('');assert.equal(recovered.status,200);assert.deepEqual(await recovered.json(),protocolBook);assert.equal(backupReads,1);
    t.mock.method(globalThis,'fetch',async()=>new Response(backupBody.replace('Alta urgente','Contenido no autorizado')));
    const older=await queryCity(protocolBook.validator);assert.equal(older.status,200,await older.clone().text());
    const fallback=await older.json();assert.equal(fallback.stale,true);assert(!fallback.unchanged);assert.notEqual(fallback.validator,protocolBook.validator);
    assert.equal(fallback.revision,staged.manifest.DOL.revision);
    assert(!fallback.modules.guide.results.some(row=>row.anunciante_id==='retirar'||row.anunciante_id==='alta'));
    assert.equal(sharedSql("SELECT kind FROM hosting_notice232 WHERE part='distribution'").at(0)?.kind,'failed');
    // Un respaldo con igual longitud, JSON válido y contenido adulterado no se restaura.
    const oldPath='/confirmed/city/'+key+'/'+oldRevision;
    const marker=sharedSql('SELECT body FROM hosting_cut_files223 WHERE cutoff=0 AND path=? AND part=-1',oldPath)[0].body;
    assert.match(marker,/:[a-f0-9]{64}$/);
    const damaged=marker.slice(0,-1)+(marker.endsWith('0')?'1':'0');
    sharedSql('UPDATE hosting_cut_files223 SET body=? WHERE cutoff=0 AND path=? AND part=-1',damaged,oldPath);
    const corrupt=await queryCity('');assert.equal(corrupt.status,503);
    sharedSql('UPDATE hosting_cut_files223 SET body=? WHERE cutoff=0 AND path=? AND part=-1',marker,oldPath);
    sharedSql('INSERT INTO hosting_cut_files223(cutoff,path,part,body) VALUES(0,?,?,?)',activePath,chunks[0].part,chunks[0].body);

    t.mock.method(globalThis,'fetch',async()=>assert.fail('No se admite consulta externa ordinaria.'));
    const afterActivation=await (await adminCall()).json();
    assert.equal(afterActivation.current,null);
    assert.equal(afterActivation.history[0].kind,'activated');
    t.mock.restoreAll();
    t.mock.method(Date,'now',()=>clock);
  }else{
  await publicarPaquetes({mode:'commit-urgent',stage:urgentStage,cutoff,ghSummaryPath:urgentSummary,identity:async()=>urgentIdentity,read:urgentRead});
  }
  if(initialLease)assert.equal((await coordinateInitial({mode:'urgent',action:'release',token:initialLease})).status,200);
  // El día anterior se preparó una alta que nunca llegó a publicarse.
  clock=cutoff+86400000-1000;
  await set('guide:city:v1:DOL','anunciantes',[{...publicRow,nombre:'Después del corte'},adult,{anunciante_id:'alta',nombre:'Alta urgente'},{...normal,nombre:'Edición ordinaria posterior'},{anunciante_id:'nunca-publicado',nombre:'No publicar'}]);
  clock=cutoff+86400000+1000;
  await set('guide:city:v1:DOL','anunciantes',[{...publicRow,nombre:'Urgencia del día siguiente'},adult,{anunciante_id:'alta',nombre:'Alta urgente'},{...normal,nombre:'Edición ordinaria posterior'}]);
  const laterToken=token({...claims,event_name:'workflow_dispatch',nbf:Math.floor(clock/1000)-10,exp:Math.floor(clock/1000)+300});
  assert.equal(await cityBookIdentity(request(laterToken),async()=>Response.json({keys:[jwk]}),clock),true);
  let leaseToken;
  const compiled=source.includes('hostingExternal223');
  if(compiled){
   env.GLD_CUT_EXECUTOR='cloudflare';env.GLD_HOSTING_COORDINATION='1';
   const acq=await worker.fetch(new Request('https://login.liqkoargentina.workers.dev/internal/hosting-coordination',{method:'POST',headers:{Authorization:'Bearer '+laterToken,'Content-Type':'application/json'},body:JSON.stringify({mode:'urgent',action:'acquire'})}),env);
   assert.equal(acq.status,200);leaseToken=(await acq.json()).token;assert(leaseToken);
   const denied=await worker.fetch(new Request('https://login.liqkoargentina.workers.dev/internal/city-books',{method:'POST',headers:{Authorization:'Bearer '+laterToken,'Content-Type':'application/json'},body:JSON.stringify({op:'urgent',cutoff,scope:[{city:'DOL',module:'guide',ids:['publico'],from:revision}]})}),env);
   assert.equal(denied.status,409,'La urgencia requiere la exclusión vigente');
  }
  const laterCall=body=>worker.fetch(new Request('https://login.liqkoargentina.workers.dev/internal/city-books',{method:'POST',headers:{Authorization:'Bearer '+laterToken,'Content-Type':'application/json',...(leaseToken?{'X-GLD-Hosting-Lease':leaseToken}:{})},body:JSON.stringify(body)}),env);
  const lateScope=[{city:'DOL',module:'guide',ids:['publico','nunca-publicado'],from:revision}];
  if(cloudflareAuthority)await authorize(lateScope);
  const late=await laterCall({op:'urgent',cutoff,scope:lateScope});
  assert.equal(late.status,200);const latePacket=await late.json();assert.equal(latePacket.cutoff,cutoff);assert.equal(latePacket.urgentDay,cutoff+86400000);
  assert.equal(latePacket.cities[0].changes.guide.upsert[0].nombre,'Urgencia del día siguiente');
  assert(latePacket.cities[0].changes.guide.remove.includes('nunca-publicado'));
  assert.equal((await laterCall({op:'urgent',cutoff:cutoff+86400000,scope:cloudflareAuthority?lateScope:[{city:'DOL',module:'guide',ids:['publico'],from:revision}]})).status,409);
  if(compiled)assert.equal((await laterCall({op:'read-public',cutoff:cutoff+86400000,publishedCutoff:cutoff,known:['DOL','BAL']})).status,409);
  const lateStage=await mkdtemp(join(tmpdir(),'urgente-atrasado-'));t.after(()=>rm(lateStage,{recursive:true,force:true}));
  await mkdir(join(lateStage,'plataforma'));await writeFile(join(lateStage,'plataforma','territorio-cache.js'),'const paquetes = /* GLD_CITY_BOOKS */ {};');
  const oldRead=async p=>JSON.parse(await readFile(join(urgentStage,p)).catch(()=>readFile(join(stage,p))));
  const lateResult=await aplicarCorte({previous:installed,source:latePacket,stage:lateStage,readPublished:oldRead,reusePublished:true});
  assert.equal(lateResult.cutoff,cutoff);
  const expiry=await exportCityBookCut({env,cache,after:cutoff,cutoff:cutoff+86400000,known:['DOL','BAL'],report:{}});
  assert.deepEqual(expiry.cities.find(x=>x.city==='DOL').replacements.activities.actividades,[]);
  assert.equal(expiry.cities.find(x=>x.city==='DOL').changes.guide.upsert.find(row=>row.anunciante_id==='normal').nombre,'Edición ordinaria posterior');
  assert(expiry.urgentGuards.some(g=>g.id==='nunca-publicado'));
  const delayed=await mkdtemp(join(tmpdir(),'ordinario-atrasado-'));t.after(()=>rm(delayed,{recursive:true,force:true}));await mkdir(join(delayed,'plataforma'));await writeFile(join(delayed,'plataforma','territorio-cache.js'),'const paquetes = /* GLD_CITY_BOOKS */ {};');
  const delayedResult=await aplicarCorte({previous:{cutoff,manifest:lateResult.manifest},source:expiry,stage:delayed,reusePublished:true,readPublished:async p=>JSON.parse(await readFile(join(lateStage,p)).catch(()=>readFile(join(urgentStage,p))).catch(()=>readFile(join(stage,p))))});
  const finalCity=delayedResult.manifest.DOL,finalBook=JSON.parse(await readFile(join(delayed,'plataforma','paquetes-ciudad',finalCity.key,'completo-'+finalCity.revision+'.json')));
  assert.equal(finalBook.modules.guide.results.find(x=>x.anunciante_id==='publico').nombre,'Urgencia del día siguiente');
  assert.equal(finalBook.modules.guide.results.find(x=>x.anunciante_id==='normal').nombre,'Edición ordinaria posterior');
  assert(!JSON.stringify(finalBook).includes('nunca-publicado'));assert(!String(await readFile(join(delayed,'plataforma','paquetes-ciudad','publicacion.json'))).includes('nunca-publicado'));
  if(cloudflareAuthority){
    const archive=body=>shared.fetch(new Request('https://test.invalid/',{method:'POST',body:JSON.stringify(body)}));
    const oldPath='/confirmed/city/'+key+'/'+staged.manifest.DOL.revision;
    const confirmedPath='/confirmed/city/'+key+'/'+revision;
    const newPath='/confirmed/city/'+finalCity.key+'/'+finalCity.revision;
    const has=p=>sharedSql('SELECT part FROM hosting_cut_files223 WHERE cutoff=0 AND path=? AND part=-1',p).length;
    const newCut=cutoff+86400000,manifest=delayedResult.manifest;
    const summary={cutoff:newCut,manifest,revisions:Object.fromEntries(Object.entries(manifest).map(([city,entry])=>[city,entry.revision])),
      territory:{revision:'a'.repeat(64),data:{success:true,paises:[],provincias:[],ciudades:[{ciudad_id:'DOL'}]}},
      cities:{DOL:{...stagedSummary.cities.DOL,revision:finalCity.revision}}};
    const candidate={op:'city-book-commit',cutoff:newCut,archive:true,gh_summary:summary};
    assert.equal((await archive(candidate)).status,503);
    assert.equal(has(oldPath),1);assert.equal(has(confirmedPath),1);
    const date=new Date(clock-3*3600000);
    const event={efemeride_id:'calendario',nombre:'Título del corte',tipo:'GENERAL',tipo_fecha:'FIJA',mes:date.getUTCMonth()+1,dia:date.getUTCDate(),activo:true};
    finalBook.modules.ephemerides.efemerides=[event,{...event,efemeride_id:'revocada'}];
    assert.equal((await archive({op:'city-book-archive-save232',city:'DOL',revision:finalCity.revision,body:JSON.stringify(finalBook)})).status,200);
    assert.equal(has(newPath),1);
    assert.deepEqual(await (await confirmedIndex()).json(),installed);
    const confirmed=await archive(candidate);
    assert.equal(confirmed.status,200,await confirmed.text());
    assert.equal(has(oldPath),0);assert.equal(has(confirmedPath),1);assert.equal(has(newPath),1);
    // El capítulo anual pertenece al mismo archivo confirmado; no es otro libro.
    // Enumerar las rutas exactas conserva la detección de cualquier cuerpo redundante.
    const chapterPath='/confirmed/ephemerides';
    const balPath='/confirmed/city/'+manifest.BAL.key+'/'+manifest.BAL.revision;
    const bodies=()=>sharedSql("SELECT path FROM hosting_cut_files223 WHERE cutoff=0 AND part=-1 ORDER BY path").map(row=>row.path);
    assert.deepEqual(bodies(),[confirmedPath,newPath,balPath,chapterPath].sort(),
      'dos revisiones de Dolores, un cuerpo compartido de Balcarce y un único capítulo anual de la misma edición');
    const chapterParts=()=>sharedSql('SELECT part,body FROM hosting_cut_files223 WHERE cutoff=0 AND path=? ORDER BY part',chapterPath).map(row=>({...row}));
    const chapter=chapterParts();
    assert.deepEqual(JSON.parse(chapter.filter(row=>row.part>=0).map(row=>row.body).join('')),finalBook.modules.ephemerides.efemerides,
      'el capítulo conserva exclusivamente los datos autorizados del corte');
    await set('efemerides:city:v2:DOL','efemerides',[{...event,nombre:'Edición posterior'},{...event,efemeride_id:'posterior'}]);
    // Este fixture confirma directamente el archivo, sin ejecutar la preparación inicial de vigencia del publicador.
    // Prepararla por la misma operación del coordinador, sin falsear la consulta del calendario.
    const eligibility=await (await archive({op:'city-book-efem-sync239',status:true})).json();
    const ready=await archive({op:'city-book-efem-sync239',generation:eligibility.generation,
      entries:{calendario:{scope:'GENERAL'},revocada:null,posterior:{scope:'GENERAL'}}});
    assert.equal(ready.status,200,await ready.clone().text());
    assert.equal((await ready.json()).ready,true);
    const principal=enc({sid:'principal-fixture',rol:'SUPERADMIN_PRINCIPAL',persistent:true});
    const signature=createHmac('sha256',secret).update(principal).digest('base64url');
    const beforeCalendar=calls.length;
    const calendar=await worker.fetch(new Request('https://worker.invalid/superadmin/ephemerides/upcoming',
      {headers:{Authorization:'Bearer '+principal+'.'+signature}}),env);
    assert.equal(calendar.status,200,await calendar.clone().text());
    const edition=await calendar.json();
    assert.equal(edition.corte,newCut);
    assert.deepEqual(edition.efemerides,[event],'sin altas posteriores ni registros revocados, con fecha anual original');
    assert.deepEqual(edition.inactivas,[]);
    assert.deepEqual(edition.territorio,summary.territory.data);
    const calendarCalls=calls.slice(beforeCalendar);
    assert.equal(calendarCalls.filter(x=>x.op==='city-book-ephemerides239').length,1);
    assert.equal(calendarCalls.filter(x=>x.op==='city-book-archive-read232'||String(x.key||'').startsWith('efemerides:city:')).length,0,
      'la consulta anual no reconstruye el catálogo territorial');
    const calendarSpend=JSON.parse(decodeURIComponent(calendar.headers.get('x-gld-consumption')));
    assert.equal(calendarSpend.firestore.read_calls,0);
    assert.equal(calendarSpend.cloudflare.kv.get_calls,0);
    assert.equal(calendarSpend.cloudflare.public_store.rows_written,0);
    // Balcarce conserva exactamente la misma revisión y sus filas autorizadas en dos cortes sin cambios.
    const readBal=known=>worker.fetch(new Request('https://worker.invalid/publication/confirmed?ciudad_id=BAL&known='+encodeURIComponent(known||'')),env);
    const before=await readBal('');assert.equal(before.status,200,await before.clone().text());
    const baseBook=await before.json();assert.equal(baseBook.confirmedCutoff,newCut);
    const baseClock=clock;
    try{
      for(const nextCut of [newCut+86400000,newCut+2*86400000]){
        clock=nextCut+1000;
        const committed=await archive({op:'city-book-commit',cutoff:nextCut,archive:true,gh_summary:{...summary,cutoff:nextCut,cities:{}}});
        assert.equal(committed.status,200,await committed.text());
        assert.deepEqual(chapterParts(),chapter,'el capítulo anual se conserva idéntico sin cambios');
        assert.equal(bodies().filter(path=>path===chapterPath).length,1);
        const response=await readBal(baseBook.validator);assert.equal(response.status,200,await response.clone().text());
        const body=await response.clone().json(),spend=JSON.parse(decodeURIComponent(response.headers.get('x-gld-consumption')));
        assert.equal(body.confirmedCutoff,nextCut);assert.equal(body.revision,baseBook.revision);assert.equal(body.validator,baseBook.validator);assert.equal(body.unchanged,true);assert(!Object.hasOwn(body,'modules'));assert(!Object.hasOwn(body,'delta'));
        assert.equal(spend.firestore.read_calls,0);assert.equal(spend.cloudflare.kv.get_calls,0);assert.equal(spend.cloudflare.public_store.rows_written,0);
        t.diagnostic(JSON.stringify({unchangedCut:{cutoff:nextCut,bodyBytes:Buffer.byteLength(await response.text()),worker:spend.cloudflare.worker_requests,doCalls:spend.cloudflare.public_store.calls,kv:spend.cloudflare.kv.get_calls}}));
      }
    }finally{clock=baseClock;}
  }
  if(compiled){const res=await worker.fetch(new Request('https://login.liqkoargentina.workers.dev/internal/hosting-coordination',{method:'POST',headers:{Authorization:'Bearer '+laterToken,'Content-Type':'application/json'},body:JSON.stringify({mode:'urgent',action:'release',token:leaseToken})}),env);assert.equal(res.status,200);}

  if(cloudflareAuthority&&source.includes('async function executeUrgent235(')){
    // El mismo Worker, DO SQLite, publicador Web, permiso real y Hosting simulado: sin GitHub ni producción.
    const {createHash}=await import('node:crypto'),{gzipSync,gunzipSync}=await import('node:zlib');
    const sharedActor=actors.get('city-book-shared-v1'),coordinator=sharedActor.hostingCoordinator223;
    coordinator.releaseVersion=originalReleaseVersion;
    const alarmStore=new Map();let alarm=null;
    Object.assign(sharedActor.state.storage,{getAlarm:async()=>alarm,setAlarm:async at=>{alarm=at;},deleteAlarm:async()=>{alarm=null;},get:async key=>alarmStore.get(key),put:async(key,value)=>{alarmStore.set(key,value);},delete:async key=>alarmStore.delete(key)});
    const checkpoint=(await (await shared.fetch(new Request('https://fixture.invalid/',{method:'POST',body:JSON.stringify({op:'city-book-checkpoint'})}))).json());
    clock=checkpoint.cutoff+1000;
    const prefix='sites/anunciantes-guialocal',packageRoot='/plataforma/paquetes-ciudad/',indexPath=packageRoot+'publicacion.json';
    const index=JSON.parse(await readFile(join(delayed,'plataforma/paquetes-ciudad/publicacion.json'),'utf8'));
    index.cutoff=checkpoint.cutoff;index.manifest=checkpoint.gh_summary.manifest;
    const inventory=new Map(),blobs=new Map(),versions=new Map();
    const hash=body=>createHash('sha256').update(body).digest('hex');
    const put=(path,body)=>{const compressed=gzipSync(body),h=hash(compressed);blobs.set(h,compressed);inventory.set(path,h);};
    put(indexPath,JSON.stringify(index));put('/plataforma/administracion.html','SOFTWARE INTACTO');
    put('/plataforma/territorio-cache.js','TERRITORIO INTACTO');
    for(const [city,entry] of Object.entries(index.manifest)){
      const full=city==='DOL'?JSON.stringify(finalBook):await readFile(join(stage,packageRoot,entry.key,'completo-'+entry.revision+'.json'),'utf8');
      put(packageRoot+entry.key+'/completo-'+entry.revision+'.json',full);
      for(const from of entry.deltas){
        const path=packageRoot+entry.key+'/cambios-'+from+'-'+entry.revision+'.json';
        const value=await readFile(join(delayed,path),'utf8').catch(()=>readFile(join(urgentStage,path),'utf8')).catch(()=>readFile(join(stage,path),'utf8'));
        put(path,value);
      }
    }
    let active=prefix+'/versions/direct-base',seq=0,releasePosts=0,loseAfter=true,firestore=0,created=0;
    versions.set(active,{status:'FINALIZED',files:inventory,config:{cleanUrls:true}});
    t.mock.method(globalThis,'fetch',async(input,opt={})=>{
      const u=new URL(input instanceof Request?input.url:input),method=opt.method??'GET';
      if(u.hostname==='oauth2.googleapis.com')return Response.json({access_token:'fixture-hosting',expires_in:3600});
      if(u.hostname==='firestore.googleapis.com'){firestore++;assert.fail('La urgencia no consulta Firestore');}
      if(u.hostname==='anunciantes-guialocal.web.app'){
        const h=versions.get(active).files.get(u.pathname);return h?new Response(gunzipSync(blobs.get(h))):new Response(null,{status:404});
      }
      if(u.hostname==='upload-firebasehosting.googleapis.com'){
        const h=u.pathname.split('/').at(-1),body=Buffer.from(opt.body);assert.equal(hash(body),h);blobs.set(h,body);return new Response('');
      }
      assert.equal(u.hostname,'firebasehosting.googleapis.com','No se admiten otros proveedores ni GitHub en el ejecutor directo');
      const p=u.pathname.replace('/v1beta1/','');
      if(p===prefix+'/channels/live/releases'){
        if(method==='GET')return Response.json({releases:[{version:{name:active}}]});
        if(method==='POST'){
          releasePosts++;const target=u.searchParams.get('versionName');assert.equal(versions.get(target)?.status,'FINALIZED');active=target;
          if(loseAfter){loseAfter=false;throw Error('Respuesta perdida después de activar Hosting');}
          return Response.json({version:{name:active}});
        }
      }
      if(p===prefix+'/versions'&&method==='POST'){const name=prefix+'/versions/direct-'+(++seq);created++;versions.set(name,{status:'CREATED',files:new Map(),config:JSON.parse(opt.body).config});return Response.json({name});}
      if(p.endsWith('/files'))return Response.json({files:[...versions.get(p.slice(0,-6)).files].map(([path,hash])=>({path,hash}))});
      if(p.endsWith(':populateFiles')){const version=versions.get(p.slice(0,-14));for(const [path,h] of Object.entries(JSON.parse(opt.body).files))version.files.set(path,h);return Response.json({uploadRequiredHashes:[...new Set([...version.files.values()].filter(h=>!blobs.has(h)))],uploadUrl:'https://upload-firebasehosting.googleapis.com/upload'});}
      const version=versions.get(p);assert(version,'Ruta Hosting simulada desconocida '+method+' '+p);
      if(method==='PATCH'){version.status=JSON.parse(opt.body).status;return Response.json({status:version.status});}
      if(method==='GET')return Response.json({status:version.status,config:version.config});
      assert.fail('Operación Hosting inesperada '+method+' '+p);
    });
    await set('guide:city:v1:DOL','anunciantes',[{...publicRow,nombre:'Urgente directo'},adult,{anunciante_id:'alta',nombre:'Alta urgente'},{...normal,nombre:'Edición no autorizada'}]);
    const directScope=[{city:'DOL',module:'guide',ids:['publico']}];
    const issued=await adminCall({action:'autorizar',confirmar:true,scope:directScope,reason:'Prueba directa aislada',until:clock+3600000});
    assert.equal(issued.status,200,await issued.clone().text());
    const exception=(await issued.json()).current.id;
    const run=()=>adminCall({action:'ejecutar',confirmar:true,exception});
    assert.equal((await adminCall({action:'ejecutar',confirmar:true,exception},'SUPERADMIN')).status,401);
    assert.equal((await adminCall({action:'ejecutar',confirmar:true,exception},'ADMIN_LOCAL')).status,403);
    assert.equal(releasePosts,0);
    calls.length=0;
    const uncertain=await run();
    assert.equal(uncertain.status,409,await uncertain.clone().text());
    assert.equal(releasePosts,1,'Firebase aplicó exactamente una activación, pero se perdió la respuesta');
    assert.equal(created,1);assert(alarm,'La intención incierta conserva alarma del coordinador');
    const pending=await run();assert.equal(pending.status,200,await pending.clone().text());assert.equal((await pending.json()).publication.status,'pending');
    assert.equal(releasePosts,1);
    clock=Math.max(clock,alarm)+1000;
    assert.equal((await coordinator.dispatch({action:'reconcile'})).resolved,true);
    const recovered=await run();assert.equal(recovered.status,200,await recovered.clone().text());assert.equal((await recovered.json()).publication.status,'confirmed');
    assert.equal(releasePosts,1,'No reenviar una activación ya comprobada');assert.equal(created,1);
    const latest=await worker.fetch(new Request('https://fixture.invalid/publication/confirmed?ciudad_id=DOL&known='),env);
    assert.equal(latest.status,200,await latest.clone().text());
    const edition=await latest.json();
    assert.equal(edition.revision,index.manifest.DOL.revision+1);
    assert.equal(edition.modules.guide.results.find(row=>row.anunciante_id==='publico').nombre,'Urgente directo');
    assert.equal(edition.modules.guide.results.find(row=>row.anunciante_id==='normal').nombre,'Edición ordinaria posterior');
    assert(!JSON.stringify(edition).includes('Edición no autorizada'));
    const activeFiles=versions.get(active).files;
    assert.equal(activeFiles.get('/plataforma/administracion.html'),inventory.get('/plataforma/administracion.html'));
    assert.equal(activeFiles.get('/plataforma/territorio-cache.js'),inventory.get('/plataforma/territorio-cache.js'));
    assert.equal(firestore,0);
    assert(calls.some(x=>x.action==='exception-scope'&&x.exception===exception));
    const issuedAgain=await adminCall({action:'autorizar',confirmar:true,scope:directScope,reason:'Sin nuevas diferencias',until:clock+3600000});
    assert.equal(issuedAgain.status,200,await issuedAgain.clone().text());
    const noChange=await adminCall({action:'ejecutar',confirmar:true,exception:(await issuedAgain.json()).current.id});
    assert.equal(noChange.status,200,await noChange.clone().text());assert.equal((await noChange.json()).publication.status,'unchanged');
    assert.equal(releasePosts,1);assert.equal(created,1);
    t.diagnostic(JSON.stringify({urgentDirect:{releasePosts,created,firestore,recovered:true,unchangedNoRelease:true,selective:true}}));
  }

});

test('Gran Hermano levanta su restricción sin cambiar la pausa del anunciante', async t => {
  const { createHmac } = await import('node:crypto');
  const testSource = source + '\nexport {promoUpdateV2,routeAdminPromosV91};';
  const {promoUpdateV2,routeAdminPromosV91} = await import('data:text/javascript;base64,' + Buffer.from(testSource).toString('base64'));
  const initial={promo_id:'promo-test',anunciante_id:'anunciante-test',promo:'Promoción',ciudad_id:'DOL',pausado:true};
  const admin={funcionalidades_config:{PROMOS:{cantidad:1}}};
  let promo=initial,patches=0;
  const db={
    get:async collection=>collection==='promos'?promo:admin,
    getVersioned:async()=>({doc:promo,updateTime:'2026-11-25T00:00:00Z'}),
    queryEqual:async()=>[promo],
    patch:async (collection,id,patch)=>{assert.equal(collection,'promos');assert.equal(id,initial.promo_id);patches++;return promo={...promo,...patch};},
  };
  const cache={get:async()=>null,put:async()=>{}};
  const fromPanel=await promoUpdateV2({db,cache,advertiserId:initial.anunciante_id,
    body:{promo_id:initial.promo_id,pausado:false},cupoFromAdmin:()=>1});
  assert.equal(fromPanel.promo.pausado,false);
  promo={...initial,administracion_publicacion:{estado:'PAUSADA'}};
  const secret='fixture-de-prueba-de-promociones';
  const body=Buffer.from(JSON.stringify({sid:'admin-test',rol:'SUPERADMIN_PRINCIPAL',persistent:true})).toString('base64url');
  const sig=createHmac('sha256',secret).update(body).digest('base64url');
  const url=new URL('https://example.invalid/superadmin/promos');
  const request=new Request(url,{method:'POST',headers:{Authorization:'Bearer '+body+'.'+sig},
    body:JSON.stringify({promo_id:initial.promo_id,action:'reanudar'})});
  const env={SERVER_SECRET:secret,GLD_CACHE_KV:{get:async()=>null,put:async()=>{}}};
  env.GLD_PUBLIC_CACHE=accessBinding201(candidateWorker,env,{get(){throw Error('Unexpected actor');}},t);
  const fromAdmin=await routeAdminPromosV91({path:url.pathname,request,env,db,cache,url});
  assert.equal(fromAdmin.status,200);
  const released=(await fromAdmin.json()).promo;
  assert.equal(released.administracion_publicacion.estado,'LIBRE');
  assert.equal(released.pausado,true);
  assert.equal(released.estado_panel,'PAUSADA');
  assert.equal(patches,2);
});

test('autoridad de publicación: Firestore condiciona escrituras y conserva la baja residual', async t => {
  const exposed = source + '\nexport {createDb, tokenCache, toFs, setPublicationAuthority, visible};';
  const {createDb,tokenCache,toFs,setPublicationAuthority,visible}=await import(
    'data:text/javascript;base64,'+Buffer.from(exposed).toString('base64')
  );
  tokenCache.token='token-fixture';
  tokenCache.expiresAt=Date.now()+120000;
  const id='promo-transversal', city='DOL', collection='promos';
  const original={promo_id:id,anunciante_id:'fixture',ciudad_id:city,estado:'ACTIVA',estado_moderacion:'PUBLICADO',pausado:false};
  const time=seq=>'2026-11-25T12:00:00.'+String(seq).padStart(3,'0')+'Z';
  let row=original,revision=1,reads=0,writes=0;
  const document=()=>({name:'projects/fixture/databases/(default)/documents/'+collection+'/'+id,fields:Object.fromEntries(Object.entries(row).map(([key,value])=>[key,toFs(value)])),updateTime:time(revision)});
  t.mock.method(globalThis,'fetch',async (input,init={})=>{
    const url=new URL(input);
    assert.equal(url.hostname,'firestore.googleapis.com');
    if(init.method==='GET'){reads++;return row?Response.json(document()):new Response(null,{status:404});}
    if(init.method==='PATCH'){
      if(url.searchParams.get('currentDocument.updateTime')!==time(revision))return new Response(null,{status:412});
      const {fields}=JSON.parse(init.body);
      for(const key of Object.keys(fields)){
        if(key==='pausado')row={...row,pausado:fields[key].booleanValue};
        else if(key==='administracion_publicacion')row={...row,[key]:{estado:fields[key].mapValue.fields.estado.stringValue}};
        else assert.fail(key);
      }
      revision++;writes++;return Response.json(document());
    }
    assert.match(url.pathname,/:commit$/);
    const [write]=JSON.parse(init.body).writes;
    assert.equal(write.currentDocument.exists,false);
    if(row)return new Response(null,{status:412});
    assert.equal(write.update.fields.promo_id.stringValue,id);
    row={...original,administracion_publicacion:{estado:write.update.fields.administracion_publicacion.mapValue.fields.estado.stringValue}};
    revision++;writes++;
    return Response.json({writeResults:[{updateTime:time(revision)}]});
  });

  const database=()=>createDb({FIREBASE_PROJECT_ID:'fixture'});
  const stored=new Map();
  const counters={kvGets:0,kvPuts:0};
  const cache={get:async key=>{counters.kvGets++;return stored.get(key);},put:async (key,value)=>{counters.kvPuts++;stored.set(key,value);}};
  const admin=async (state,residual)=>{
    const db=database(),version=await db.getVersioned(collection,id);
    return setPublicationAuthority({db,cache,collection,id,version,auth:{sid:'admin-fixture'},state,residual});
  };
  const sourceDocument=()=>database().getVersioned(collection,id);
  const changeOwner=pausado=>database().patch(collection,id,{pausado},{mustExist:true});

  assert.equal(visible(await changeOwner(true)),false);
  assert.equal(visible(await changeOwner(false)),true);
  await admin('PAUSADA');
  const edited=await changeOwner(false);
  assert.equal(edited.pausado,false);
  assert.equal(visible(edited),false);
  assert.deepEqual(stored.get('admin:promos:item:v91:'+id).row.administracion_publicacion,{estado:'PAUSADA'});

  const stale=database();
  const before=await stale.getVersioned(collection,id);
  await admin('BLOQUEADA');
  await assert.rejects(stale.patch(collection,id,{pausado:false},{updateTime:before.updateTime}),{status:409});
  const writesBefore=writes;
  await assert.rejects(changeOwner(false),{status:403});
  await assert.rejects(database().delete(collection,id),{status:403});
  await assert.rejects(database().patch(collection,id,{administracion_publicacion:{estado:'LIBRE'}}),{status:403});
  assert.equal(writes,writesBefore);

  await admin('ELIMINADA');
  assert.equal((await sourceDocument()).doc.administracion_publicacion.estado,'ELIMINADA');
  assert.equal(stored.get('admin:promos:item:v91:'+id).deleted,true);
  await assert.rejects(admin('LIBRE'),{status:403});

  // The exact administrative copy supplies identity and city when the source
  // is absent. A compare-and-create tombstone excludes stale public material.
  row=null;
  stored.set('promos:city:v1:'+city,{promos:[original,{...original,promo_id:'otra'}]});
  await admin('ELIMINADA',original);
  assert.equal(row.administracion_publicacion.estado,'ELIMINADA');
  assert.deepEqual(stored.get('promos:city:v1:'+city).promos.map(x=>x.promo_id),['otra']);
  assert.ok(reads>0&&writes>0&&counters.kvGets>0&&counters.kvPuts>0);
  t.diagnostic(JSON.stringify({firestoreReads:reads,firestoreWrites:writes,...counters}));
});

test('la publicación nocturna intenta el diario existente y conserva los trabajos fallidos', async () => {
  const exposed=source+'\nexport {recoverCityBookPublications};';
  const {recoverCityBookPublications}=await import('data:text/javascript;base64,'+Buffer.from(exposed).toString('base64'));
  const calls=[];
  const env={GLD_PUBLIC_CACHE:{idFromName:name=>name,get:name=>({async fetch(request){
    const command=await request.json();
    calls.push([name,command.op,command.aid]);
    if(command.op==='city-book-recovery-list')return Response.json({jobs:[{aid:'A'},{aid:'B'}]});
    return Response.json({success:true},{status:name.endsWith(':B')?503:200});
  }})}};
  const report={};
  await recoverCityBookPublications(env,report);
  assert.deepEqual(report.publication_recovery,{attempted:2,recovered:1,pending:1});
  assert.deepEqual(calls.map(row=>row[1]),['city-book-recovery-list','business-recover143','business-recover143','city-book-recovery-track']);
  assert.equal(calls.at(-1)[2],'B');
});

test('una baja administrativa recuperada después de la 01:00 entra en el corte aún abierto', async t=>{
 const {sqliteNamespace}=await import('../publicidad143/namespace.mjs');
 const cutoff=Date.parse('2026-11-25T04:00:00Z'),day=Math.floor((cutoff-4*3600000)/86400000);
 t.mock.method(Date,'now',()=>cutoff+60000);
 const key='promos:city:v1:D';
 const base={promos:[{promo_id:'antes'},{promo_id:'despues'}]};
 const env={GLD_CITY_BOOK_CAPTURE:'1',GLD_CACHE_KV:{get:async()=>JSON.stringify(base)}};
 const actor=sqliteNamespace(env,GldPublicCache119).get('public-city-v119:'+key);
 const call=async op=>{
  const response=await actor.fetch(new Request('https://cache.test',{method:'POST',body:JSON.stringify({key,...op})}));
  assert.equal(response.status,200);
  return response.json();
 };
 await call({op:'put',base,value:{promos:[]},stamps:{antes:'2026-11-25T03:59:59Z',despues:'2026-11-25T04:00:01Z'},
  authorityCutoffs:{antes:cutoff,despues:cutoff}});
 const cut=await call({op:'city-book-read',to:day});
 assert.deepEqual(cut.value.promos.map(row=>row.promo_id),['despues']);
 const live=await call({op:'get'});
 assert.deepEqual(live.value.promos,[]);
 await call({op:'put',base:{promos:[]},value:{promos:[{promo_id:'antes'}]},stamps:{antes:'2026-11-25T03:58:00Z'}});
 assert.deepEqual((await call({op:'get'})).value.promos,[]);
});

test('P4-0006: ausencia virtual se materializa una sola vez en el corte, nunca al leer',async t=>{
 const {sqliteNamespace}=await import('../publicidad143/namespace.mjs');
 const day=Math.floor((Date.now()-4*3600000)/86400000),key='activities:city:v2:VIRTUAL';
 let reads=0,legacy=null;
 const env={GLD_CITY_BOOK_CAPTURE:'1',GLD_CACHE_KV:{get:async k=>{assert.equal(k,key);reads++;return legacy;}}};
 const ns=sqliteNamespace(env,GldPublicCache119),name='public-city-v119:'+key;
 const call=async command=>{
  const r=await ns.get(name).fetch(new Request('https://cache.test',{method:'POST',body:JSON.stringify({key,...command})}));
  assert.equal(r.status,200,await r.clone().text());return r.json();
 };
 await call({op:'get',distributionRead:true});assert.equal(reads,1);
 await call({op:'city-book-changes',from:day-1,to:day});assert.equal(reads,2);
 for(let i=0;i<3;i++){ns.evict(name);const r=await call({op:'get',distributionRead:true});assert.deepEqual(r.value.actividades,[]);assert.equal(r.metrics.legacy_gets,0);assert.equal(r.metrics.rows_written,0);}
 assert.equal(reads,2);
 await call({op:'city-book-changes',from:day-1,to:day});assert.equal(reads,2);
 const base=(await call({op:'get',distributionRead:true})).value;
 const row={actividad_id:'V',nombre:'Virtual',estado:'ACTIVA'};
 await call({op:'put',base,value:{actividades:[row]}});
 assert.deepEqual((await call({op:'get',distributionRead:true})).value.actividades,[row]);
 assert.equal(reads,2);
 // Una copia heredada no vacía no es descartada ni reconstruida en la lectura.
 legacy=JSON.stringify({actividades:[row]});
 const other=sqliteNamespace(env,GldPublicCache119);
 const read=async op=>(await other.get(name).fetch(new Request('https://cache.test',{method:'POST',body:JSON.stringify({key,...op})}))).json();
 await read({op:'city-book-changes',from:day-1,to:day});
 assert.deepEqual((await read({op:'get',distributionRead:true})).value.actividades,[row]);
});

test('P4-0006: Publicidad revalida hechos preparados y dependencias reducidas, sin KV ni reproyección', async () => {
  const internal = await import('data:text/javascript;base64,' + Buffer.from(source+'\nexport {vetoFact235,adsVetoRows235,vetoDependencyFact235,vetoDependencyKeys235};').toString('base64'));
  const def={module:'publicity',id:'publicidad_id'},city='DOL',at=Date.parse('2026-11-10T12:00:00Z');
  const base={estado:'ACTIVA',aprobado:true,nivel:6,cta_tipo:'FICHA_ANUNCIANTE',formato:'IMAGEN',media:[]};
  const row=(id,location,extra={})=>({...base,publicidad_id:id,anunciante_id:id,segmentacion:[{ciudad_id:city,ubicacion_id:location,categoria_id:'GENERAL'}],...extra});
  const rows=[row('visible','G'),row('otro-contexto','E'),row('pausado','G',{estado:'PAUSADA'}),row('adulto','G',{contenido_adulto:true,revision_adulto:'APROBADO'}),
    row('evento','G',{cta_tipo:'EVENTO',contenido_id:'E1'})];
  const pieces=rows.map(r=>internal.vetoFact235(def,r)).filter(Boolean).map(([id,adult,,extra])=>({publicidad_id:id,...(adult?{bloqueado18:true}:{}),veto235:extra}));
  assert.deepEqual(pieces.map(p=>p.publicidad_id),['visible','otro-contexto','adulto','evento'],'la pausa se resuelve al preparar');
  const book={modules:{ads:{publicidades:rows}}};
  assert.deepEqual(internal.vetoDependencyKeys235(book),['admin:functional-settings:v1','catalogs:publicidad:v1',
    ...rows.map(r=>'publicity:contract:v101:'+r.anunciante_id).sort(),'territorio:public:v1'].sort());
  const catalog={ubicaciones:[{modulo:'GUIA',ubicacion_id:'G'},{modulo:'EVENTOS',ubicacion_id:'E'}]};
  const settings=enabled=>internal.vetoDependencyFact235('admin:functional-settings:v1',{reglas:{PUBLICIDAD:{distribucion:{GUIA:{habilitado:enabled}}}}});
  const deps={'catalogs:publicidad:v1':internal.vetoDependencyFact235('catalogs:publicidad:v1',catalog),'admin:functional-settings:v1':settings(true),
    ...Object.fromEntries(rows.map(r=>['publicity:contract:v101:'+r.anunciante_id,null]))};
  const order=rows.map(r=>r.publicidad_id);
  let linkedEvents=[{evento_id:'E1',veto235:{aid:'evento',vip:true}}];
  const linked=async type=>{assert.equal(type,'EVENTO');return linkedEvents;};
  assert.deepEqual(await internal.adsVetoRows235(city,'GUIA',at,pieces,deps,order,linked),
    [{publicidad_id:'visible'},{publicidad_id:'adulto',bloqueado18:true},{publicidad_id:'evento'}]);
  linkedEvents=[{evento_id:'E1',veto235:{aid:'evento',vip:false}}];
  assert.deepEqual((await internal.adsVetoRows235(city,'GUIA',at,pieces,deps,order,linked)).map(r=>r.publicidad_id),['visible','adulto'],'un evento sin VIP retira su pieza');
  assert.deepEqual(await internal.adsVetoRows235(city,'GUIA',at,pieces,{...deps,'publicity:contract:v101:visible':{habilitada:false}},order,linked).then(r=>r.map(x=>x.publicidad_id)),['adulto'],'el contrato revocado retira de inmediato');
  assert.deepEqual(await internal.adsVetoRows235(city,'GUIA',at,pieces,{...deps,'admin:functional-settings:v1':settings(false)},order,linked),[]);
  assert.deepEqual(await internal.adsVetoRows235(city,'PROMOS',at,pieces,deps,order,linked),[]);
});

test('P4-0006: Eventos y Actividades locales y virtuales se vetan con hechos preparados y bajas inmediatas', async t => {
  const {sqliteNamespace}=await import('../publicidad143/namespace.mjs');
  const internal = await import('data:text/javascript;base64,' + Buffer.from(source+'\nexport {confirmedVetoAuthority235};').toString('base64'));
  const now=Date.parse('2026-11-10T15:00:00Z');t.mock.method(Date,'now',()=>now);
  const kv=new Map([['territorio:public:v1',JSON.stringify({paises:[{pais_id:'AR'}],provincias:[{provincia_id:'BA',pais_id:'AR'}],ciudades:[{ciudad_id:'DOL',provincia_id:'BA'}]})]]);
  let kvGets=0;
  const env={GLD_CITY_BOOK_CAPTURE:'1',GLD_CACHE_KV:{get:async key=>{kvGets++;return kv.get(key)??null;}}};
  const ns=sqliteNamespace(env,candidateWorker.GldPublicCache119);
  env.GLD_PUBLIC_CACHE={idFromName:name=>name,get:name=>ns.get(name)};
  const call=async(key,body)=>{const r=await ns.get('public-city-v119:'+key).fetch(new Request('https://cache.test',{method:'POST',body:JSON.stringify({key,...body})}));assert.equal(r.status,200,await r.clone().text());return r.json();};
  const event=(id,city,extra={})=>({evento_id:id,ciudad_id:city,titulo:id,estado:'PUBLICADO',tipo_publicacion:'VIP',fecha_desde:'2026-11-01',fecha_hasta:'2026-11-30',anunciante_id:'A',...extra});
  const local=[event('local','DOL'),event('vencido','DOL',{fecha_desde:'2026-10-01',fecha_hasta:'2026-10-02'})];
  const virtual=[event('provincia','VIRTUAL',{alcance_publicacion:{modo:'PROVINCIA',pais_id:'AR',provincia_id:'BA'}}),event('otra','VIRTUAL',{alcance_publicacion:{modo:'PROVINCIA',pais_id:'AR',provincia_id:'CB'}})];
  await call('events:city:v2:DOL',{op:'put',base:{events:[]},value:{events:local}});
  await call('events:city:v2:VIRTUAL',{op:'put',base:{events:[]},value:{events:virtual}});
  const activity=(id,city,extra={})=>({actividad_id:id,ciudad_id:city,nombre:id,activo:true,anunciante_id:'A',...extra});
  await call('activities:city:v2:DOL',{op:'put',base:{actividades:[]},value:{actividades:[activity('taller','DOL'),activity('futura','DOL',{vigente_desde:'2026-12-01'})]}});
  await call('activities:city:v2:VIRTUAL',{op:'put',base:{actividades:[]},value:{actividades:[activity('online','VIRTUAL')]}});
  // El coordinador conoce el territorio reducido por la marca compartida; la confirmación no lee KV.
  const coordinator=ns.get('city-book-shared-v1');
  const seed=await coordinator.fetch(new Request('https://cache.test',{method:'POST',body:JSON.stringify({op:'city-book-mark-shared',kind:'territory',dep:{key:'territorio:public:v1',value:{c:{DOL:['BA','AR']}}}})}));
  assert.equal(seed.status,200,await seed.clone().text());
  kvGets=0;
  const book={modules:{events:{success:true,events:[...local,...virtual]},activities:{success:true,actividades:[activity('taller','DOL'),activity('online','VIRTUAL')]}}};
  const report={operations:{}};
  const authority=internal.confirmedVetoAuthority235(env,report,'DOL',book,undefined,now);
  assert.deepEqual((await authority('events')).map(row=>row.evento_id),['local','provincia']);
  assert.deepEqual((await authority('activities')).map(row=>row.actividad_id),['taller','online']);
  assert.equal(kvGets,0,'la autoridad no consulta KV');
  // Una baja posterior al corte se aplica a la siguiente consulta sin esperar otra edición.
  await call('events:city:v2:VIRTUAL',{op:'put',base:{events:virtual},value:{events:[virtual[1]]}});
  await call('activities:city:v2:DOL',{op:'put',base:(await call('activities:city:v2:DOL',{op:'get'})).value,value:{actividades:[activity('taller','DOL',{contenido_adulto:true,revision_adulto:'APROBADO'})]}});
  const fresh=internal.confirmedVetoAuthority235(env,report,'DOL',book,undefined,now);
  assert.deepEqual((await fresh('events')).map(row=>row.evento_id),['local']);
  assert.deepEqual(await fresh('activities').then(rows=>rows.map(row=>[row.actividad_id,row.bloqueado18===true])),[['taller',true],['online',false]]);
  assert.equal(kvGets,0);
});

test('P4-0006: contracontrol — partes locales/virtuales reales, hechos grandes, sin preparación ni KV al leer', async t => {
  const internal = await import('data:text/javascript;base64,' + Buffer.from(source+'\nexport {confirmedVetoAuthority235,syncActivityPreparedV2,syncEventV2,getActivitiesCityV2,getEventsCityV2,coordinatedCities119,vetoDependencyFact235,confirmedCityCopy232,confirmedVetoDeps235,vetoDependencyKeys235,retainAuthorizedParts235,hmac2,adultPublic};').toString('base64'));
  const now=Date.parse('2026-11-10T15:00:00Z');t.mock.method(Date,'now',()=>now);
  let kvGets=0,kvRequests=0,kvFail=null;
  const kvData=new Map();
  const env={GLD_CITY_BOOK_CAPTURE:'1',GLD_CACHE_KV:{
    get:async key=>{
      kvRequests++;
      const read=k=>{kvGets++;if(kvFail?.get?.(k))throw Error('KV caído');return kvData.get(k)??null;};
      if(Array.isArray(key)){assert(key.length<=100);assert.equal(new Set(key).size,key.length);return new Map(key.map(k=>[k,read(k)]));}
      return read(key);
    },
    put:async(key,value)=>{if(kvFail?.put?.(key))throw Error('KV caído');kvData.set(key,value);},
    delete:async key=>{if(kvFail?.put?.(key))throw Error('KV caído');kvData.delete(key);}}};
  const dbs=new Map(),actors=new Map();
  const build=name=>{
    if(!dbs.has(name)){const db=new DatabaseSync(':memory:');dbs.set(name,db);t.after(()=>db.close());}
    const db=dbs.get(name);
    return new internal.GldPublicCache119({storage:{sql:{exec(sql,...args){
      const statement=db.prepare(sql);
      if(statement.columns().length){const rows=statement.all(...args);return Object.assign(rows,{rowsRead:rows.length});}
      const result=statement.run(...args);return Object.assign([],{rowsRead:0,rowsWritten:result.changes});
    }},transactionSync(fn){db.exec('BEGIN');try{const x=fn();db.exec('COMMIT');return x;}catch(error){db.exec('ROLLBACK');throw error;}}}},env);
  };
  env.GLD_PUBLIC_CACHE={idFromName:name=>name,get:name=>({fetch:req=>{if(!actors.has(name))actors.set(name,build(name));return actors.get(name).fetch(req);}})};
  const sql=(name,query,...args)=>dbs.get(name).prepare(query).all(...args);
  const call=async(key,body,status=200)=>{
    const r=await env.GLD_PUBLIC_CACHE.get('public-city-v119:'+key).fetch(new Request('https://cache.test',{method:'POST',body:JSON.stringify({key,...body})}));
    const out=await r.json();assert.equal(r.status,status,JSON.stringify(out));return out;
  };
  const shared=body=>env.GLD_PUBLIC_CACHE.get('city-book-shared-v1').fetch(new Request('https://cache.test',{method:'POST',body:JSON.stringify(body)}));
  const territory={paises:[{pais_id:'AR'}],provincias:[{provincia_id:'BA',pais_id:'AR'}],ciudades:[{ciudad_id:'DOL',provincia_id:'BA'}]};
  const other=new Map([['territorio:public:v1',territory]]);
  const isCity=key=>/^(events|activities):city:v2:/.test(key);
  const cache={get:async key=>isCity(key)?(await call(key,{op:'get'})).value:structuredClone(other.get(key)??null),
    put:async(key,value)=>{if(!isCity(key)){other.set(key,structuredClone(value));return;}const field=key.startsWith('events')?'events':'actividades';const base=(await call(key,{op:'get'})).value;await call(key,{op:'put',base:base??{[field]:[]},value});}};

  // (1) Forma real: Actividades publicadas por horarios[].ciudad_id y Eventos con funciones locales y virtuales del mismo ID.
  const activity={actividad_id:'M',nombre:'Mixta',ciudad_id:'DOL',activo:true,anunciante_id:'A'};
  const hDol={actividad_horario_id:'h-dol',ciudad_id:'DOL',dia:'LUNES',hora_desde:'10:00'};
  const hVirt={actividad_horario_id:'h-virt',ciudad_id:'VIRTUAL',dia:'MARTES',hora_desde:'18:00',modalidad:'VIRTUAL'};
  await internal.syncActivityPreparedV2({cache,activityId:'M',next:activity,horarios:[hDol,hVirt]});
  await internal.syncActivityPreparedV2({cache,activityId:'S',next:{...activity,actividad_id:'S',nombre:'Sólo virtual'},horarios:[{actividad_horario_id:'h-s',ciudad_id:'VIRTUAL',dia:'MIERCOLES'}]});
  const scope={modo:'PROVINCIA',pais_id:'AR',provincia_id:'BA'};
  const event={evento_id:'E',ciudad_id:'DOL',titulo:'Mixto',estado:'PUBLICADO',tipo_publicacion:'VIP',anunciante_id:'A',alcance_publicacion:scope};
  const pDol={evento_programacion_id:'p-dol',ciudad_id:'DOL',fecha:'2026-11-20',hora_desde:'20:00'};
  const pVirt={evento_programacion_id:'p-virt',ciudad_id:'VIRTUAL',fecha:'2026-11-25',hora_desde:'21:00'};
  await internal.syncEventV2({cache,next:event,programacion:[pDol,pVirt]});
  const activities=(await internal.getActivitiesCityV2({cache,cityId:'DOL',visibilityOnly:true})).actividades;
  const events=(await internal.getEventsCityV2({cache,cityId:'DOL'})).events;
  assert.deepEqual(activities.map(row=>[row.actividad_id,row.ciudad_id,row.horarios.length]).sort(),[['M','DOL',2],['S','DOL',1]],'ninguna fila archivada lleva ciudad_id VIRTUAL');
  assert.deepEqual(events.map(row=>[row.evento_id,row.ciudad_id,row.programacion.map(p=>p.evento_programacion_id).sort().join()]),[['E','DOL','p-dol,p-virt']]);
  const book={modules:{events:{success:true,events},activities:{success:true,actividades:activities}}};
  // Sin territorio preparado la consulta no lo busca en KV: la función virtual con alcance provincial no se autoriza.
  kvGets=0;
  const blindReport={operations:{}};
  const blind=internal.confirmedVetoAuthority235(env,blindReport,'DOL',book,undefined,now);
  assert.deepEqual(internal.retainAuthorizedRows232(events,await blind('events'),'evento_id').map(row=>row.programacion.map(p=>p.evento_programacion_id)),[['p-dol']]);
  assert.deepEqual(blindReport.veto_deps_missing235,['territorio:public:v1']);
  assert.equal(kvGets,0,'una dependencia ausente no se completa desde KV al leer');
  assert.equal((await shared({op:'city-book-mark-shared',kind:'territory',dep:{key:'territorio:public:v1',value:internal.vetoDependencyFact235('territorio:public:v1',territory)}})).status,200);
  const authority=()=>internal.confirmedVetoAuthority235(env,{operations:{}},'DOL',book,undefined,now);
  let current=authority();
  assert.deepEqual(internal.retainAuthorizedRows232(activities,await current('activities'),'actividad_id').map(row=>[row.actividad_id,row.horarios.length]).sort(),[['M',2],['S',1]]);
  assert.deepEqual(internal.retainAuthorizedRows232(events,await current('events'),'evento_id').map(row=>row.programacion.length),[2]);
  // Protocolo real de confirmación y cliente persistente con revisión ordinaria invariable.
  const cutoff=Math.floor((now-4*3600000)/86400000)*86400000+4*3600000;
  const revision=2,city='DOL';
  const archived={city,revision,schema:{events:{field:'events',id:'evento_id',metadata:[]},activities:{field:'actividades',id:'actividad_id',metadata:[]}},modules:book.modules};
  const bodyArchived=JSON.stringify(archived);
  // Inyectar exclusivamente el checkpoint y la copia inmutable de ensayo en el coordinador existente.
  const archivedCall=await shared({op:'city-book-archive-save232',city,revision,body:bodyArchived});
  assert.equal(archivedCall.status,200,await archivedCall.clone().text());
  const db=dbs.get('city-book-shared-v1');
  db.prepare('INSERT OR REPLACE INTO city_book_state(slot,cutoff) VALUES(1,?)').run(cutoff);
  db.prepare("INSERT OR REPLACE INTO hosting_cut_files223(cutoff,path,part,body) VALUES(0,'/confirmed/previous.json',0,?)").run(JSON.stringify({cutoff,gh_summary:{revisions:{DOL:revision}}}));
  // city-book-archive-read232 utiliza metadata del checkpoint, no la fuente viva.
  db.prepare('INSERT OR REPLACE INTO city_book_gh_summary219(slot,value,metadata,counts) VALUES(1,?,?,?)').run('{}',JSON.stringify({cutoff,revisions:{DOL:revision},manifest:{DOL:{key:'RE9M',revision,deltas:[]}}}),'{}');
  const report=()=>({operations:{}});
  const confirm=(known='',from=0)=>internal.confirmedCityCopy232(env,city,report(),known,from);
  let persisted=null,puts=0;
  const storage={get:async()=>structuredClone(persisted),put:async value=>{puts++;persisted=structuredClone(value);}};
  const browser=()=>bookTools.confirmedClient({storage,offline:()=>false,clock:()=>now,fetchJson:async path=>{
   const query=new URL(path).searchParams,response=await confirm(query.get('known'),Number(query.get('from')||0));
   assert.equal(response.status,200,await response.clone().text());return response.json();
  }});
  const initial=await browser().get(city);
  assert.equal(initial.hasVetoes,false);assert.equal(initial.modules.events.events[0].programacion.length,2);
  assert.equal(initial.modules.activities.actividades.find(row=>row.actividad_id==='M').horarios.length,2);
  assert.equal(puts,1);
  const previousValidator=initial.validator;
  // Retiro de la parte local: el registro sigue vigente por la virtual, pero la función local retirada deja de mostrarse.
  await internal.syncActivityPreparedV2({cache,activityId:'M',next:activity,horarios:[hVirt],previousCities:['DOL','VIRTUAL']});
  await internal.syncEventV2({cache,current:event,next:event,previousProgramacion:[pDol,pVirt],programacion:[pVirt]});
  current=authority();
  const retainedActivities=internal.retainAuthorizedRows232(activities,await current('activities'),'actividad_id');
  assert.deepEqual(retainedActivities.map(row=>[row.actividad_id,row.horarios.map(h=>h.actividad_horario_id).join()]).sort(),[['M','h-virt'],['S','h-s']]);
  const retainedEvents=internal.retainAuthorizedRows232(events,await current('events'),'evento_id');
  assert.deepEqual(retainedEvents.map(row=>[row.programacion.map(p=>p.evento_programacion_id).join(),row.fecha_desde,row.fecha_hasta]),[['p-virt','2026-11-25','2026-11-25']]);
  const withdrawn=await browser().get(city);
  assert.equal(withdrawn.revision,revision);assert.equal(withdrawn.hasVetoes,true);assert.notEqual(withdrawn.validator,previousValidator);
  assert.deepEqual(persisted.modules.events.events[0].programacion.map(p=>p.evento_programacion_id),['p-virt']);
  assert.deepEqual(persisted.modules.activities.actividades.find(row=>row.actividad_id==='M').horarios.map(h=>h.actividad_horario_id),['h-virt']);
  assert.equal(puts,2);
  const repeated=await browser().get(city);assert.deepEqual(repeated,withdrawn);assert.equal(puts,2);
  const changed=await (await confirm(previousValidator,1)).json();assert(!changed.unchanged);assert(!changed.delta);assert.equal(changed.hasVetoes,true);
  // Restaurar las funciones de la misma edición: no se publica una revisión artificial.
  await internal.syncActivityPreparedV2({cache,activityId:'M',next:activity,horarios:[hDol,hVirt],previousCities:['DOL','VIRTUAL']});
  await internal.syncEventV2({cache,current:event,next:event,previousProgramacion:[pVirt],programacion:[pDol,pVirt]});
  const restored=await browser().get(city);assert.equal(restored.validator,previousValidator);assert.equal(restored.hasVetoes,false);assert.equal(puts,3);
  assert.equal(persisted.modules.events.events[0].programacion.length,2);
  await internal.syncEventV2({cache,current:event,next:event,previousProgramacion:[pDol,pVirt],programacion:[pVirt]});
  // Nunca agrega funciones ajenas a la edición confirmada.
  await internal.syncEventV2({cache,current:event,next:event,previousProgramacion:[pVirt],programacion:[pVirt,{...pDol,evento_programacion_id:'p-nueva'}]});
  assert.deepEqual(internal.retainAuthorizedRows232(retainedEvents,await authority()('events'),'evento_id').map(row=>row.programacion.map(p=>p.evento_programacion_id)),[['p-virt']]);
  assert.equal(kvGets,0,'la autoridad no consulta KV');

  // +18: las filas completas archivadas pasan por las mismas restricciones de partes.
  const adultEvent={...event,evento_id:'EA',titulo:'Reservado',contenido_adulto:true,revision_adulto:'APROBADO'};
  const adultActivity={...activity,actividad_id:'MA',nombre:'Reservada',contenido_adulto:true,revision_adulto:'APROBADO'};
  await internal.syncEventV2({cache,next:adultEvent,programacion:[pDol,pVirt]});
  await internal.syncActivityPreparedV2({cache,activityId:'MA',next:adultActivity,horarios:[hDol,hVirt]});
  const protectedEvent=(await internal.getEventsCityV2({cache,cityId:'DOL'})).events.find(row=>row.evento_id==='EA');
  const protectedActivity=(await internal.getActivitiesCityV2({cache,cityId:'DOL',visibilityOnly:true})).actividades.find(row=>row.actividad_id==='MA');
  const adultBook={city,revision,modules:{events:{success:true,events:[internal.adultPublic(protectedEvent,false)]},activities:{success:true,actividades:[internal.adultPublic(protectedActivity,false)]}}};
  // La marca territorial de ensayo pertenece al corte anterior, no a un cambio posterior que impediría revelar la fila.
  db.prepare('DELETE FROM city_book_shared WHERE kind=?').run('territory');
  const savedAdult=await shared({op:'city-book-protected-save235',cutoff,entries:[{city,module:'events',rows:[{id:'EA',row:protectedEvent}]},{city,module:'activities',rows:[{id:'MA',row:protectedActivity}]}]});
  assert.equal(savedAdult.status,200,await savedAdult.clone().text());
  env.SERVER_SECRET='fixture-adult-parts';
  const token=async payload=>{const body=Buffer.from(JSON.stringify(payload)).toString('base64url');return body+'.'+await internal.hmac2(env,body);};
  const sid='adult-parts-fixture',session=await token({typ:'GLD_SUBSCRIBER',sid,persistent:true,sv:0}),grant=await token({typ:'GLD_ADULT_ACCESS',sid,sv:0,exp:now+3600000});
  const adultRoute=async(name,authorized)=>{
   const url=new URL(name==='events'?'https://worker.invalid/events-new?ciudad_id=DOL':'https://worker.invalid/actividades?action=publicas&ciudad_id=DOL');
   const request=new Request(url,{headers:authorized?{Authorization:'Bearer '+session,'X-GLD-Adult-Token':grant}:{}});
   const res=await internal.routeCityDistribution232({path:url.pathname,url,request,env,report:{operations:{}}},async()=>assert.fail('No Hosting'),async()=>({checkpoint:{cutoff,gh_summary:{}},revision,book:adultBook,vetoDeps:{'territorio:public:v1':internal.vetoDependencyFact235('territorio:public:v1',territory)}}));
   assert.equal(res.status,200,await res.clone().text());return res.json();
  };
  assert.equal((await adultRoute('events',false)).events[0].bloqueado18,true);
  assert.equal((await adultRoute('events',true)).events[0].programacion.length,2);
  assert.equal((await adultRoute('activities',true)).actividades[0].horarios.length,2);
  // Retirar virtual: la fila sigue vigente por la función local, aun cuando la copia enmascarada no tiene funciones.
  await internal.syncEventV2({cache,current:adultEvent,next:adultEvent,previousProgramacion:[pDol,pVirt],programacion:[pDol]});
  await internal.syncActivityPreparedV2({cache,activityId:'MA',next:adultActivity,horarios:[hDol],previousCities:['DOL','VIRTUAL']});
  assert.deepEqual((await adultRoute('events',true)).events[0].programacion.map(p=>p.evento_programacion_id),['p-dol']);
  assert.deepEqual((await adultRoute('activities',true)).actividades[0].horarios.map(h=>h.actividad_horario_id),['h-dol']);
  assert.equal((await adultRoute('events',false)).events[0].programacion,undefined);
  const revocation=await env.GLD_PUBLIC_CACHE.get('private-access-v201:'+sid).fetch(new Request('https://access.internal/',{method:'POST',body:JSON.stringify({op:'private-access201',action:'revoke',sid})}));
  assert.equal(revocation.status,200);assert.equal((await adultRoute('events',true)).events[0].bloqueado18,true);

  // (2) Hechos que superan una fila se guardan en partes de 1 MB y se leen completos.
  const big=Array.from({length:9000},(_,i)=>({promo_id:'promo-'+i+'-'+'x'.repeat(170),promo:'Descuento'}));
  await call('promos:city:v1:DOL',{op:'put',base:{promos:[]},value:{promos:big}});
  const chunked=await call('promos:city:v1:DOL',{op:'city-book-veto-read235',at:now,city:'DOL'});
  assert.equal(chunked.rows.length,9000);
  assert.ok(sql('public-city-v119:promos:city:v1:DOL','SELECT id FROM veto_chunks235').length>=2);
  assert.match(sql('public-city-v119:promos:city:v1:DOL','SELECT veto_facts235 FROM packet WHERE slot=1')[0].veto_facts235,/^\{"parts":\d+\}$/);
  const chunkedBase=(await call('promos:city:v1:DOL',{op:'get'})).value;
  actors.delete('public-city-v119:promos:city:v1:DOL');
  await call('promos:city:v1:DOL',{op:'put',base:chunkedBase,value:{promos:big.slice(0,2)}});
  assert.equal((await call('promos:city:v1:DOL',{op:'city-book-veto-read235',at:now,city:'DOL'})).rows.length,2);
  assert.equal(sql('public-city-v119:promos:city:v1:DOL','SELECT id FROM veto_chunks235').length,0);

  // (3) La lectura no materializa copias ausentes ni prepara copias heredadas.
  kvGets=0;
  const absent=await call('activities:city:v2:MAR',{op:'city-book-veto-read235',at:now,city:'MAR'});
  assert.deepEqual(absent.rows,[]);
  assert.deepEqual(absent.metrics.read_paths.map(x=>x.source),['veto235-absent']);
  assert.equal(absent.metrics.rows_written,0);assert.equal(absent.metrics.legacy_gets,0);
  await call('activities:city:v2:BAL',{op:'put',base:{actividades:[]},value:{actividades:[{...activity,actividad_id:'B',ciudad_id:'BAL'}]}});
  dbs.get('public-city-v119:activities:city:v2:BAL').exec('UPDATE packet SET veto_facts235=NULL');
  actors.delete('public-city-v119:activities:city:v2:BAL');
  kvGets=0;
  const beforePrepare=await call('activities:city:v2:BAL',{op:'city-book-veto-read235',at:now,city:'BAL'},503);
  assert.equal(beforePrepare.metrics.rows_written,0);assert.equal(beforePrepare.metrics.legacy_gets,0);
  assert.equal(sql('public-city-v119:activities:city:v2:BAL','SELECT veto_facts235 FROM packet WHERE slot=1')[0].veto_facts235,null);
  const once=await call('activities:city:v2:BAL',{op:'city-book-veto-prepare235'});
  assert.equal(once.prepared,true);
  assert.equal(once.metrics.rows_written,1);assert.equal(once.metrics.legacy_gets,0);
  const again=await call('activities:city:v2:BAL',{op:'city-book-veto-read235',at:now,city:'BAL'});
  assert.deepEqual(again.rows.map(row=>row.actividad_id),['B']);
  assert.equal(again.metrics.rows_written,0);assert.ok(!again.metrics.read_paths.some(x=>x.source==='veto235-prepared-once'));
  assert.equal(kvGets,0);

  // (3b) La preparación de dependencias al archivar no se omite: si KV falla, el archivo se rechaza.
  const body=JSON.stringify({modules:{ads:{publicidades:[{publicidad_id:'P',anunciante_id:'Z'}]}}});
  kvFail={get:key=>key==='publicity:contract:v101:Z'};
  const rejected=await shared({op:'city-book-archive-save232',city:'DOL',revision:1,body});
  assert.notEqual(rejected.status,200);assert.match(await rejected.text(),/KV caído/);
  assert.equal(sql('city-book-shared-v1',"SELECT key FROM city_book_veto_dep235 WHERE key='publicity:contract:v101:Z'").length,0);
  kvFail=null;kvGets=0;
  await shared({op:'city-book-archive-save232',city:'DOL',revision:1,body});
  assert.deepEqual(sql('city-book-shared-v1',"SELECT key FROM city_book_veto_dep235 WHERE key IN ('catalogs:publicidad:v1','admin:functional-settings:v1','publicity:contract:v101:Z') ORDER BY key").map(r=>r.key),
    ['admin:functional-settings:v1','catalogs:publicidad:v1','publicity:contract:v101:Z']);
  assert.equal(kvGets,3,'tres GET únicos de preparación');

  // Migración de una edición ya archivada: ninguna lectura se autoriza hasta recuperar su dependencia.
  db.prepare("DELETE FROM city_book_veto_dep235 WHERE key='territorio:public:v1'").run();
  kvData.set('territorio:public:v1',JSON.stringify(territory));
  kvFail={get:key=>key==='territorio:public:v1'};
  const oldArchive=()=>shared({op:'city-book-archive-read232',city:'DOL'});
  const blockedArchive=async()=>{
    const before=kvGets,response=await oldArchive(),result=await response.json();
    assert.equal(response.status,503,JSON.stringify(result));
    assert.equal(kvGets,before,'la lectura pública no recupera dependencias desde KV');
    assert.equal(result.metrics.legacy_gets,0);assert.equal(result.metrics.rows_written,0);
    assert.equal(sql('city-book-shared-v1',"SELECT key FROM city_book_veto_dep235 WHERE key='territorio:public:v1'").length,0);
  };
  await blockedArchive();
  kvFail=null;kvGets=0;
  await blockedArchive();assert.equal(kvGets,0,'KV disponible tampoco habilita recuperación pública');
  dbs.get('public-city-v119:events:city:v2:DOL').exec('UPDATE packet SET veto_facts235=NULL');
  const beforeLocal=await call('events:city:v2:DOL',{op:'city-book-veto-read235',at:now,city:'DOL'},503);
  assert.equal(beforeLocal.metrics.rows_written,0);assert.equal(kvGets,0);
  const preflight=await shared({op:'city-book-archive-missing232',prepareVetoDeps:true});
  assert.equal(preflight.status,200,await preflight.clone().text());assert.equal(kvGets,1);
  const localPrepared=await call('events:city:v2:DOL',{op:'city-book-veto-read235',at:now,city:'DOL'});
  assert.equal(localPrepared.metrics.rows_written,0);assert(localPrepared.rows.some(row=>row.evento_id==='E'));
  // Una recuperación administrativa posterior a la marca inicial también corrige hechos locales faltantes.
  dbs.get('public-city-v119:activities:city:v2:VIRTUAL').exec('UPDATE packet SET veto_facts235=NULL');
  const localBlocked=await call('activities:city:v2:VIRTUAL',{op:'city-book-veto-read235',at:now,city:'DOL'},503);
  assert.equal(localBlocked.metrics.rows_written,0);
  const manualPreflight=await shared({op:'city-book-archive-missing232',prepareVetoDeps:true,repairLocalVeto:true});
  assert.equal(manualPreflight.status,200,await manualPreflight.clone().text());assert.equal(kvGets,1);
  assert.equal((await call('activities:city:v2:VIRTUAL',{op:'city-book-veto-read235',at:now,city:'DOL'})).metrics.rows_written,0);
  assert.equal((await oldArchive()).status,200);assert.equal(kvGets,1);
  assert.equal((await shared({op:'city-book-archive-missing232',prepareVetoDeps:true})).status,200);
  assert.equal((await oldArchive()).status,200);assert.equal(kvGets,1,'la preparación de una edición existente no se repite');
  // (4) Si falla la copia KV de una dependencia, el coordinador vuelve al valor que KV conserva.
  const catalogKey='catalogs:publicidad:v1',oldCatalog={ubicaciones:[{modulo:'GUIA',ubicacion_id:'G'}]};
  kvData.set(catalogKey,JSON.stringify(oldCatalog));
  const proxied=internal.coordinatedCities119(env,{operations:{}});
  // Doble fallo real después de la marca inicial: sólo el preflight autorizado recupera.
  const territoryKey='territorio:public:v1';
  const beforeRecovery=await (await shared({op:'city-book-checkpoint'})).json();
  kvFail={put:key=>key===territoryKey,get:key=>key===territoryKey};
  await assert.rejects(proxied.GLD_CACHE_KV.put(territoryKey,JSON.stringify({ciudades:[]})),/KV caído/);
  assert.equal(sql('city-book-shared-v1',"SELECT done FROM city_book_once224 WHERE name='veto-deps235'")[0].done,1);
  await blockedArchive();
  const failedPreflight=await shared({op:'city-book-archive-missing232',prepareVetoDeps:true});
  assert.equal(failedPreflight.status,503);
  await blockedArchive();
  kvFail=null;kvGets=0;
  await blockedArchive();
  const repair=await shared({op:'city-book-archive-missing232',prepareVetoDeps:true});
  assert.equal(repair.status,200,await repair.clone().text());assert.equal(kvGets,1);
  const recovered=await oldArchive();assert.equal(recovered.status,200);
  assert.deepEqual((await recovered.json()).vetoDeps[territoryKey],internal.vetoDependencyFact235(territoryKey,territory));
  const afterRecovery=await (await shared({op:'city-book-checkpoint'})).json();
  assert.deepEqual(afterRecovery.gh_summary,beforeRecovery.gh_summary);assert.equal(afterRecovery.cutoff,beforeRecovery.cutoff);
  assert.equal((await shared({op:'city-book-archive-missing232',prepareVetoDeps:true})).status,200);
  assert.equal(kvGets,1,'preflight sano no vuelve a leer KV');
  kvFail={put:key=>key===catalogKey};
  await assert.rejects(proxied.GLD_CACHE_KV.put(catalogKey,JSON.stringify({ubicaciones:[]})),/KV caído/);
  await assert.rejects(proxied.GLD_CACHE_KV.delete(catalogKey),/KV caído/);
  kvFail=null;
  assert.deepEqual(JSON.parse(sql('city-book-shared-v1','SELECT value FROM city_book_veto_dep235 WHERE key=?',catalogKey)[0].value),internal.vetoDependencyFact235(catalogKey,oldCatalog));
  kvFail={put:key=>key===catalogKey,get:key=>key===catalogKey};
  await assert.rejects(proxied.GLD_CACHE_KV.put(catalogKey,JSON.stringify({ubicaciones:[]})),/KV caído/);
  assert.equal(sql('city-book-shared-v1','SELECT key FROM city_book_veto_dep235 WHERE key=?',catalogKey).length,0,'no queda vigente una dependencia cuyo rollback no pudo verificarse');
  kvFail=null;
  await proxied.GLD_CACHE_KV.put(catalogKey,JSON.stringify({ubicaciones:[]}));
  assert.deepEqual(JSON.parse(sql('city-book-shared-v1','SELECT value FROM city_book_veto_dep235 WHERE key=?',catalogKey)[0].value),{u:{}});

  // (5) Escalabilidad: dos ciudades, 1.205 contratos de una ciudad y solapamiento entre ciudades.
  const scaleCity='ESC',scaleOther='ESC2',scaleRevision=3;
  const scaleRows=Array.from({length:1205},(_,i)=>({publicidad_id:'P-S'+i,anunciante_id:'A-S'+i,estado:'ACTIVA',aprobado:true,nivel:6,cta_tipo:'FICHA_ANUNCIANTE',formato:'IMAGEN',media:[],segmentacion:[{ciudad_id:scaleCity,ubicacion_id:'G',categoria_id:'GENERAL'}]}));
  const contract={habilitada:true,activas_max:1,ciudades_sin_limite:true,categorias_sin_limite:true,permite_imagen:true,nivel:6,reglas_version:147};
  const scaleKeys=scaleRows.map(row=>'publicity:contract:v101:'+row.anunciante_id);
  for(const key of scaleKeys)kvData.set(key,JSON.stringify(contract));
  const makeBook=(city,rows)=>({city,revision:scaleRevision,schema:{ads:{field:'publicidades',id:'publicidad_id',metadata:[]}},modules:{ads:{success:true,publicidades:rows}}});
  const scaleBook=makeBook(scaleCity,scaleRows);
  const otherBook=makeBook(scaleOther,scaleRows.slice(0,50).map(row=>({...row,segmentacion:[{ciudad_id:scaleOther,ubicacion_id:'G',categoria_id:'GENERAL'}]})));
  const saveScale=book=>shared({op:'city-book-archive-save232',city:book.city,revision:book.revision,body:JSON.stringify(book)});
  await proxied.GLD_CACHE_KV.put(catalogKey,JSON.stringify(oldCatalog));
  // Las copias operativas preceden a la publicación; el coste de preparación de contratos se mide aparte.
  await call('publicity:city:v2:'+scaleCity,{op:'put',base:{publicidades:[]},value:{publicidades:scaleRows}});
  await call('publicity:city:v2:'+scaleOther,{op:'put',base:{publicidades:[]},value:{publicidades:otherBook.modules.ads.publicidades}});
  kvGets=0;kvRequests=0;
  const scaleSave=await saveScale(scaleBook);assert.equal(scaleSave.status,200,await scaleSave.clone().text());
  assert.equal(kvGets,1205,'una lectura facturable por contrato ausente');
  assert(kvRequests<=13,'las lecturas agrupadas evitan superar las 1.000 operaciones externas');
  const otherSave=await saveScale(otherBook);assert.equal(otherSave.status,200,await otherSave.clone().text());
  assert.equal(kvGets,1205,'la segunda ciudad reutiliza contratos ya preparados');
  assert.equal((await (await shared({op:'city-book-archive-read232',city:scaleCity})).json()).book,undefined,'preparar no publica');
  const scaleCheckpoint={...beforeRecovery.gh_summary,revisions:{...beforeRecovery.gh_summary.revisions,[scaleCity]:scaleRevision,[scaleOther]:scaleRevision}};
  db.prepare('UPDATE city_book_gh_summary219 SET metadata=? WHERE slot=1').run(JSON.stringify(scaleCheckpoint));
  const getScale=()=>shared({op:'city-book-archive-read232',city:scaleCity});
  kvGets=0;kvRequests=0;
  const scaleRead=await getScale();assert.equal(scaleRead.status,200,await scaleRead.clone().text());
  const readResult=await scaleRead.json();
  assert.deepEqual(readResult.book,scaleBook);
  assert.equal(Object.keys(readResult.vetoDeps).length,1207);
  assert.equal(readResult.vetoMissing.length,0);assert.equal(readResult.metrics.rows_written,0);
  const fallbackReport={operations:{}};
  const deps=await internal.confirmedVetoDeps235(env,internal.vetoDependencyKeys235(scaleBook),undefined,fallbackReport);
  assert.deepEqual(deps,readResult.vetoDeps);
  const duplicateRead=await shared({op:'city-book-veto-deps235',keys:[...scaleKeys,...scaleKeys.slice(0,50)]});
  assert.equal(duplicateRead.status,200);const dedup=await duplicateRead.json();
  assert.equal(Object.keys(dedup.deps).length,1205);assert.equal(dedup.metrics.rows_read,1205);assert.equal(dedup.metrics.rows_written,0);
  const invalid=await shared({op:'city-book-veto-deps235',keys:[...scaleKeys,'private:forbidden']});assert.equal(invalid.status,503);
  assert.equal(kvGets,0);assert.equal(kvRequests,0,'leer dependencias y el respaldo no consulta KV');
  const publicScale=()=>internal.confirmedCityCopy232(env,scaleCity,{operations:{}},'',0);
  const publicRead=await publicScale();assert.equal(publicRead.status,200,await publicRead.clone().text());
  assert.equal((await publicRead.json()).modules.ads.publicidades.length,1205);
  assert.equal(kvGets,0);assert.equal(kvRequests,0,'la lectura y el respaldo no consultan KV');
  // Una revocación después de la frontera del primer lote conserva la seguridad y no se sobrescribe.
  const revoked=scaleKeys[1100];
  await proxied.GLD_CACHE_KV.put(revoked,JSON.stringify({...contract,habilitada:false}));
  assert.equal((await (await publicScale()).json()).modules.ads.publicidades.length,1204);
  // Simular pérdida de más de 1.000 dependencias tras la marca inicial; sólo recuperación autorizada.
  for(const key of scaleKeys)if(key!==revoked)db.prepare('DELETE FROM city_book_veto_dep235 WHERE key=?').run(key);
  kvGets=0;kvRequests=0;
  const blocked=await getScale();assert.equal(blocked.status,503);assert.equal((await blocked.json()).metrics.legacy_gets,0);
  assert.equal(kvRequests,0);
  const failKey=scaleKeys[1101];kvFail={get:key=>key===failKey};
  assert.equal((await shared({op:'city-book-archive-missing232',prepareVetoDeps:true})).status,503);
  assert.equal((await getScale()).status,503);
  kvFail=null;kvGets=0;kvRequests=0;
  const remaining=scaleKeys.filter(key=>!sql('city-book-shared-v1','SELECT key FROM city_book_veto_dep235 WHERE key=?',key).length).length;
  const scaleRepair=await shared({op:'city-book-archive-missing232',prepareVetoDeps:true});assert.equal(scaleRepair.status,200,await scaleRepair.clone().text());
  assert.equal(kvGets,remaining,'sólo se reintentan dependencias realmente pendientes');
  assert.equal(sql('city-book-shared-v1',"SELECT count(*) AS n FROM city_book_veto_dep235 WHERE key LIKE 'publicity:contract:v101:A-S%'")[0].n,1205);
  const verifiedScale=await (await getScale()).json();
  assert.equal(Object.keys(verifiedScale.vetoDeps).length,1207);assert.equal(verifiedScale.vetoDeps[revoked].habilitada,false);
  assert.equal((await (await publicScale()).json()).modules.ads.publicidades.length,1204);
  assert.deepEqual((await (await shared({op:'city-book-checkpoint'})).json()).gh_summary,scaleCheckpoint,'recuperar no modifica el checkpoint');
  const stableGets=kvGets;
  assert.equal((await shared({op:'city-book-archive-missing232',prepareVetoDeps:true})).status,200);
  assert.equal(kvGets,stableGets,'sin lecturas repetidas una vez recuperado');
});

test('#153: una misma ficha conserva dos cortes intradiarios y cambios posteriores a una solicitud manual',async t=>{
 const {sqliteNamespace}=await import('../publicidad143/namespace.mjs');
 let clock=Date.UTC(2026,10,25,5);
 t.mock.method(Date,'now',()=>clock);
 const key='promos:city:v1:D',base={promos:[{promo_id:'p',promo:'Antes'}]};
 const env={GLD_CITY_BOOK_CAPTURE:'1',GLD_CACHE_KV:{get:async()=>JSON.stringify(base)}};
 const actor=sqliteNamespace(env,GldPublicCache119).get('public-city-v119:'+key);
 const call=async op=>{const r=await actor.fetch(new Request('https://cache.test',{method:'POST',body:JSON.stringify({key,...op})}));assert.equal(r.status,200,await r.clone().text());return r.json();};
 const put=async name=>{const {value:base}=await call({op:'get'});return call({op:'put',base,value:{promos:[{promo_id:'p',promo:name}]}});};
 await put('Primera');
 const morning=Date.UTC(2026,10,25,4),manual=Date.UTC(2026,10,25,10),afternoon=Date.UTC(2026,10,25,16);
 clock=manual+1000;await put('Segunda');
 clock=afternoon+1000;await put('Tercera');
 assert.equal((await call({op:'city-book-changes',from:morning,to:manual})).changes[0].value.promo,'Primera');
 assert.equal((await call({op:'city-book-read',to:manual})).value.promos[0].promo,'Primera');
 assert.equal((await call({op:'city-book-changes',from:manual,to:afternoon})).changes[0].value.promo,'Segunda');
 assert.equal((await call({op:'city-book-read',to:afternoon})).value.promos[0].promo,'Segunda');
 clock+=1;assert.equal((await call({op:'city-book-changes',from:afternoon,to:clock})).changes[0].value.promo,'Tercera');
});
