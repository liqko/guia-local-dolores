const assert = require('node:assert/strict');
const { test } = require('node:test');

const source = require('node:fs').readFileSync(require('node:path').join(__dirname,'../../worker/worker.txt'),'utf8');
const start = source.indexOf('const text24=');
const end = source.indexOf('\n}', source.indexOf('async function getFarmCityV2(', start));
assert(start >= 0 && end > start);
const getFarmCity = Function(source.slice(start, end + 2) + '\nreturn getFarmCityV2;')();

function fixture() {
  let guide = {
    anunciantes: [{ nombre: 'Farmacia A', ciudad_id: 'DOL', sedes: [{
      sede_id: 'S1', nombre_sede: 'Centro', direccion: 'Calle nueva', telefono: '2222',
    }] }],
  };
  const cacheKey = 'farmacias:city:v2:DOL';
  let packet = { version: 2, ciudad_id: 'DOL', ciclos: [{
    ciclo_id: 'C1', fecha_inicio: '2026-12-01', participantes: [{ sede_id: 'S1' }],
    sedes: [{ sede_id: 'S1', nombre_sede: 'Centro anterior', direccion: 'Calle anterior', telefono: '1111' }],
  }] };
  const writes = [];
  const cache = {
    get: async key => key === cacheKey ? structuredClone(packet) : structuredClone(guide),
    put: async (key, next) => { assert.equal(key, cacheKey); writes.push(next); packet = structuredClone(next); },
  };
  return {
    writes,
    read: () => getFarmCity({ cache, cityId: 'DOL' }),
    changeContact() { guide.anunciantes[0].sedes[0].telefono = '3333'; },
  };
}

test('la reproyección de un nombre conserva fecha y participantes y la lectura caliente no vuelve a escribir', async () => {
  const h = fixture();
  const first = await h.read();
  assert.equal(first.ciclos[0].sedes[0].nombre_sede, 'Centro');
  assert.equal(first.ciclos[0].fecha_inicio, '2026-12-01');
  assert.deepEqual(first.ciclos[0].participantes, [{ sede_id: 'S1' }]);
  await h.read();
  assert.equal(h.writes.length, 1);
});


/* The historical reader above remains tested for compatibility. The contact fix
   belongs exclusively to the authorized cut; do not repair it on public reads. */
const worker = require('node:fs').readFileSync(require('node:path').join(__dirname,'../../worker/worker.txt'),'utf8');
function block(a,b){const i=worker.indexOf(a),j=worker.indexOf(b,i);assert(i>=0&&j>i,a);return worker.slice(i,j);}
const registry=block('const PUBLIC_FEATURES191 = {','/** @param {Pick<GLDCachePort228,\'get\'>} cache */\nasync function publicFeatures191');
const farmLine=registry.split('\n').find(row=>row.trim().startsWith('pharmacy:')).trim().replace(/,$/,'');
const compile=new Function('rebuildFarmAllV2','adultPublic','hasPublicRestriction232','projectionRows228',
 block('const text24=','/** @param {GLDRecord228[]} rows */\nfunction sortTurnos2')+
 '\nreturn {prepareFarmCut234, spec:{'+farmLine+'}.pharmacy};');
const {prepareFarmCut234,spec}=compile(()=>{},(v)=>structuredClone(v),v=>v?.bloqueado18===true,(p,k)=>p[k]);
const registryGuide={store:{prefix:'guide:city:v1:',module:'guide',field:'anunciantes',id:'anunciante_id'},field:'anunciantes',id:'anunciante_id'};
const makeCycle=(id='C1')=>({ciclo_id:id,ciudad_id:'DOL',fecha_inicio:'2026-12-01',hora_inicio:'08:00',duracion_horas:24,farmacias_por_turno:1,activo:true,participantes:[{sede_id:'S1',orden:1,activo:true}],sedes:[{sede_id:'S1',ciudad_id:'DOL',nombre_sede:'Centro',direccion:'Calle anterior',telefono:'1111',telefono2:'5555'}]});
const guideAtCut={anunciantes:[{anunciante_id:'A',nombre:'Farmacia A',ciudad_id:'DOL',sedes:[{sede_id:'S1',ciudad_id:'DOL',nombre_sede:'Centro',direccion:'Calle nueva',telefono:'3333',telefono2:''}]}]};
const OLD={success:true,ciudad_id:'DOL',version:139,ciclos:[makeCycle(),makeCycle('C2')]};
test('la edición autorizada toma domicilio y teléfono por sede, incluido borrado, sin mutar ciclos ni participantes',async()=>{
 const calls=[];const input=structuredClone(OLD);
 const out=await prepareFarmCut234(input,'DOL',{get:async k=>{calls.push(k);return guideAtCut;}});
 assert.deepEqual(calls,['guide:city:v1:DOL']);
 assert.deepEqual(input,OLD);
 for(let i=0;i<out.ciclos.length;i++){
  const {sedes,...cycle}=out.ciclos[i],{sedes:prior,...other}=OLD.ciclos[i];
  assert.deepEqual(cycle,other);assert.equal(sedes[0].sede_id,prior[0].sede_id);
  assert.equal(sedes[0].direccion,'Calle nueva');assert.equal(sedes[0].telefono,'3333');assert.equal(sedes[0].telefono2,'');
 }
});
test('sin ciclos no se lee Guía; no se confunden sedes de otra ciudad ni se incorporan contactos restringidos',async()=>{
 let reads=0;const cache={get:async()=>{reads++;return{anunciantes:[{nombre:'Otro',ciudad_id:'OTRA',sedes:[{sede_id:'S1',ciudad_id:'OTRA',telefono:'999'}]},{nombre:'Restringida',ciudad_id:'DOL',bloqueado18:true,sedes:[{sede_id:'S1',ciudad_id:'DOL',telefono:'999'}]}]}}};
 await prepareFarmCut234({...OLD,ciclos:[]},'DOL',cache);assert.equal(reads,0);
 const result=await prepareFarmCut234(OLD,'DOL',cache);assert.equal(reads,1);assert.deepEqual(result,{...OLD,sede_contact_revision:234});
});
test('el exportador real observa el cambio de Guía, lee ambas fuentes al mismo corte y no reproyecta una ciudad sin cambios',async()=>{
 const names={guide:registryGuide,pharmacy:spec};
 const calls=[];let changed=true;
 const boundary=day=>day*86400000+14400000,day=stamp=>Math.floor((stamp-14400000)/86400000);
 const to=day(Date.now()),cutoff=boundary(to),after=boundary(to-1);
 const sourceKey='farmacias:city:v2:DOL',guideKey='guide:city:v1:DOL';
 const actor=async(env,key,op,args)=>{calls.push([key,op,args]);if(op==='city-book-changes')return{changes:changed&&key===guideKey?[{id:'A'}]:[]};return{value:key===sourceKey?OLD:guideAtCut};};
 const shared=async(env,input)=>input.op==='city-book-once'?(assert(['events-retire224','adult-protected235'].includes(input.name)),{pending:false}):{kinds:[],due:[],generation:1,later:false,urgentGuards:[]};
 const cut=new Function('cityBookDay','cityBookBoundary','CITY_BOOK_HORIZON','cityBookSharedState','publicFeatures191','publicSchema191','PUBLIC_KEY','packet','cityBookActor','cityDefinition119','samePublicValueInternal','projectCityBookRows','projectionRows228','httpError','hasPublicRestriction232','adultFlag','publicRowIdentity232',
 block('async function exportCityBookCut(','const CITY_BOOK_ISSUER=')+';return exportCityBookCut;')(
 day,boundary,7,shared,async()=>names,()=>({guide:{field:'anunciantes'},pharmacy:{field:'ciclos',metadata:spec.metadata}}),'territory',v=>v,actor,
 k=>k.startsWith('guide:city:')?registryGuide.store:k.startsWith('farmacias:city:')?spec.store:null,
 (a,b)=>JSON.stringify(a)===JSON.stringify(b),
 async(s,city,stamp,ids,cache)=>{assert.equal(stamp,cutoff);return s===spec?cache.get(sourceKey):{success:true,anunciantes:(await cache.get(guideKey)).anunciantes};},
 (p,k)=>p[k],m=>Error(m),()=>false,()=>false,(row,id)=>String(row?.[id]??''));
 const opts={env:{},cache:{get:async k=>{assert.equal(k,'territory');return{ciudades:[{ciudad_id:'DOL',activa:true}]};}},after,cutoff,known:['DOL'],knownSchema:{guide:{field:'anunciantes'},pharmacy:{field:'ciclos',metadata:spec.metadata}},report:{}};
 const next=await cut(opts);assert.equal(next.cities[0].replacements.pharmacy.ciclos[0].sedes[0].telefono,'3333');
 assert(calls.filter(c=>c[1]==='city-book-read').every(c=>c[2].to===to&&!c[2].current));
 assert.equal(calls.filter(c=>c[0]===sourceKey&&c[1]==='city-book-read').length,1);
 changed=false;calls.length=0;assert.deepEqual((await cut(opts)).cities,[]);assert.equal(calls.filter(c=>c[1]==='city-book-read').length,0);
 const previous={...opts,knownSchema:{guide:{field:'anunciantes'},pharmacy:{field:'ciclos',metadata:spec.metadata.filter(k=>k!=='sede_contact_revision')}}};
 const migrated=await cut(previous);assert.equal(migrated.cities[0].replacements.pharmacy.ciclos[0].sedes[0].direccion,'Calle nueva');assert.equal(migrated.cities[0].replacements.pharmacy.sede_contact_revision,234);
});
test('el lector público confirmado usa el ciclo autorizado, sólo veta IDs y no llama al preparador de corte',async()=>{
 let authorityReads=0;
 const forbidden=name=>()=>{throw Error(name+': no reproyectar ni leer dependencias para Farmacias')};
 const read=new Function('cityDistributionModule232','hasCityBookActor','PUBLIC_FEATURES191','httpError','projectionRows228','retainAuthorizedRows232','hasPublicRestriction232','cityBookActor','json',
  'confirmedVetoDeps235','adsVetoRows235','publicRowIdentity232','projectCityBookRows','PUBLIC_KEY',
 block('/** @type {WeakMap<object,(name:string)=>Promise<GLDVetoRow235[]>>} */', '/**\n * @param {GLDRequestEnvironment231} env\n * @param {string} city')+'\n'+
 block('async function routeCityDistribution232(','/** @param {GLDPrivateRoute231} ctx */\nasync function routeAdult')+';return routeCityDistribution232;')(
 ()=> 'pharmacy',()=>true,{pharmacy:{...spec,prepareCut:()=>{throw Error('no preparar al leer')}}},m=>Error(m),(p,k)=>p[k],
 (published,live)=>published.filter(row=>live.some(x=>x.ciclo_id===row.ciclo_id)),()=>false,
 async(_env,key,op,args)=>{authorityReads++;assert.equal(key,'farmacias:city:v2:DOL');assert.equal(op,'city-book-veto-read235');assert(Number.isSafeInteger(args.at));return {ready:true,rows:[{ciclo_id:'C1'}]};},
 (body,status,headers)=>Response.json(body,{status,headers}),
 forbidden('confirmedVetoDeps235'),forbidden('adsVetoRows235'),forbidden('publicRowIdentity232'),forbidden('projectCityBookRows'),'territorio:public:v1');
 const url=new URL('https://worker.invalid/farmacias?action=ciclo&ciudad_id=DOL'),cache={get:async()=>{throw Error('lectura operativa pública')},put:()=>{throw Error('escritura pública')}};
 const res=await read({path:'/farmacias',url,request:new Request(url),env:{GLD_PUBLIC_CACHE:{}},report:{},cache},undefined,async()=>({checkpoint:{cutoff:123},revision:1,book:{modules:{pharmacy:OLD}}}));
 assert.equal(res.status,200);
 const result=await res.json();
 assert.deepEqual(result.ciclos.map(x=>x.ciclo_id),['C1']);assert.equal(result.ciclos[0].sedes[0].telefono,'1111');assert.equal(authorityReads,1);
});
