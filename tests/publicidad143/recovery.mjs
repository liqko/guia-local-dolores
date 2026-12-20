import assert from 'node:assert/strict';
import {generateKeyPairSync,createHmac} from 'node:crypto';
import worker,{GldPublicCache119} from '../guia/worker-instrumentado.mjs';
import fs from 'node:fs';
import {sqliteNamespace,confirmedEditionFixture} from './namespace.mjs';
import {prepareAdvertiserFixture267,stamp267} from '../guia/sqlite-namespace.mjs';
const rows=new Map(),values=new Map(),calls=[],allOperations=[];let revision=0;
const nativePush=calls.push.bind(calls);calls.push=(...entries)=>{allOperations.push(...entries);return nativePush(...entries);};
const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const env={SERVER_SECRET:'test-only',FIREBASE_PROJECT_ID:'test',FIREBASE_CLIENT_EMAIL:'test@test.invalid',FIREBASE_PRIVATE_KEY:privateKey.export({type:'pkcs8',format:'pem'}),GLD_CACHE_KV:{async get(k){return values.get(k)??null},async put(k,v){values.set(k,v)},async delete(k){values.delete(k)},async list({prefix}){return {keys:[...values.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true}}}};
function seed(c,id,data){rows.set(c+'/'+id,{id,...data});}
function encode(v){if(v===null)return {nullValue:null};if(Array.isArray(v))return {arrayValue:{values:v.map(encode)}};if(typeof v==='object')return {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,v])=>[k,encode(v)]))}};if(typeof v==='boolean')return {booleanValue:v};if(typeof v==='number')return {integerValue:String(v)};return {stringValue:String(v)};}
function decode(v){if('mapValue'in v)return Object.fromEntries(Object.entries(v.mapValue.fields).map(([k,v])=>[k,decode(v)]));if('arrayValue'in v)return v.arrayValue.values.map(decode);if('nullValue'in v)return null;return v.stringValue??v.booleanValue??Number(v.integerValue);}
function doc(c,id,data){return {updateTime:data._version||'2026-10-12T12:00:00.000000Z',name:'projects/test/databases/(default)/documents/'+c+'/'+id,fields:Object.fromEntries(Object.entries(data).filter(([k])=>k!=='id'&&k!=='_version').map(([k,v])=>[k,encode(v)]))};}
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
for(const [collection,id,record] of [['paises','AR',territoryFixture.paises[0]],['provincias','BA',territoryFixture.provincias[0]],['ciudades','D',territoryFixture.ciudades[0]]])seed(collection,id,record);
for(const scope of ['admin','public'])values.set('territorio:'+scope+':v1',JSON.stringify(territoryFixture));
values.set('catalogs:publicidad:v1',JSON.stringify({categorias:[{categoria_id:'CAT'}],ubicaciones:[{ubicacion_id:'U',modulo:'GUIA'}]}));
values.set('farmacias:city:v2:D',JSON.stringify({turnos:[]}));
values.set('publicity:city:v2:D',JSON.stringify({publicidades:[{...rows.get('publicidades/P'),estado:'ACTIVA',media:[rows.get('publicidad_media/M')],segmentacion:[rows.get('publicidad_segmentacion/G')]}]}));
values.set('guide:city:v1:D',JSON.stringify({anunciantes:[{id:'A',nombre:'Farmacia Test',ciudad_id:'D',sedes:[{sede_id:'SED',ciudad_id:'D',estado:'ACTIVA'}]}]}));
values.set('admin:catalogs:v2',JSON.stringify({moderacion_18:[],terminos_busqueda:[],terminos_busqueda_preparado:true}));
values.set('catalogs:commerce:v1',JSON.stringify({segmentos:[],segmentos_publicos:[],categorias:[],actividades_clave:[],acciones:[],nodos:[],niveles_anunciante:[{nivel_id:'CONFIG_GENERAL_ANUNCIANTES'}],prestaciones:[],terminos_busqueda:[],terminos_busqueda_preparado:true}));
const original=globalThis.fetch;
const savedLog=console.log;const logRows=[];console.log=(...args)=>{if(String(args[0]).startsWith('{')){try{logRows.push(JSON.parse(args[0]))}catch{}}else savedLog(...args)};
globalThis.fetch=async(url,options={})=>{
 const u=new URL(String(url));if(u.host==='oauth2.googleapis.com')return Response.json({access_token:'test',expires_in:3600});assert.equal(u.host,'firestore.googleapis.com');
 const body=options.body?JSON.parse(options.body):null;
 if(u.pathname.endsWith(':beginTransaction'))return Response.json({transaction:'fixture-transaction'});
 if(u.pathname.endsWith(':rollback'))return Response.json({});
 if(u.pathname.endsWith(':batchGet')){return Response.json(body.documents.map(name=>{const path=name.split('/documents/')[1],[c,id]=path.split('/'),row=rows.get(path);calls.push({op:'GET',c,id});const readTime='2026-10-12T12:00:00.'+String(++revision).padStart(6,'0')+'Z';return row?{found:doc(c,id,row),readTime}:{missing:name,readTime};}));}
 if(u.pathname.endsWith(':commit')){
  for(const w of body.writes){const name=w.delete||w.update.name;const path=name.split('/documents/')[1];const current=rows.get(path);const pre=w.currentDocument;
   if(pre?.exists===false&&current||pre?.exists===true&&!current||pre?.updateTime&&stamp267(pre.updateTime)!==(current?._version||'2026-10-12T12:00:00.000000Z'))return Response.json({error:{status:'FAILED_PRECONDITION'}},{status:409});
  }
  for(const w of body.writes){const name=w.delete||w.update.name;const path=name.split('/documents/')[1];const [c,id]=path.split('/');calls.push({op:w.delete?'DELETE':'PATCH',c,id});if(w.delete){revision++;rows.delete(path);continue;}const patch=Object.fromEntries(Object.entries(w.update.fields).map(([k,v])=>[k,decode(v)]));seed(c,id,{...rows.get(path),...patch,_version:'2026-10-12T12:00:00.'+String(++revision).padStart(6,'0')+'Z'});}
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
let token='';
async function call(path,body){calls.length=0;const r=await worker.fetch(new Request('https://test.invalid'+path,{method:body?'POST':'GET',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify({...body,declaracion_publicacion:{aceptada:true,version:'2026-10-11'}})}:{})}),env);return {r,j:await r.json(),calls:[...calls]};}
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




const makeKey=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
let broken='';const put=env.GLD_CACHE_KV.put.bind(env.GLD_CACHE_KV);env.GLD_CACHE_KV.put=async(key,...args)=>{if(broken&&key.startsWith(broken))throw Error('KV put() limit exceeded for the day.');return put(key,...args)};
const sourceWrites=()=>allOperations.filter(x=>['PATCH','DELETE'].includes(x.op)).length;
// Insertar las fixtures tardías por la autoridad real, nunca saltando la copia privada.
async function seedConfirmed(collection,id,patch){
 const actor=env.GLD_PUBLIC_CACHE.get(env.GLD_PUBLIC_CACHE.idFromName('internal-role-directory-v192'));
 const response=await actor.fetch(new Request('https://private-roles.internal/',{method:'POST',body:JSON.stringify({op:'private-roles192',kind:'commitPatches',entries:[{collection,id,patch,options:{mustNotExist:true}}]})}));
 const result=await response.json();assert.equal(response.status,200,JSON.stringify(result));assert(rows.has(collection+'/'+id));
}
const realNow=Date.now,edition=confirmedEditionFixture(env);
async function confirmCut(){
 const writes=sourceWrites();
 await edition.advance();
 assert.equal(sourceWrites(),writes,'El corte de publicación no modifica los datos de origen');
}
try{
 Date.now=edition.now;
 seed('anunciantes_administracion','A',{nivel:4,aprobado:true,gold:true,funcionalidades:'PUBLICIDAD,PROMOS,MODIFICAR',promos_cant:3,funcionalidades_config:{PUBLICIDAD:{activas_max:3},PROMOS:{activas_max:3}}});
 values.set('catalogs:promos:v1',JSON.stringify({categorias:[{categoria_id:'PC',nombre:'Ofertas'}]}));


 await ok('admin','/superadmin/guide/rebuild-cache',{});
 // El Worker vigente no entrega una ficha parcial mientras prepara la copia durable.
 const initialDetail=await as('admin','/superadmin/advertisers/A');
 if(initialDetail.r.status===503){
  assert.equal(initialDetail.j.code,'COMMERCE_COPY_PREPARING');
  assert.equal(initialDetail.j.success,false);
  assert(!initialDetail.j.anunciante&&!initialDetail.j.administracion);
  const initialWrites=sourceWrites();
  const logStart=logRows.length;
  await env.GLD_PUBLIC_CACHE.runAlarms();
  assert.equal(sourceWrites(),initialWrites,'La preparación de la copia no modifica datos de origen');
  const attempts=logRows.slice(logStart).filter(row=>row.event==='gld_commerce_preparation209');
  assert(attempts.some(row=>row.status===200),'Recuperación de ficha: '+JSON.stringify(attempts.map(({status,error})=>({status,error}))));
 }else assert.equal(initialDetail.r.status,200);
 // La ficha se recupera con la alarma real del 273, sin preparar previamente sus sedes.
 // Sólo después preparar autoridades restantes para los guardados y lecturas del ensayo.
 const authorityWrites=sourceWrites();
 await prepareAdvertiserFixture267(env);
 assert.equal(sourceWrites(),authorityWrites,'Preparar la autoridad de ensayo no modifica datos de origen');
 let before=(await ok('admin','/superadmin/advertisers/A')).j;
 assert.equal(before.success,true);
 assert(Object.keys(before.anunciante).length>0&&Object.keys(before.administracion).length>0);
 assert(Array.isArray(before.sedes)&&Array.isArray(before.relaciones));
 assert(Object.hasOwn(before,'revision_titularidad'));
 const unavailable=await as('public','/publicidad?action=publicas&ciudad_id=D&modulo=GUIA');
 assert.equal(unavailable.r.status,503);assert.match(unavailable.j.message,/edición pública confirmada/);
 await confirmCut();
 let result=await ok('admin','/superadmin/advertisers/A/commercial',{revision_comercial:before.revision_comercial,gold:true});
 assert.equal(result.j.updated,false);assert.equal(result.j.firestore_writes,0);assert.equal(result.calls.filter(x=>x.op==='PATCH').length,0);console.log('PASS commercial equivalent save causes no source write');
 broken='publicity:contract:v101:';
 result=await as('admin','/superadmin/advertisers/A/commercial',{revision_comercial:before.revision_comercial,funcionalidades_config:{PUBLICIDAD:{activas_max:2},PROMOS:{activas_max:3}}});
 assert.equal(result.r.status,503);assert.equal(rows.get('anunciantes_administracion/A').funcionalidades_config.PUBLICIDAD.activas_max,2);
 const wrote=sourceWrites();env.GLD_PUBLIC_CACHE.evict('guide-save-v132:A');broken='';await env.GLD_PUBLIC_CACHE.runAlarms();assert.equal(sourceWrites(),wrote);assert.equal(JSON.parse(values.get('publicity:contract:v101:A')).activas_max,2);console.log('PASS commercial contract recovered from committed source after actor restart, no repeated source mutation');
 ownerToken=(await ok('public','/suscriptores',{action:'login',mail:'persona@test.invalid',clave:'test-password'})).j.token;
 const pubKey=makeKey(1),pubId='PUB-'+pubKey;
 const publication={action:'guardar',advertiserId:'A',request_key:pubKey,payload:{titulo:'Publicidad nueva',nombre_interno:'Biblioteca',formato:'IMAGEN',ciudades:['D'],categorias:['U:CAT'],media:[{url:'https://example.invalid/ad.jpg'}]}};
 broken='publicity:private:v101:';result=await as('owner','/publicidad',publication);assert.equal(result.r.status,503,JSON.stringify(result.j));assert.equal(result.j.code,'PUBLICATION_SYNC_PENDING');assert(rows.has('publicidades/'+pubId));
 const pubWrites=sourceWrites();env.GLD_PUBLIC_CACHE.evict('guide-save-v132:A');broken='';await env.GLD_PUBLIC_CACHE.runAlarms();assert.equal(sourceWrites(),pubWrites);result=await ok('owner','/publicidad',publication);assert(result.j.operation_recovered);assert.equal(sourceWrites(),pubWrites);assert.equal(result.j.publicidad_id,pubId);
 const collision=await as('owner','/publicidad',{...publication,payload:{...publication.payload,titulo:'Otro cambio'}});assert.equal(collision.r.status,409);console.log('PASS reused operation key with different content is rejected');
 const countBeforeUnauthorized=sourceWrites();token='';let denied=await call('/publicidad',publication);assert.equal(denied.r.status,401);assert.equal(sourceWrites(),countBeforeUnauthorized);console.log('PASS unauthenticated replay cannot read receipt or mutate source');
 assert(!(await ok('public','/publicidad?action=publicas&ciudad_id=D&modulo=GUIA')).j.publicidades.some(p=>p.publicidad_id===pubId),'Alta no publicada antes del corte');
 await confirmCut();
 const shown=(await ok('public','/publicidad?action=publicas&ciudad_id=D&modulo=GUIA')).j.publicidades;assert(shown.some(p=>p.publicidad_id===pubId));console.log('PASS Publicidad source/state commit survives publication failure, restart and replay without duplicate save');
 const publicAds=async()=> (await ok('public','/publicidad?action=publicas&ciudad_id=D&modulo=GUIA')).j.publicidades;
 const applyAd=async action=>ok('admin','/superadmin/publicidad',{publicidad_id:pubId,action});
 const adRow=()=>rows.get('publicidades/'+pubId);
 assert.equal(adRow().estado,'ACTIVA');
 const beforePause=await publicAds();
 assert(beforePause.some(row=>row.publicidad_id===pubId));
 await applyAd('pausar');
 assert.equal(adRow().administracion_publicacion.estado,'PAUSADA');
 assert.equal(adRow().estado,'ACTIVA');
 assert(!(await publicAds()).some(row=>row.publicidad_id===pubId));
 await ok('owner','/publicidad',{...publication,request_key:makeKey(91),payload:{...publication.payload,publicidad_id:pubId,titulo:'Edición durante pausa'}});
 assert.equal(adRow().titulo,'Edición durante pausa');
 assert.equal(adRow().administracion_publicacion.estado,'PAUSADA');
 assert(!(await publicAds()).some(row=>row.publicidad_id===pubId));
 const retained=await ok('owner','/publicidad',{action:'actualizar_activos',advertiserId:'A',publicidad_ids:[pubId]});
 assert.equal(retained.j.sin_cambios,true);
 assert(!(await publicAds()).some(row=>row.publicidad_id===pubId));
 await applyAd('bloquear');
 assert.equal((await as('owner','/publicidad',{...publication,request_key:makeKey(90),payload:{...publication.payload,publicidad_id:pubId,titulo:'Edición bloqueada'}})).r.status,403);
 await applyAd('suspender');
 assert.equal(adRow().administracion_publicacion.estado,'SUSPENDIDA');
 assert.equal((await as('owner','/publicidad',{action:'eliminar',advertiserId:'A',publicidad_id:pubId})).r.status,403);
 await applyAd('levantar_restriccion');
 assert.equal(adRow().administracion_publicacion.estado,'LIBRE');
 assert((await publicAds()).some(row=>row.publicidad_id===pubId));
 console.log('PASS Publicidad authenticated: libre, pausa, bloqueo, suspensión y levantamiento no mezclan selección ni autoridad');

 const promoBody={action:'createpromo',advertiserId:'A',operation_id:makeKey(2),payload:{promo:'Promo nueva',ciudad_id:'D',categoria_id:'PC',desde:'2026-10-01',hasta:'2030-10-31'}};
 broken='admin:promos:item:v91:';result=await as('owner','/promos',promoBody);assert.equal(result.r.status,503,JSON.stringify(result.j));const promo=[...rows.values()].find(p=>p.promo==='Promo nueva');assert(promo);
 const promoWrites=sourceWrites();env.GLD_PUBLIC_CACHE.evict('guide-save-v132:A');broken='';await env.GLD_PUBLIC_CACHE.runAlarms();assert.equal(sourceWrites(),promoWrites);result=await ok('owner','/promos',promoBody);assert(result.j.operation_recovered);assert.equal(sourceWrites(),promoWrites);assert.equal(result.j.promo_id,promo.promo_id);console.log('PASS Promos create publishes committed source after restart and retry does not create another promo');
 const promotionVisible=async()=> (await ok('public','/promos?ciudad_id=D')).j.promos.find(p=>p.promo_id===promo.promo_id);
 assert(!await promotionVisible(),'Alta recuperada no publicada antes del corte');
 await confirmCut();
 assert.equal((await promotionVisible()).promo,'Promo nueva');
 const editPromo={action:'updatepromo',advertiserId:'A',operation_id:makeKey(10),payload:{promo_id:promo.promo_id,promo:'Promo editada'}};
 const administerPromo=action=>ok('admin','/superadmin/publications/recent',{collection:'promos',id:promo.promo_id,action});
 await ok('owner','/promos',editPromo);
 assert.equal((await promotionVisible()).promo,'Promo nueva','Se conserva el contenido confirmado hasta el corte');
 await confirmCut();
 assert.equal((await promotionVisible()).promo,'Promo editada');
 await administerPromo('bloquear');
 assert(!await promotionVisible());
 assert.equal((await as('owner','/promos',{...editPromo,operation_id:makeKey(11),payload:{...editPromo.payload,promo:'Edición no permitida'}})).r.status,403);
 await administerPromo('levantar_restriccion');
 assert.equal((await promotionVisible()).promo,'Promo editada');
 console.log('PASS Promo autenticada se edita, respeta el bloqueo y sólo Gran Hermano levanta la restricción');
 broken='admin:promos:item:v91:';const remove={action:'deletepromo',advertiserId:'A',operation_id:makeKey(3),payload:{promo_id:promo.promo_id}};result=await as('owner','/promos',remove);assert.equal(result.r.status,503);assert(!rows.has('promos/'+promo.promo_id));const deletedWrites=sourceWrites();broken='';env.GLD_PUBLIC_CACHE.evict('guide-save-v132:A');await env.GLD_PUBLIC_CACHE.runAlarms();result=await ok('owner','/promos',remove);assert(result.j.operation_recovered);assert.equal(sourceWrites(),deletedWrites);assert(!(await ok('public','/promos?ciudad_id=D')).j.promos.some(p=>p.promo_id===promo.promo_id));console.log('PASS Promos delete recovery removes old-city projection without repeating source delete');
 broken='publicity:private:v101:';const removeOld={action:'eliminar',advertiserId:'A',operation_id:makeKey(4),publicidad_id:'P'};result=await as('owner','/publicidad',removeOld);assert.equal(result.r.status,503,JSON.stringify(result.j));assert(!rows.has('publicidades/P'));broken='';env.GLD_PUBLIC_CACHE.evict('guide-save-v132:A');await env.GLD_PUBLIC_CACHE.runAlarms();result=await ok('owner','/publicidad',removeOld);assert(result.j.operation_recovered);assert(!(await ok('public','/publicidad?action=publicas&ciudad_id=D&modulo=GUIA')).j.publicidades.some(p=>p.publicidad_id==='P'));console.log('PASS legacy Publicidad deletion preserves old segmentation for recovery');

 // Permission checks remain outside replay, including a formerly valid receipt.
 // Automatic recovery is bounded and retains its durable job; a later request resumes it.

 await seedConfirmed('promos','BUDGET',{promo_id:'BUDGET',anunciante_id:'A',promo:'Budget',ciudad_id:'D',categoria_id:'PC',pausado:false});
 const budget={action:'updatepromo',advertiserId:'A',operation_id:makeKey(5),payload:{promo_id:'BUDGET',promo:'Budget cambiado'}};
 broken='admin:promos:item:v91:';result=await as('owner','/promos',budget);assert.equal(result.r.status,503);const budgetWrites=sourceWrites();
 const blockedCommercial=await as('admin','/superadmin/advertisers/A/commercial',{revision_comercial:'0'.repeat(64),gold:false});assert.equal(blockedCommercial.r.status,503);assert.equal(blockedCommercial.j.previous_operation_pending,true);assert.equal(sourceWrites(),budgetWrites);assert.equal(await env.GLD_PUBLIC_CACHE.job('guide-save-v132:A'),undefined);
 for(let i=0;i<7;i++)await env.GLD_PUBLIC_CACHE.runAlarms();assert.equal(sourceWrites(),budgetWrites);assert((await env.GLD_PUBLIC_CACHE.businessJob('guide-save-v132:A')).attempts>=6);assert.equal(await env.GLD_PUBLIC_CACHE.alarmAt('guide-save-v132:A'),null);
 broken='';result=await ok('owner','/promos',budget);assert(result.j.operation_recovered);assert.equal(sourceWrites(),budgetWrites);console.log('PASS quota exhaustion stops automatic attempts at six, retains intent and resumes without source rewrite');
 const normalCreate={action:'createpromo',advertiserId:'A',operation_id:makeKey(6),payload:{promo:'Source no aplicado',ciudad_id:'D',categoria_id:'PC'}};
 const mockFetch=globalThis.fetch;globalThis.fetch=async(url,options={})=>{
  const isPromoPatch=options.method==='PATCH'&&String(url).includes('/documents/promos/');
  const isPromoCommit=String(url).endsWith(':commit')&&JSON.parse(options.body||'{}').writes?.some(write=>write.update?.name.includes('/documents/promos/'));
  return isPromoPatch||isPromoCommit?Response.json({error:{message:'Injected source failure'}},{status:503}):mockFetch(url,options);
 };
 result=await as('owner','/promos',normalCreate);assert.equal(result.r.status,503);globalThis.fetch=mockFetch;const beforeRecovery=sourceWrites();await env.GLD_PUBLIC_CACHE.runAlarms();result=await as('owner','/promos',normalCreate);assert.equal(result.r.status,409);assert.equal(result.j.code,'PUBLICATION_OPERATION_REVIEW');assert.equal(sourceWrites(),beforeRecovery);assert(!rows.has('promos/PRO-'+makeKey(6)));console.log('PASS failed source is never replayed or reported as committed');

 const adminDelete={action:'borrar',promo_id:'BUDGET',advertiserId:'A',operation_id:makeKey(7)};
 broken='admin:promos:item:v91:';result=await as('admin','/superadmin/promos',adminDelete);assert.equal(result.r.status,503);const adminDeletes=sourceWrites();broken='';env.GLD_PUBLIC_CACHE.evict('guide-save-v132:A');await env.GLD_PUBLIC_CACHE.runAlarms();result=await ok('admin','/superadmin/promos',adminDelete);assert.equal(result.j.deleted,true);assert.equal(sourceWrites(),adminDeletes);console.log('PASS Gran Hermano deletion replay preserves the source tombstone');
 const staleWrites=sourceWrites();result=await as('admin','/superadmin/advertisers/A/commercial',{revision_comercial:before.revision_comercial,gold:false});assert.equal(result.r.status,409);assert.equal(sourceWrites(),staleWrites);console.log('PASS stale commercial revision still rejects overwrite without source write');
 // Saved-packet reads survive instance eviction without rebuilding the entity list.
 for(const key of ['publicity:city:v2:D','promos:city:v1:D']){
  env.GLD_PUBLIC_CACHE.evict('public-city-v119:'+key);const path=key.startsWith('publicity')?'/publicidad?action=publicas&ciudad_id=D&modulo=GUIA':'/promos?ciudad_id=D';
  const out=await ok('public',path),meter=JSON.parse(decodeURIComponent(out.r.headers.get('X-GLD-Consumption')));const module=key.startsWith('promos')?'promos':'publicity';assert(meter.cloudflare.public_store.components.some(c=>c.module===module&&c.reads?.some(r=>r.source==='prepared-veto235')));assert(!meter.cloudflare.public_store.components.some(c=>c.module===module&&c.reads?.some(r=>r.source==='saved-packet')));assert.equal(meter.cloudflare.kv.get_calls,0);assert.equal(meter.cloudflare.public_store.rows_written,0);assert.equal(meter.firestore.read_calls,0);
 }
 console.log('PASS Publicidad and Promos cold reads use their authorized saved projection without source reads or writes');


 const recentCreate={action:'createpromo',advertiserId:'A',operation_id:makeKey(8),payload:{promo:'Recientes',ciudad_id:'D',categoria_id:'PC'}};
 const recentId='PRO-'+makeKey(8);
 env.GLD_PUBLIC_CACHE.failSql=sql=>/^INSERT OR REPLACE INTO gh_recent267\b/.test(sql);
 result=await as('owner','/promos',recentCreate);assert.equal(result.r.status,503,JSON.stringify(result.j));assert(rows.has('promos/'+recentId));
 const recentWrites=sourceWrites();env.GLD_PUBLIC_CACHE.failSql=null;env.GLD_PUBLIC_CACHE.evict('guide-save-v132:A');await env.GLD_PUBLIC_CACHE.runAlarms();
 result=await ok('owner','/promos',recentCreate);assert(result.j.operation_recovered);assert.equal(sourceWrites(),recentWrites);
 const recentResponse=await env.GLD_PUBLIC_CACHE.get(env.GLD_PUBLIC_CACHE.idFromName('city-book-shared-v1')).fetch(new Request('https://private-daily.internal/',{method:'POST',body:JSON.stringify({op:'private-subscribers-daily195',action:'recent-item',input:{key:'promos/'+recentId}})}));
 assert.equal(recentResponse.status,200);assert.equal((await recentResponse.json()).value?.id,recentId);
 assert(!values.has('publication:recent:latest:v77:promos:'+recentId),'No duplicar el diario SQLite en KV');
 console.log('PASS failure before recent-publication copy also restores public projection and recent index without source rewrite');
 const beforeStatus={...physical},sourceBeforeStatus=sourceWrites();const status=await ok('admin','/superadmin/advertisers/A/recovery-status');assert.equal(status.j.business_pending,null);assert.equal(status.j.safe_to_restore_140_for_this_advertiser,true);assert.equal(sourceWrites(),sourceBeforeStatus);assert.equal(physical.put,beforeStatus.put);assert.equal(physical.delete,beforeStatus.delete);console.log('PASS scoped recovery status is read-only with no source or KV mutations');
 console.log('PASS business recovery suite');

 const beforeAuthorityDelete=rows.get('publicidad_estado/A');
 assert(beforeAuthorityDelete.guardadas.includes(pubId));
 await applyAd('eliminar');
 assert.equal(adRow().administracion_publicacion.estado,'ELIMINADA');
 const usageAfter=rows.get('publicidad_estado/A');
 assert(!usageAfter.guardadas.includes(pubId)&&!usageAfter.activas.includes(pubId));
 assert.equal(usageAfter.iniciales_usadas,beforeAuthorityDelete.iniciales_usadas);
 assert(!(await publicAds()).some(row=>row.publicidad_id===pubId));


 const reviewedId='REVIEW-ADS';
 const reviewed={anunciante_id:'A',publicidad_id:reviewedId,titulo:'En revisión',estado:'ACTIVA',contenido_adulto:true,revision_adulto:'PENDIENTE',estado_moderacion:'PENDIENTE',relaciones_version:2,media:[],segmentacion:[{ciudad_id:'D'}]};
 await seedConfirmed('publicidades',reviewedId,reviewed);
 await ok('admin','/superadmin/adult-review',{tipo:'PUBLICIDAD',id:reviewedId,decision:'RECHAZAR'});
 assert.equal(rows.get('publicidades/'+reviewedId).estado_moderacion,'RECHAZADO');
 await ok('admin','/superadmin/publicidad',{publicidad_id:reviewedId,action:'pausar'});
 assert.equal(rows.get('publicidades/'+reviewedId).estado_moderacion,'RECHAZADO');
 assert.equal(rows.get('publicidades/'+reviewedId).administracion_publicacion.estado,'PAUSADA');
 assert(!(await publicAds()).some(row=>row.publicidad_id===reviewedId));
 console.log('PASS sexto estado: rechazo legado y pausa administrativa permanecen separados');

 const residualId='RESIDUAL-ADS';
 const residual={publicidad_id:residualId,anunciante_id:'A',estado:'ACTIVA',segmentacion:[{ciudad_id:'D',ubicacion_id:'U',categoria_id:'CAT'}],media:[]};
 values.set('publicity:private:v101:'+residualId,JSON.stringify(residual));
 assert(!rows.has('publicidades/'+residualId));
 await ok('admin','/superadmin/publicidad',{publicidad_id:residualId,action:'eliminar'});
 assert.equal(rows.get('publicidades/'+residualId).administracion_publicacion.estado,'ELIMINADA');
 assert(JSON.parse(values.get('publicity:private:v101:'+residualId)).eliminada);
 console.log('PASS baja administrativa y baja residual de Publicidad preservan tombstone y liberan selección/biblioteca');
}finally{Date.now=realNow;globalThis.fetch=original;delete globalThis.__circuitCapture;console.log=savedLog;fs.mkdirSync('docs/evidencias',{recursive:true});fs.writeFileSync('docs/evidencias/publicidad143-local-recovery.json',JSON.stringify({environment:'LOCAL_NOT_PRODUCTION_BILLING',reports:logRows},null,2));}
