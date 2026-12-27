import assert from 'node:assert/strict';
import {generateKeyPairSync,createHmac} from 'node:crypto';
import worker,{GldPublicCache119} from '../guia/worker-instrumentado.mjs';
import fs from 'node:fs';
import {sqliteNamespace,confirmedEditionFixture} from '../publicidad143/namespace.mjs';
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
values.set('territorio:public:v1',JSON.stringify({version:1,ciudades:[{ciudad_id:'D',ciudad_visible:'DOLORES'}]}));
values.set('catalogs:publicidad:v1',JSON.stringify({categorias:[{categoria_id:'CAT'}],ubicaciones:[{ubicacion_id:'U',modulo:'GUIA'}]}));
values.set('farmacias:city:v2:D',JSON.stringify({turnos:[]}));
values.set('publicity:city:v2:D',JSON.stringify({publicidades:[{...rows.get('publicidades/P'),estado:'ACTIVA',media:[rows.get('publicidad_media/M')],segmentacion:[rows.get('publicidad_segmentacion/G')]}]}));
values.set('guide:city:v1:D',JSON.stringify({anunciantes:[{id:'A',nombre:'Farmacia Test',ciudad_id:'D',sedes:[{sede_id:'SED',ciudad_id:'D',estado:'ACTIVA'}]}]}));
values.set('admin:catalogs:v2',JSON.stringify({moderacion_18:[]}));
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
  const commitVersion='2026-10-12T12:00:00.'+String(++revision).padStart(6,'0')+'Z';
  for(const w of body.writes){const name=w.delete||w.update.name;const path=name.split('/documents/')[1];const [c,id]=path.split('/');calls.push({op:w.delete?'DELETE':'PATCH',c,id});if(w.delete){rows.delete(path);continue;}const patch=Object.fromEntries(Object.entries(w.update.fields).map(([k,v])=>[k,decode(v)]));seed(c,id,{...rows.get(path),...patch,_version:commitVersion});}
  return Response.json({writeResults:body.writes.map(()=>({updateTime:commitVersion}))});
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
function interruptRecentSync(){
 const cache=env.GLD_PUBLIC_CACHE,get=cache.get;
 let interrupted=false;
 cache.get=function(id){
  const stub=get.call(this,id);
  return {async fetch(request){
   if((await request.clone().json()).action==='sync-recent'){
    interrupted=true;
    throw Error('Interrupción de sync-recent');
   }
   return stub.fetch(request);
  }};
 };
 return ()=>{cache.get=get;assert(interrupted,'Se debe interrumpir sync-recent');};
}
const sourceWrites=()=>allOperations.filter(x=>['PATCH','DELETE'].includes(x.op)).length;
// Los cortes simulados deben permanecer en el mismo mes para probar el cupo tras la baja.
const realNow=Date.now,edition=confirmedEditionFixture(env,Date.parse('2026-12-02T12:00:00Z'));
async function confirmCut(){
 const writes=sourceWrites();
 await edition.advance();
 assert.equal(sourceWrites(),writes,'El corte no modifica los datos de origen');
}
try{
 Date.now=edition.now;
 seed('anunciantes','A',{anunciante_id:'A',nombre:'Comercio',ciudad_id:'D',ciudad_ids:['D']});
 seed('anunciantes_administracion','A',{nivel:4,aprobado:true,funcionalidades:'EVENTOS,EVENTOS_FREE,ACTIVIDADES,MODIFICAR',actividades_cant:3,eventos_cant:20,eventos_free_cant:2,funcionalidades_config:{EVENTOS:{cantidad:20},EVENTOS_FREE:{cantidad:2,sin_limites:false}}});
 values.set('territorio:public:v1',JSON.stringify({ciudades:[{ciudad_id:'D',provincia_id:'BA',pais_id:'ARG'},{ciudad_id:'E',provincia_id:'BA',pais_id:'ARG'},{ciudad_id:'F',provincia_id:'COR',pais_id:'ARG'},{ciudad_id:'B',provincia_id:'SP',pais_id:'BRA'}]}));
 values.set('catalogs:eventos:v1',JSON.stringify({categorias:['Cultura'],lugares:[],partners:[]}));
 values.set('admin:functional-settings:v1',JSON.stringify({revision:1,reglas:{EVENTOS_FREE:{altas_mensuales_max:2},EVENTOS:{altas_mensuales_max:20}}}));
 for(const city of JSON.parse(values.get('territorio:public:v1')).ciudades)seed('ciudades',city.ciudad_id,{...city,activo:true});
 await prepareAdvertiserFixture267(env,'A');
 const inbox=await env.GLD_PUBLIC_CACHE.get('city-book-shared-v1').fetch(new Request('https://private-daily.internal/',{method:'POST',body:JSON.stringify({op:'private-subscribers-daily195',action:'prepare-reviews267'})}));
 assert.equal(inbox.status,200);
 ownerToken=(await ok('public','/suscriptores',{action:'login',mail:'persona@test.invalid',clave:'test-password'})).j.token;
 await confirmCut();
 const event=(name,scope)=>({nombre_evento:name,categoria:'Cultura',ciudad_id:'VIRTUAL',modalidad:'VIRTUAL',tipo_lugar:'VIRTUAL',lugar:'Virtual',fecha_desde:'2027-02-23',fecha_hasta:'',url_virtual:'https://example.invalid/join',descripcion:'Evento de prueba local',acepta_responsabilidad:true,programacion:[],...(scope?{alcance_publicacion:scope}:{})});
 const visible=async(city,id)=>!!(await ok('public','/events-new?ciudad_id='+city)).j.events.find(e=>e.evento_id===id);
 const create=async(level,name,scope,key)=>ok('owner','/events-new',{action:level==='FREE'?'createFreeEvent':'createVipEvent',advertiserId:'A',payload:event(name,scope),operation_id:makeKey(key)});
 let created=await create('FREE','Ciudad predeterminada',null,1),id=created.j.evento_id;
 assert.equal(rows.get('eventos/'+id).alcance_publicacion.ciudad_id,'D');assert(!await visible('D',id));assert(!await visible('B',id));
 let writes=sourceWrites();await create('FREE','Ciudad predeterminada',null,1);assert.equal(sourceWrites(),writes);console.log('PASS FREE default advertiser city and identified replay without source writes');
 const cityFreeId=id,scopes=[];
 for(const [mode,scope,yes,no,key]of [
  ['manual',{modo:'CIUDADES',ciudades:['D','B']},['D','B'],['E','F'],2],
  ['province',{modo:'PROVINCIA',provincia_id:'BA',pais_id:'ARG'},['D','E'],['F','B'],3],
  ['country',{modo:'PAIS',pais_id:'ARG'},['D','E','F'],['B'],4],
  ['global',{modo:'TODAS'},['D','E','F','B'],[],5]
 ]){
  const made=await create('VIP',mode,scope,key);for(const city of [...yes,...no])assert(!await visible(city,made.j.evento_id),mode+' antes del corte '+city);scopes.push({mode,yes,no,id:made.j.evento_id});
 }
 await confirmCut();
 assert(await visible('D',cityFreeId));assert(!await visible('B',cityFreeId));
 for(const {mode,yes,no,id} of scopes){for(const city of yes)assert(await visible(city,id),mode+' '+city);for(const city of no)assert(!await visible(city,id),mode+' '+city);console.log('PASS VIP '+mode+' scope');}
 writes=sourceWrites();const invalid=await as('owner','/events-new',{action:'createVipEvent',advertiserId:'A',payload:event('Invalid',{modo:'PROVINCIA',provincia_id:'BA',pais_id:'BRA'}),operation_id:makeKey(6)});assert.equal(invalid.r.status,400);assert.equal(sourceWrites(),writes);console.log('PASS invalid geographic combination rejected before writing');
 let result=await ok('owner','/events-new',{action:'updateFreeEvent',advertiserId:'A',payload:{evento_id:cityFreeId,alcance_publicacion:{modo:'TODAS'}},operation_id:makeKey(7)});assert(!await visible('B',cityFreeId));await confirmCut();assert(await visible('B',cityFreeId));
 writes=sourceWrites();result=await ok('owner','/events-new',{action:'updateFreeEvent',advertiserId:'A',payload:{evento_id:cityFreeId,alcance_publicacion:{modo:'TODAS',version:1}},operation_id:makeKey(8)});assert.equal(result.j.updated,false);assert.equal(sourceWrites(),writes);console.log('PASS scope change and canonical equivalent save with no source mutation');
 await ok('owner','/events-new',{action:'pauseFreeEvent',advertiserId:'A',payload:{evento_id:cityFreeId,pausado:true},operation_id:makeKey(9)});assert(!await visible('D',cityFreeId));
 await ok('owner','/events-new',{action:'pauseFreeEvent',advertiserId:'A',payload:{evento_id:cityFreeId,pausado:false},operation_id:makeKey(10)});assert(await visible('D',cityFreeId));console.log('PASS pause and resume preserve scope');
 // Interrupt after the authoritative write, before its recent/public copies.
 let restoreRecent=interruptRecentSync();
 result=await as('owner','/events-new',{action:'createVipEvent',advertiserId:'A',payload:event('Recover',{modo:'CIUDAD',ciudad_id:'E'}),operation_id:makeKey(11)});assert.equal(result.r.status,503,JSON.stringify(result.j));
 const recovered=[...rows.values()].find(r=>r.nombre_evento==='Recover');assert(recovered);writes=sourceWrites();
 env.GLD_PUBLIC_CACHE.evict('guide-save-v132:A');restoreRecent();await env.GLD_PUBLIC_CACHE.runAlarms();assert.equal(sourceWrites(),writes);assert(!await visible('E',recovered.evento_id));assert(!await visible('B',recovered.evento_id));
 result=await ok('owner','/events-new',{action:'createVipEvent',advertiserId:'A',payload:event('Recover',{modo:'CIUDAD',ciudad_id:'E'}),operation_id:makeKey(11)});assert(result.j.operation_recovered);assert.equal(sourceWrites(),writes);await confirmCut();assert(await visible('E',recovered.evento_id));assert(!await visible('B',recovered.evento_id));console.log('PASS source-to-public recovery after eviction and replay without repeated source writes');
 await ok('owner','/events-new',{action:'deleteVipEvent',advertiserId:'A',payload:{evento_id:recovered.evento_id},operation_id:makeKey(12)});assert(!await visible('E',recovered.evento_id));console.log('PASS delete removes scoped publication');
 // Full public packets survive actor restarts; this is a fixture counter, not billing.
 await visible('D',cityFreeId);
 for(const key of ['events:city:v2:D','events:city:v2:VIRTUAL'])env.GLD_PUBLIC_CACHE.evict('public-city-v119:'+key);
 let before={...env.GLD_PUBLIC_CACHE.counts};const startCalls=allOperations.length;const kvBefore={...physical};
 const cold=await ok('public','/events-new?ciudad_id=D');
 const after=env.GLD_PUBLIC_CACHE.counts;const measure={test:'persistent public event read after actor eviction',sql_fixture:{rows_read:after.sqlRead-before.sqlRead,rows_written:after.sqlWritten-before.sqlWritten},kv:Object.fromEntries(Object.keys(physical).map(k=>[k,physical[k]-kvBefore[k]])),firestore:allOperations.slice(startCalls)};
 const meter=JSON.parse(decodeURIComponent(cold.r.headers.get('X-GLD-Consumption')));
 const archive=meter.cloudflare.public_store.components.find(component=>component.operation==='city-book-archive-read232');
 measure.confirmed_edition=archive??null;
 console.log('CONFIRMED_EVENT_READ',JSON.stringify(measure));
 assert.equal(measure.firestore.length,0);assert.equal(measure.sql_fixture.rows_written,0);
 // Una edición de un bloque: checkpoint (2), respaldo (1), cabecera y cuerpo (2), más el territorio
 // reducido que necesita el alcance virtual de Eventos (1); no se leen dependencias de otros módulos.
 // Los vetos se leen de la cabecera preparada de cada copia: Dolores y VIRTUAL, una fila cada una.
 assert(archive,'Debe verificarse la edición confirmada');
 assert.equal(archive.rows_read,6);
 assert.equal(measure.sql_fixture.rows_read-archive.rows_read,2);
 assert.equal(measure.sql_fixture.rows_read,8);
 assert.equal(measure.kv.get,0,'La confirmación no consulta KV');
 assert.equal(measure.kv.put,0);assert.equal(measure.kv.delete,0);assert.equal(measure.kv.list,0);
 assert(cold.j.events.length);console.log('PASS lectura confirmada: archivo y territorio 6 filas, vetos 2 filas, cero KV, escrituras y Firestore');
 fs.writeFileSync('docs/evidencias/eventos145-local-consumption.json',JSON.stringify(measure,null,2));
 token='';result=await call('/events-new',{action:'deleteFreeEvent',advertiserId:'A',payload:{evento_id:cityFreeId},operation_id:makeKey(13)});assert.equal(result.r.status,401);console.log('PASS anonymous mutation rejected');
 const vip=await create('VIP','Concurrent',{modo:'CIUDAD',ciudad_id:'D'},14),vipId=vip.j.evento_id,stale=vip.j.evento.revision_evento145;
 await ok('owner','/events-new',{action:'updateVipEvent',advertiserId:'A',payload:{evento_id:vipId,nombre_evento:'New title',revision_evento145:stale},operation_id:makeKey(15)});
 writes=sourceWrites();const conflict=await as('owner','/events-new',{action:'updateVipEvent',advertiserId:'A',payload:{evento_id:vipId,nombre_evento:'Stale title',revision_evento145:stale},operation_id:makeKey(16)});assert.equal(conflict.r.status,409);assert.equal(sourceWrites(),writes);console.log('PASS stale editor cannot overwrite a newer VIP event');
 // Existing Gran Hermano moderation keeps the selected distribution.
 const moderationStart=allOperations.length;
 await ok('admin','/superadmin/moderation/resolve',{tipo:'EVENTO',id:vipId,decision:'RECHAZAR',operation_id:makeKey(17)});assert(!await visible('D',vipId));
 await ok('admin','/superadmin/moderation/resolve',{tipo:'EVENTO',id:vipId,decision:'APROBAR',operation_id:makeKey(18)});assert(!await visible('D',vipId));await confirmCut();assert(await visible('D',vipId));assert(!await visible('B',vipId));
 writes=sourceWrites();await ok('admin','/superadmin/moderation/resolve',{tipo:'EVENTO',id:vipId,decision:'APROBAR',operation_id:makeKey(19)});assert.equal(sourceWrites(),writes);console.log('PASS GH approve/reject preserve scope; repeated decision has no source write');
 assert.deepEqual(allOperations.slice(moderationStart).filter(x=>['GET','query'].includes(x.op)),[]);
 // A second owner is not authorized for this advertiser's event or receipt.
 seed('suscriptores','T',{mail:'other@test.invalid',activo:true});const deniedToken=sign({sid:'T',tipo:'SUSCRIPTOR',persistent:true,sv:0});token=deniedToken;writes=sourceWrites();const denied=await call('/events-new',{action:'updateVipEvent',advertiserId:'A',payload:{evento_id:vipId,nombre_evento:'Not allowed'},operation_id:makeKey(15)});assert([401,403].includes(denied.r.status));assert.equal(sourceWrites(),writes);console.log('PASS unrelated subscriber cannot access mutation or replay');
 restoreRecent=interruptRecentSync();
 result=await as('owner','/events-new',{action:'createFreeEvent',advertiserId:'A',payload:{...event('Free recover',{modo:'CIUDAD',ciudad_id:'D'}),confirmar_similar:true},operation_id:makeKey(20)});assert.equal(result.r.status,503);const freeRecovery=[...rows.values()].find(r=>r.nombre_evento==='Free recover');assert(freeRecovery);writes=sourceWrites();env.GLD_PUBLIC_CACHE.evict('guide-save-v132:A');restoreRecent();await env.GLD_PUBLIC_CACHE.runAlarms();assert.equal(sourceWrites(),writes);assert(!await visible('D',freeRecovery.evento_id));await confirmCut();assert(await visible('D',freeRecovery.evento_id));
 await ok('owner','/events-new',{action:'deleteFreeEvent',advertiserId:'A',payload:{evento_id:freeRecovery.evento_id},operation_id:makeKey(21)});assert.equal(rows.get('eventos/'+freeRecovery.evento_id).eliminado,true);assert(!await visible('D',freeRecovery.evento_id));writes=sourceWrites();
 result=await as('owner','/events-new',{action:'createFreeEvent',advertiserId:'A',payload:{...event('Over monthly quota',{modo:'CIUDAD',ciudad_id:'D'}),confirmar_similar:true},operation_id:makeKey(22)});assert.notEqual(result.j.success,true);assert.equal(sourceWrites(),writes);console.log('PASS limited FREE recovery and deletion preserve monthly slot; delete does not restore quota');
 const authority=action=>ok('admin','/superadmin/publications/recent',{collection:'eventos',id:vipId,action});
 await authority('bloquear');
 assert(!await visible('D',vipId));
 const blocked=await as('owner','/events-new',{action:'updateVipEvent',advertiserId:'A',payload:{evento_id:vipId,nombre_evento:'Edición bloqueada'},operation_id:makeKey(24)});
 assert.equal(blocked.r.status,403);
 await authority('eliminar');
 assert.equal(rows.get('eventos/'+vipId).administracion_publicacion.estado,'ELIMINADA');
 assert(!await visible('D',vipId));
 console.log('PASS Evento autenticado creado, editado, bloqueado y eliminado conserva la baja de origen');
 const activityPayload={nombre:'Actividad de prueba',categoria:'Cultura',ciudad_id:'D',horarios:[{ciudad_id:'D',modalidad:'VIRTUAL',tipo_lugar:'VIRTUAL',url_virtual:'https://example.invalid/actividad'}]};
 const createActivity=await ok('owner','/actividades',{action:'guardar',advertiserId:'A',payload:activityPayload,operation_id:makeKey(25)});
 const activityId=createActivity.j.actividad_id;
 await ok('owner','/actividades',{action:'guardar',advertiserId:'A',payload:{...activityPayload,actividad_id:activityId,nombre:'Actividad editada'},operation_id:makeKey(26)});
 const getActivity=async()=> (await ok('public','/actividades?action=publicas&ciudad_id=D')).j.actividades.find(row=>row.actividad_id===activityId);
 assert(!await getActivity(),'Actividad no publicada antes del corte');
 await confirmCut();
 const initialActivity=await getActivity();
 assert(initialActivity);
 const activityPublic=async()=>!!await getActivity();
 const changeActivity=action=>ok('admin','/superadmin/publications/recent',{collection:'actividades',id:activityId,action});
 await changeActivity('bloquear');assert(!await activityPublic());
 const blockedActivity=await as('owner','/actividades',{action:'reanudar',advertiserId:'A',actividad_id:activityId,operation_id:makeKey(27)});
 assert.equal(blockedActivity.r.status,403);
 await changeActivity('eliminar');assert(!await activityPublic());
 assert.equal(rows.get('actividades/'+activityId).administracion_publicacion.estado,'ELIMINADA');
 console.log('PASS Actividad autenticada creada, editada, bloqueada y eliminada usa el mismo diario');

 await ok('admin','/superadmin/guide/rebuild-cache',{});
 const guideVisible=async()=> (await ok('public','/guide?compact=1&ciudad_id=D')).j.results.some(row=>row.id==='A');
 await confirmCut();assert(await guideVisible());
 const changeGuide=action=>ok('admin','/superadmin/publications/recent',{collection:'anunciantes',id:'A',action});
 await changeGuide('bloquear');assert(!await guideVisible());
 const cannotEditGuide=await as('owner','/commerce',{action:'set_datos',advertiserId:'A',nombre:'Ficha no autorizada'});
 assert.equal(cannotEditGuide.r.status,403);
 await changeGuide('eliminar');assert(!await guideVisible());
 assert.equal(rows.get('anunciantes/A').administracion_publicacion.estado,'ELIMINADA');
 console.log('PASS ficha Guía bloqueada impide edición y la baja permanece en origen');

 values.set('catalogs:commerce:v1',JSON.stringify({segmentos:[{segmento_id:'SEG'}],categorias:[{categoria_id:'CAT',segmento_id:'SEG'}],niveles_anunciante:[{nivel_id:'CONFIG_GENERAL_ANUNCIANTES'}]}));
 const createdGuide=await ok('owner','/suscriptores',{action:'solicitar_anunciante',modo:'CREAR',nombre:'Ficha de alta',datos:{segmento_id:'SEG',categoria_id:'CAT'},sedes:[{ciudad_id:'D',nombre_sede:'Principal',direccion:'Calle de ensayo'}]});
 const guideId=createdGuide.j.anunciante_id;
 assert(guideId&&rows.has('anunciantes/'+guideId));
 const freshGuide=async()=> (await ok('public','/guide?compact=1&ciudad_id=D')).j.results.find(row=>row.id===guideId);
 assert(!await freshGuide(),'Alta de Guía no publicada antes del corte');
 await confirmCut();assert.equal((await freshGuide()).nombre,'Ficha de alta');
 ownerToken=(await ok('public','/suscriptores',{action:'login',mail:'persona@test.invalid',clave:'test-password'})).j.token;
 await prepareAdvertiserFixture267(env,guideId);
 const guidePanel=()=>ok('owner','/commerce?action=anunciante&advertiserId='+guideId);
 const editGuide=async description=>as('owner','/commerce',{action:'set_datos',advertiserId:guideId,descripcion:description,revision_datos:(await guidePanel()).j.advertiser.revision_datos});
 const editedGuide=await editGuide('Ficha editada por su titular');
 assert.equal(editedGuide.r.status,200,JSON.stringify(editedGuide.j));
 assert.notEqual((await freshGuide()).descripcion,'Ficha editada por su titular','Conservar descripción de edición confirmada');
 await confirmCut();assert.equal((await freshGuide()).descripcion,'Ficha editada por su titular');
 const setAuthority=(collection,id,action)=>ok('admin','/superadmin/publications/recent',{collection,id,action});
 await setAuthority('anunciantes',guideId,'bloquear');
 assert(!await freshGuide());
 assert.equal((await editGuide('Edición bajo bloqueo')).r.status,403);
 await setAuthority('anunciantes',guideId,'eliminar');
 assert(!await freshGuide());
 assert.equal(rows.get('anunciantes/'+guideId).administracion_publicacion.estado,'ELIMINADA');
 console.log('PASS alta completa de Guía, edición con revisión, bloqueo y baja mediante sesión autenticada');

 for(const [collection,field,cityKey,listField,reference,read] of [
  ['eventos','evento_id','events:city:v2:D','events',id=>'publication:recent:latest:v77:eventos:'+id,async id=>visible('D',id)],
  ['actividades','actividad_id','activities:city:v2:D','actividades',id=>'publication:recent:latest:v77:actividades:'+id,async id=>
   (await ok('public','/actividades?action=publicas&ciudad_id=D')).j.actividades.some(row=>row.actividad_id===id)],
  ['anunciantes','anunciante_id','guide:city:v1:D','anunciantes',id=>'guide:advertiser:v2:'+id,async id=>
   (await ok('public','/guide?compact=1&ciudad_id=D')).j.results.some(row=>row.id===id)],
 ]){
  const residualId='RESIDUAL-'+collection;
  const actor=env.GLD_PUBLIC_CACHE.get(env.GLD_PUBLIC_CACHE.idFromName('public-city-v119:'+cityKey));
  const cityRequest=async body=>{
   const response=await actor.fetch(new Request('https://public-cache.internal/',{method:'POST',body:JSON.stringify({key:cityKey,...body})}));
   assert.equal(response.status,200);
   return response.json();
  };
  const {value:base}=await cityRequest({op:'get'});
  const row={...(collection==='actividades'?initialActivity:{}),id:residualId,[field]:residualId,anunciante_id:collection==='anunciantes'?residualId:'A',
   nombre:residualId,nombre_evento:residualId,ciudad_id:'D',estado:'ACTIVA',estado_moderacion:'PUBLICADO',aprobado:true};
  await cityRequest({op:'put',base,value:{...base,[listField]:[...(base?.[listField]||[]),row]}});
  const history=collection==='anunciantes'?{anunciante_id:residualId,ciudades:['D'],cards:[row]}:{publicacion:row};
  values.set(reference(residualId),JSON.stringify(history));
  assert(!rows.has(collection+'/'+residualId));
  assert(!await read(residualId),collection+' no publicado antes del corte');
  await confirmCut();assert(await read(residualId),collection+' tiene una copia pública residual');
  await setAuthority(collection,residualId,'eliminar');
  assert.deepEqual(calls.filter(x=>['GET','query'].includes(x.op)),[]);
  assert.equal(rows.get(collection+'/'+residualId).administracion_publicacion.estado,'ELIMINADA');
  assert(!await read(residualId));
  const initialWrites=sourceWrites();
  const missing=await as('admin','/superadmin/publications/recent',{collection,id:'ABSENT-'+collection,action:'eliminar'});
  assert.equal(missing.r.status,404);
  assert.equal(sourceWrites(),initialWrites);
 }
 console.log('PASS bajas residuales por referencia histórica y ausencia total en Eventos, Actividades y Guías');
 console.log('PASS all Eventos145 integration checks');
}finally{Date.now=realNow;globalThis.fetch=original;console.log=savedLog;fs.writeFileSync('docs/evidencias/eventos145-local-reports.json',JSON.stringify(logRows,null,2));}
