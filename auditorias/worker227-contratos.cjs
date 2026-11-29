'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=fs.readFileSync(process.argv[2],'utf8'),candidate=fs.readFileSync(process.argv[3],'utf8');
function extract(src,name){const re=new RegExp('^(?:async )?function '+name+'\\(', 'm');const m=re.exec(src);assert.ok(m,name);const end=src.indexOf('\n}',m.index);assert.ok(end>m.index);return src.slice(m.index,end+2);}
function build(src,name,deps){return new Function(...Object.keys(deps),extract(src,name)+';return '+name)(...Object.values(deps));}
const auth={ok:true,rol:'SUPERADMIN_PRINCIPAL',sid:'S'},json=(body,status=200)=>Response.json(body,{status}),httpError=(message,status)=>Object.assign(Error(message),{status});
const paths=[
 ['routeSupportV73','/support/requests'],['routeSupportV73','/superadmin/support/resolve'],
 ['roleRoutes155','/superadmin/roles'],['roleRoutes155','/superadmin/access'],
 ['routeAdult','/adult/access'],['routeAdult','/superadmin/adult-review'],
 ['routeSubscriberTerritoryV84','/suscriptores/territory'],
 ['routeAdminPublicityV101','/superadmin/publicidad'],['routeAdminPromosV91','/superadmin/promos'],
 ['routePublicationsV77','/superadmin/publications/blocked'],['routePublicationsV77','/superadmin/publications/recent'],
 ['routeAdvertiserAccess155','/superadmin/advertisers/A/responsables'],
 ['routeAdvertiserTermsV80','/superadmin/advertiser-terms'],['routeAdvertiserTermsV80','/advertiser/terms']
];
async function invoke(src,name,path,raw,extra={},access=auth){
 let writes=0,reads=0;const stop=async()=>{writes++;throw Error('unexpected write')},read=async()=>{reads++;throw Error('unexpected query')};
 const url=new URL('https://local.test'+path),ctx={path,request:new Request(url,{method:'POST',body:raw}),url,env:{},db:{get:read,getVersioned:read,queryEqual:read,patch:stop,commitPatches:stop,cachedSubscriberProjection:async()=>({activo:true,fecha_nacimiento:'1990-01-01'})},cache:{get:read,put:stop}};
 const deps={json,httpError,verifyAdmin:async()=>access,requireAdmin:async()=>access.ok?access:null,verifySubscriberSession:async()=>access,isTopAdmin:()=>access.rol==='SUPERADMIN_PRINCIPAL',isTopAdmin2:()=>access.rol==='SUPERADMIN_PRINCIPAL',canModerate2:()=>true,ROLE_SET155:['MODERADOR','VENDEDOR','ADMINISTRADOR'],roleCanAssign155:()=>true,rolePolicy155:async()=>({roles:{MODERADOR:['Eventos.aprobar']}}),ROLE_SUPPORTED155:new Set(['Eventos.aprobar']),roleClaim155:()=> 'MODERADOR',ownerTeamRoute159:async()=>null,currentTermsV81:async()=>({version:'V',hash:'H'}),text:x=>String(x??'').trim(),truthy4:v=>v===true||v===1||String(v).toLowerCase()==='true',reviewReference102:()=>null,...extra};
 try{return {status:(await build(src,name,deps)(ctx)).status,writes,reads};}catch(e){return {status:e?.status||500,writes,reads};}
}
for(const [name,path] of paths)test('Contrato JSON '+path,async()=>{
 assert.equal((await invoke(base,name,path,'null')).status,500);
 for(const raw of ['null','[]','17','"cadena"','{'])assert.deepEqual(await invoke(candidate,name,path,raw),{status:400,writes:0,reads:0});
 if(path!=='/support/requests')assert.equal((await invoke(candidate,name,path,'null',{}, {ok:false})).status,401);
});
test('Moderación: decisiones inválidas rechazadas antes de llegar al escritor',async()=>{
 const a={ok:true,rol:'ADMIN_LOCAL',perfil:'MODERADOR',permisos:{acciones:['Eventos.aprobar']}};
 for(const path of ['/superadmin/moderation/resolve','/superadmin/publications/blocked']){
  for(const raw of ['null','[]','{'])assert.equal((await invoke(candidate,'roleGate155',path,raw,{},a)).status,400);
 }
 assert.equal((await invoke(candidate,'roleGate155','/superadmin/moderation/resolve',JSON.stringify({tipo:'EVENTO',decision:'INEXISTENTE'}),{},a)).status,400);
 assert.equal((await invoke(candidate,'roleGate155','/superadmin/moderation/resolve',JSON.stringify({tipo:'EVENTO',decision:'RECHAZAR'}),{},a)).status,403);
});
test('Soporte: una recuperación de contraseña no puede iniciar revisión de publicación',async()=>{
 const raw=JSON.stringify({tipo:'RECUPERACION',mail:'a@example.test',detalle:'Necesito asistencia',request_key:'12345678-1234-1234-1234-123456789012'});
 const deps={reviewReference102:()=>({tipo:'EVENTO',id:'E'}),validateReview102:async()=>{throw Error('unexpected review')}};
 assert.equal((await invoke(base,'routeSupportV73','/support/requests',raw,deps)).status,500);
 assert.deepEqual(await invoke(candidate,'routeSupportV73','/support/requests',raw,deps),{status:401,writes:0,reads:0});
});
test('Revisión de publicaciones: no aceptar propiedades heredadas como tipo',()=>{
 const deps={REVIEW102:{EVENTO:'eventos'}};
 const old=build(base,'reviewReference102',deps),next=build(candidate,'reviewReference102',deps);
 for(const tipo of ['constructor','toString','__proto__']){
  const body={revision:{tipo,id:'E'}};assert.ok(old(body));assert.equal(next(body),null);
 }
 assert.deepEqual(next({revision:{tipo:'EVENTO',id:'E'}}),{tipo:'EVENTO',id:'E'});
});
test('Revisión de contenido adulto: tipo no autorizado no consulta documentos',async()=>{
 for(const tipo of ['constructor','toString','__proto__']){
  const raw=JSON.stringify({tipo,id:'E',decision:'APROBAR'});
  assert.deepEqual(await invoke(candidate,'routeAdult','/superadmin/adult-review',raw),{status:400,writes:0,reads:0});
 }
});
test('OAuth: respuesta nula o token no textual no contamina caché',async()=>{
 const run=async(src,body)=>{
  const cache={token:'',expiresAt:0,pending:null};
  const deps={text:x=>String(x??'').trim(),tokenCache:cache,b64url:()=> 'x',pemBuffer:()=>new ArrayBuffer(0),crypto:{subtle:{importKey:async()=>({}),sign:async()=>new ArrayBuffer(0)}},fetch:async()=>Response.json(body)};
  const fn=build(src,'newToken',deps);
  try{return {token:await fn({FIREBASE_PROJECT_ID:'P',FIREBASE_CLIENT_EMAIL:'E',FIREBASE_PRIVATE_KEY:'K'}),cache};}catch(e){return {error:e.message,cache};}
 };
 for(const body of [null,{access_token:123},{access_token:'  '}]){
  const result=await run(candidate,body);assert.equal(result.error,'No se pudo obtener token Google.');assert.equal(result.cache.token,'');
 }
 assert.equal((await run(candidate,{access_token:'ok',expires_in:3600})).token,'ok');
});

test('JSON compartido: ausencia compatible, objeto válido y rechazo de valores inválidos',async()=>{
 const fn=build(candidate,'objectBody227',{httpError});
 const request=raw=>new Request('https://local.test/commerce',{method:'POST',...(raw===undefined?{}:{body:raw})});
 assert.deepEqual(await fn(request(),true),{});
 assert.deepEqual(await fn(request('{"action":"guardar"}'),true),{action:'guardar'});
 for(const raw of ['null','[]','17','"cadena"','{',''])await assert.rejects(fn(request(raw),true),{status:400});
 await assert.rejects(fn(request()),{status:400});
 for(const name of [...candidate.matchAll(/^async function (bodyOf\d*)\(/gm)].map(m=>m[1])){
  const parser=build(candidate,name,{objectBody227:fn});
  assert.deepEqual(await parser(request()),{});
  assert.deepEqual(await parser(request('{"a":1}')),{a:1});
  await assert.rejects(parser(request('null')),{status:400});
 }
});
test('Mapas Firestore: las claves especiales permanecen datos propios',()=>{
 const make=src=>new Function(['fromFs','fieldsFromFs','toFs'].map(n=>extract(src,n)).join('\n')+';return {toFs,fieldsFromFs}')();
 const old=make(base),next=make(candidate),raw=JSON.parse('{"__proto__":{"privilegio":true},"constructor":"x","normal":1}');
 const encoded=next.toFs(raw).mapValue.fields;
 assert.equal(Object.hasOwn(old.toFs(raw).mapValue.fields,'__proto__'),false);
 assert.equal(Object.hasOwn(encoded,'__proto__'),true);
 const decoded=next.fieldsFromFs(encoded);
 assert.deepEqual(decoded,raw);assert.equal(Object.getPrototypeOf(decoded),Object.prototype);assert.equal(decoded.privilegio,undefined);
});
test('Listados: una clave heredada se rechaza antes de consultar caché',async()=>{
 const run=async(src,tipo)=>{
  let reads=0;const url=new URL('https://local.test/superadmin/listados?tipo='+encodeURIComponent(tipo));
  const fn=build(src,'routeDirectories102',{verifyAdmin:async()=>auth,isTopAdmin2:()=>true,DIRECTORY102:{suscriptores:'suscriptores'},json,directoryKey102:x=>x});
  const res=await fn({path:url.pathname,url,request:new Request(url),env:{},cache:{get:async()=>{reads++;return null;}}});
  return {status:res.status,reads};
 };
 for(const tipo of ['constructor','toString','__proto__']){assert.deepEqual(await run(base,tipo),{status:200,reads:1});assert.deepEqual(await run(candidate,tipo),{status:400,reads:0});}
 assert.deepEqual(await run(candidate,'suscriptores'),{status:200,reads:1});
});
test('Firestore: respuesta inválida no equivale a colección vacía',async()=>{
 const make=(src,pages,rows)=>{
  let reads=0;const deps={httpError,PUBLICATION_COLLECTIONS:new Set(),text:String,token:async()=> 'T',request:async()=>pages.shift(),fetch:async()=>rows instanceof Response?rows:Response.json(rows),toFs:x=>({stringValue:x}),docToJs:d=>d?{id:d.name?.split('/').pop()}:null,noteSource119:()=>{reads++;}};
  if(src===candidate){deps.firestoreListDocument227=build(src,'firestoreListDocument227',{httpError});deps.firestoreListPage227=build(src,'firestoreListPage227',{httpError,firestoreListDocument227:deps.firestoreListDocument227});}
  return {db:build(src,'createDb',deps)({FIREBASE_PROJECT_ID:'P'}),reads:()=>reads};
 };
 const doc={name:'projects/P/databases/(default)/documents/c/A',fields:{}};
 assert.deepEqual(await make(base,[null],[]).db.listCollection('c'),[]);
 for(const raw of [null,[],{documents:null},{documents:[null]},{nextPageToken:123}])await assert.rejects(make(candidate,[raw],[]).db.listCollection('c'),{status:503});
 assert.deepEqual(await make(candidate,[{}],[]).db.listCollection('c'),[]);
 assert.deepEqual(await make(candidate,[{documents:[doc],nextPageToken:'P'},{}],[]).db.listCollection('c'),[{id:'A'}]);
 assert.deepEqual(await make(candidate,[{}],[]).db.listPage102('c'),{rows:[],nextPageToken:''});
 assert.deepEqual(await make(base,[],{bad:true}).db.queryEqual('c','f','v'),[]);
 for(const raw of [null,{},[null],[{error:{code:13}}],[{document:null}],new Response('not json')])await assert.rejects(make(candidate,[],raw).db.queryEqual('c','f','v'),{status:503});
 assert.deepEqual(await make(candidate,[],[{readTime:'T'}]).db.queryEqual('c','f','v'),[]);
 const valid=make(candidate,[],[{document:doc},{readTime:'T'}]);assert.deepEqual(await valid.db.queryEqual('c','f','v'),[{id:'A'}]);assert.equal(valid.reads(),1);
});
test('Despacho completo: JSON nulo no provoca 500 ni solicitudes externas',async()=>{
 const {pathToFileURL}=require('node:url'),path=require('node:path');
 const worker=(await import(pathToFileURL(path.resolve(process.argv[3])).href)).default;
 const fetchOriginal=globalThis.fetch;let calls=0;
 globalThis.fetch=async()=>{calls++;throw Error('unexpected external request');};
 const env={GLD_CACHE_KV:{get:async()=>null,put:async()=>{throw Error('unexpected write');},delete:async()=>{throw Error('unexpected delete');}}};
 try{
  for(const p of ['/promos','/events-new','/actividades','/publicidad','/commerce','/suscriptores']){
   const res=await worker.fetch(new Request('https://local.test'+p,{method:'POST',body:'null',headers:{'Content-Type':'application/json'}}),env,{waitUntil(){}});
   assert.equal(res.status,400,p+': '+await res.text());
  }
  assert.equal(calls,0);
 }finally{globalThis.fetch=fetchOriginal;}
});

test('Excepciones: mensajes preservados sin un segundo fallo por null',()=>{
 const fn=build(candidate,'errorMessage227',{});
 for(const [value,expected] of [[null,'Error no identificado.'],[undefined,'Error no identificado.'],[new Error('mensaje'),'mensaje'],[{message:'detalle'},'detalle'],['cadena','cadena']])assert.equal(fn(value),expected);
 const status=build(candidate,'errorStatus227',{}),code=build(candidate,'errorCode227',{});
 assert.equal(status(Object.assign(new Error('conflicto'),{status:409})),409);
 assert.equal(status(null),undefined);assert.equal(status({status:'409'}),undefined);
 assert.equal(code({code:'REINTENTAR'}),'REINTENTAR');assert.equal(code(null),undefined);
});

test('Firestore REST: un 200 inválido no se confunde con ausencia; 404 real y DELETE compatibles',async()=>{
 const get=(src,response)=>build(src,'request',{base:()=> 'https://local.test',token:async()=> 'T',fetch:async()=>response,httpError});
 for(const raw of ['null','[]','17','{',''])assert.equal(await get(base,new Response(raw))({},'c/A',{allow404:true})===null||raw==='[]'||raw==='17',true);
 for(const raw of ['null','[]','17','{',''])await assert.rejects(get(candidate,new Response(raw))({},'c/A',{allow404:true}),{status:503});
 assert.equal(await get(candidate,new Response(null,{status:404}))({},'c/A',{allow404:true}),null);
 assert.equal(await get(candidate,new Response(null,{status:204}))({},'c/A',{method:'DELETE'}),null);
 const doc={name:'projects/P/databases/(default)/documents/c/A',fields:{}};
 assert.deepEqual(await get(candidate,Response.json(doc))({},'c/A'),doc);
});
test('Firestore batchGet: ausencia confirmada, documento válido y respuesta ambigua',async()=>{
 const name='projects/P/databases/(default)/documents/c/A',doc={name,fields:{},updateTime:'T'};
 const run=async(raw,remote=true)=>{
  let notes=0;
  const deps={httpError,PUBLICATION_COLLECTIONS:new Set(),RECOVERABLE119:new Set(['c']),text:String,token:async()=> 'T',base:()=> 'https://local.test',request:async()=>raw,fetch:async()=>Response.json(raw),docToJs:d=>d?{id:d.name?.split('/').pop()}:null,noteSource119:()=>{notes++;}};
  deps.firestoreListDocument227=build(candidate,'firestoreListDocument227',{httpError});
  const db=build(candidate,'createDb',deps)({FIREBASE_PROJECT_ID:'P',...(remote?{GLD_PUBLIC_CACHE:{}}:{})});
  return {result:await db.get('c','A'),notes};
 };
 for(const raw of [null,{},[],[null],[{found:doc,missing:name}],[{found:doc},{missing:name}]])await assert.rejects(run(raw),{status:503});
 assert.deepEqual((await run([{missing:name,readTime:'T'}])).result,null);
 assert.deepEqual((await run([{found:doc}])).result,{id:'A'});
 await assert.rejects(run({},false),{status:503});
 assert.equal((await run(null,false)).result,null);
 assert.deepEqual((await run(doc,false)).result,{id:'A'});
});
test('Administración: JSON incorrecto no consulta ni escribe configuración',async()=>{
 const parser=build(candidate,'objectBody227',{httpError}),messages=build(candidate,'errorMessage227',{});
 for(const [name,path] of [['gldRutaPreciosAdmin162','/superadmin/catalogs/prices'],['gldFuncEndpoint166','/superadmin/catalogs/functions'],['gldCoefAdmin173','/superadmin/sales/coefficients'],['gldCoefAdmin173','/superadmin/sales/quote']]){
  const deps={objectBody227:parser,errorMessage227:messages,canManageCatalogs:()=>true};
  for(const raw of ['null','[]','17','"cadena"','{'])assert.deepEqual(await invoke(candidate,name,path,raw,deps),{status:400,writes:0,reads:0});
 }
});

test('Cerco territorial: confirma cada documento, conserva ausencia explícita y rechaza respuestas parciales o ambiguas',()=>{
 const docToJs=d=>d?d.fields||{}:null;
 const check=build(candidate,'cityFenceRows228',{docToJs});
 const a='projects/P/databases/(default)/documents/ciudades/A',b='projects/P/databases/(default)/documents/ciudades/B',refs=new Map([['A',true],['B',false]]);
 const found=(name,fields={})=>({found:{name,fields}});
 assert.equal(check([a,b],[found(a),found(b)],refs),'ok');
 assert.equal(check([a,b],[found(a),{missing:b}],refs),'ok');
 for(const rows of [null,{},[],[found(a)],[found(a),found(a)],[found(a),null],[found(a),found('other')],[found(a),{found:{name:b},missing:b}]])assert.equal(check([a,b],rows,refs),'invalid');
 assert.equal(check([a,b],[found(a,{eliminada:true}),found(b)],refs),'closed');
 assert.equal(check([a,b],[found(a),found(b,{eliminacion_en_curso:true})],refs),'closed');
 assert.equal(check([a,b],[found(a),found(b,{eliminada:true})],refs),'ok');
});
test('Cerco territorial: respuesta incompleta revierte transacción y no confirma escritura',async()=>{
 const {pathToFileURL}=require('node:url'),path=require('node:path');
 const src=candidate+'\nexport {createDb,tokenCache};\n//# sourceURL=territory-contract-fixture.mjs';
 const w=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
 w.tokenCache.token='fixture';w.tokenCache.expiresAt=Date.now()+60000;
 const saved=globalThis.fetch,trace=[];
 globalThis.fetch=async(input,options)=>{
  const u=String(input),body=options.body?JSON.parse(options.body):{};
  if(u.endsWith(':beginTransaction')){trace.push('begin');return Response.json({transaction:'T'});}
  if(u.endsWith(':batchGet')){trace.push('read');assert.equal(body.transaction,'T');return Response.json([]);}
  if(u.endsWith(':rollback')){trace.push('rollback');assert.equal(body.transaction,'T');return Response.json({});}
  if(u.endsWith(':commit')){trace.push('commit');return Response.json({});}
  throw Error('unexpected request '+u);
 };
 try{
  await assert.rejects(w.createDb({FIREBASE_PROJECT_ID:'fixture'}).commitPatches([{collection:'anunciantes',id:'A',patch:{ciudad_id:'D'},options:{mustNotExist:true}}]),{status:503});
  assert.deepEqual(trace,['begin','read','rollback']);
 }finally{globalThis.fetch=saved;}
});
test('Campos de origen: valores malformados no se silencian como registros válidos',()=>{
 const make=src=>new Function('httpError',['fromFs','fieldsFromFs','toFs'].map(n=>extract(src,n)).join('\n')+';return {fromFs,fieldsFromFs}')(httpError);
 const {fromFs,fieldsFromFs}=make(candidate);
 for(const v of [42,'malformado',[],true])assert.throws(()=>fromFs(v),{status:503});
 for(const v of [42,'malformado',[],true])assert.throws(()=>fieldsFromFs(v),{status:503});
 assert.deepEqual(fieldsFromFs({a:{stringValue:'válido'},b:{integerValue:'7'}}),{a:'válido',b:7});
});
test('Diagnóstico administrativo: cuerpo inválido no inicia lectura',async()=>{
 const parser=build(candidate,'objectBody227',{httpError});
 for(const raw of ['null','[]','17','"cadena"','{'])assert.deepEqual(await invoke(candidate,'routeDiagnosticsV87','/superadmin/diagnostics/session',raw,{objectBody227:parser}),{status:400,writes:0,reads:0});
});
