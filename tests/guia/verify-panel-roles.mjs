import assert from 'node:assert/strict';
import {generateKeyPairSync,createHmac} from 'node:crypto';
import worker,{GldPublicCache119} from './worker-instrumentado.mjs';
import fs from 'node:fs';
import {sqliteNamespace,prepareAdvertiserFixture267} from './sqlite-namespace.mjs';
const rows=new Map(),values=new Map(),calls=[],allOperations=[];let revision=0;
const nativePush=calls.push.bind(calls);calls.push=(...entries)=>{allOperations.push(...entries);return nativePush(...entries);};
const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const env={SERVER_SECRET:'test-only',FIREBASE_PROJECT_ID:'test',FIREBASE_CLIENT_EMAIL:'test@test.invalid',FIREBASE_PRIVATE_KEY:privateKey.export({type:'pkcs8',format:'pem'}),GLD_CACHE_KV:{async get(k){return values.get(k)??null},async put(k,v){values.set(k,v)},async delete(k){values.delete(k)},async list({prefix}){return {keys:[...values.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true}}}};
// Una revisión por microsegundo, serializada con la misma precisión que SQLite.
const stamp=n=>'2026-10-12T12:00:00.'+String(n).padStart(6,'0')+'000Z';
function seed(c,id,data){rows.set(c+'/'+id,{id,...data});}
function encode(v){if(v===null)return {nullValue:null};if(Array.isArray(v))return {arrayValue:{values:v.map(encode)}};if(typeof v==='object')return {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,v])=>[k,encode(v)]))}};if(typeof v==='boolean')return {booleanValue:v};if(typeof v==='number')return {integerValue:String(v)};return {stringValue:String(v)};}
function decode(v){if('mapValue'in v)return Object.fromEntries(Object.entries(v.mapValue.fields).map(([k,v])=>[k,decode(v)]));if('arrayValue'in v)return v.arrayValue.values.map(decode);if('nullValue'in v)return null;return v.stringValue??v.booleanValue??Number(v.integerValue);}
function doc(c,id,data){return {updateTime:data._version||stamp(0),name:'projects/test/databases/(default)/documents/'+c+'/'+id,fields:Object.fromEntries(Object.entries(data).filter(([k])=>k!=='id').map(([k,v])=>[k,encode(v)]))};}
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
values.set('farmacias:city:v2:D',JSON.stringify({turnos:[]}));
values.set('publicity:city:v2:D',JSON.stringify({publicidades:[{...rows.get('publicidades/P'),estado:'ACTIVA',media:[rows.get('publicidad_media/M')],segmentacion:[rows.get('publicidad_segmentacion/G')]}]}));
values.set('guide:city:v1:D',JSON.stringify({anunciantes:[{id:'A',nombre:'Farmacia Test',ciudad_id:'D',sedes:[{sede_id:'SED',ciudad_id:'D',estado:'ACTIVA'}]}]}));
values.set('admin:catalogs:v2',JSON.stringify({moderacion_18:[]}));
values.set('catalogs:commerce:v1',JSON.stringify({niveles_anunciante:[{nivel_id:'CONFIG_GENERAL_ANUNCIANTES'}]}));
const original=globalThis.fetch;
globalThis.fetch=async(url,options={})=>{
 const u=new URL(String(url));if(u.host==='oauth2.googleapis.com')return Response.json({access_token:'test',expires_in:3600});assert.equal(u.host,'firestore.googleapis.com');
 const body=options.body?JSON.parse(options.body):null;
 if(u.pathname.endsWith(':batchGet')){return Response.json(body.documents.map(name=>{const path=name.split('/documents/')[1],[c,id]=path.split('/'),row=rows.get(path);calls.push({op:'GET',c,id});const readTime=stamp(++revision);return row?{found:doc(c,id,row),readTime}:{missing:name,readTime};}));}
 if(u.pathname.endsWith(':commit')){
  for(const w of body.writes){const name=w.delete||w.update.name;const path=name.split('/documents/')[1];const current=rows.get(path);const pre=w.currentDocument;
   if(pre?.exists===false&&current||pre?.exists===true&&!current||pre?.updateTime&&pre.updateTime!==(current?._version||stamp(0)))return Response.json({error:{status:'FAILED_PRECONDITION'}},{status:409});
  }
  for(const w of body.writes){const name=w.delete||w.update.name;const path=name.split('/documents/')[1];const [c,id]=path.split('/');calls.push({op:w.delete?'DELETE':'PATCH',c,id});if(w.delete){revision++;rows.delete(path);continue;}const patch=Object.fromEntries(Object.entries(w.update.fields).map(([k,v])=>[k,decode(v)]));seed(c,id,{...rows.get(path),...patch,_version:stamp(++revision)});}
  return Response.json({writeResults:body.writes.map(()=>({updateTime:stamp(revision)}))});
 }
 if(u.pathname.endsWith(':runQuery')){const q=body.structuredQuery,c=q.from[0].collectionId;const f=q.where.fieldFilter;calls.push({op:'query',c});return Response.json([...rows.entries()].filter(([key,row])=>key.startsWith(c+'/')&&(f.op==='ARRAY_CONTAINS'?Array.isArray(row[f.field.fieldPath])&&row[f.field.fieldPath].includes(decode(f.value)):row[f.field.fieldPath]===decode(f.value))).slice(0,q.limit).map(([key,row])=>({document:doc(c,key.split('/')[1],row)})));}
 const path=u.pathname.split('/documents/')[1], [c,id]=path.split('/').map(decodeURIComponent);const method=options.method||'GET';calls.push({op:method,c,id});
 if(method==='GET'&&!id)return Response.json({documents:[...rows.entries()].filter(([key])=>key.startsWith(c+'/')).map(([key,row])=>doc(c,key.split('/')[1],row))});
 if(method==='PATCH'){if(u.searchParams.has('currentDocument.updateTime')&&u.searchParams.get('currentDocument.updateTime')!==(rows.get(c+'/'+id)._version||stamp(0)))return Response.json({error:{status:'FAILED_PRECONDITION'}},{status:409});if(u.searchParams.get('currentDocument.exists')==='false'&&rows.has(c+'/'+id))return Response.json({error:{status:'ALREADY_EXISTS'}},{status:409});const patch=Object.fromEntries(Object.entries(body.fields).map(([k,v])=>[k,decode(v)]));if(patch.vinculos_ciudades&&[...u.searchParams.getAll('updateMask.fieldPaths')].some(x=>x.startsWith('vinculos_ciudades.')))patch.vinculos_ciudades={...rows.get(c+'/'+id)?.vinculos_ciudades,...patch.vinculos_ciudades};seed(c,id,{...rows.get(c+'/'+id),...patch,_version:stamp(++revision)});return Response.json(doc(c,id,rows.get(c+'/'+id)));}
 if(method==='DELETE'){rows.delete(c+'/'+id);return new Response(null,{status:200});}
 const row=rows.get(c+'/'+id);return row?Response.json(doc(c,id,row)):Response.json({error:{message:'not found'}},{status:404});
};

seed('anunciantes','A',{anunciante_id:'A',nombre:'Comercio',ciudad_ids:['D']});
values.set('catalogs:publicidad:v1',JSON.stringify({categorias:[{categoria_id:'CAT',ubicacion_id:'U',nombre:'Deportes'}],ubicaciones:[{ubicacion_id:'U',modulo:'GUIA',nombre:'Guía'}]}));
let token='',publicationVersion='';
async function call(path,body){calls.length=0;let r=await worker.fetch(new Request('https://test.invalid'+path,{method:body?'POST':'GET',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify({...body,declaracion_publicacion:{aceptada:true,version:publicationVersion}})}:{})}),env);if(!body&&r.status===503&&(await r.clone().json()).code==='COMMERCE_COPY_PREPARING'){assert.equal(calls.length,0,'La consulta ausente no puede leer Firestore');await env.GLD_PUBLIC_CACHE.runAlarms();r=await worker.fetch(new Request('https://test.invalid'+path,{headers:token?{Authorization:'Bearer '+token}:{}}),env);}
return {r,j:await r.json(),calls:[...calls]};}
env.GLD_PUBLIC_CACHE=sqliteNamespace(env,GldPublicCache119);
const reports=[],measures=[],physical={get:0,put:0,delete:0,list:0};
globalThis.__circuitCapture=r=>reports.push(structuredClone(r));
for(const method of Object.keys(physical)){const original=env.GLD_CACHE_KV[method].bind(env.GLD_CACHE_KV);env.GLD_CACHE_KV[method]=async(...args)=>{physical[method]++;return original(...args);};}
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
 for(const [sid,role] of [['M','MANAGER'],['D','ADMINISTRADOR']]){
  seed('suscriptores',sid,{mail:sid.toLowerCase()+'@test.invalid',clave:'test-password',activo:true,email_verificado:true});
  seed('suscriptor_anunciante','R'+sid,{suscriptor_id:sid,anunciante_id:'A',rol:role,permisos:'EVENTOS',activo:true});
 }
 seed('anunciantes_administracion','A',{nivel:4,aprobado:true,funcionalidades:'EVENTOS,MODIFICAR'});
 for(const [aid,nivel,role]of [['B',3,'PROPIETARIO'],['C',6,'MANAGER']]){
  seed('anunciantes',aid,{anunciante_id:aid,nombre:'Cuenta '+aid,ciudad_ids:['D']});
  seed('anunciantes_administracion',aid,{nivel,aprobado:true,funcionalidades:'EVENTOS'});
  seed('suscriptor_anunciante','D-'+aid,{suscriptor_id:'D',anunciante_id:aid,rol:role,permisos:'EVENTOS',activo:true});
 }

 values.set('admin:functional-settings:v1',JSON.stringify({revision:1,reglas:{EVENTOS_FREE:{activo:true,altas_mensuales_max:3}}}));
 seed('eventos','VIP',{anunciante_id:'A',evento_id:'VIP',nivel:'VIP',programacion_version:2});
 seed('eventos','FREE',{anunciante_id:'A',evento_id:'FREE',nivel:'FREE',programacion_version:2});
 seed('suscriptor_favoritos','MF',{suscriptor_id:'M',tipo:'EVENTO',referencia_id:'VIP'});
 seed('suscriptor_identidades','MI',{suscriptor_id:'M',kind:'provider',provider:'google.com'});
 seed('suscriptor_identidades','DI',{suscriptor_id:'D',kind:'mail'});
 await prepareAdvertiserFixture267(env,'A','B','C');
 ownerToken=(await ok('owner','/suscriptores',{action:'login',mail:'m@test.invalid',clave:'test-password'})).j.token;
 let denied=await as('owner','/commerce?action=anunciante&advertiserId=A');assert.equal(denied.r.status,403);
 const caps=await ok('owner','/commerce?action=permisos_panel&advertiserId=A');assert.equal(caps.j.id,'A');
 denied=await as('owner','/commerce',{action:'save_ficha',advertiserId:'A',datos:{descripcion:'No autorizado'}});assert.equal(denied.r.status,403);assert(!denied.calls.some(x=>x.op==='PATCH'||x.op==='DELETE'));

 const vip=await ok('owner','/events-new',{action:'getPanelData',advertiserId:'A'});
 assert.deepEqual(vip.j.eventos.map(row=>row.evento_id),['VIP']);
 assert.deepEqual(vip.j.eventos_free,[]);
 assert.equal((await as('owner','/events-new',{action:'getFreeEventsPanelData',advertiserId:'A'})).r.status,403);
 denied=await as('owner','/commerce?action=permisos_panel&advertiserId=OTRO');assert.equal(denied.r.status,403);
 ownerToken=(await ok('owner','/suscriptores',{action:'login',mail:'d@test.invalid',clave:'test-password'})).j.token;
 await ok('owner','/commerce?action=permisos_panel&advertiserId=A');
 const current=(await ok('owner','/commerce?action=anunciante&advertiserId=A')).j.advertiser;
 const terms=await ok('owner','/advertiser/terms');publicationVersion=terms.j.actual?.version||terms.j.terms?.version;assert(publicationVersion);await ok('owner','/advertiser/terms',{aceptada:true,version:terms.j.actual?.version||terms.j.terms?.version||'2026-10-11',hash:terms.j.actual?.hash||terms.j.terms?.hash});
 await ok('owner','/commerce',{action:'save_ficha',advertiserId:'A',datos:{revision_datos:current.revision_datos,descripcion:'Cambio autorizado del administrador'}});
 assert.equal(rows.get('anunciantes/A').descripcion,'Cambio autorizado del administrador');
 for(const [aid,nivel]of [['A',4],['B',3],['C',6],['A',4]]){
  const caps=await ok('owner','/commerce?action=permisos_panel&advertiserId='+aid);
  assert.equal(caps.j.id,aid);assert.equal(caps.j.administracion.nivel,nivel);
 }
 assert.equal((await as('owner','/commerce?action=anunciante&advertiserId=C')).r.status,403);
 const own=await ok('owner','/commerce?action=anunciante&advertiserId=B');assert.equal(own.j.advertiser.id,'B');
 const reopened=await ok('owner','/commerce?action=anunciante&advertiserId=A');
 assert.equal(reopened.j.advertiser.datos.descripcion,'Cambio autorizado del administrador');
 assert.equal(reopened.calls.length,0,'Reabrir la ficha preparada no debe consultar Firestore');

 denied=await as('public','/commerce?action=permisos_panel&advertiserId=A');assert.equal(denied.r.status,401);
 const loginM=clave=>as('public','/suscriptores',{action:'login',mail:'m@test.invalid',clave});
 ownerToken=(await loginM('test-password')).j.token;
 const changed=await ok('owner','/suscriptores',{action:'cambiar_clave',clave_actual:'test-password',clave_nueva:'segunda-clave'});
 assert.deepEqual(changed.calls.map(x=>x.op),['PATCH']);
 assert.equal((await loginM('test-password')).j.success,false);
 ownerToken=(await loginM('segunda-clave')).j.token;
 const removeM=clave_actual=>as('owner','/suscriptores',{action:'eliminar_cuenta',confirmar_eliminacion:true,clave_actual});
 assert.equal((await removeM('test-password')).j.success,false);
 assert(rows.has('suscriptores/M')&&rows.has('suscriptor_anunciante/RM'));
 rows.get('suscriptores/M').nombre='Cambio concurrente';
 rows.get('suscriptores/M')._version=stamp(999);
 const conflict=await removeM('segunda-clave');
 assert.equal(conflict.r.status,409);
 for(const key of ['suscriptores/M','suscriptor_anunciante/RM','suscriptor_favoritos/MF','suscriptor_identidades/MI'])assert(rows.has(key));
 await env.GLD_PUBLIC_CACHE.runAlarms();
 ownerToken=(await loginM('segunda-clave')).j.token;
 const removed=await removeM('segunda-clave');
 assert.equal(removed.r.status,200,JSON.stringify(removed.j));
 assert(!removed.calls.some(x=>['GET','query'].includes(x.op)));
 assert(!rows.has('suscriptores/M')&&!rows.has('suscriptor_anunciante/RM'));
 assert(!rows.has('suscriptor_favoritos/MF')&&!rows.has('suscriptor_identidades/MI'));
 assert(rows.has('suscriptor_identidades/DI'));
 assert(rows.has('suscriptores/D')&&rows.has('suscriptor_anunciante/RD'));
 assert.equal((await loginM('segunda-clave')).j.success,false);
 console.log('PASS manager can read assigned panel capabilities but cannot read/edit ficha; administrator can edit; unrelated advertisers and anonymous requests remain denied.');
}finally{globalThis.fetch=original;delete globalThis.__circuitCapture;}
