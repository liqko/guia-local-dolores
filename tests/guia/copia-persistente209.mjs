import {measureNotice} from './medir-avisos.mjs';
import assert from 'node:assert/strict';
import {generateKeyPairSync,createHash,createHmac} from 'node:crypto';
import worker,{GldPublicCache119} from './worker-instrumentado.mjs';
const hasConfirmedDistribution=true; // Contrato vigente, independiente del número de versión.
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sqliteNamespace,prepareAdvertiserFixture267,stamp267} from './sqlite-namespace.mjs';
const rows=new Map(),values=new Map(),calls=[],allOperations=[];let revision=0,loseCascade=false;
const nativePush=calls.push.bind(calls);calls.push=(...entries)=>{allOperations.push(...entries);return nativePush(...entries);};
const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const env={SERVER_SECRET:'test-only',FIREBASE_PROJECT_ID:'test',FIREBASE_CLIENT_EMAIL:'test@test.invalid',FIREBASE_PRIVATE_KEY:privateKey.export({type:'pkcs8',format:'pem'}),GLD_CACHE_KV:{async get(k){return values.get(k)??null},async put(k,v){values.set(k,v)},async delete(k){values.delete(k)},async list({prefix}){return {keys:[...values.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true}}}};
function seed(c,id,data){rows.set(c+'/'+id,{id,...data});}
function encode(v){if(v===null)return {nullValue:null};if(Array.isArray(v))return {arrayValue:{values:v.map(encode)}};if(typeof v==='object')return {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,v])=>[k,encode(v)]))}};if(typeof v==='boolean')return {booleanValue:v};if(typeof v==='number')return {integerValue:String(v)};return {stringValue:String(v)};}
function decode(v){if('mapValue'in v)return Object.fromEntries(Object.entries(v.mapValue.fields).map(([k,v])=>[k,decode(v)]));if('arrayValue'in v)return v.arrayValue.values.map(decode);if('nullValue'in v)return null;return v.stringValue??v.booleanValue??Number(v.integerValue);}
function doc(c,id,data){return {updateTime:data._version||'2026-10-12T12:00:00.000000Z',name:'projects/test/databases/(default)/documents/'+c+'/'+id,fields:Object.fromEntries(Object.entries(data).filter(([k])=>k!=='id').map(([k,v])=>[k,encode(v)]))};}
seed('suscriptores','S',{mail:'persona@test.invalid',clave:'test-password',activo:true,email_verificado:true,tipo_usuario:'RESIDENTE',ciudad_origen_otro:'Córdoba'});
seed('suscriptor_anunciante','R',{suscriptor_id:'S',anunciante_id:'A',anunciante_nombre:'Comercio',rol:'PROPIETARIO',permisos:'TURNOS_FARMA,PROMOS,EVENTOS,EVENTOS_FREE,ACTIVIDADES,EFEMERIDES',activo:true});
seed('anunciantes_administracion','A',{funcionalidades:'PUBLICIDAD,FARMACIAS',turnos_farma:'*',funcionalidades_config:{PUBLICIDAD:{activas_max:3,guardadas_max:6,cambios_activos_por_dia_max:5}}});
seed('publicidades','P',{anunciante_id:'A',publicidad_id:'P',titulo:'Anuncio',estado:'INACTIVA',aprobado:true,formato:'IMAGEN'});
seed('publicidad_media','M',{publicidad_id:'P',media_id:'M',url:'imagen.jpg',tipo_media:'IMAGEN',activo:true,orden:1});
seed('publicidad_segmentacion','G',{publicidad_id:'P',segmentacion_id:'G',ciudad_id:'D',ubicacion_id:'U',categoria_id:'CAT',activo:true});
seed('anunciantes_sedes','SED',{anunciante_id:'A',ciudad_id:'D',sede_id:'SED'});
seed('farmacias_ciclos','C',{anunciante_id:'A',ciclo_id:'C',nombre:'Ciclo',ciudad_id:'D',fecha_inicio:'2026-10-07',hora_inicio:'08:00',duracion_horas:24,farmacias_por_turno:1,activo:true});
seed('farmacias_ciclo_sedes','F',{ciclo_id:'C',sede_id:'SED'});
const territoryFixture={version:1,paises:[{pais_id:'AR',nombre:'Argentina',activo:true}],provincias:[{provincia_id:'BA',pais_id:'AR',nombre:'Buenos Aires',activo:true}],ciudades:[{ciudad_id:'D',pais_id:'AR',provincia_id:'BA',ciudad_visible:'DOLORES',activo:true}]};
for(const scope of ['admin','public'])values.set('territorio:'+scope+':v1',JSON.stringify(territoryFixture));
values.set('catalogs:publicidad:v1',JSON.stringify({categorias:[{categoria_id:'CAT'}],ubicaciones:[{ubicacion_id:'U',modulo:'GUIA'}]}));
values.set('farmacias:city:v2:D',JSON.stringify({version:2,ciudad_id:'D',ciclos:[{...rows.get('farmacias_ciclos/C'),participantes:[rows.get('farmacias_ciclo_sedes/F')],sedes:[rows.get('anunciantes_sedes/SED')]}]}));
values.set('publicity:city:v2:D',JSON.stringify({publicidades:[{...rows.get('publicidades/P'),estado:'ACTIVA',media:[rows.get('publicidad_media/M')],segmentacion:[rows.get('publicidad_segmentacion/G')]}]}));
values.set('guide:city:v1:D',JSON.stringify({anunciantes:[{id:'A',nombre:'Farmacia Test',ciudad_id:'D',sedes:[{sede_id:'SED',ciudad_id:'D',estado:'ACTIVA'}]}]}));
values.set('admin:catalogs:v2',JSON.stringify({moderacion_18:[]}));
const original=globalThis.fetch;
globalThis.fetch=async(url,options={})=>{
 const u=new URL(String(url));if(u.host==='oauth2.googleapis.com')return Response.json({access_token:'test',expires_in:3600});assert.equal(u.host,'firestore.googleapis.com');
 const body=options.body?JSON.parse(options.body):null;
 if(u.pathname.endsWith(':batchGet')){return Response.json(body.documents.map(name=>{const path=name.split('/documents/')[1],[c,id]=path.split('/'),row=rows.get(path);calls.push({op:'GET',c,id});const readTime='2026-10-12T12:00:00.'+String(++revision).padStart(6,'0')+'Z';return row?{found:doc(c,id,row),readTime}:{missing:name,readTime};}));}
 if(u.pathname.endsWith(':commit')){
  for(const w of body.writes){const name=w.delete||w.update.name;const path=name.split('/documents/')[1];const current=rows.get(path);const pre=w.currentDocument;
   if(pre?.exists===false&&current||pre?.exists===true&&!current||pre?.updateTime&&stamp267(pre.updateTime)!==(current?._version||'2026-10-12T12:00:00.000000Z'))return Response.json({error:{status:'FAILED_PRECONDITION'}},{status:409});
  }
  for(const w of body.writes){const name=w.delete||w.update.name;const path=name.split('/documents/')[1];const [c,id]=path.split('/');calls.push({op:w.delete?'DELETE':'PATCH',c,id});if(w.delete){revision++;rows.delete(path);continue;}const patch=Object.fromEntries(Object.entries(w.update.fields).map(([k,v])=>[k,decode(v)]));seed(c,id,{...rows.get(path),...patch,_version:'2026-10-12T12:00:00.'+String(++revision).padStart(6,'0')+'Z'});}
  if(loseCascade){loseCascade=false;throw Error('Respuesta perdida después del commit de baja');}
  return Response.json({commitTime:'2026-10-12T12:00:00.'+String(revision).padStart(6,'0')+'Z',writeResults:body.writes.map(w=>w.delete?{}:{updateTime:rows.get(w.update.name.split('/documents/')[1])._version})});
 }
 if(u.pathname.endsWith(':runQuery')){const q=body.structuredQuery,c=q.from[0].collectionId;const f=q.where.fieldFilter;calls.push({op:'query',c});return Response.json([...rows.entries()].filter(([key,row])=>key.startsWith(c+'/')&&(f.op==='ARRAY_CONTAINS'?Array.isArray(row[f.field.fieldPath])&&row[f.field.fieldPath].includes(decode(f.value)):row[f.field.fieldPath]===decode(f.value))).slice(0,q.limit).map(([key,row])=>({document:doc(c,key.split('/')[1],row)})));}
 const path=u.pathname.split('/documents/')[1], [c,id]=path.split('/').map(decodeURIComponent);const method=options.method||'GET';calls.push({op:method,c,id});
 if(method==='GET'&&!id)return Response.json({documents:[...rows.entries()].filter(([key])=>key.startsWith(c+'/')).map(([key,row])=>doc(c,key.split('/')[1],row))});
 if(method==='PATCH'){if(u.searchParams.has('currentDocument.updateTime')&&stamp267(u.searchParams.get('currentDocument.updateTime'))!==(rows.get(c+'/'+id)._version||'2026-10-12T12:00:00.000000Z'))return Response.json({error:{status:'FAILED_PRECONDITION'}},{status:409});if(u.searchParams.get('currentDocument.exists')==='false'&&rows.has(c+'/'+id))return Response.json({error:{status:'ALREADY_EXISTS'}},{status:409});const patch=Object.fromEntries(Object.entries(body.fields).map(([k,v])=>[k,decode(v)]));if(patch.vinculos_ciudades&&[...u.searchParams.getAll('updateMask.fieldPaths')].some(x=>x.startsWith('vinculos_ciudades.')))patch.vinculos_ciudades={...rows.get(c+'/'+id)?.vinculos_ciudades,...patch.vinculos_ciudades};seed(c,id,{...rows.get(c+'/'+id),...patch,_version:'2026-10-12T12:00:00.'+String(++revision).padStart(6,'0')+'Z'});return Response.json(doc(c,id,rows.get(c+'/'+id)));}
 if(method==='DELETE'){rows.delete(c+'/'+id);return new Response(null,{status:200});}
 const row=rows.get(c+'/'+id);return row?Response.json(doc(c,id,row)):Response.json({error:{message:'not found'}},{status:404});
};

seed('anunciantes','A',{anunciante_id:'A',nombre:'Comercio',ciudad_ids:['D']});
values.set('catalogs:publicidad:v1',JSON.stringify({categorias:[{categoria_id:'CAT',ubicacion_id:'U',nombre:'Deportes'}],ubicaciones:[{ubicacion_id:'U',modulo:'GUIA',nombre:'Guía'}]}));
values.set('catalogs:commerce:v1',JSON.stringify({niveles_anunciante:[{nivel_id:'CONFIG_GENERAL_ANUNCIANTES'}]}));
let token='';
async function call(path,body){
 if(hasConfirmedDistribution&&!body&&/^\/superadmin\/advertisers\/[^/?]+$/.test(path))await env.GLD_PUBLIC_CACHE.runAlarms();
 calls.length=0;let r=await worker.fetch(new Request('https://test.invalid'+path,{method:body?'POST':'GET',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify({...body,declaracion_publicacion:{aceptada:true,version:'2026-10-11'}})}:{})}),env);if(!body&&r.status===503&&(await r.clone().json()).code==='COMMERCE_COPY_PREPARING'){assert.equal(calls.length,0,'La consulta ausente no puede leer Firestore');await env.GLD_PUBLIC_CACHE.runAlarms();r=await worker.fetch(new Request('https://test.invalid'+path,{headers:token?{Authorization:'Bearer '+token}:{}}),env);}
return {r,j:await r.json(),calls:[...calls]};}
env.GLD_PUBLIC_CACHE=sqliteNamespace(env,GldPublicCache119);
const reports=[],measures=[],physical={get:0,put:0,delete:0,list:0};
const keys270=[];let measuring270=false;
globalThis.__circuitCapture=r=>reports.push(structuredClone(r));
for(const method of Object.keys(physical)){const original=env.GLD_CACHE_KV[method].bind(env.GLD_CACHE_KV);env.GLD_CACHE_KV[method]=async(...args)=>{physical[method]++;if(measuring270)keys270.push([method,args[0]]);return original(...args);};}
env.GLD_PUBLIC_CACHE_MIGRATION='source-bootstrap';
const sign=p=>{const b=Buffer.from(JSON.stringify(p)).toString('base64url');return b+'.'+createHmac('sha256',env.SERVER_SECRET).update(b).digest('base64url');};
const adminToken=sign({sid:'ADMIN',rol:'SUPERADMIN_PRINCIPAL',persistent:true,sv:0});let ownerToken='';
const roles={admin:()=>adminToken,owner:()=>ownerToken,public:()=>''};
async function as(role,path,body){token=roles[role]();return call(path,body);}
async function ok(role,path,body){const x=await as(role,path,body);assert.equal(x.r.status,200,path+': '+JSON.stringify(x.j));assert.notEqual(x.j.success,false,path+': '+JSON.stringify(x.j));return x;}
async function stage(module,action,work){
 const start=reports.length,k={...physical},sql={...env.GLD_PUBLIC_CACHE.counts};
 try{await work();}catch(error){measures.push({module,action,passed:false,error:String(error.message)});throw error;}
 const current=reports.slice(start),sum=f=>current.reduce((n,r)=>n+(r.totals?.[f]||0),0);
 const measure={module,action,passed:true,requests:current.filter(r=>r.source!=='guide-dispatch').length,guide_dispatches:current.filter(r=>r.source==='guide-dispatch').length,firestore:{read_calls:sum('read_calls'),documents_returned:sum('documents_returned'),writes:sum('write_calls'),deletes:sum('delete_calls')},cloudflare:{kv:Object.fromEntries(Object.keys(k).map(f=>[f,physical[f]-k[f]])),sql:{calls:env.GLD_PUBLIC_CACHE.counts.calls-sql.calls,rows_read:env.GLD_PUBLIC_CACHE.counts.read-sql.read,rows_written:env.GLD_PUBLIC_CACHE.counts.written-sql.written}}};
 measures.push(measure);fs.writeFileSync('circuits128/circuits.json',JSON.stringify(measures,null,2));
}
async function listed(kind,id){const x=await ok('admin','/superadmin/listados?tipo='+kind);return x.j.results.find(r=>r.id===id);}
async function publicRow(def,id){const x=await ok('public',def.public);return (x.j[def.publicField]||[]).find(r=>String(r[def.id]||r.id)===id);}
async function privateRow(def,id){const x=await ok('owner',def.panel,def.panelBody);return (x.j[def.field]||[]).find(r=>String(r[def.id]||r.id)===id);}
async function cross(def,id,{visible=true,present=true,title}={}){
 const p=await privateRow(def,id),g=await listed(def.kind,id),u=await publicRow(def,id);
 assert.equal(!!p,present,def.name+' advertiser presence');assert.equal(!!g,present,def.name+' GH presence');assert.equal(!!u,visible,def.name+' public visibility');
 if(title&&p){assert.equal(p[def.title],title);assert.equal(u?.[def.title],title);assert(JSON.stringify(g).includes(title));}
}




try{
 seed('anunciantes','B',{anunciante_id:'B',nombre:'Cuenta administrada',descripcion:'Sólo B'});
 seed('anunciantes_administracion','B',{nivel:6,aprobado:true,funcionalidades:'EVENTOS'});
 seed('suscriptor_anunciante','RB',{suscriptor_id:'S',anunciante_id:'B',rol:'MANAGER',permisos:'MODIFICAR_DATOS,EVENTOS',activo:true});
 const features='PUBLICIDAD,PROMOS,EVENTOS,EVENTOS_FREE,ACTIVIDADES';
 seed('anunciantes_administracion','A',{nivel:4,aprobado:true,funcionalidades:features,funcionalidades_config:{EVENTOS:{cantidad:5}}});
 seed('suscriptor_anunciante','R',{suscriptor_id:'S',anunciante_id:'A',rol:'PROPIETARIO',permisos:features,activo:true});
 seed('anunciantes','FIRST',{anunciante_id:'FIRST',nombre:'Primera copia'});
 seed('anunciantes_administracion','FIRST',{nivel:3});
 const ids=Array.from({length:7},(_,i)=>'MIG-'+i);
 for(const aid of ids){seed('anunciantes',aid,{anunciante_id:aid,nombre:aid});seed('anunciantes_administracion',aid,{nivel:4});}
 await prepareAdvertiserFixture267(env,'A','B');
 ownerToken=(await ok('owner','/suscriptores',{action:'login',mail:'persona@test.invalid',clave:'test-password'})).j.token;
 const terms=await ok('owner','/advertiser/terms');await ok('owner','/advertiser/terms',{aceptada:true,version:terms.j.actual?.version||terms.j.terms?.version||'2026-10-11',hash:terms.j.actual?.hash||terms.j.terms?.hash});
 const gh=()=>ok('admin','/superadmin/advertisers/A'),owner=()=>ok('owner','/commerce?action=anunciante&advertiserId=A');
 let g=(await gh()).j;
 // GH, Anunciante y Usuario deben leer copias calientes sin volver a guardarlas.
 await env.GLD_PUBLIC_CACHE.runAlarms(); // Terminar el respaldo pendiente de la preparación inicial antes de medir la consulta.
 const ghBaseline={...physical},sourceBaseline=allOperations.length;
 const warmGh=(await gh()).j;
 assert.equal(warmGh.anunciante.nombre,g.anunciante.nombre,'GH conserva la ficha sin reconstruir');
 assert.equal(physical.put,ghBaseline.put,'GH no escribe KV al consultar copia caliente');
 assert.equal(allOperations.slice(sourceBaseline).filter(x=>['GET','query'].includes(x.op)).length,0,'GH no vuelve a consultar Firestore en caliente');
 const beforeAdmin=structuredClone(rows.get('anunciantes_administracion/A')),beforeProfile=structuredClone(rows.get('anunciantes/A'));
 let bad=await as('admin','/superadmin/advertisers/A/save',{commercial:{revision_comercial:g.revision_comercial,funcionalidades_config:{EVENTOS:{cantidad:9}}},profile:{revision_perfil:'bad',pet:true}});
 assert.equal(bad.r.status,409);assert.deepEqual(rows.get('anunciantes_administracion/A'),beforeAdmin);assert.deepEqual(rows.get('anunciantes/A'),beforeProfile);
 // El guardado ordinario parte de una ciudad con paquete SQLite ya confirmado.
 const key270='guide:city:v1:D',city270=env.GLD_PUBLIC_CACHE.get('public-city-v119:'+key270);
 const send270=body=>city270.fetch(new Request('https://public-cache.internal/',{method:'POST',body:JSON.stringify({key:key270,...body})}));
 const base270=(await (await send270({op:'get'})).json()).value;
 const initial270=await send270({op:'put',base:base270,value:{...base270,version:2}});
 assert.equal(initial270.status,200);
 // Copia aislada: una baja física tiene el mismo updateTime que su imagen viva.
 // No usar el actor de D: las mediciones del guardado ordinario se mantienen.
 const tombstoneKey='guide:city:v1:TEST-276',tombstoneActor=env.GLD_PUBLIC_CACHE.get('public-city-v119:'+tombstoneKey);
 const cityCommand=async body=>{
  const response=await tombstoneActor.fetch(new Request('https://public-cache.internal/',{method:'POST',body:JSON.stringify({key:tombstoneKey,...body})}));
  assert.equal(response.status,200,await response.clone().text());return response.json();
 };
 const oldRevision='2026-12-21T18:00:00.000000001Z',newRevision='2026-12-21T18:00:00.000000002Z';
 const empty={version:2,ciudad_id:'TEST-276',anunciantes:[]};
 const live={...empty,anunciantes:[{id:'TOMB',nombre:'Vigente',ciudad_id:'TEST-276'}]};
 const cold=await cityCommand({op:'get'});
 await cityCommand({op:'put',base:cold.value,value:live,stamps:{TOMB:oldRevision}});
 await cityCommand({op:'put',base:live,value:empty,stamps:{TOMB:oldRevision},deleted276:{TOMB:oldRevision}});
 env.GLD_PUBLIC_CACHE.evict('public-city-v119:'+tombstoneKey);
 await cityCommand({op:'put',base:empty,value:live,stamps:{TOMB:oldRevision}});
 assert.deepEqual((await cityCommand({op:'get'})).value.anunciantes,[]);
 await cityCommand({op:'put',base:empty,value:live,stamps:{TOMB:newRevision}});
 assert.equal((await cityCommand({op:'get'})).value.anunciantes[0].id,'TOMB');
 await cityCommand({op:'put',base:live,value:empty,stamps:{TOMB:oldRevision},deleted276:{TOMB:oldRevision}});
 assert.equal((await cityCommand({op:'get'})).value.anunciantes[0].id,'TOMB');
 const beforeSave270={...physical};
 measuring270=true;
 const applied267=await ok('admin','/superadmin/advertisers/A/save',{commercial:{revision_comercial:g.revision_comercial,funcionalidades_config:{EVENTOS:{cantidad:9}}},profile:{revision_perfil:g.revision_perfil,pet:true},sedes:[{sede_id:'SED',revision_sede:g.revision_sedes.SED,actividad_ids:['ACT']} ]});
 assert.deepEqual(applied267.calls.filter(call=>['GET','query'].includes(call.op)),[]);
 measuring270=false;
 assert.deepEqual(keys270.filter(([method])=>method==='get').map(([,key])=>key).sort(),['admin:functional-settings:v1','catalogs:commerce:v1','guide:advertiser:v2:A','territorio:public:v1']);
 assert.deepEqual(keys270.filter(([method])=>method==='put').map(([,key])=>key).sort(),['guide:advertiser:v2:A','private:backup:v276:master:A','private:backup:v276:record:'+createHash('sha256').update('anunciantes_sedes/SED').digest('hex')]);
 assert.equal(physical.put-beforeSave270.put,3,'Una proyección de Guía y respaldos independientes de maestro y sede sin duplicados');
 assert.equal(physical.delete-beforeSave270.delete,0,'La autoridad SQLite no invalida duplicados KV');
 assert.equal(physical.get-beforeSave270.get,4,'Reglas, territorio, catálogo y base de Guía');
 const immediate267=await worker.fetch(new Request('https://test.invalid/superadmin/advertisers/A',{headers:{Authorization:'Bearer '+adminToken}}),env);
 const updated267=await immediate267.json();
 assert.equal(updated267.administracion.funcionalidades_config.EVENTOS.cantidad,9);
 assert.equal(updated267.anunciante.pet,true);
 assert.deepEqual(updated267.sedes.find(row=>row.sede_id==='SED').actividad_ids,['ACT']);
 assert(!Object.hasOwn(updated267,'source267'));
 assert.equal(rows.get('anunciantes_administracion/A').funcionalidades_config.EVENTOS.cantidad,9);assert.equal(rows.get('anunciantes/A').pet,true);assert.deepEqual(rows.get('anunciantes_sedes/SED').actividad_ids,['ACT']);
 const o=(await owner()).j.advertiser;assert.equal(o.administracion.funcionalidades_config.EVENTOS.cantidad,9);assert.equal(o.datos.pet,true);
 const aBefore=structuredClone(rows.get('anunciantes/A')),sBefore=structuredClone(rows.get('anunciantes_sedes/SED'));
 bad=await as('owner','/commerce',{action:'save_ficha',advertiserId:'A',datos:{revision_datos:o.revision_datos,descripcion:'No debe quedar a medias'},sedes:[{sede_id:'SED',revision_sede:'vieja',direccion:'No debe guardar'}]});
 assert.equal(bad.r.status,409);assert.deepEqual(rows.get('anunciantes/A'),aBefore);assert.deepEqual(rows.get('anunciantes_sedes/SED'),sBefore);
 const good=await ok('owner','/commerce',{action:'save_ficha',advertiserId:'A',datos:{revision_datos:o.revision_datos,descripcion:'Ficha completa'},sedes:[{sede_id:'SED',revision_sede:o.revision_sedes.SED,direccion:'Calle completa'}]});
 assert.deepEqual(good.calls.filter(call=>['GET','query'].includes(call.op)),[]);
 assert.equal(good.j.firestore_writes,2);assert.equal(rows.get('anunciantes/A').descripcion,'Ficha completa');assert.equal(rows.get('anunciantes_sedes/SED').direccion,'Calle completa');
 g=(await gh()).j;
 const first={commercial:{revision_comercial:g.revision_comercial,funcionalidades_config:{EVENTOS:{cantidad:12}}},profile:{revision_perfil:g.revision_perfil,eco:true}};
 const second={commercial:{revision_comercial:g.revision_comercial,funcionalidades_config:{EVENTOS:{cantidad:15}}},profile:{revision_perfil:g.revision_perfil,gayfriendly:true}};
 const raced=await Promise.all([as('admin','/superadmin/advertisers/A/save',first),as('admin','/superadmin/advertisers/A/save',second)]);assert.deepEqual(raced.map(x=>x.r.status).sort(),[200,409]);
 const count=rows.get('anunciantes_administracion/A').funcionalidades_config.EVENTOS.cantidad,profile=rows.get('anunciantes/A');assert(count===12?profile.eco===true&&profile.gayfriendly!==true:count===15&&profile.gayfriendly===true&&profile.eco!==true);
 const denied=await as('public','/superadmin/advertisers/A/save',first);assert.equal(denied.r.status,401);
 const deniedOwner=await as('owner','/commerce',{action:'save_ficha',advertiserId:'OTRO',datos:{revision_datos:o.revision_datos,descripcion:'Ajena'}});assert.equal(deniedOwner.r.status,403);
 fs.writeFileSync(join(tmpdir(),'gld209-guardado-atomico.json'),JSON.stringify({ghValidationRollback:true,ghThreeDocumentsCommitted:true,ownerValidationRollback:true,ownerTwoDocumentsCommitted:true,concurrentWholeSave:raced.map(x=>x.r.status),publicDenied:denied.r.status,otherAccountDenied:deniedOwner.r.status},null,2));
 // Read the same prepared copy after 121 seconds and after actor eviction.
 const other=(await ok('owner','/commerce?action=permisos_panel&advertiserId=B')).j;assert.equal(other.administracion.nivel,6);assert.equal(other.id,'B');
 const managerFicha=await as('owner','/commerce?action=anunciante&advertiserId=B');assert.equal(managerFicha.r.status,403);
 assert.equal((await owner()).j.advertiser.id,'A');
 const sourceBefore=allOperations.length,sqlBefore={...env.GLD_PUBLIC_CACHE.counts};
 const realNow=Date.now;Date.now=()=>realNow()+121000;
 let current;
 try{env.GLD_PUBLIC_CACHE.evict('guide-save-v132:A');current=(await owner()).j.advertiser;}finally{Date.now=realNow;}
 const sourceReads=allOperations.slice(sourceBefore).filter(x=>['GET','query'].includes(x.op));
 assert.deepEqual(sourceReads,[],'Reopening a prepared advertiser must not read Firestore');
 assert.equal(current.datos.descripcion,'Ficha completa');
 assert.equal(current.sedes.find(x=>x.sede_id==='SED').direccion,'Calle completa');
 assert.equal(current.administracion.funcionalidades_config.EVENTOS.cantidad,count);
 const warmReport=reports.findLast(r=>r.path==='/commerce'&&r.method==='GET');
 assert.equal(warmReport.commerce_store209.rows_read,1,'One persisted advertiser document');
 assert.equal(warmReport.commerce_store209.rows_written,0,'Reading must not write the projection');
 // A global rule change must be visible without rebuilding advertiser sources.
 // Use the actual shared key from the source, avoiding a duplicated test contract.
 const source=fs.readFileSync(process.env.GLD_WORKER_SOURCE||new URL('../../worker/worker.txt',import.meta.url),'utf8');
 const globalKey=source.match(/const GLD_FUNC_KEY166=['"]([^'"]+)/)[1];
 values.set(globalKey,JSON.stringify({revision:900,reglas:{EVENTOS:{activo:false}}}));
 const changedRules=(await owner()).j.advertiser;
 assert.equal(changedRules.configuracion_revision,900);
 assert.equal(changedRules.configuracion_funcionalidades.EVENTOS.activo,false);
 assert.equal(allOperations.slice(sourceBefore).filter(x=>['GET','query'].includes(x.op)).length,0);
 // Failure after source commit must preserve the durable recovery intent.
 let injected=false;
 env.GLD_PUBLIC_CACHE.failSql=sql=>!injected&&sql.startsWith('INSERT INTO commerce_master209')?(injected=true):false;
 const failed=await as('owner','/commerce',{action:'save_ficha',advertiserId:'A',operation_id:'12345678-1234-1234-1234-123456789012',datos:{revision_datos:current.revision_datos,descripcion:'Guardado recuperable'}});
 assert.equal(failed.r.status,503);assert.equal(injected,true);
 assert.equal(rows.get('anunciantes/A').descripcion,'Guardado recuperable');
 assert.ok(await env.GLD_PUBLIC_CACHE.job('guide-save-v132:A'));
 if(hasConfirmedDistribution){
  const beforePendingRead=allOperations.length;
  const actor=env.GLD_PUBLIC_CACHE.get('guide-save-v132:A');
  const response=await actor.fetch(new Request('https://test.internal/',{method:'POST',body:JSON.stringify({op:'commerce-master-read209',aid:'A'})}));
  assert.equal(response.status,200);
  const retained=await response.json();
  assert.equal(retained.response.advertiser.datos.descripcion,'Ficha completa');
  assert.equal(retained.metrics.rows_read,1);
  assert.equal(retained.metrics.rows_written,0);
  assert.equal(allOperations.length,beforePendingRead);
 }
 env.GLD_PUBLIC_CACHE.failSql=null;
 const recoveryStart=allOperations.length;
 env.GLD_PUBLIC_CACHE.evict('guide-save-v132:A');
 await env.GLD_PUBLIC_CACHE.runAlarms();
 const recovered=(await owner()).j.advertiser;
 assert.equal(allOperations.slice(recoveryStart).filter(x=>['GET','query'].includes(x.op)&&x.c==='anunciantes').length,0,'Recuperar la raíz confirmada desde el recibo durable');
 assert.equal(recovered.datos.descripcion,'Guardado recuperable');
 assert.equal(allOperations.slice(recoveryStart).filter(x=>['PATCH','DELETE'].includes(x.op)).length,0,'Recovery must not repeat the source mutation');
 assert.equal(await env.GLD_PUBLIC_CACHE.job('guide-save-v132:A'),undefined);
 // Missing snapshots only enqueue durable preparation; they never read sources.

 const firstActor=env.GLD_PUBLIC_CACHE.get('guide-save-v132:FIRST');
 const initialSource=allOperations.length;
 const absent=await firstActor.fetch(new Request('https://test.internal/',{method:'POST',body:JSON.stringify({op:'commerce-master-read209',aid:'FIRST'})}));
 assert.equal(absent.status,503);assert.equal((await absent.json()).code,'COMMERCE_COPY_PREPARING');
 assert.equal(allOperations.length,initialSource);
 env.GLD_PUBLIC_CACHE.evict('guide-save-v132:FIRST');
 await env.GLD_PUBLIC_CACHE.runAlarms();
 const firstReady=await firstActor.fetch(new Request('https://test.internal/',{method:'POST',body:JSON.stringify({op:'commerce-master-read209',aid:'FIRST'})}));
 assert.equal(firstReady.status,200);assert.equal((await firstReady.json()).response.advertiser.datos.nombre,'Primera copia');
 // Install-time migration uses only the existing index, in resumable batches.

 const catalog=JSON.parse(values.get('admin:catalogs:v2'));
 values.set('admin:catalogs:v2',JSON.stringify({...catalog,funcionalidades:[]}));
 seed('configuracion_plataforma','PUBLICIDAD_COMPROMISOS',{rights:[]});
 seed('configuracion_plataforma','COEFICIENTES_COMERCIALES',{revision:7});
 const expectedMigrationIds=['A','B','FIRST',...ids];
 const background=[],beforeKick=allOperations.length;
 const kick=await worker.fetch(new Request('https://test.invalid/'),env,{waitUntil:promise=>background.push(promise)});
 assert.equal(kick.status,200);await Promise.all(background);
 assert.equal(allOperations.length,beforeKick,'Starting migration must not query source documents');
 await env.GLD_PUBLIC_CACHE.runAlarms();
 let checkpoint=await env.GLD_PUBLIC_CACHE.stored('commerce-migration-v209','commerce-migration209');
 assert.equal(checkpoint.cursor,5);assert.equal(checkpoint.done,false);
 assert.deepEqual([...checkpoint.ids].sort(),expectedMigrationIds.slice().sort());
 let interrupted=false;
 env.GLD_PUBLIC_CACHE.failSql=sql=>!interrupted&&sql.startsWith('INSERT INTO commerce_master209')?(interrupted=true):false;
 await env.GLD_PUBLIC_CACHE.runAlarms();
 checkpoint=await env.GLD_PUBLIC_CACHE.stored('commerce-migration-v209','commerce-migration209');
 assert.equal(interrupted,true);assert.equal(checkpoint.cursor,5);assert.equal(checkpoint.done,false);
 env.GLD_PUBLIC_CACHE.failSql=null;env.GLD_PUBLIC_CACHE.evict('commerce-migration-v209');env.GLD_PUBLIC_CACHE.evict('guide-save-v132:'+checkpoint.ids[checkpoint.cursor]);
 await env.GLD_PUBLIC_CACHE.runAlarms();
 checkpoint=await env.GLD_PUBLIC_CACHE.stored('commerce-migration-v209','commerce-migration209');
 assert.equal(checkpoint.cursor,expectedMigrationIds.length);assert.equal(checkpoint.done,true);
 assert.equal(checkpoint.commercialReady276,true);
 assert.equal(JSON.parse(values.get('admin:commercial-coefficients:v173')).revision,7);
 assert.ok(JSON.parse(values.get('admin:functional-settings:v1')).reglas);
 assert.ok(JSON.parse(values.get('catalogs:planes-prices:v1')).precios);
 assert.equal(allOperations.slice(beforeKick).some(x=>x.op==='PATCH'||x.op==='DELETE'),false);
 const inventoryBefore=allOperations.length;
 const inventoryActor='internal-role-directory-v192';
 const inventorySql=env.GLD_PUBLIC_CACHE.get(inventoryActor).state.storage.sql;
 const savedInventory=inventorySql.exec("SELECT value,stamp FROM private_commerce267 WHERE id='PUBLICIDAD_COMPROMISOS'")[0];
 inventorySql.exec("DELETE FROM private_commerce267 WHERE id='PUBLICIDAD_COMPROMISOS'");
 env.GLD_PUBLIC_CACHE.evict(inventoryActor);
 const restoredInventory=await env.GLD_PUBLIC_CACHE.get(inventoryActor).fetch(new Request('https://private-roles.internal/',{method:'POST',body:JSON.stringify({op:'private-roles192',kind:'commerce267',action:'inventory',input:{}})}));
 assert.equal(restoredInventory.status,200,await restoredInventory.clone().text());
 assert.deepEqual(inventorySql.exec("SELECT value,stamp FROM private_commerce267 WHERE id='PUBLICIDAD_COMPROMISOS'")[0],savedInventory);
 assert.equal(allOperations.length,inventoryBefore);
 const sharedId='city-book-shared-v1',indexDb=env.GLD_PUBLIC_CACHE.get(sharedId).state.storage.sql;
 const indexQuery=async(action,input)=>{
  const res=await env.GLD_PUBLIC_CACHE.get(sharedId).fetch(new Request('https://private-daily.internal/',{method:'POST',body:JSON.stringify({action,input})}));
  assert.equal(res.status,200);return (await res.json()).value;
 };
 for(let n=0;n<15&&indexDb.exec('SELECT id FROM gh_index_backup276 WHERE digest IS NULL LIMIT 1').length;n++)await env.GLD_PUBLIC_CACHE.runAlarms();
 assert.equal(indexDb.exec('SELECT id FROM gh_index_backup276 WHERE digest IS NULL LIMIT 1').length,0);
 const reviewKey='@sites267/A',reviewBefore=indexDb.exec('SELECT value,stamp FROM gh_reviews267 WHERE key=?',reviewKey)[0];
 indexDb.exec('DELETE FROM gh_reviews267 WHERE key=?',reviewKey);
 env.GLD_PUBLIC_CACHE.evict(sharedId);
 await indexQuery('review-version',{key:reviewKey});
 assert.deepEqual(indexDb.exec('SELECT value,stamp FROM gh_reviews267 WHERE key=?',reviewKey)[0],reviewBefore);
 assert.ok(reviewBefore);
 assert.equal(allOperations.length,inventoryBefore);
 const afterMigration=allOperations.length,physicalAfter={...physical};
 const migrationActor=env.GLD_PUBLIC_CACHE.get('commerce-migration-v209');
 await migrationActor.fetch(new Request('https://migration.internal/',{method:'POST',body:JSON.stringify({op:'commerce-migration-start209'})}));
 await env.GLD_PUBLIC_CACHE.runAlarms();
 assert.equal(allOperations.length,afterMigration);assert.deepEqual(physical,physicalAfter,'Completed migration must not rescan the index or sources');
 for(const aid of ids){const response=await env.GLD_PUBLIC_CACHE.get('guide-save-v132:'+aid).fetch(new Request('https://master.internal/',{method:'POST',body:JSON.stringify({op:'commerce-master-read209',aid})}));assert.equal(response.status,200);}
 assert.equal(allOperations.length,afterMigration);
 // Respaldo independiente: pérdida real de la fila SQLite, no sólo caché de memoria.
 const backupActor=env.GLD_PUBLIC_CACHE.get('guide-save-v132:A'),masterBackupKey='private:backup:v276:master:A';
 const previousBackup=values.get(masterBackupKey);
 assert(previousBackup);assert(!previousBackup.includes('Guardado recuperable'));
 const beforeRestore=allOperations.length;
 backupActor.state.storage.sql.exec('DELETE FROM commerce_master209 WHERE slot=1');
 env.GLD_PUBLIC_CACHE.evict('guide-save-v132:A');
 const restoredMaster=await backupActor.fetch(new Request('https://master.internal/',{method:'POST',body:JSON.stringify({op:'commerce-master-read209',aid:'A'})}));
 assert.equal(restoredMaster.status,200);assert.equal((await restoredMaster.json()).response.advertiser.datos.descripcion,'Guardado recuperable');
 assert.equal(allOperations.length,beforeRestore);
 // Baja de sede con un vínculo de Farmacias: no consultar la fuente, y no
 // conservar la relación ni la sede proyectada del ciclo.
 // El fixture habilita source-bootstrap para preparar actores. Separar
 // expresamente esa preparación inicial de la baja ordinaria medida.
 const farmKey='farmacias:city:v2:D',farmActor=env.GLD_PUBLIC_CACHE.get('public-city-v119:'+farmKey);
 const preparedFarm=await farmActor.fetch(new Request('https://public-cache.internal/',{method:'POST',body:JSON.stringify({key:farmKey,op:'get'})}));
 assert.equal(preparedFarm.status,200);assert((await preparedFarm.json()).value.ciclos.some(x=>x.ciclo_id==='C'));
 const sitePanel=(await owner()).j.advertiser;
 const removedSite=await ok('owner','/commerce',{action:'delete_sede',advertiserId:'A',sede_id:'SED',revision_sede:sitePanel.revision_sedes.SED});
 assert.deepEqual(removedSite.calls.filter(x=>['GET','query'].includes(x.op)),[]);
 assert.deepEqual(removedSite.calls.filter(x=>x.op==='DELETE').map(x=>x.c+'/'+x.id).sort(),['anunciantes_sedes/SED','farmacias_ciclo_sedes/F']);
 assert.equal(rows.has('anunciantes_sedes/SED'),false);
 assert.equal(rows.has('farmacias_ciclo_sedes/F'),false);
 assert(rows.has('farmacias_ciclos/C'),'La baja de sede no elimina el ciclo');
 const latestBackup=values.get(masterBackupKey);assert(latestBackup&&latestBackup!==previousBackup);
 const removedSource=allOperations.length;
 backupActor.state.storage.sql.exec('DELETE FROM commerce_master209 WHERE slot=1');
 values.set(masterBackupKey,previousBackup);
 env.GLD_PUBLIC_CACHE.evict('guide-save-v132:A');
 const staleMaster=await backupActor.fetch(new Request('https://master.internal/',{method:'POST',body:JSON.stringify({op:'commerce-master-read209',aid:'A'})}));
 assert.equal(staleMaster.status,503,'No restaurar una sede eliminada desde una copia anterior');
 assert.equal(allOperations.length,removedSource);
 values.set(masterBackupKey,latestBackup);
 const freshMaster=await backupActor.fetch(new Request('https://master.internal/',{method:'POST',body:JSON.stringify({op:'commerce-master-read209',aid:'A'})}));
 assert.equal(freshMaster.status,200);assert(!(await freshMaster.json()).response.advertiser.sedes.some(s=>s.sede_id==='SED'));
 assert.equal(allOperations.length,removedSource);
 const farmResult=await farmActor.fetch(new Request('https://public-cache.internal/',{method:'POST',body:JSON.stringify({key:farmKey,op:'get'})}));
 assert.equal(farmResult.status,200);
 const farmPacket=(await farmResult.json()).value;
 const remainingCycle=farmPacket.ciclos.find(x=>x.ciclo_id==='C');
 assert(remainingCycle);assert.deepEqual(remainingCycle.participantes,[]);assert.deepEqual(remainingCycle.sedes,[]);
 const {relay}=await import('../../scripts/firestore-notices/relay.mjs');
 env.GLD_FIRESTORE_NOTICE_SECRET='local-fixture-not-a-production-secret';
 const send=(url,options)=>measureNotice(worker,new Request(url,{...options,headers:{...options.headers,'Content-Length':String(Buffer.byteLength(options.body))}}),env);
 const notifyProfile=(before,after)=>relay({document:'anunciantes/A',database:'(default)',project:'test',data:{before,after}},'https://test.invalid/internal/firestore-notice',env.GLD_FIRESTORE_NOTICE_SECRET,send);
 const profileSnapshot=n=>({exists:true,updateTime:{seconds:1797876000,nanoseconds:n},data:()=>({...rows.get('anunciantes/A'),nombre:'Comercio '+n})});
 const start=allOperations.length;
 await notifyProfile(profileSnapshot(1),profileSnapshot(2));
 await notifyProfile(profileSnapshot(1),profileSnapshot(2));
 await notifyProfile(profileSnapshot(0),profileSnapshot(1));
 env.GLD_PUBLIC_CACHE.evict('guide-save-v132:A');
 const finalMaster=await env.GLD_PUBLIC_CACHE.get('guide-save-v132:A').fetch(new Request('https://master.internal/',{method:'POST',body:JSON.stringify({op:'commerce-master-read209',aid:'A'})}));
 const updated=(await finalMaster.json()).response;
 assert.equal(updated.advertiser.datos.nombre,'Comercio 2');
 assert.equal(updated.noticeCursor276,undefined);
 assert.equal(allOperations.length,start);
 const account=n=>({exists:true,updateTime:{seconds:1797876000,nanoseconds:n},data:()=>({...rows.get('suscriptores/S'),nombre:'Suscriptor '+n})});
 const accountNotice=(before,after)=>relay({document:'suscriptores/S',database:'(default)',project:'test',data:{before,after}},'https://test.invalid/internal/firestore-notice',env.GLD_FIRESTORE_NOTICE_SECRET,(url,options)=>{
  assert(!options.body.includes('test-password'));
  return send(url,options);
 });
 await accountNotice(account(1),account(2));
 await accountNotice(account(0),account(1));
 const sid=JSON.parse(values.get('auth:sid:v58:S'));
 assert.equal(sid.data.nombre,'Suscriptor 2');
 assert(!Object.hasOwn(sid.data,'clave'));
 const changed={...account(3),data:()=>({...account(3).data(),clave:'local-replacement'})};
 await accountNotice(account(2),changed);
 const attempt=clave=>as('public','/suscriptores',{action:'login',mail:'persona@test.invalid',clave});
 assert.equal((await attempt('test-password')).j.success,false);
 assert.equal((await attempt('local-replacement')).j.success,true);
 assert.equal(allOperations.length,start);
 // Avisos externos: baja de sede, aislamiento de sus participantes y
 // recreación con otra generación. Sólo se elimina la dependencia con revisión exacta.
 const externalStart=allOperations.length,missing={exists:false};
 const instant=n=>({seconds:1797876000,nanoseconds:n});
 const snapshot=(data,birth,version)=>({exists:true,createTime:instant(birth),updateTime:instant(version),data:()=>data});
 const notify=(collection,id,before,after)=>relay({document:collection+'/'+id,database:'(default)',project:'test',data:{before,after}},'https://test.invalid/internal/firestore-notice',env.GLD_FIRESTORE_NOTICE_SECRET,send);
 const externalSite={id:'SED-X',sede_id:'SED-X',anunciante_id:'A',ciudad_id:'D',nombre_sede:'Farmacia externa',activo:true};
 const externalCycle={...rows.get('farmacias_ciclos/C'),id:'C-X',ciclo_id:'C-X'};
 const externalChild={id:'F-X',ciclo_id:'C-X',sede_id:'SED-X',orden:1,activo:true};
 await notify('anunciantes_sedes','SED-X',missing,snapshot(externalSite,10,10));
 await notify('farmacias_ciclos','C-X',missing,snapshot(externalCycle,11,11));
 await notify('farmacias_ciclo_sedes','F-X',missing,snapshot(externalChild,12,12));
 const independentSite={...externalSite,id:'SED-Y',sede_id:'SED-Y'};
 const independentCycle={...externalCycle,id:'C-Y',ciclo_id:'C-Y'};
 const independentChild={...externalChild,id:'F-Y',ciclo_id:'C-Y',sede_id:'SED-Y'};
 for(const [collection,id,data,n] of [['anunciantes_sedes','SED-Y',independentSite,13],['farmacias_ciclos','C-Y',independentCycle,14],['farmacias_ciclo_sedes','F-Y',independentChild,15]]){
  await notify(collection,id,missing,snapshot(data,n,n));
  seed(collection,id,{...data,_version:new Date(instant(n).seconds*1000).toISOString().slice(0,19)+'.'+String(n).padStart(9,'0')+'Z'});
 }
 const projectedCycle=async()=>{
  const result=await farmActor.fetch(new Request('https://public-cache.internal/',{method:'POST',body:JSON.stringify({key:farmKey,op:'get'})}));
  assert.equal(result.status,200);return (await result.json()).value.ciclos.find(x=>x.ciclo_id==='C-X');
 };
 assert.equal((await projectedCycle()).participantes[0].sede_id,'SED-X');
 const rolesActor=env.GLD_PUBLIC_CACHE.get('internal-role-directory-v192');
 const privateChild=async()=>{
  const result=await env.GLD_PUBLIC_CACHE.get('internal-role-directory-v192').fetch(new Request('https://private-roles.internal/',{method:'POST',body:JSON.stringify({op:'private-roles192',kind:'version267',collection:'farmacias_ciclo_sedes',id:'F-X'})}));
  assert.equal(result.status,200);return (await result.json()).value.doc;
 };
 const removeLocalChild=()=>rolesActor.state.storage.sql.exec("DELETE FROM gh_roles192_rows WHERE collection='farmacias_ciclo_sedes' AND id='F-X'");
 removeLocalChild();
 rolesActor.state.storage.sql.exec("DELETE FROM gh_roles192_meta WHERE key='farmacias_ciclo_sedes/F-X'");
 env.GLD_PUBLIC_CACHE.evict('internal-role-directory-v192');
 const listBeforeRestore=allOperations.length;
 const privateList=await env.GLD_PUBLIC_CACHE.get('internal-role-directory-v192').fetch(new Request('https://private-roles.internal/',{method:'POST',body:JSON.stringify({op:'private-roles192',kind:'private-query267',collection:'farmacias_ciclo_sedes',field:'ciclo_id',value:'C-X',limit:501})}));
 assert.equal(privateList.status,200);
 assert.equal((await privateList.json()).value[0].sede_id,'SED-X','Un listado no puede certificar una ausencia causada por pérdida local');
 assert.equal(allOperations.length,listBeforeRestore);
 assert.equal((await privateChild()).sede_id,'SED-X');
 assert.equal([...rolesActor.state.storage.sql.exec("SELECT value FROM gh_roles192_meta WHERE key='farmacias_ciclo_sedes/F-X'")][0].value,'2026-12-21T16:40:00.000000012Z'.replace('2026-12-21T16:40:00',new Date(instant(12).seconds*1000).toISOString().slice(0,19)));
 seed('farmacias_ciclo_sedes','F-X',{...externalChild,_version:new Date(instant(12).seconds*1000).toISOString().slice(0,19)+'.000000012Z'});
 loseCascade=true;
 await assert.rejects(notify('anunciantes_sedes','SED-X',snapshot(externalSite,10,10),missing),/503/);
 assert.equal(rows.has('farmacias_ciclo_sedes/F-X'),false);
 const blockedStart=allOperations.length;
 removeLocalChild();
 const readBlocked=await env.GLD_PUBLIC_CACHE.get('internal-role-directory-v192').fetch(new Request('https://private-roles.internal/',{method:'POST',body:JSON.stringify({op:'private-roles192',kind:'version267',collection:'farmacias_ciclo_sedes',id:'F-X'})}));
 assert.equal(readBlocked.status,503,'La baja incierta no permite restaurar el hijo retirado');
 const scoped=body=>env.GLD_PUBLIC_CACHE.get('internal-role-directory-v192').fetch(new Request('https://private-roles.internal/',{method:'POST',body:JSON.stringify({op:'private-roles192',...body})}));
 const versionOf=id=>scoped({kind:'version267',collection:'farmacias_ciclo_sedes',id});
 const queryCycle=value=>scoped({kind:'private-query267',collection:'farmacias_ciclo_sedes',field:'ciclo_id',value,limit:501});
 const unrelated=await versionOf('F-Y');
 assert.equal(unrelated.status,200,await unrelated.clone().text());
 assert.equal((await unrelated.json()).value.doc.sede_id,'SED-Y');
 rolesActor.state.storage.sql.exec("DELETE FROM gh_roles192_rows WHERE collection='farmacias_ciclo_sedes' AND id='F-Y'");
 const independentList=await queryCycle('C-Y');
 assert.equal(independentList.status,200,await independentList.clone().text());
 assert.deepEqual((await independentList.json()).value.map(x=>x.id),['F-Y'],'Un listado independiente restaura únicamente la fila vigente, no la baja incierta');
 assert.equal((await queryCycle('C-X')).status,503,'La consulta afectada no puede certificar una ausencia falsa');
 assert.equal((await scoped({kind:'versions267',collection:'farmacias_ciclo_sedes',ids:['F-Y','F-X']})).status,503);
 assert.equal((await scoped({kind:'list-private267',collection:'farmacias_ciclo_sedes'})).status,503);
 assert.equal((await scoped({kind:'patch',collection:'farmacias_ciclo_sedes',id:'F-Z',patch:{ciclo_id:'C-Y',sede_id:'SED-X'},options:{mustNotExist:true}})).status,503,'No se admite crear una dependencia nueva del padre incierto');
 assert.equal((await scoped({kind:'patch',collection:'farmacias_ciclo_sedes',id:'F-X',patch:{orden:2}})).status,503);
 assert.equal([...rolesActor.state.storage.sql.exec("SELECT id FROM gh_roles192_rows WHERE collection='farmacias_ciclo_sedes' AND id='F-X'")].length,0);
 assert.equal(allOperations.length,blockedStart,'La barrera de lectura y la restauración independiente no consultan el origen');
 // El guardado de otro registro de la misma colección conserva su CAS.
 const independentWrite=await scoped({kind:'patch',collection:'farmacias_ciclo_sedes',id:'F-Y',patch:{orden:2},options:{updateTime:rows.get('farmacias_ciclo_sedes/F-Y')._version}});
 assert.equal(independentWrite.status,200,await independentWrite.clone().text());
 assert.equal(rows.get('farmacias_ciclo_sedes/F-Y').orden,2);
 assert.deepEqual(allOperations.slice(blockedStart),[{op:'PATCH',c:'farmacias_ciclo_sedes',id:'F-Y'}]);
 // Un aviso de otro hijo de la sede pendiente cambia el ámbito de la baja.
 // Su ciclo no puede certificarse hasta conciliarlo, aunque el otro hijo
 // de ese ciclo sigue siendo consultable por su identidad independiente.
 const lateChild={...independentChild,id:'F-Z',sede_id:'SED-X'};
 seed('farmacias_ciclo_sedes','F-Z',{...lateChild,_version:new Date(instant(16).seconds*1000).toISOString().slice(0,19)+'.000000016Z'});
 await assert.rejects(notify('farmacias_ciclo_sedes','F-Z',missing,snapshot(lateChild,16,16)),/503/);
 assert.equal((await versionOf('F-Z')).status,503);
 assert.equal((await versionOf('F-Y')).status,200);
 assert.equal([...rolesActor.state.storage.sql.exec("SELECT id FROM gh_roles192_rows WHERE collection='farmacias_ciclo_sedes' AND id='F-Z'")].length,1);
 const lateStamp=new Date(instant(16).seconds*1000).toISOString().slice(0,19)+'.000000016Z';
 const lateBackup=[...rolesActor.state.storage.sql.exec("SELECT stamp,digest FROM role_backup276 WHERE collection='farmacias_ciclo_sedes' AND id='F-Z'")][0];
 assert.equal(lateBackup.stamp,lateStamp);assert.ok(lateBackup.digest,'Respaldo autenticado confirmado');
 assert.equal(JSON.parse([...rolesActor.state.storage.sql.exec("SELECT value FROM gh_roles192_meta WHERE key='notice276/farmacias_ciclo_sedes/F-Z'")][0].value).token,lateStamp+'W');
 rolesActor.state.storage.sql.exec("DELETE FROM gh_roles192_rows WHERE collection='farmacias_ciclo_sedes' AND id='F-Z'");
 assert.equal((await versionOf('F-Z')).status,503);
 assert.equal((await queryCycle('C-Y')).status,503,'El diario conserva el ámbito del aviso aun sin la fila');
 assert.equal([...rolesActor.state.storage.sql.exec("SELECT id FROM gh_roles192_rows WHERE collection='farmacias_ciclo_sedes' AND id='F-Z'")].length,0,'La consulta ordinaria no restaura el hijo bloqueado');
 // El manifiesto no basta si el aviso no acredita exactamente su revisión.
 const lateNotice=[...rolesActor.state.storage.sql.exec("SELECT value FROM gh_roles192_meta WHERE key='notice276/farmacias_ciclo_sedes/F-Z'")][0].value;
 rolesActor.state.storage.sql.exec("UPDATE gh_roles192_meta SET value=? WHERE key='notice276/farmacias_ciclo_sedes/F-Z'",JSON.stringify({...JSON.parse(lateNotice),token:null}));
 await assert.rejects(notify('anunciantes_sedes','SED-X',snapshot(externalSite,10,10),missing),/503/);
 assert.equal([...rolesActor.state.storage.sql.exec("SELECT id FROM gh_roles192_rows WHERE collection='farmacias_ciclo_sedes' AND id='F-Z'")].length,0);
 rolesActor.state.storage.sql.exec("UPDATE gh_roles192_meta SET value=? WHERE key='notice276/farmacias_ciclo_sedes/F-Z'",lateNotice);
 assert.deepEqual(allOperations.slice(blockedStart),[{op:'PATCH',c:'farmacias_ciclo_sedes',id:'F-Y'}]);
 env.GLD_PUBLIC_CACHE.evict('internal-role-directory-v192');
 await notify('anunciantes_sedes','SED-X',snapshot(externalSite,10,10),missing);
 assert.equal(rows.has('farmacias_ciclo_sedes/F-Z'),false);
 assert.equal(rows.get('farmacias_ciclo_sedes/F-Y').orden,2);
 const lateRemoved=await versionOf('F-Z');
 assert.equal(lateRemoved.status,200);assert.equal((await lateRemoved.json()).value.doc,null);
 const lateSQL=env.GLD_PUBLIC_CACHE.get('internal-role-directory-v192').state.storage.sql;
 assert.equal([...lateSQL.exec("SELECT value FROM gh_roles192_meta WHERE key='record-removed276/farmacias_ciclo_sedes/F-Z'")][0].value,lateStamp);
 assert.equal([...lateSQL.exec("SELECT id FROM role_backup276 WHERE collection='farmacias_ciclo_sedes' AND id='F-Z'")].length,0);
 assert.equal([...lateSQL.exec("SELECT key FROM gh_roles192_meta WHERE key='cascade276/anunciantes_sedes/SED-X' OR (key LIKE 'cascade-block276/%' AND value='cascade276/anunciantes_sedes/SED-X')")].length,0);
 const lateReplayStart=allOperations.length;
 await notify('farmacias_ciclo_sedes','F-Z',missing,snapshot(lateChild,16,16));
 assert.equal(allOperations.length,lateReplayStart,'La derivación pendiente se confirma sin recrear el hijo ni consultar el origen');
 assert.equal([...lateSQL.exec("SELECT key FROM gh_roles192_meta WHERE key='notice276/farmacias_ciclo_sedes/F-Z'")].length,0);
 assert.equal((await (await versionOf('F-Z')).json()).value.doc,null);
 assert.deepEqual((await (await queryCycle('C-Y')).json()).value.map(x=>x.id),['F-Y']);
 assert.deepEqual((await projectedCycle()).participantes,[]);assert.deepEqual((await projectedCycle()).sedes,[]);
 assert.equal(await privateChild(),null);
 removeLocalChild();assert.equal(await privateChild(),null,'La baja invalida el respaldo anterior');
 const retiredStamp=new Date(instant(12).seconds*1000).toISOString().slice(0,19)+'.000000012Z';
 assert.equal([...rolesActor.state.storage.sql.exec("SELECT value FROM gh_roles192_meta WHERE key='record-removed276/farmacias_ciclo_sedes/F-X'")][0].value,retiredStamp);
 rolesActor.state.storage.sql.exec("DELETE FROM gh_roles192_meta WHERE key='farmacias_ciclo_sedes/F-X'");
 const retiredStart=allOperations.length;
 await notify('farmacias_ciclo_sedes','F-X',missing,snapshot(externalChild,12,12));
 assert.equal(await privateChild(),null,'La lápida independiente vence al alta anterior aunque se pierdan fila y revisión');
 assert.equal(allOperations.length,retiredStart);
 env.GLD_PUBLIC_CACHE.evict('internal-role-directory-v192');
 await notify('anunciantes_sedes','SED-X',missing,snapshot(externalSite,30,30));
 await notify('farmacias_ciclo_sedes','F-X',snapshot(externalChild,12,12),snapshot({...externalChild,orden:2},12,40));
 assert.equal(await privateChild(),null);assert.deepEqual((await projectedCycle()).participantes,[]);
 await notify('farmacias_ciclo_sedes','F-X',missing,snapshot(externalChild,41,42));
 assert.equal((await privateChild()).sede_id,'SED-X');assert.equal((await projectedCycle()).participantes[0].sede_id,'SED-X');
 removeLocalChild();
 rolesActor.state.storage.sql.exec("DELETE FROM gh_roles192_meta WHERE key='farmacias_ciclo_sedes/F-X'");
 rolesActor.state.storage.sql.exec("INSERT OR REPLACE INTO gh_roles192_meta(key,value) VALUES('pending',?)",JSON.stringify([{c:'farmacias_ciclo_sedes',id:'F-X',publication267:true,confirmed276:{doc:{...externalChild,orden:99},stamp:retiredStamp}}]));
 const recovery=await env.GLD_PUBLIC_CACHE.get('internal-role-directory-v192').fetch(new Request('https://private-roles.internal/',{method:'POST',body:JSON.stringify({op:'private-roles192',kind:'recover-status267'})}));
 assert.equal(recovery.status,200,await recovery.clone().text());
 assert.equal((await privateChild()).orden,1);
 assert.deepEqual(allOperations.slice(externalStart),[{op:'DELETE',c:'farmacias_ciclo_sedes',id:'F-X'},{op:'DELETE',c:'anunciantes_sedes',id:'SED-X'},{op:'PATCH',c:'farmacias_ciclo_sedes',id:'F-Y'},{op:'GET',c:'anunciantes_sedes',id:'SED-X'},{op:'GET',c:'farmacias_ciclo_sedes',id:'F-X'},{op:'DELETE',c:'farmacias_ciclo_sedes',id:'F-Z'},{op:'DELETE',c:'anunciantes_sedes',id:'SED-X'}],'Bajas condicionadas de las dependencias confirmadas y sólo comprobaciones excepcionales tras respuesta perdida');
 const laterChild={...externalChild,_version:new Date(instant(42).seconds*1000).toISOString().slice(0,19)+'.000000042Z'};
 seed('farmacias_ciclo_sedes','F-X',laterChild);
 removeLocalChild();
 rolesActor.state.storage.sql.exec("DELETE FROM role_backup276 WHERE collection='farmacias_ciclo_sedes' AND id='F-X'");
 const lostManifestStart=allOperations.length;
 const readMissing=await env.GLD_PUBLIC_CACHE.get('internal-role-directory-v192').fetch(new Request('https://private-roles.internal/',{method:'POST',body:JSON.stringify({op:'private-roles192',kind:'version267',collection:'farmacias_ciclo_sedes',id:'F-X'})}));
 assert.equal(readMissing.status,503);
 assert.equal(allOperations.length,lostManifestStart);
 const reconcile=await env.GLD_PUBLIC_CACHE.get('internal-role-directory-v192').fetch(new Request('https://private-roles.internal/',{method:'POST',body:JSON.stringify({op:'private-roles192',kind:'prepare-publication-records267'})}));
 assert.equal(reconcile.status,200,await reconcile.clone().text());
 assert.equal((await privateChild()).orden,1);
 assert.deepEqual(allOperations.slice(lostManifestStart),[{op:'GET',c:'farmacias_ciclo_sedes',id:'F-X'}],'Sólo la identidad sin manifiesto requiere reconciliación');
 const favorite={id:'FV',suscriptor_id:'S',anunciante_id:'A'};
 await notify('suscriptor_favoritos','FV',missing,snapshot(favorite,50,50));
 seed('suscriptor_favoritos','FV',{...favorite,_version:new Date(instant(50).seconds*1000).toISOString().slice(0,19)+'.000000050Z'});
 rows.delete('suscriptores/S');
 const beforeClose=allOperations.length;
 await accountNotice(changed,missing);
 await accountNotice(changed,missing);
 assert.equal(rows.has('suscriptor_favoritos/FV'),false);
 assert.deepEqual(allOperations.slice(beforeClose),[{op:'DELETE',c:'suscriptor_favoritos',id:'FV'},{op:'DELETE',c:'suscriptores',id:'S'}]);
 // Retirar una ficha independiente, sin tocar los derechos ni las demás fichas.
 const bRoot=rows.get('anunciantes/B');
 const bSite={id:'B-SITE',sede_id:'B-SITE',anunciante_id:'B',ciudad_id:'D',nombre_sede:'Sede B',activo:true};
 const bPromo={id:'B-PROMO',promo_id:'B-PROMO',anunciante_id:'B',ciudad_id:'D',titulo:'Promo B',estado:'INACTIVA'};
 const exact=n=>new Date(instant(n).seconds*1000).toISOString().slice(0,19)+'.'+String(n).padStart(9,'0')+'Z';
 for(const [collection,id,data,n] of [['anunciantes_sedes','B-SITE',bSite,60],['promos','B-PROMO',bPromo,61]]){
  seed(collection,id,{...data,_version:exact(n)});
  await notify(collection,id,missing,snapshot(data,n,n));
 }
 // La raíz ya se recreó antes de que se procese su baja anterior.
 const recreatedB={...bRoot,nombre:'Cuenta recreada'};
 seed('anunciantes','B',{...recreatedB,_version:exact(65)});
 const raceStart=allOperations.length;
 await notify('anunciantes','B',snapshot(bRoot,1,62),missing);
 assert.deepEqual(allOperations.slice(raceStart),[{op:'GET',c:'anunciantes',id:'B'}],'El conflicto sólo verifica la raíz; no borra hijos');
 for(const key of ['anunciantes/B','anunciantes_administracion/B','anunciantes_sedes/B-SITE','promos/B-PROMO','suscriptor_anunciante/RB'])assert.ok(rows.has(key));
 await notify('anunciantes','B',missing,snapshot(recreatedB,65,65));
 const bMaster=await env.GLD_PUBLIC_CACHE.get('guide-save-v132:B').fetch(new Request('https://master.internal/',{method:'POST',body:JSON.stringify({op:'commerce-master-read209',aid:'B'})}));
 assert.equal(bMaster.status,200);assert.equal((await bMaster.json()).response.advertiser.datos.nombre,'Cuenta recreada');
 const oldRace=allOperations.length;
 await notify('anunciantes','B',snapshot(bRoot,1,62),missing);
 assert.equal(allOperations.length,oldRace,'La baja obsoleta no vuelve a bloquear la generación nueva');
 rows.delete('anunciantes/B');
 const closeStart=allOperations.length;
 await notify('anunciantes','B',snapshot(recreatedB,65,65),missing);
 for(const key of ['anunciantes_administracion/B','anunciantes_sedes/B-SITE','promos/B-PROMO','suscriptor_anunciante/RB'])
  assert.equal(rows.has(key),false,'Dependencia no retirada: '+key);
 assert.ok(rows.has('anunciantes/A'));assert.ok(rows.has('anunciantes_administracion/A'));
 const deletes=allOperations.slice(closeStart);
 assert.equal(deletes.filter(x=>x.op==='DELETE'&&x.c==='anunciantes'&&x.id==='B').length,1,'Cerco de ausencia en el commit de hijos');
 const duplicateStart=allOperations.length;
 await notify('anunciantes','B',snapshot(recreatedB,65,65),missing);
 assert.equal(allOperations.length,duplicateStart);
 // Un aviso comercial atrasado no puede reemplazar un respaldo posterior
 // cuando se pierde la fila SQL que contenía su revisión.
 const waitId='e'.repeat(64),wait={id:waitId,estado:'ATENDIDA',consentimiento:true};
 await notify('publicidad_espera',waitId,missing,snapshot(wait,70,72));
 const rolesAfter=env.GLD_PUBLIC_CACHE.get('internal-role-directory-v192');
 const sqlAfter=rolesAfter.state.storage.sql;
 assert.equal([...sqlAfter.exec("SELECT stamp FROM role_backup276 WHERE collection='commerce' AND id=?",waitId)][0].stamp,exact(72));
 sqlAfter.exec('DELETE FROM private_commerce267 WHERE id=?',waitId);
 const waitStart=allOperations.length;
 await notify('publicidad_espera',waitId,missing,snapshot({...wait,estado:'PENDIENTE'},70,71));
 const waitResponse=await rolesAfter.fetch(new Request('https://private-roles.internal/',{method:'POST',body:JSON.stringify({op:'private-roles192',kind:'commerce267',action:'wait-list',input:{}})}));
 assert.equal(waitResponse.status,200);
 assert.equal((await waitResponse.json()).value.find(x=>x.id===waitId).estado,'ATENDIDA');
 assert.equal(allOperations.length,waitStart);
 await notify('publicidad_espera',waitId,snapshot(wait,70,72),missing);
 await notify('publicidad_espera',waitId,missing,snapshot(wait,70,72));
 assert.equal([...sqlAfter.exec('SELECT id FROM private_commerce267 WHERE id=?',waitId)].length,0,'La baja gana a una reentrega de su revisión');
 console.log(JSON.stringify({preparedReopen:{firestoreReads:sourceReads.length,advertiserRowsRead:warmReport.commerce_store209.rows_read,advertiserRowsWritten:warmReport.commerce_store209.rows_written,kv:warmReport.kv,auth:warmReport.auth_store201},after121Seconds:true,afterEviction:true,adminChangesVisible:true,globalRulesVisible:true,multiAccountIsolation:true,recoveryWithoutRepeatingMutation:true,initializationOutsideReads:true,migrationCheckpointRecovery:true}));
 console.log('PASS ficha completa: GH y anunciante confirman juntos; validación tardía no deja cambios parciales; concurrencia200/409; permisos conservados; caché administrativa coherente.');
}finally{globalThis.fetch=original;delete globalThis.__circuitCapture;}
