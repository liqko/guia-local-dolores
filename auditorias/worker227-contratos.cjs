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
