'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const login=fs.readFileSync('plataforma/login.html','utf8');
const worker=fs.readFileSync('worker/worker.txt','utf8');
const external=fs.readFileSync('plataforma/publicidad-panel147.js','utf8');
const cut=(from,to)=>{const x=login.indexOf(from),y=login.indexOf(to,x);assert(x>=0&&y>x,from);return login.slice(x,y)};
test('reclamar: conserva selección y composición sin POST interno',()=>{
 const code=cut('function abrirSolicitudAnunciante_(modo){','async function cargarAltaCompleta_(){');
 const calls=[],ctx={sesionSuscriptor:{suscriptor_id:'S1'},gldSubscriberToken:'token',abrirReclamo_:()=>calls.push('open'),apiSuscriptores_:()=>calls.push('POST'),fetch:()=>calls.push('fetch')};
 vm.createContext(ctx);vm.runInContext(code+'\nthis.run=abrirSolicitudAnunciante_',ctx);
 assert.equal(ctx.run('RECLAMAR'),true);assert.deepEqual(calls,['open']);
 const compose=cut('function actualizarReclamo_(){','function vaciarReclamoAnunciantes_(){');
 const fields={anunciante:{value:'A',disabled:false},motivo:{value:'texto & á'},enviar:{removeAttribute(){}},envio:{},ciudad:{selectedOptions:[{textContent:'Dolores'}]}};
 const sent=[],c={reclamoEl_:id=>fields[id],reclamoFilas_:new Map([['A',{nombre:'Comercio'}]]),reclamoVigente_:()=>true,reclamoCuenta_:{id:'S1',token:'SECRET'},window:{GLD_CONTACTO:{bind:(_link,m)=>sent.push(m)}}};
 vm.createContext(c);vm.runInContext(compose+'\nthis.run=actualizarReclamo_',c);assert.equal(c.run(),true);assert.match(sent[0],/Anunciante ID: A/);assert.match(sent[0],/Motivo: texto & á/);assert(!sent[0].includes('SECRET'));fields.motivo.value='';assert.equal(c.run(),false);assert.equal(fields.envio.hidden,true);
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

test('Worker rechaza un reclamo legado sin crear documentos ni consultar sedes',async()=>{
 const start=worker.indexOf(" if(path!=='/suscriptores'||request.method!=='POST')return null;",worker.indexOf('async function routePublicationsV77'));
 const end=worker.indexOf(" if(String(body.modo).toUpperCase()!=='CREAR')",start);
 assert(start>0&&end>start);
 let reads=0,writes=0,auth=0;
 const run=new Function('GLD_ACTIONS138','verifySubscriberSession','json',
  'return async ({path,request,db,env})=>{'+worker.slice(start,end)+'}')(
  {readJson:request=>request.json()},async()=>{auth++;return {ok:true,sid:'S1'};},(body,status)=>({body,status}));
 const db={get:async()=>{reads++;},queryEqual:async()=>{reads++;},patch:async()=>{writes++;}};
 const result=await run({path:'/suscriptores',db,request:new Request('https://fixture.invalid/suscriptores',{method:'POST',body:JSON.stringify({action:'solicitar_anunciante',modo:'RECLAMAR',anunciante_id:'A1',motivo:'Tengo documentación que acredita el vínculo.'})})});
 assert.equal(result.status,410);assert.equal(result.body.success,false);assert.equal(reads,0);assert.equal(writes,0);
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

test('buscador de reclamos retirado: no expone índice ni lee almacenamiento',async()=>{
 const start=worker.indexOf(" if(path==='/advertisers/claim-options')"),end=worker.indexOf('\n let match=',start);
 assert(start>0&&end>start);
 let reads=0;const run=new Function('json','return async ({path,cache})=>{'+worker.slice(start,end)+'}')((body,status)=>({body,status}));
 const result=await run({path:'/advertisers/claim-options',cache:{get:async()=>{reads++;}}});
 assert.equal(result.status,410);assert.equal(result.body.success,false);assert.equal(reads,0);assert.doesNotMatch(worker,/sedes_reclamo:/);
});
