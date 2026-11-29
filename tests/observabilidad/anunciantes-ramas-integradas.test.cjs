'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const login=fs.readFileSync('plataforma/login.html','utf8');
const worker=fs.readFileSync('worker/worker206.txt','utf8');
const external=fs.readFileSync('plataforma/publicidad-panel147.js','utf8');
const cut=(from,to)=>{const x=login.indexOf(from),y=login.indexOf(to,x);assert(x>=0&&y>x,from);return login.slice(x,y)};
test('reclamar: formulario propio transmite un solo POST con la ciudad validada',async()=>{
 const code=cut('function gldClaimCityIds155_(', 'function gldClaimOptionLabel155_(')+cut('async function enviarSolicitudAnunciante_(){','\nfunction parseLevel(');
 const fields={'alta-anunciante-modo':'RECLAMAR','alta-anunciante-ciudad':'OTRA','alta-reclamo-ciudad':'DOL','alta-reclamo-id155':'A1','alta-reclamo-motivo155':'Tengo documentación que acredita la titularidad.'};
 const btn={disabled:false},calls=[],panels=[];
 const ctx={sesionSuscriptor:{suscriptor_id:'S1'},gldSubscriberToken:'token',
 comercios:[{id:'A1',nombre:'Prueba',ciudad_id:'PRINCIPAL',ciudad_ids:['PRINCIPAL','DOL']}],
 whatsappContextoCuenta_:()=>({mail:'',whatsapp:''}),
 document:{getElementById:id=>id==='btnEnviarAltaAnunciante'?btn:{value:fields[id]||''}},
 apiSuscriptores_:async p=>{calls.push(p);return{success:true,message:'Enviado'};},
 mostrarPanel:x=>panels.push(x),alert:()=>{}};
 vm.createContext(ctx);vm.runInContext(code+'\nthis.run=enviarSolicitudAnunciante_',ctx);
 await ctx.run();assert.equal(calls.length,1);assert.equal(calls[0].action,'solicitar_anunciante');
 assert.equal(calls[0].modo,'RECLAMAR');assert.equal(calls[0].anunciante_id,'A1');
 assert.equal(calls[0].ciudad,'DOL');
 assert.deepEqual(panels,['seleccionar-anunciante']);assert.equal(btn.disabled,false);
 fields['alta-reclamo-ciudad']='AJENA';await ctx.run();assert.equal(calls.length,1);
});
test('solicitud compartida: POST /suscriptores una sola vez',async()=>{
 const code=cut('async function apiSuscriptores_(payload){','/* ====================== INIT ====================== */');
 const requests=[],ctx={SUSCRIPTORES_URL:'https://test.example/suscriptores',gldAuthHeaders_:h=>h,fetch:async(url,options)=>{
 requests.push({url,options});return{ok:true,status:200,text:async()=>JSON.stringify({success:true})};}};
 vm.createContext(ctx);vm.runInContext(code+'\nthis.run=apiSuscriptores_',ctx);
 const result=await ctx.run({action:'solicitar_anunciante'});
 assert.equal(result.success,true);assert.equal(requests.length,1);
 assert.equal(requests[0].url,'https://test.example/suscriptores');assert.equal(requests[0].options.method,'POST');
});
test('tags: si el perfil está cargado no hace ninguna recarga',async()=>{
 let reads=0,updates=0;const btn={disabled:false},notice={textContent:''},result={value:''};
 const ctx={window:{gldLoadCommerceProfileForTags147:async()=>{reads++;return true;}},
 document:{getElementById:id=>({'pub-tags-perfil':btn,'pub-tags-perfil-notice':notice,'pub-tags':result})[id],
 querySelector:()=>({value:'azul, rojo'})},pubTags107:v=>v.split(',').map(x=>x.trim()),pubUiTags107:()=>updates++};
 vm.createContext(ctx);vm.runInContext(external,ctx);await ctx.pubTagsPerfil147();
 assert.equal(reads,0);assert.equal(updates,1);assert.equal(result.value,'azul, rojo');assert.equal(btn.disabled,false);
});
test('tags: si falta el perfil lo carga una vez',async()=>{
 let reads=0,ready=false;const btn={disabled:false},notice={textContent:''},result={value:''};
 const ctx={window:{gldLoadCommerceProfileForTags147:async()=>{reads++;ready=true;return true;}},
 document:{getElementById:id=>({'pub-tags-perfil':btn,'pub-tags-perfil-notice':notice,'pub-tags':result})[id],
 querySelector:()=>ready?{value:'verde, local'}:null},pubTags107:v=>v.split(',').map(x=>x.trim()),pubUiTags107:()=>{}};
 vm.createContext(ctx);vm.runInContext(external,ctx);await ctx.pubTagsPerfil147();
 assert.equal(reads,1);assert.equal(result.value,'verde, local');assert.equal(btn.disabled,false);
});

test('Worker guarda una sola vez la ciudad de la sede del reclamo y rechaza ciudades ajenas',async()=>{
 const start=worker.indexOf(" if(path!=='/suscriptores'||request.method!=='POST')return null;",worker.indexOf('async function routePublicationsV77'));
 const end=worker.indexOf(" if(String(body.modo).toUpperCase()!=='CREAR')",start);
 assert(start>0&&end>start);
 let reads=0,queries=0;
 const writes=[];
 const run=new Function('verifySubscriberSession','publicationErrorV77','json','text','active3','PUBLICATION_TERMS_V77',
  'return async ({path,request,db,env})=>{'+worker.slice(start,end)+'}')(
  async()=>({ok:true,sid:'S1'}),m=>{throw Error(m);},x=>x,x=>String(x??'').trim(),x=>x.activo!==false,'v1');
 const db={get:async()=>{reads++;return {nombre:'Anuncio',ciudad_id:'PRINCIPAL'};},
  queryEqual:async()=>{queries++;return [{ciudad_id:'DOL',activo:true},{ciudad_id:'INACTIVA',activo:false}];},
  patch:async(c,id,row)=>writes.push({c,id,row})};
 const submit=ciudad=>run({path:'/suscriptores',db,request:new Request('https://fixture.invalid/suscriptores',{method:'POST',
  body:JSON.stringify({action:'solicitar_anunciante',modo:'RECLAMAR',anunciante_id:'A1',motivo:'Tengo documentación que acredita el vínculo.',ciudad})})});
 assert.equal((await submit('PRINCIPAL')).success,true);
 assert.equal(queries,0);
 assert.equal((await submit('DOL')).success,true);
 assert.equal(writes[1].row.ciudad_id,'DOL');assert.equal(writes[1].row.anunciante_id,'A1');
 assert.equal(reads,2);assert.equal(queries,1);
 await assert.rejects(submit('INACTIVA'),/sede activa/);
 await assert.rejects(submit('AJENA'),/sede activa/);
 await assert.rejects(submit(''),/ciudad del reclamo/);
 assert.equal(writes.length,2);
});
test('núcleo de alta exige una ciudad válida por sede, incluso sin dirección',async()=>{
 const start=worker.indexOf('async function prepareAdvertiserCreation('),end=worker.indexOf('const LEGACY_ADVERTISER_TERMS_V81',start);
 const prepare=new Function('publicationErrorV77','getCommerceCatalogs','text','adultFields','adultFlag',
  worker.slice(start,end)+'return prepareAdvertiserCreation;')(
  m=>{throw Error(m);},async()=>({niveles_anunciante:[{nivel_id:'CONFIG_GENERAL_ANUNCIANTES'}],segmentos:[{segmento_id:'SEG'}],categorias:[{categoria_id:'CAT'}]}),
  v=>String(v??'').trim(),(_,v)=>v,v=>v===true);
 const cache={get:async()=>({ciudades:[{ciudad_id:'DOL',pais_id:'AR'},{ciudad_id:'MAI',pais_id:'AR'}]})};
 const create=body=>prepare({body:{nombre:'Prueba',datos:{segmento_id:'SEG',categoria_id:'CAT'},...body},cache,aid:'A1',now:'now',level:'3'});
 await assert.rejects(create({ciudad:'DOL',sedes:[{}]}),/ciudad válida/);
 await assert.rejects(create({sedes:[{ciudad_id:'DOL'},{ciudad_id:'NO_EXISTE'}]}),/ciudad válida/);
 await assert.rejects(create({}),/ciudad válida/);
 const saved=await create({sedes:[{ciudad_id:'DOL'},{ciudad_id:'MAI',pais_id:'AJENO',direccion:'Calle 1'}]});
 assert.equal(saved.advertiser.ciudad_id,'DOL');assert.equal(saved.sedes[0].direccion,undefined);
 assert.equal(saved.sedes[1].ciudad_id,'MAI');assert.equal(saved.sedes[1].pais_id,'AR');
});
