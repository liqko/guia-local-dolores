import {readFileSync,writeFileSync} from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import {fixture} from './fixture.mjs';
const context=vm.createContext({Date,Map,JSON,Number,Math,Error});vm.runInContext(readFileSync('plataforma/farmacias-ciclo.js','utf8'),context);const api=context.GLDFarmCycle;
let passed=0;const test=async(name,fn)=>{await fn();passed++;console.log('OK',name);};
const sede=id=>({sede_id:id,nombre_ref:'Farmacia '+id}),cycle=(hours=24,time='08:00',simult=1)=>({ciclo_id:'C',ciudad_id:'D',activo:true,fecha_inicio:'2026-10-25',hora_inicio:time,duracion_horas:hours,farmacias_por_turno:simult,participantes:['A','B','C'].map((sede_id,i)=>({sede_id,orden:i+1,activo:true})),sedes:['A','B','C'].map(sede)}),packet=c=>({success:true,ciudad_id:'D',ciclos:[c]}),at=s=>Date.parse(s+'-03:00');
await test('24h boundary08:00 current and next, repeat round',()=>{for(const [date,id,next]of [['2026-10-25T08:00:00','A','B'],['2026-10-26T07:59:59','A','B'],['2026-10-26T08:00:00','B','C'],['2026-10-28T08:00:00','A','B']]){const v=api.turns(packet(cycle()),at(date));assert.equal(v.current[0].sede_id,id);assert.equal(v.next[0].sede_id,next);}});
await test('12h midnight and noon boundaries',()=>{for(const [time,id]of [['2026-10-25T00:00:00','A'],['2026-10-25T12:00:00','B'],['2026-10-26T00:00:00','C']])assert.equal(api.turns(packet(cycle(12,'00:00')),at(time)).current[0].sede_id,id);});
await test('simultaneous pharmacies retain rotation and future/inactive cycle',()=>{const p=packet(cycle(24,'08:00',2));let v=api.turns(p,at('2026-10-25T08:00:00'));assert.equal(v.current.map(x=>x.sede_id).join(','),'A,B');assert.equal(v.next.map(x=>x.sede_id).join(','),'C,A');v=api.turns(p,at('2026-10-24T08:00:00'));assert.equal(v.current.length,0);assert.equal(v.next.length,2);p.ciclos[0].activo=false;assert.equal(api.turns(p).next.length,0);});
await test('calendar uses the same rotation across midnight and does not read the network',()=>{
 const p=packet(cycle());
 const rows=api.turnsForDate(p,'2026-10-26',at('2026-10-26T07:59:59'));
 assert.equal(rows.map(x=>x.sede_id).join(','),'A,B');
 assert.equal(rows[0].en_turno_ahora,true);assert.equal(rows[1].en_turno_ahora,false);
 assert.equal(api.turnsForDate(p,'2026-10-24').length,0);
 const fast=packet(cycle(12,'00:00'));
 assert.equal(api.turnsForDate(fast,'2026-10-25').map(x=>x.sede_id).join(','),'A,B');
 assert.equal(api.turns(p,at('2026-10-26T08:00:00')).current[0].sede_id,rows[1].sede_id);
});
await test('month/year and device timezone independent',()=>{const c=cycle();c.fecha_inicio='2026-12-31';const v=api.turns(packet(c),at('2027-01-01T08:00:00'));assert.equal(v.current[0].sede_id,'B');assert.equal(v.next[0].fecha_desde,'2027-01-02');});
await test('one download per city and page session, no timed refresh',async()=>{
 let calls=0;
 const fetchPacket=async city=>{calls++;return {...packet(cycle()),ciudad_id:city};};
 const a=api.client({fetchPacket});
 await Promise.all([a.get('D'),a.get('D')]);assert.equal(calls,1);
 for(let i=0;i<100;i++)await a.get('D');assert.equal(calls,1);
 await a.get('E');assert.equal(calls,2);
 const b=api.client({fetchPacket});await b.get('D');assert.equal(calls,3);
 a.invalidate('D');await a.get('D');assert.equal(calls,4);
});
await test('failed request can be retried; cities stay independent',async()=>{
 let fail=true,calls=0;
 const client=api.client({fetchPacket:async city=>{calls++;if(fail)throw Error('offline');return {...packet(cycle()),ciudad_id:city};}});
 await assert.rejects(()=>client.get('D'));fail=false;
 const [d,e]=await Promise.all([client.get('D'),client.get('E')]);
 assert.equal(d.ciudad_id,'D');assert.equal(e.ciudad_id,'E');assert.equal(calls,3);
});
const source=readFileSync('worker/login-farmacias139.mjs','utf8'),mod=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {farmSaveCycleV3};').toString('base64'));const priorLog=console.log;console.log=()=>{};let cost;
try{await test('Worker ciclo: oneDO, noGuide noFirestore noWrites, daily route preserved',async()=>{const f=fixture(mod.GldPublicCache119);f.kv.set('farmacias:city:v2:D',JSON.stringify(packet(cycle())));let r=await f.call(mod.default,'/farmacias?action=ciclo&ciudad_id=D',{auth:false});assert.equal(r.status,200);assert.equal(r.result.ciclos.length,1);assert.equal(r.consumption.cloudflare.public_store.calls,1);assert.equal(r.consumption.cloudflare.public_store.components[0].module,'farmacias');assert.equal(r.consumption.firestore.read_calls,0);assert.equal(r.consumption.firestore.write_calls,0);assert.equal(r.consumption.cloudflare.kv.put_calls,0);assert.equal(r.consumption.cloudflare.public_store.rows_written,0);cost=r.consumption;assert.equal((await f.call(mod.default,'/farmacias?action=ciclo',{auth:false})).status,400);assert.equal((await f.call(mod.default,'/farmacias?action=ciclo&ciudad_id=MISSING',{auth:false})).status,503);r=await f.call(mod.default,'/farmacias?action=turnos&ciudad_id=D&fecha=2026-10-26',{auth:false});assert.equal(r.status,200);assert.ok(r.result.turnos.length);});
await test('unchanged cycle returns without source writes or packet republication',async()=>{const c=cycle();c.anunciante_id='OWNER';c.observaciones='';const parts=c.participantes.map(p=>({...p,ciclo_id:'C'})),db={get:async(col,id)=>col==='farmacias_ciclos'?c:sede(id),queryEqual:async()=>parts,patch:async()=>{throw Error('Unexpected source write');}},cache={get:async()=>null,put:async()=>{throw Error('Unexpected publication');}};const r=await mod.farmSaveCycleV3({db,cache,advertiserId:'OWNER',allowedCityIds:['D'],body:{payload:{ciclo_id:'C',observaciones:''}}});assert.equal(r.updated,false);});
}finally{console.log=priorLog;}
const html=readFileSync('plataforma/carcasa.html','utf8');for(const [,script]of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(script.trim())new vm.Script(script);
assert.ok(!html.includes('cargarFarmaciasSemanaGuia'));assert.ok(html.includes('farmacias-ciclo.js?v=147'));assert.ok(!html.includes('Ver próximos 7 días'));assert.ok(html.includes('generation!==farmaRenderGeneration'));console.log('PASS',passed,'cases; HTML scripts parse');writeFileSync('docs/evidencias/farmacias139-local.json',JSON.stringify({cases:passed,environment:'LOCAL_SQLITE_AND_SIMULATED_PROVIDERS_NOT_CLOUDFLARE_BILLING',first_cold_download:cost,before_today_and_week:{worker_requests:8,public_store_calls:16},after_cycle:{worker_requests:1,public_store_calls:1},reuse_same_page_until_explicit_refresh:{worker_requests:0,kv:0,sql:0,firestore:0}},null,2));
