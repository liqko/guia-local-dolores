'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync(process.argv[2],'utf8');
const loaded=import('data:text/javascript;base64,'+Buffer.from(src+'\nexport {GLD_ACTIONS138,GLD_PUBLICADOR223,httpFailureStatus228,gldReviewAllowed189};\n//# sourceURL=worker-groups-fixture.mjs').toString('base64'));
const fixtureState=()=>({storage:{sql:{exec:()=>[]}}});
test('T5: copia privada responde 503 aunque la excepción no sea Error',async()=>{const w=await loaded;const state=fixtureState(),actor=new w.PrivateDaily195(state,{});for(const e of [null,undefined,'error de origen',new Error('error de origen'),{message:'error de origen'}]){state.storage.sql.exec=()=>{throw e;};const res=await actor.fetch({action:'read',cutoff:0});assert.equal(res.status,503);assert.equal((await res.json()).error,e==null?'Error no identificado.':'error de origen');}});
test('T5: coordinación interna preserva el código y evita excepción secundaria',async()=>{const w=await loaded;const actor=new w.GldPublicCache119(fixtureState(),{});for(const e of [null,undefined,'error de origen',{message:'error de origen',code:'RETRY'}]){actor.hostingCoordinator223={dispatch:async()=>{throw e;}};const res=await actor.fetch(new Request('https://hosting-coordinator.internal/',{method:'POST',body:'{"action":"check"}'}));assert.equal(res.status,503);const result=await res.json();assert.equal(result.error,e==null?'Error no identificado.':'error de origen');assert.equal(result.code,e?.code);}});
test('T5: estados HTTP acotados, sin falsos éxitos',async()=>{const {httpFailureStatus228:fn}=await loaded;for(const status of [400,401,403,409,429,500,503,599])assert.equal(fn({status}),status);for(const v of [null,undefined,'error',{status:200},{status:0},{status:NaN},{status:999},{status:503.5},{status:'403'}])assert.equal(fn(v),503);});
test('T5: rechazo inequívoco de Hosting frente a respuesta ambigua',async()=>{const {GLD_PUBLICADOR223:g}=await loaded;const w=g.createWebPublisher();const expected='sites/anunciantes-guialocal/versions/old',version='sites/anunciantes-guialocal/versions/new';for(const status of [400,403,409,500,503,null]){let calls=0;const read=async()=>{calls++;if(calls===1)return Response.json({releases:[{version:{name:expected}}]});if(status===null)throw null;return new Response('{}',{status});};try{await w.releaseHostingVersion({expected,version,token:'fixture',read});assert.fail('debe fallar');}catch(e){if(status===null)assert.equal(e,null);else{assert.equal(e.status,status);assert.equal(e.releaseRejected,status<500?true:undefined);}}assert.equal(calls,2);}});
test('T2: recuperación con clave ausente no escribe la copia ni confirma la operación',async()=>{const {GLD_ACTIONS138:g}=await loaded;const actor=new g.Coordinator(fixtureState(),{},{keys:()=>({public:'catalog:public'})});actor.snapshot={pending:{phase:'publish',ready:{keys:['missing']},index:0},packets:{public:{}}};let reads=0,writes=0;const cache={get:async()=>{reads++;},put:async()=>{writes++;}};await assert.rejects(actor.resume({cache},true),/Unexpected publication slot/);assert.equal(reads,0);assert.equal(writes,0);assert.ok(actor.snapshot.pending);});

test('T2: moderador no obtiene permiso por propiedades heredadas del catálogo de revisiones',async()=>{const {gldReviewAllowed189:allow}=await loaded;const auth={rol:'ADMIN_LOCAL',perfil:'MODERADOR',permisos:{acciones:['Promociones.aprobar']}};for(const key of ['constructor','__proto__','toString','valueOf','INEXISTENTE'])assert.equal(allow(auth,key,'APROBAR'),false);});

test('T3: excepciones Free consultan la configuración publicada, conservan el estado y no escriben sin autorización',async()=>{
 const {readFileSync}=require('node:fs'), src=readFileSync(process.argv[2],'utf8');
 const extract=name=>{const start=src.search(new RegExp('^(?:async )?function '+name+'\\(','m'));assert.ok(start>=0);return src.slice(start,src.indexOf('\n}',start)+2);};
 const auth={ok:true,rol:'SUPERADMIN_PRINCIPAL',sid:'S'},json=(body,status=200)=>Response.json(body,{status}),httpError=(message,status)=>Object.assign(Error(message),{status});
 const admin={funcionalidades_config:{EVENTOS_FREE:{sin_limites:true}}};let rule=true,missing=false,configReads=0,writes=0;
 const deps={verifyAdmin:async()=>auth,json,httpError,ADMIN_ADVERTISERS_KEY:'index',gldFuncPacket166:async(_c,_d,fallback)=>{assert.equal(fallback,false);configReads++;return {reglas:missing?{}:{EVENTOS_FREE:{admite_excepciones:rule}}};},gldFuncRules166:(p,id)=>p.reglas[id],freeEventAssignedQuota114:()=>0,gldValorParticular168:()=>0,gldCupoMayor202:()=>0,patchGuideAdminFieldsV2:async()=>{}};
 const fn=new Function(...Object.keys(deps),extract('freeEventPolicyV95')+'\n'+extract('routeModeratorsV72')+'\nreturn routeModeratorsV72')(...Object.values(deps));
 const db={get:async()=>admin,getVersioned:async()=>({doc:admin,updateTime:'T'}),patch:async(c,id,patch,opts)=>{assert.equal(c,'anunciantes_administracion');assert.equal(id,'A');assert.equal(opts.updateTime,'T');writes++;Object.assign(admin,patch);}};
 const cache={get:async key=>{assert.equal(key,'index');return {results:[{id:'A',ciudad_ids:['D']}]};}};
 const run=async(method,body)=>{const url=new URL('https://local.test/superadmin/free-event-exceptions?anunciante_id=A');return fn({path:url.pathname,url,request:new Request(url,{method,...(body===undefined?{}:{body:JSON.stringify(body)})}),env:{},db,cache});};
 let res=await run('GET');assert.equal(res.status,200);assert.equal((await res.json()).sin_limites,true);assert.equal(writes,0);
 res=await run('POST',{sin_limites:false});assert.equal(res.status,200);assert.equal((await res.json()).updated,true);assert.equal(writes,1);
 res=await run('POST',{sin_limites:false});assert.equal((await res.json()).updated,false);assert.equal(writes,1);
 rule=false;res=await run('POST',{sin_limites:true});assert.equal(res.status,403);assert.equal(writes,1);
 missing=true;await assert.rejects(run('GET'),{status:503});assert.equal(writes,1);
 assert.equal(configReads,5);
});
test('T2: métricas KV cuentan claves especiales como datos y no interceptan miembros heredados',async()=>{
 const src=fs.readFileSync(process.argv[2],'utf8'),start=src.indexOf('function observeKv117(');assert.ok(start>=0);
 const fn=new Function(src.slice(start,src.indexOf('\n}',start)+2)+';return observeKv117')();
 const trace=[],report={},raw={get:async k=>{trace.push(['get',k]);return 'ok';},put:async k=>{trace.push(['put',k]);}};
 const env=fn({GLD_CACHE_KV:raw},report);assert.equal(typeof env.GLD_CACHE_KV.toString(),'string');
 await env.GLD_CACHE_KV.get('guide:city:v1:D');await env.GLD_CACHE_KV.put('__proto__','x');await env.GLD_CACHE_KV.put('constructor','x');
 assert.equal(report.kv.get_calls,1);assert.equal(report.kv.put_calls,2);assert.equal(report.kv.write_groups.__proto__,1);assert.equal(report.kv.write_groups.constructor,1);assert.equal(trace.length,3);
});
test('T3: fallback publicitario delega al motor mensual, sin contador histórico',async()=>{
 const src=fs.readFileSync(process.argv[2],'utf8'),start=src.indexOf('async function publicityActiveChangeV3(');assert.ok(start>=0);
 let received;const fn=new Function('publicityActiveMonthlyV101',src.slice(start,src.indexOf('\n}',start)+2)+';return publicityActiveChangeV3')(async input=>{received=input;return {success:true};});
 const db={},cache={},ids=['P'];assert.deepEqual(await fn({db,cache,advertiserId:'A',ids}),{success:true});assert.deepEqual(received,{db,cache,advertiserId:'A',ids});
});

test('T2: las listas de roles no interpretan claves heredadas como colecciones',async()=>{
 const src=fs.readFileSync(process.argv[2],'utf8'),start=src.indexOf('async function rolesRead192(');assert.ok(start>=0);
 const fn=new Function('roleActor192',src.slice(start,src.indexOf('\n}',start)+2)+';return rolesRead192')(async()=>({moderators:[{id:'M'}],commerce:[],subscribers:{}}));
 let reads=0;const base={get:async(c,id)=>{reads++;return {c,id};},listCollection:async c=>{reads++;return [c];},queryEqual:async(c,f,v)=>{reads++;return [{c,f,v}];}};
 const db=await fn({env:{},db:base});assert.deepEqual(await db.get('superadmins','M'),{id:'M'});assert.equal(reads,0);
 assert.deepEqual(await db.get('constructor','M'),{c:'constructor',id:'M'});assert.deepEqual(await db.listCollection('__proto__'),['__proto__']);assert.deepEqual(await db.queryEqual('toString','id','M'),[{c:'toString',f:'id',v:'M'}]);assert.equal(reads,3);
});

test('T2: catálogo de precios distingue importe cero, ausencia y catálogo adicional propio',async()=>{
 const src=fs.readFileSync(process.argv[2],'utf8'),a=src.indexOf('function gldPreciosNormalizar162('),b=src.indexOf('function gldPreciosPublicos162(');assert.ok(a>=0&&b>=0);
 const fn=new Function('GLD_PRECIOS_FUNC162',src.slice(a,src.indexOf('\n}',a)+2)+'\n'+src.slice(b,src.indexOf('\n}',b)+2)+';return {gldPreciosNormalizar162,gldPreciosPublicos162}')(['eventos_free','publicidad']);
 const input={niveles:{'1':{importe:0,publico:true},'2':{importe:null,publico:false}},funcionalidades:{eventos_free:{importe:0,publico:true}}};
 const catalog=fn.gldPreciosNormalizar162(input);assert.equal(catalog.niveles['1'].importe,0);assert.equal(catalog.niveles['2'].importe,null);assert.equal(catalog.niveles['3'].importe,null);
 assert.deepEqual(fn.gldPreciosPublicos162({precios:input}),{niveles:{'1':0},funcionalidades:{eventos_free:0}});
 assert.throws(()=>fn.gldPreciosNormalizar162({niveles:{'1':{importe:'0',publico:true}}}),/importes/);
 assert.throws(()=>fn.gldPreciosNormalizar162({niveles:{'1':{importe:null,publico:true}}}),/sin definir/);
});


test('T2/T3: observador conserva métodos, receptor, resultados y fallos',async()=>{
 const start=src.indexOf('function observeDbV41(');const observe=new Function('httpError',src.slice(start,src.indexOf('\n}',start)+2)+';return observeDbV41')((m,status)=>Object.assign(Error(m),{status}));
 const trace=[],db={get:async function(c,id){assert.equal(this,db);trace.push([c,id]);return {id};},getVersioned:async function(c,id){assert.equal(this,db);return {doc:{id},updateTime:'T'};},queryEqual:async function(){throw Error('db failure');},commitPatches:async function(entries){assert.equal(this,db);return entries.map(e=>e.id);}};const report={operations:{}},wrapped=observe(db,report);
 assert.deepEqual(await wrapped.get('A','1'),{id:'1'});assert.deepEqual(await wrapped.getVersioned('A','1'),{doc:{id:'1'},updateTime:'T'});await assert.rejects(wrapped.queryEqual('A','id','1'),/db failure/);assert.deepEqual(await wrapped.commitPatches([{collection:'A',id:'1'}]),['1']);assert.equal(report.operations['get:A'].calls,2);assert.equal(report.operations['get:A'].documents_returned,2);assert.equal(report.operations['queryEqual:A:id'].failures,1);assert.equal(report.operations['patch:A'].calls,1);assert.equal(trace.length,1);
});


test('T2/T3: configuración comercial inválida no alcanza reglas ni escribe documentos',async()=>{
 const start=src.indexOf('async function updateAdvertiserCommercialV2(');assert.ok(start>=0);const fn=new Function('isTopAdmin','text72','httpError','commercialRevisionInternal','gldFuncPacket166',src.slice(start,src.indexOf('\n}',start)+2)+';return updateAdvertiserCommercialV2')(()=>true,v=>String(v??''),(m,status)=>Object.assign(Error(m),{status}),async()=> 'a'.repeat(64),async()=>{throw Error('no debe leer reglas')});
 let writes=0;const db={getVersioned:async()=>({doc:{},updateTime:'T'}),patch:async()=>{writes++;}};
 for(const cfg of [JSON.parse('{"__proto__":{"cantidad":1}}'),{constructor:{}},{PUBLICIDAD:[]},{TURNOS_FARMA:{ciudades:'D'}},{EFEMERIDES_LOCAL:{ciudades:[3]}}])await assert.rejects(fn({db,cache:{},auth:{sid:'S'},advertiserId:'A',payload:{revision_comercial:'a'.repeat(64),funcionalidades_config:cfg}}),{status:400});assert.equal(writes,0);
});
