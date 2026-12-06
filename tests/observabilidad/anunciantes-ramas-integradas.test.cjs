'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const login=fs.readFileSync('plataforma/login.html','utf8');
const worker=fs.readFileSync('worker/worker.txt','utf8');
const external=fs.readFileSync('plataforma/publicidad-panel147.js','utf8');
const cut=(from,to)=>{const x=login.indexOf(from),y=login.indexOf(to,x);assert(x>=0&&y>x,from);return login.slice(x,y)};
test('reclamar: formulario propio transmite un solo POST con el ID y sin ciudad',async()=>{
 const code=cut('async function enviarSolicitudAnunciante_(){','\nfunction parseLevel(');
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
 assert(!Object.hasOwn(calls[0],'ciudad'));
 assert.deepEqual(panels,['seleccionar-anunciante']);assert.equal(btn.disabled,false);
 fields['alta-reclamo-id155']='NO_ELEGIDO';await ctx.run();assert.equal(calls.length,1);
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

test('Worker reclama el anuncio completo sin consultar sedes',async()=>{
 const start=worker.indexOf(" if(path!=='/suscriptores'||request.method!=='POST')return null;",worker.indexOf('async function routePublicationsV77'));
 const end=worker.indexOf(" if(String(body.modo).toUpperCase()!=='CREAR')",start);
 assert(start>0&&end>start);
 let reads=0,queries=0;
 const writes=[];
 const actionsStart=worker.indexOf('var GLD_ACTIONS138 = (() => {');
 const actionsEnd=worker.indexOf('\n})();',actionsStart);
 const bodyStart=worker.indexOf('function httpError(');
 const bodyEnd=worker.indexOf('function errorMessage227(',bodyStart);
 assert(actionsStart>=0&&actionsEnd>actionsStart&&bodyStart>=0&&bodyEnd>bodyStart);
 const runtime=worker.slice(actionsStart,actionsEnd+'\n})();'.length)+'\n'+worker.slice(bodyStart,bodyEnd)+'\n';
 const run=new Function('verifySubscriberSession','publicationErrorV77','json','text','active3','PUBLICATION_TERMS_V77',
  runtime+'return async ({path,request,db,env})=>{'+worker.slice(start,end)+'}')(
  async()=>({ok:true,sid:'S1'}),m=>{throw Error(m);},x=>x,x=>String(x??'').trim(),x=>x.activo!==false,'v1');
 const db={get:async()=>{reads++;return {nombre:'Anuncio',ciudad_id:'PRINCIPAL'};},
  queryEqual:async()=>{queries++;return [{ciudad_id:'DOL',activo:true},{ciudad_id:'INACTIVA',activo:false}];},
  patch:async(c,id,row)=>writes.push({c,id,row})};
 const submit=ciudad=>run({path:'/suscriptores',db,request:new Request('https://fixture.invalid/suscriptores',{method:'POST',
  body:JSON.stringify({action:'solicitar_anunciante',modo:'RECLAMAR',anunciante_id:'A1',motivo:'Tengo documentación que acredita el vínculo.',ciudad})})});
 assert.equal((await submit(undefined)).success,true);
 assert.equal(queries,0);
 assert.equal(reads,1);
 assert.equal(writes.length,1);
 assert.equal(writes[0].row.anunciante_id,'A1');
 assert(!Object.hasOwn(writes[0].row,'ciudad_id'));
});
function commerceFixture(max=1){
 const slice=(a,b)=>worker.slice(worker.indexOf(a),worker.indexOf(b,worker.indexOf(a)));
 let catalogReads=0;
 const catalog={niveles_anunciante:[{nivel_id:'CONFIG_GENERAL_ANUNCIANTES',carga_comercial_redes_max:max}],segmentos:[{segmento_id:'SEG'}],categorias:[{categoria_id:'CAT'}]};
 const text=v=>String(v??'').trim(),fail=(m,status)=>{throw Object.assign(Error(m),{status});};
 const {prepareAdvertiserCreation,validateCommerceFieldsV86}=new Function('publicationErrorV77','httpError','getCommerceCatalogs','text','adultFields','adultFlag','gldPrestacionesCatalogo200','active3',
  slice('const REDES_WEB_FIELDS=','function sedeConRedesComunes')+
  slice('async function commerceLoadLimitsV153','async function commerceSetDatos(')+
  slice('async function prepareAdvertiserCreation(','const LEGACY_ADVERTISER_TERMS_V81')+
  'return {prepareAdvertiserCreation,validateCommerceFieldsV86};')(
  fail,fail,async()=>{catalogReads++;return catalog;},text,(_,v)=>v,v=>v===true,()=>[],()=>true);
 return {prepareAdvertiserCreation,validateCommerceFieldsV86,catalogReads:()=>catalogReads};
}
test('núcleo de alta exige una ciudad válida por sede, incluso sin dirección',async()=>{
 const {prepareAdvertiserCreation:prepare}=commerceFixture();
 const cache={get:async()=>({ciudades:[{ciudad_id:'DOL',pais_id:'AR'},{ciudad_id:'MAI',pais_id:'AR'}]})};
 const create=body=>prepare({body:{nombre:'Prueba',datos:{segmento_id:'SEG',categoria_id:'CAT'},...body},cache,aid:'A1',now:'now',level:'3'});
 await assert.rejects(create({ciudad:'DOL',sedes:[{}]}),/ciudad válida/);
 await assert.rejects(create({sedes:[{ciudad_id:'DOL'},{ciudad_id:'NO_EXISTE'}]}),/ciudad válida/);
 await assert.rejects(create({}),/ciudad válida/);
 const saved=await create({sedes:[{ciudad_id:'DOL'},{ciudad_id:'MAI',pais_id:'AJENO',direccion:'Calle 1'}]});
 assert.equal(saved.advertiser.ciudad_id,'DOL');assert.equal(saved.sedes[0].direccion,undefined);
 assert.equal(saved.sedes[1].ciudad_id,'MAI');assert.equal(saved.sedes[1].pais_id,'AR');
});

test('alta y edición aplican el mismo límite vigente de redes compartidas',async()=>{
 const cache={get:async()=>({ciudades:[{ciudad_id:'DOL'}]})};
 const over={habilitado:true,instagram:'uno',facebook:'dos',web:'sitio'};
 const atLimit={...over,facebook:'  '};
 for(const level of ['3','6']){
  const f=commerceFixture();
  const create=redes_web_comunes=>f.prepareAdvertiserCreation({cache,aid:'NEW',now:'now',level,body:{
   nombre:'Prueba',datos:{segmento_id:'SEG',categoria_id:'CAT',redes_web_comunes},sedes:[{ciudad_id:'DOL'}]
  }});
  const edit=redes_web_comunes=>f.validateCommerceFieldsV86({cache,advertiserId:'EXISTING',patch:{redes_web_comunes}});
  await assert.rejects(create(over),/máximo de 1 redes/);
  assert.equal(f.catalogReads(),1,'el alta reutiliza el catálogo cargado');
  await assert.rejects(edit(over),/máximo de 1 redes/);
  assert.equal((await create(atLimit)).advertiser.redes_web_comunes.facebook,'');
  assert.equal((await create({...over,habilitado:false})).advertiser.redes_web_comunes.habilitado,false);
 }
 assert.match(worker,/const creation=await prepareAdvertiserCreation\(\{body,cache,aid,now,level:newAdvertiserLevel155\(\)\}\)/);
 assert.match(worker,/const creation=await prepareAdvertiserCreation\(\{body:\{\.\.\.body,ciudad:body\.ciudad\?\?body\.ciudad_id\},cache,aid,now,level\}\)/);
});

test('buscar por nombre devuelve sedes y distingue anuncios homónimos desde el índice',async()=>{
 const start=worker.indexOf(" if(path==='/advertisers/claim-options'){");
 const end=worker.indexOf('\n let match=',start);
 const confirmedReads=[];
 const territory={success:true,paises:[],provincias:[],ciudades:[{ciudad_id:'D',nombre:'Dolores'},{ciudad_id:'M',nombre:'Maipú'}]};
 const version=worker.match(/(?:const|let|var)\s+WORKER_VERSION\s*=\s*['"](\d+)['"]/);
 assert(version,'Versión interna del Worker');
 const run=new Function('verifySubscriberSession','json','norm6','ADMIN_ADVERTISERS_KEY','WORKER_VERSION','readConfirmedTerritory232',
  'return async ({path,request,env,cache,url:ctxUrl})=>{const ctx={url:ctxUrl};'+worker.slice(start,end)+'}')(
  async()=>({ok:true}),x=>x,x=>x.toLowerCase().normalize('NFD').replace(/\p{M}/gu,''),'index',version[1],async env=>{confirmedReads.push(env);return {data:territory};});
 const gets=[];
 const cache={async get(key){
  gets.push(key);
  if(key==='index')return {results:[
   {id:'A1',nombre:'Café',sedes_reclamo:[{nombre:'Centro',ciudad_id:'D'},{nombre:'Norte',ciudad_id:'M'}]},
   {id:'A2',nombre:'Café',ciudad_ids:['M']},
   {id:'CAFE',nombre:'Otro anuncio',ciudad_ids:['D']},
   {id:'A3',nombre:'Café',aprobado:false}
  ]};
  return territory;
 }};
 const url=new URL('https://fixture.invalid/advertisers/claim-options?q=cafe');
 const result=await run({path:url.pathname,url,request:new Request(url),cache});
 assert.deepEqual(result.results,[
  {id:'A1',nombre:'Café',sedes:[{nombre:'Centro',ciudad_id:'D',ciudad:'Dolores'},{nombre:'Norte',ciudad_id:'M',ciudad:'Maipú'}]},
  {id:'A2',nombre:'Café',sedes:[{nombre:'',ciudad_id:'M',ciudad:'Maipú'}]}
 ]);
 assert.deepEqual(gets,Number(version[1])>=232?['index']:['index','territorio:public:v1']);
 assert.equal(confirmedReads.length,Number(version[1])>=232?1:0);
});
