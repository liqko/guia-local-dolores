import assert from 'node:assert/strict';
import {test} from 'node:test';
import {source} from '../observabilidad/worker-source.mjs';
const w=await import('data:text/javascript;base64,'+Buffer.from(source+`
export function actor256(actor){verifyAdmin=async()=>actor}
export {publicityActiveMonthlyV101,liveAvailability267,rotateLibrary269,routeGuideDispatch132,patchGuideAdminFieldsV2,observeKv117,invalidateGhDetailsFromWrites210,consumption136,ghSource267,requireAdvertiserScope252,privateCommerce267,recoverCommercial267,ghFixedPacket169,commercialRead267,commercialVersion267,getPreparedRelationsV1,putPreparedRelationsV1,gldPreciosNormalizar162,adConditionOverrides262,adEffectiveConditions262,adValidateConditions262,adAdministrativeUsage262,publicityScopeV101,adGeneralTypes262,adGeneralGrant262,adTypedRules262,saveFunctionalSettings245,getPublicidadCatalogs,gldRutaPreciosAdmin162,gldCoefAdmin173,gldCoefRead173,coefficientPacket256,discountCaps257,quantityRate258,quantityTable258,gldFuncValidate166,contractableId258,functionalRulesView258,gldFuncEndpoint166,gldCerrarContrato185,ghFixedForRole195,adRight255,prepareRights255,exceptions255,distribution255,progressive255,netPrice255,capacity255,commitRights255,waitAd255,commercialQuote254,geoCoverage260,quoteCities260,adScope254,vetoDependencyFact235,advertisingPlacementAllowed154,publicityContractV101,adGrant261,adCount254,adAllowed254,adStateIds261,adInitial261,adTransfer269,publicitySaveMonthlyV101,routeAdminPublicityV101,cityRefs146};
const liveAvailability267=availability255;export function live267(packet){ghConfirmedFixed195=async()=>packet;availability255=liveAvailability267}
export function fixture255(fixed,availability){ghConfirmedFixed195=async()=>fixed;availability255=async()=>availability}
export function closureFixture257(){loadValidityRules155=async()=>null;projectAdvertiserAdmin155=async()=>{};commercialRevisionInternal=async()=> 'ficha-v1';}
`).toString('base64'));
const stamp267=revision=>new Date(Date.UTC(2026,11,18,0,0,revision)).toISOString().replace('Z','000000Z');
const unlimited={individual:100,cantidad:100,importe:100,total:100}; // Exclusivamente fixture de prueba.
const fixed={reglas:{revision:1,reglas:{PUBLICIDAD:{activo:true,contratable:true,niveles_habilitados:[6]}}},precios:{revision:1,precios:{niveles:{6:{importe:100}},funcionalidades:{publicidad_imagen:{importe:50}},adicionales:{AD_PRUEBA:{asociacion_tipo:'funcionalidad',asociacion_id:'publicidad',importe:200,modalidad_cobro:'contratacion',niveles_habilitados:[6]}}}},coeficientes:{revision:1,topes:{...unlimited},progresivo:null},cobertura_publicidad_destinos:[]};
test('Frecuencia heredada, máximo descartado y tres anunciantes distintos',()=>{
 const dist={GUIA:{habilitado:true,cada_tarjetas:2,ciudades:w.exceptions255({D:{maximo:1},E:{cada_tarjetas:3}})}};
 assert.equal(w.distribution255(dist,'GUIA','E').cada_tarjetas,3);
 assert.equal(w.distribution255(dist,'GUIA','F').maximo,undefined);
 assert.throws(()=>w.exceptions255({D:{cada_tarjetas:0}}));
 const ad={images:1,own:0,shorts:0,legacy:0},rows=['A','B'].map(aid=>({aid,right:ad}));
 const check=x=>w.capacity255(2,w.distribution255(dist,'GUIA','D'),rows,x,'C');
 assert.equal(check(ad).disponible,true);
 assert.equal(check({...ad,images:2}).disponible,false);
 assert.equal(check({...ad,images:0,shorts:1}).disponible,false);
 assert.equal(check({...ad,images:0,own:1}).disponible,false);
 assert.equal(check(ad).contratadas,2);
});
test('Tramos marginales, cero, tope y coeficiente ausente',async()=>{
 const tramos=[{desde:0,tasa:0},{desde:100,tasa:20}];
 assert.throws(()=>w.progressive255({tramos:tramos.slice().reverse()},30));
 assert.throws(()=>w.progressive255({tramos:[{desde:1,tasa:10},{desde:2,tasa:5}]},20));
 assert.equal(w.netPrice255(350,200,0,w.progressive255({tramos},30),{...unlimited,total:2},350),343);
 const packet=structuredClone(fixed);
 w.fixture255(packet,[]);
 const quote=async()=> (await w.commercialQuote254({},{nivel:6,funcionalidades:{},formatos_publicidad:{publicidad_imagen:1},adicionales:{AD_PRUEBA:1}})).json();
 assert.equal((await quote()).total,350);
 packet.coeficientes.progresivo=w.progressive255({tramos},30);
 assert.equal((await quote()).total,320);
 packet.coeficientes={revision:1,levels:{6:{1:0}}};
 assert.equal((await quote()).total,null);assert.equal((await quote()).configuracion_pendiente,true);
});
async function coordinator267(){
 const {DatabaseSync}=await import('node:sqlite');
 const sql=new DatabaseSync(':memory:'),records=new Map(),report={source_versions119:{}};
 const state={storage:{sql:{exec:(q,...args)=>sql.prepare(q).all(...args)},transactionSync(fn){sql.exec('BEGIN');try{fn();sql.exec('COMMIT')}catch(e){sql.exec('ROLLBACK');throw e}}}};
 const env={__gldRequestReport119:report}, actor=new w.PrivateRoles192(state,env);
 const key='configuracion_plataforma/PUBLICIDAD_COMPROMISOS';
 let revision=1,reads=0,writes=0;
 report.source_versions119[key]=stamp267(revision);
 const db={
  get:async()=>{reads++;return {rights:[]}},
  listCollection:async()=>{reads++;return [...records.values()]},
  getVersionedMany:async(c,ids)=>ids.map(id=>{reads++;return {doc:records.get(id),updateTime:report.source_versions119[c+'/'+id]}}),
  patch:async(c,id,row,opts)=>{
   assert.equal(c,'publicidad_espera');
   assert.deepEqual(opts,records.has(id)?{updateTime:report.source_versions119[c+'/'+id]}:{mustNotExist:true});
   writes++;report.source_versions119[c+'/'+id]=stamp267(++revision);
   records.set(id,{...records.get(id),...row,id});return records.get(id);
  },
  commitPatches:async entries=>{
   if(entries.length===1){const e=entries[0];return [await db.patch(e.collection,e.id,e.patch,e.options)];}
   assert.equal(entries.length,2);assert.equal(entries[0].options.updateTime,'profile');
   assert.equal(entries[1].options.updateTime,report.source_versions119[key]);
   writes+=2;report.source_versions119['anunciantes_administracion/'+entries[0].id]=stamp267(revision+1);report.source_versions119[key]=stamp267(++revision);return [entries[0].patch];
  }
 };
 const cache={get:async()=>({}),catalogAction245:(action,input)=>w.privateCommerce267(actor,db,cache,report,action,input)};
 await cache.catalogAction245('recover',{});
 return {cache,db,recover:()=>actor.recover(db,env),commit:entries=>actor.execute({kind:'commitPatches',entries},db,env),records,sql,counts:()=>[reads,writes]};
}
test('Dos cierres sobre la misma revisión sólo comprometen una vez',async()=>{
 const {cache,commit,counts,sql}=await coordinator267();
 const inventory=await cache.catalogAction245('inventory',{});
 const close=aid=>w.commitRights255({commitPatches:commit},cache,inventory,aid,{doc:{nivel:6},updateTime:'profile'},{funcionalidades:['PUBLICIDAD'],funcionalidades_config:{PUBLICIDAD:{activas_max:1}}});
 const r=await Promise.allSettled([close('A'),close("B")]);assert.deepEqual(r.map(x=>x.status),['fulfilled','rejected']);
 assert.notEqual((await cache.catalogAction245('inventory',{})).updateTime,inventory.updateTime);
 assert.deepEqual(counts(),[2,2]);sql.close();
});
test('Espera confirmada recupera el recibo sin releer ni repetir un guardado tras una interrupción SQL',async()=>{
 const ctx=await coordinator267(),{cache,sql,counts}=ctx;
 const id='1'.repeat(64),revision=(await cache.catalogAction245('inventory',{})).updateTime;
 sql.exec("CREATE TRIGGER fail_wait BEFORE INSERT ON private_commerce267 WHEN NEW.id='"+id+"' BEGIN SELECT RAISE(ABORT,'interrupción SQL'); END");
 await assert.rejects(cache.catalogAction245('wait-add',{id,revision,data:{estado:'PENDIENTE'}}),/interrupción SQL/);
 assert.deepEqual(counts(),[2,1]);
 sql.exec('DROP TRIGGER fail_wait');
 await ctx.recover();
 assert.equal((await cache.catalogAction245('wait-list',{}))[0].id,id);
 assert.deepEqual(counts(),[2,1]);
 sql.close();
});
test('Espera voluntaria sin reserva, sin duplicados y sin consulta ajena',async()=>{
 w.fixture255(fixed,[{disponible:false,seccion:'GUIA'}]);
 const ctx={env:{},...await coordinator267()}, {records,cache,counts,sql}=ctx;
 const body={accion:'espera',ciudades_ids:['D'],formatos_publicidad:{publicidad_short:1},contacto:'prueba@example.invalid'};
 await assert.rejects(w.waitAd255(ctx,{},body));assert.equal(records.size,0);
 for(let n=0;n<2;n++)await w.waitAd255(ctx,{},{...body,consentimiento:true});
 assert.equal(records.size,1);await assert.rejects(w.waitAd255(ctx,{},{accion:'listar_espera'}));
 const [row]=await cache.catalogAction245('wait-list',{});
 assert.equal(row.estado,'PENDIENTE');
 for(const estado of ['ATENDIDA','ATENDIDA','CANCELADA'])await cache.catalogAction245('wait-update',{id:row.id,estado});
 assert.equal((await cache.catalogAction245('wait-list',{}))[0].estado,'CANCELADA');
 assert.deepEqual(counts(),[2,3]);
 ctx.db.patch=async()=>{throw Error('interrupción')};
 await assert.rejects(cache.catalogAction245('wait-update',{id:row.id,estado:'ATENDIDA'}),/interrupción/);
 await assert.rejects(cache.catalogAction245('wait-list',{}),/recuperación/);
 await ctx.recover();
 assert.equal((await cache.catalogAction245('wait-list',{}))[0].estado,'CANCELADA');
 assert.deepEqual(counts(),[3,3]);sql.close();
});
test('258 · proporción por nivel, funcionalidad nueva, Publicidad única y base marginal neta',async()=>{
 assert.deepEqual([1,2,3,4].map(n=>w.quantityRate258(n,4,15)),[0,5,10,15]);
 assert.equal(w.quantityRate258(1,1,15),0);
 const packet=structuredClone(fixed);
 packet.coeficientes={revision:2,topes:{...unlimited,cantidad:10},progresivo:{tramos:[{desde:100,tasa:20}]}};
 packet.reglas={reglas:{...packet.reglas.reglas,NUEVA:{nombre:'Nueva',activo:true,contratable:true,niveles_habilitados:[6]},EVENTOS_FREE:{activo:true},GRATIS:{activo:true,contratable:true,niveles_habilitados:[6]},EMPLEO:{activo:true,contratable:true,niveles_habilitados:[6]},FARMACIAS:{activo:true,contratable:true,niveles_habilitados:[6]},INACTIVA:{activo:false,contratable:true,niveles_habilitados:[6]},NO_VENTA:{activo:true,contratable:false,niveles_habilitados:[6]}}};
 Object.assign(packet.precios.precios.funcionalidades,{nueva:{importe:100,descuento_porcentaje:20},gratis:{importe:0},publicidad_short:{importe:50},empleo:{importe:100},farmacias:{importe:100},inactiva:{importe:100},no_venta:{importe:100}});
 const visible=w.ghFixedForRole195(packet,{rol:'ADMIN_LOCAL'});
 assert(!('coeficientes' in visible));assert(!visible.servicios_comerciales.some(s=>s.id==='EVENTOS_FREE'));
 w.fixture255(packet,[]);
 const body={nivel:6,funcionalidades:{nueva:2},formatos_publicidad:{publicidad_imagen:6,publicidad_short:1},adicionales:{AD_PRUEBA:1}};
 const result=await (await w.commercialQuote254({},body)).json();
 // 100 de nivel + 160 de la nueva + 350 de Publicidad + 200 del adicional.
 assert.equal(result.subtotal,810);
 assert.equal(result.total,Math.ceil(810*.9-(710*.9-100)*.2));
 assert(!('coeficientes' in result));
 packet.coeficientes.topes.total=12;
 assert.equal((await (await w.commercialQuote254({},body)).json()).total,Math.ceil(850*.88));
 assert.deepEqual(w.quantityTable258(packet,10)[5],{nivel:6,disponibles:2,tasas:[0,10]});
 await assert.rejects(w.commercialQuote254({},{...body,funcionalidades:{gratis:1}}),/habilitada/);
 await assert.rejects(w.commercialQuote254({},{...body,funcionalidades:{no_venta:1}}),/habilitada/);
 await assert.rejects(w.commercialQuote254({},{...body,nivel:5}),/habilitada/);
});
test('256 · preparación única del inventario con desglose, derechos comprados e históricos',async()=>{
 let doc,reads=0,writes=0;
 const ficha=(id,cfg)=>({id,nivel:6,funcionalidades:['PUBLICIDAD'],funcionalidades_config:{PUBLICIDAD:cfg}});
 const paid={...ficha('A',{activas_max:1,formatos_publicidad:{publicidad_short:2}}),contratacion_actual:{estado:'CONFIRMADA',formatos_publicidad:{publicidad_imagen:7}}};
 const db={get:async()=>doc,listCollection:async()=>{reads++;return [paid,ficha('B',{activas_max:3}),{...paid,nivel:1}]},
 patch:async(c,k,v,opts)=>{assert.equal(k,'PUBLICIDAD_COMPROMISOS');assert(opts.mustNotExist);doc=v;writes++}};
 for(let i=0;i<2;i++)await w.prepareRights255(db,{get:async()=>({})});
 assert.deepEqual([reads,writes,doc.rights.length],[1,1,2]);
 assert.deepEqual(doc.rights.map(x=>[x.right.images,x.right.shorts,x.right.legacy]),[[7,2,0],[0,0,3]]);
});
test('256 · precios delegados, niveles autorizados y catálogo sin consultas de categorías',async()=>{
 const actor={ok:true,rol:'ADMIN_LOCAL',permisos:{acciones:['Comercial.calcular']}};
 w.actor256(actor);
 w.fixture255({...fixed,reglas:{revision:1,reglas:{NUEVA:{nombre:'Nueva',activo:true,contratable:true,niveles_habilitados:[4]}}}},[]);
 const ctx={path:'/superadmin/catalogs/prices',request:new Request('https://test.invalid/'),env:{}};
 const prices=await (await w.gldRutaPreciosAdmin162(ctx)).json();
 assert.deepEqual(prices.servicios_comerciales.find(s=>s.key==='nueva').niveles,[4]);
 assert(!('coeficientes' in prices));
 assert.equal((await w.gldCoefAdmin173({...ctx,path:'/superadmin/sales/coefficients'})).status,403);
 actor.permisos.acciones=[];
 assert.equal((await w.gldRutaPreciosAdmin162(ctx)).status,403);
 let reads=0;
 const catalog=await w.getPublicidadCatalogs({get:async()=>{reads++;return {ubicaciones:[{id:'U',modulo:'GUIA'}],categorias:[{id:'C'}]}}});
 assert.equal(reads,1);assert.equal(catalog.ubicaciones.length,1);assert.deepEqual(catalog.categorias,[]);
});

test('257 · cuatro topes obligatorios, tramos dentro del límite y lectura histórica sin defaults',()=>{
 for(const invalid of [undefined,null,-1,101,'10',NaN,Infinity]){
  assert.throws(()=>w.discountCaps257({...unlimited,individual:invalid},true));
 }
 assert.deepEqual(w.discountCaps257({individual:0,cantidad:0,importe:0,total:0},true),{individual:0,cantidad:0,importe:0,total:0});
 const old={revision:7,levels:{6:{1:20}},progresivo:{tope:30,tramos:[{desde:0,tasa:25}]}};
 const packet=w.coefficientPacket256(old);
 assert.deepEqual(packet.topes,{individual:null,cantidad:null,importe:null,total:null});
 assert(!('cantidad' in packet));assert.equal(packet.progresivo,null);assert.equal(packet.configured,false);assert(!('levels' in packet));assert.equal(old.progresivo.tope,30);
 assert.throws(()=>w.progressive255({tramos:[{desde:0,tasa:11}]},10));
 assert.deepEqual(w.progressive255({tramos:[{desde:0,tasa:0}]},0),{tramos:[{desde:0,tasa:0}]});
});
test('257 · individual, cantidad, importe y total sobre lista original, incluso sin progresivo',async()=>{
 const packet=structuredClone(fixed),p=packet.precios.precios;
 p.niveles[6].descuento_porcentaje=50;p.funcionalidades.publicidad_imagen.descuento_porcentaje=50;
 p.adicionales.AD_PRUEBA.descuento_porcentaje=50;p.adicionales.AD_PRUEBA.descuento_texto='50% anterior';
 packet.coeficientes={revision:4,topes:{individual:10,cantidad:20,importe:25,total:100},progresivo:{tramos:[{desde:0,tasa:25}]}};
 const body={nivel:6,funcionalidades:{},formatos_publicidad:{publicidad_imagen:1},adicionales:{AD_PRUEBA:1}};
 w.fixture255(packet,[]);
 const quote=async()=> (await w.commercialQuote254({},body)).json();
 let out=await quote();assert.equal(out.subtotal_lista,350);assert.equal(out.subtotal,315);
 assert.deepEqual(out.detalle.map(x=>x.importe),[90,45,180]);assert(out.detalle[2].nombre.endsWith('descuento 10%'));
 // Una sola funcionalidad disponible: cantidad 0%; importe 25% de 225.
 assert.equal(out.total,259);assert.equal(out.descuento_aplicado,91);
 packet.coeficientes.topes.total=20;out=await quote();assert.equal(out.total,280);
 packet.coeficientes.progresivo=null;packet.coeficientes.topes.total=5;out=await quote();assert.equal(out.total,333);assert.equal(out.descuento_aplicado,17);
 packet.coeficientes.topes.total=0;assert.equal((await quote()).total,350);
 packet.coeficientes.topes.total=100;packet.coeficientes.topes.cantidad=0;assert.equal((await quote()).total,315);
 packet.coeficientes.topes.individual=0;assert.equal((await quote()).total,350);
 packet.coeficientes.progresivo={tramos:[{desde:0,tasa:25}]};packet.coeficientes.topes.importe=25;assert.equal((await quote()).total,288);
 packet.coeficientes.progresivo=null;
 delete packet.coeficientes.topes.total;out=await quote();assert.equal(out.total,null);assert.equal(out.configuracion_pendiente,true);
 // También se impide cerrar sólo el nivel sin topes.
 const levelOnly=await (await w.commercialQuote254({},{nivel:6,funcionalidades:{}})).json();assert.equal(levelOnly.total,null);
 assert.equal(w.netPrice255(101,0,100,null,{...unlimited,total:5},101),96);
 assert.equal(w.netPrice255(100,100,90,null,{...unlimited,cantidad:10},100),90);
 assert.equal(w.netPrice255(100,100,0,{tramos:[{desde:0,tasa:90}]},{...unlimited,importe:10},100),90);
});
test('257 · guardado y lectura en el mismo documento y key, revisiones y permisos',async()=>{
 const path='/superadmin/sales/coefficients',actor={ok:true,rol:'SUPERADMIN_PRINCIPAL'};
 w.actor256(actor);
 let stored={revision:3,levels:{6:{1:10}},progresivo:{tope:20,tramos:[{desde:0,tasa:10}]}};let cached,reads=0,writes=0,cacheWrites=0;
 const report={operations:{},source_versions119:{}},liveFixed={...fixed,coeficientes:stored};
 const db={get:async(c,id)=>{assert.equal(c,'configuracion_plataforma');assert.equal(id,'COEFICIENTES_COMERCIALES');reads++;return stored;},
 getVersioned:async()=>{throw Error('Lectura ordinaria de fuente prohibida')},
 patch:async(c,id,data,opts)=>{assert.equal(c,'configuracion_plataforma');assert.equal(id,'COEFICIENTES_COMERCIALES');assert.equal(opts.updateTime,stamp267(stored.revision));stored=structuredClone(data);writes++;report.source_versions119[c+'/'+id]=stamp267(stored.revision);}};
 const cache={get:async key=>{assert.equal(key,'admin:commercial-coefficients:v173');return cached;},put:async(key,value)=>{assert.equal(key,'admin:commercial-coefficients:v173');cached=structuredClone(value);cacheWrites++;if(!value.source_pending)liveFixed.coeficientes=value;}};
 const read=()=>w.gldCoefRead173({db,cache});assert.equal((await read()).topes.total,null);await read();assert.equal(reads,1);
 cached.source_update_time=stamp267(stored.revision); // Preparación versionada, fuera de los recorridos ordinarios.
 const request=(body,method='POST')=>w.gldCoefAdmin173({path,request:new Request('https://test.invalid'+path,{method,...(method==='POST'?{body:JSON.stringify(body),headers:{'content-type':'application/json'}}:{})}),env:{},cache,db,report});
 const payload={revision:3,topes:{individual:10,cantidad:20,importe:25,total:30},progresivo:{tramos:[{desde:0,tasa:25}]}};
 w.fixture255(liveFixed,[]);
 assert.deepEqual((await (await request(null,'GET')).json()).topes,{individual:null,cantidad:null,importe:null,total:null});
 assert.equal((await request({...payload,topes:{...payload.topes,total:null}})).status,400);
 assert.equal((await request({...payload,cantidad:{6:[{desde:1,tasa:19}]}})).status,400);
 assert.equal((await request({...payload,topes:{...payload.topes,importe:24}})).status,400);
 assert.equal(writes,0);
 assert.equal((await request(payload)).status,200);assert.equal(writes,1);assert.equal(stored.revision,4);assert.deepEqual(stored.topes,payload.topes);assert(!('tope' in stored.progresivo));
 assert.equal((await read()).revision,4);assert.equal(reads,1);assert.equal(cacheWrites,3); // Preparación + marca de recuperación + confirmación.
 assert.equal((await request(payload)).status,409);
 assert.equal((await (await request({...payload,revision:4})).json()).updated,false);assert.equal(writes,1);
 // El mismo dato confirmado está disponible sin esperar el corte.
 assert.equal((await (await request(null,'GET')).json()).revision,4);assert.equal(cacheWrites,3);
 assert.deepEqual((await (await request(null,'GET')).json()).topes,payload.topes);
 w.actor256({ok:true,rol:'ADMIN_LOCAL',permisos:{acciones:['Comercial.calcular','Comercial.contratar']}});
 assert.equal((await request({...payload,revision:4})).status,403);assert.equal(writes,1);
});
test('257 · el cierre recalcula con los mismos topes; sin topes bloquea y conserva contratos históricos',async()=>{
 w.actor256({ok:true,rol:'SUPERADMIN_PRINCIPAL'});
 const packet=structuredClone(fixed);packet.coeficientes={revision:5,topes:{individual:10,cantidad:20,importe:25,total:30},progresivo:null};
 const aid='A',op='CT_PRUEBA_TOPES_257',previous={nivel:6,funcionalidades:[],contratacion_actual:{operacion_id:'CT_HISTORICA_123',importe:123}};
 let writes=0;
 const db={getVersioned:async(c,id)=>({doc:previous,updateTime:'v1'}),get:async()=>({id:aid}),patch:async()=>{writes++;throw Error('No debe escribir una venta pendiente');}};
 const request=body=>w.gldCerrarContrato185({path:'/superadmin/sales/contracts/close',request:new Request('https://test.invalid/',{method:'POST',body:JSON.stringify(body),headers:{'content-type':'application/json'}}),env:{},db,cache:{}});
 const body={anunciante_id:aid,operacion_id:op,nivel:6,funcionalidades:{},formatos_publicidad:{},adicionales:{}};
 const quote=async()=> (await w.commercialQuote254({},body)).json();
 w.fixture255(packet,[]);assert.equal((await quote()).total,100);
 delete packet.coeficientes.topes.total;assert.equal((await quote()).total,null);assert.equal((await request(body)).status,409);assert.equal(writes,0);
 const replay=await (await request({...body,operacion_id:'CT_HISTORICA_123'})).json();assert.equal(replay.importe,123);assert.equal(replay.updated,false);assert.equal(writes,0);
 packet.coeficientes.topes.total=5;packet.precios.precios.niveles[6].descuento_porcentaje=50;
 const calculated=await quote();assert.equal(calculated.total,95);
 w.closureFixture257();let saved;
 db.patch=async(c,id,data,opts)=>{assert.equal(c,'anunciantes_administracion');assert.equal(id,aid);assert.equal(opts.updateTime,'v1');writes++;saved={...previous,...data};return saved;};
 const closeBody={...body,revision_precios:calculated.revision_precios,revision_tarifaria:calculated.revision_comercial,revision_reglas:calculated.revision_reglas};
 // La proyección y la vigencia se simulan, no el cálculo ni el cierre.
 const close=async payload=>w.gldCerrarContrato185({path:'/superadmin/sales/contracts/close',request:new Request('https://test.invalid/',{method:'POST',body:JSON.stringify(payload),headers:{'content-type':'application/json'}}),env:{},db,cache:{get:async()=>null,put:async()=>{}}});
 await assert.rejects(close({...closeBody,revision_tarifaria:4}),/Actualizá el presupuesto/);assert.equal(writes,0);
 const result=await (await close(closeBody)).json();
 assert.equal(result.success,true);assert.equal(result.importe,calculated.total);assert.equal(saved.contratacion_actual.importe,calculated.total);assert.equal(saved.contratacion_actual.descuento_aplicado,calculated.descuento_aplicado);assert.equal(writes,1);
});

test('258 · atributo independiente, exclusión especial y futuro explícito',()=>{
 const row={nombre:'Prueba',activo:true,niveles_habilitados:[5,6]};
 const rules=w.gldFuncValidate166({EVENTOS:{...row,contratable:false},NUEVA:{...row,contratable:true,activo:false},PUBLICIDAD:row,EMPLEO:row});
 assert.equal(rules.EVENTOS.contratable,false);assert.equal(rules.NUEVA.contratable,true);assert.equal(rules.NUEVA.activo,false);assert.equal(rules.PUBLICIDAD.contratable,true);assert.equal(rules.EMPLEO.contratable,false);
 for(const id of ['EMPLEO','EVENTOS_FREE','TURNOS_FARMA','FARMACIAS','EFEMERIDES','DESCUBRIR_CIUDAD','DISCOVERY','GIFT%20CARDS'])assert.throws(()=>w.gldFuncValidate166({[id]:{...row,contratable:true}}),/Contratable/);
});

test('258 · cotización real: cuatro elegibles producen 0, 5, 10, 15 por ciento',async()=>{
 const packet=structuredClone(fixed),prices=packet.precios.precios;
 packet.coeficientes={revision:8,topes:{individual:100,cantidad:15,importe:100,total:100},progresivo:null};
 packet.reglas.reglas=Object.fromEntries(['EVENTOS','ACTIVIDADES','PROMOS','PUBLICIDAD'].map(id=>[id,{nombre:id,activo:true,contratable:true,niveles_habilitados:[6]}]));
 prices.funcionalidades={eventos_vip:{importe:100},actividades:{importe:100},promociones:{importe:100},publicidad_imagen:{importe:100},publicidad_short:{importe:100}};
 w.fixture255(packet,[]);
 const quote=async (n,formatos={})=>(await w.commercialQuote254({},{nivel:6,funcionalidades:Object.fromEntries(['eventos_vip','actividades','promociones'].slice(0,n).map(k=>[k,1])),formatos_publicidad:formatos})).json();
 assert.equal((await quote(1)).total,200);
 assert.equal((await quote(2)).total,285);
 assert.equal((await quote(3)).total,360);
 assert.equal((await quote(3,{publicidad_imagen:1})).total,425);
 assert.equal((await quote(3,{publicidad_imagen:1,publicidad_short:2})).total,595);
 packet.coeficientes.topes.total=5;
 assert.equal((await quote(3,{publicidad_imagen:1})).total,475);
 packet.reglas.reglas.ACTIVIDADES.contratable=false;
 packet.reglas.reglas.PROMOS.activo=false;
 packet.reglas.reglas.PUBLICIDAD.niveles_habilitados=[5];
 assert.deepEqual(w.quantityTable258(packet,15)[5],{nivel:6,disponibles:1,tasas:[0]});
 assert.equal((await quote(1)).total,200);
});

test('258 · política oficial compartida y exclusión de especiales reales aun con precio',async()=>{
 const packet=structuredClone(fixed),row={nombre:'Prueba',activo:true,contratable:true,niveles_habilitados:[6]};
 const ids=['DESCUBRIR_CIUDAD','DISCOVERY','FARMACIAS','TURNOS_FARMA','EFEMERIDES','EF_GENERAL','EVENTOS_FREE','EMPLEO','GIFT%20CARDS'];
 for(const id of ids){packet.reglas.reglas[id]={...row};packet.precios.precios.funcionalidades[id.toLowerCase()]={importe:100};}
 const projected=w.ghFixedForRole195(packet,{rol:'SUPERADMIN_PRINCIPAL'});
 const policy=projected.reglas.contratacion,regex=new RegExp(policy.patron);
 for(const id of [...ids,'EVENTOS','ACTIVIDADES','PROMOS','PUBLICIDAD','NUEVA','MENU'])assert.equal(regex.test(id),w.contractableId258(id),id);
 assert.deepEqual(policy.historicas,['EVENTOS','ACTIVIDADES','PROMOS','PUBLICIDAD']);
 assert(!('contratacion' in packet.reglas));
 for(const id of ids){assert(!regex.test(id),id);assert(!projected.servicios_comerciales.some(s=>s.id===id),id);}
 assert.deepEqual(w.quantityTable258(packet,15)[5],{nivel:6,disponibles:1,tasas:[0]});
 w.fixture255(packet,[]);w.actor256({ok:true,rol:'SUPERADMIN_PRINCIPAL'});
 const ctx={path:'/superadmin/catalogs/functional-settings',request:new Request('https://test.invalid/'),env:{}};
 const rules=await (await w.gldFuncEndpoint166(ctx)).json();
 const prices=await (await w.gldRutaPreciosAdmin162({...ctx,path:'/superadmin/catalogs/prices'})).json();
 assert.deepEqual(rules.contratacion,policy);assert.deepEqual(prices.reglas.contratacion,policy);
 for(const id of ['DESCUBRIR_CIUDAD','FARMACIAS','EFEMERIDES']){
  const response=await w.commercialQuote254({},{nivel:6,funcionalidades:{[id.toLowerCase()]:1}});
  assert.equal(response.status,400);
 }
});

test('260 · cobertura dinámica y cotización por ciudad adicional sin tarifas nuevas',async()=>{
 const city=(ciudad_id,longitud,provincia_id='BA',pais_id='AR')=>({ciudad_id,latitud:0,longitud,provincia_id,pais_id});
 const territory=[city('D',0),city('C',.5),city('M',1.5),city('R',2.5),city('L',4),city('X',6,'OT','UY'),city('N',null),city('VIRTUAL',0)];
 const scope=radio_km=>({tipo:'RADIO',ciudad_referencia:'D',radio_km});
 const packet=structuredClone(fixed);packet.territorio_comercial260=territory;
 packet.reglas.reglas.PUBLICIDAD.niveles_habilitados=[5,6];
 packet.precios.precios.niveles[5]={importe:50};
 packet.precios.precios.funcionalidades.publicidad_short={importe:80};
 Object.assign(packet.precios.precios.adicionales,{
  AD_GEOGRAFIA:{nombre:'Cobertura',asociacion_tipo:'funcionalidad',asociacion_id:'publicidad',importe:40,modalidad_cobro:'ciudad_destino',niveles_habilitados:[6]},
  AD_DESTINOS:{nombre:'Destinos',asociacion_tipo:'funcionalidad',asociacion_id:'publicidad',importe:10,modalidad_cobro:'funcionalidad_destino',niveles_habilitados:[5,6]}
 });
 packet.cobertura_publicidad_destinos=[{id:'EVENTOS',nombre:'Eventos'},{id:'ACTIVIDADES',nombre:'Actividades'}];
 w.fixture255(packet,[]);
 const body={nivel:6,funcionalidades:{},formatos_publicidad:{publicidad_imagen:2,publicidad_short:1},adicionales:{AD_PRUEBA:1},ciudades_ids:['D'],cobertura_geografica:scope(100),cobertura_funcionalidades:{AD_DESTINOS:['EVENTOS','ACTIVIDADES']}};
 const q=await(await w.commercialQuote254({},body)).json();
 assert.equal(q.total,540);assert.equal(q.configuracion_pendiente,false);
 for(const [km,count] of [[100,2],[200,3],[300,4],[500,5]]){
  const x=await(await w.commercialQuote254({},{...body,cobertura_geografica:scope(km)})).json();
  assert.equal(x.total,500+(count-1)*40);
 }
 const multiple=await(await w.commercialQuote254({},{...body,cobertura_geografica:undefined,ciudades_ids:['D','C','M']})).json();
 assert.equal(multiple.total,580);
 const future=await(await w.commercialQuote254({},{...body,cobertura_geografica:{tipo:'PROVINCIA',ciudad_referencia:'D'}})).json();
 assert.equal(future.total,700);
 packet.territorio_comercial260.push(city('F',.25));
 const next=await(await w.commercialQuote254({},body)).json();
 assert.equal(next.total,580);
 await assert.rejects(()=>w.commercialQuote254({},{...body,nivel:5}),/nivel 6/i);
 const short=await w.commercialQuote254({},{...body,formatos_publicidad:{publicidad_short:1}});
 assert.equal(short.status,400);
 const arbitrary=await w.commercialQuote254({},{...body,adicionales:{AD_GEOGRAFIA:1}});
 assert.equal(arbitrary.status,400);
});

test('261: tres autorizaciones, cupos e iniciales sin interferencia comercial',()=>{
 const campaign={habilitada:true,reglas_version:147,modalidad:'CAMPANIA',posiciones:0,activas_max:4,permite_imagen:true,permite_carrusel:true,permite_short:true,ciudades_sin_limite:true,cobertura_tipo:'TODAS',ciudades_ids:[],ubicaciones_ids:['GUIA'],vigente_desde:'2026-01-01',vigente_hasta:'2028-01-01',excepcion_motivo:'Interés público'};
 const admin={nivel:6,funcionalidades:['PUBLICIDAD'],funcionalidades_config:{PUBLICIDAD:{reglas_version:147,modalidad:'TRIMESTRAL',formatos_publicidad:{publicidad_imagen:2},ciudades_sin_limite:true,tipo_historico:'COMERCIAL',tipos_publicidad:{COMERCIAL:{habilitada:true},INTERES_PUBLICO:campaign,INSTITUCIONAL_GUIA_LOCAL:{...campaign,activas_max:1}}}}};
 const root=w.publicityContractV101(admin,'ANU-63f1cfcf-dfe8-4038-9747-5ca321069417');
 const commercial=w.adGrant261(root,'COMERCIAL'),publico=w.adGrant261(root,'INTERES_PUBLICO'),institucional=w.adGrant261(root,'INSTITUCIONAL_GUIA_LOCAL');
 assert.equal(commercial.activas_max,2);assert.equal(publico.activas_max,4);assert.equal(institucional.activas_max,1);
 assert.equal(publico.posiciones,0);assert.equal(institucional.posiciones,0);assert.equal(root.activas_max,7);
 assert.equal(w.adGrant261(w.publicityContractV101(admin,'OTRO'),'INSTITUCIONAL_GUIA_LOCAL').habilitada,false);
 const counts=new Map();
 assert(w.adCount254(counts,'A',commercial,'IMAGEN'));assert(w.adCount254(counts,'A',commercial,'IMAGEN'));assert(!w.adCount254(counts,'A',commercial,'IMAGEN'));
 for(let i=0;i<4;i++)assert(w.adCount254(counts,'A',publico,'SHORT'));
 assert(!w.adCount254(counts,'A',publico,'SHORT'));assert(w.adCount254(counts,'A',institucional,'IMAGEN'));
 const state={mes:'2025-01',iniciales_usadas:2,iniciales_por_tipo:{INTERES_PUBLICO:1},tipos_publicidad:{P:'INTERES_PUBLICO'},renovadas:['C']};
 assert.equal(w.adInitial261(state,commercial),2);assert.equal(w.adInitial261(state,publico),1);
 assert.deepEqual(w.adStateIds261(state,commercial,['C','P']),['C']);assert.deepEqual(w.adStateIds261(state,publico,['C','P']),['P']);
});

test('269 · transición de cuatro Shorts con revisión y estado atómicos, sin consumir otra renovación',async()=>{
 const owner='ANU-63f1cfcf-dfe8-4038-9747-5ca321069417',ids=['PUB-f91ac981-a7df-4a4b-ba25-d1a0a91e4c43','PUB-dc7ad58d-2ba9-47f7-adda-7f619f30ebc3','PUB-55d4ed9d-1346-4b91-a36f-a68462886549','PUB-2e170671-89ea-4bc6-a2be-98a15e478de4'];
 const start='2026-01-01',end='2028-01-01',campaign={habilitada:true,reglas_version:147,modalidad:'CAMPANIA',posiciones:0,activas_max:4,permite_imagen:true,permite_carrusel:true,permite_short:true,ciudades_sin_limite:true,cobertura_tipo:'TODAS',ciudades_ids:[],ubicaciones_ids:['GUIA'],vigente_desde:start,vigente_hasta:end,excepcion_motivo:'Interés público'};
 const admin={nivel:6,funcionalidades:['PUBLICIDAD'],funcionalidades_config:{PUBLICIDAD:{reglas_version:147,modalidad:'TRIMESTRAL',formatos_publicidad:{publicidad_imagen:2},ciudades_sin_limite:true,tipo_historico:'COMERCIAL',tipos_publicidad:{COMERCIAL:{habilitada:true},INTERES_PUBLICO:campaign}}}};
 const pieces=new Map(ids.map((id,i)=>[id,{publicidad_id:id,anunciante_id:owner,nivel:6,formato:'SHORT',titulo:'Campaña '+i,estado:'ACTIVA',aprobado:true,vigente_desde:start,vigente_hasta:end,relaciones_version:2,media:[{url:'https://youtu.be/12345678901'}],segmentacion:[{ciudad_id:'D',ubicacion_id:'GUIA'}]}]));
 const before=structuredClone([...pieces.values()]);
 let state={anunciante_id:owner,mes:'2025-01',guardadas:[...ids],activas:[...ids],iniciales_usadas:4,renovadas:[ids[0]],ediciones:{[ids[0]]:1},reactivaciones:[ids[1]]},stateBefore=structuredClone(state),revision=1;
 const commits=[],puts=[],copies=new Map();
 let failCommit=false;
 let stateReads=0;
 const db={getVersioned:async(c,id)=>{if(c==='publicidad_estado')stateReads++;return {doc:structuredClone(c==='anunciantes'?{nombre:'Guía Local'}:c==='anunciantes_administracion'?admin:c==='publicidad_estado'?state:pieces.get(id)),updateTime:String(revision)};},getVersionedMany:async(c,keys)=>Promise.all(keys.map(id=>db.getVersioned(c,id))),queryEqual:async(c,k,v)=>{assert.equal(c,'publicidades');assert.equal(v,owner);return structuredClone([...pieces.values()])},commitPatches:async entries=>{
  commits.push(structuredClone(entries));
  assert(entries.every(e=>e.options.updateTime===String(revision)));
  const hasState=entries[0]?.collection==='publicidad_estado';
  assert.equal(entries.length,hasState?2:1);
  const change=entries[hasState?1:0];assert.equal(change.collection,'publicidades');
  if(change.patch.estado!==pieces.get(change.id).estado){
   assert.equal(hasState,true);
   assert.deepEqual(Object.keys(change.patch).sort(),['actualizado','control_cambios170','estado']);
  }else{
   assert.deepEqual(w.cityRefs146(change),[{city:'D',primary:false}],'La transferencia conserva el cerco territorial');
   assert.deepEqual(change.patch.segmentacion,pieces.get(change.id).segmentacion);
   assert.deepEqual(change.patch.media,pieces.get(change.id).media);
  }
  if(failCommit)throw Object.assign(Error('Conflicto de revisión'),{status:409});
  if(hasState)state=structuredClone(entries[0].patch);
  revision++;
  const saved={...pieces.get(change.id),...structuredClone(change.patch)};pieces.set(change.id,saved);
  return hasState?[state,saved]:[saved];
 }};
 db.publicationContext={sid:'owner',rules:[]};
 db.get=async c=>{assert.equal(c,'anunciantes');return {nombre:'Guía Local'}};
 const cache={get:async key=>key==='territorio:public:v1'?{ciudades:[{ciudad_id:'D'}]}:copies.get(key)||{ubicaciones:[{ubicacion_id:'GUIA',nombre:'Guía',activo:true}]},put:async(k,v)=>{puts.push(k);copies.set(k,structuredClone(v))}};
 const config=w.publicityContractV101(admin,owner);
 const save=(id,type,aid=owner)=>w.publicitySaveMonthlyV101({db,cache,config,advertiserId:aid,body:{payload:{publicidad_id:id,tipo_publicidad:type}}});
 await assert.rejects(save(ids[0],'INTERES_PUBLICO','otro'),/pertenece/);
 await assert.rejects(save(ids[0],'INSTITUCIONAL_GUIA_LOCAL'),/autorizado/);
 const grant=config.tipos_publicidad.INTERES_PUBLICO;
 grant.vigente_hasta='2027-01-01';
 await assert.rejects(save(ids[0],'INTERES_PUBLICO'),/vigencia/);
 grant.vigente_hasta=end;
 assert.equal(commits.length,0);
 // La cobertura original permanece protegida cuando una escritura sí la incluye.
 assert.deepEqual(w.cityRefs146({collection:'publicidades',patch:{segmentacion:before[0].segmentacion}}),[{city:'D',primary:false}]);
 failCommit=true;await assert.rejects(save(ids[0],'INTERES_PUBLICO'),/Conflicto de revisión/);
 assert.deepEqual([...pieces.values()],before);assert.deepEqual(state,stateBefore);assert.equal(puts.length,0);
 failCommit=false;commits.length=0;
 for(const id of ids)await save(id,'INTERES_PUBLICO');
 assert.equal(commits.length,4);
 for(const original of before){
  const current=pieces.get(original.publicidad_id);
  assert.equal(current.tipo_publicidad,'INTERES_PUBLICO');
  const wide={reglas_version:147,vigente_desde:'2025-01-01',vigente_hasta:'2029-01-01'};
  assert.deepEqual(w.publicityWindow191(current,wide),w.publicityWindow191(original,null));
  for(const key of Object.keys(original))assert.deepEqual(current[key],original[key],key);
 }
 assert.equal(state.iniciales_usadas,0);assert.equal(state.iniciales_por_tipo.INTERES_PUBLICO,4);
 for(const key of ['guardadas','activas','renovadas','reactivaciones','ediciones'])assert.deepEqual(state[key],stateBefore[key]);
 const writes=puts.length;
 assert.equal((await save(ids[0],'INTERES_PUBLICO')).sin_cambios,true);
 assert.equal(commits.length,4);assert.equal(puts.length,writes);
 assert.throws(()=>w.adTransfer269({...stateBefore,guardadas:[...ids,'OTRA']},grant,ids[0],'COMERCIAL',true),/ambiguo/);
 assert.throws(()=>w.adTransfer269(structuredClone(state),grant,ids[0],'COMERCIAL',true),/biblioteca/);
 const id=ids[0];
 const edit=titulo=>w.publicitySaveMonthlyV101({db,cache,config,advertiserId:owner,body:{payload:{publicidad_id:id,titulo}}});
 const readsBeforeEdit=stateReads,commitsBeforeEdit=commits.length;
 for(let i=1;i<=3;i++)assert.equal((await edit('Texto '+i)).publicidad.control_cambios170.ediciones_dia.cantidad,i);
 assert.equal(stateReads,readsBeforeEdit,'Una edición ordinaria no consulta publicidad_estado');
 assert(commits.slice(commitsBeforeEdit).every(batch=>batch.every(e=>e.collection!=='publicidad_estado')),'Una edición ordinaria no escribe publicidad_estado');
 copies.set('admin:functional-settings:v1',{reglas:{PUBLICIDAD:{admite_excepciones:true,ediciones_dia_max:3,cambios_estado_semana_max:4}}});
 await assert.rejects(edit('Fuera del límite'),/Límite/);
 grant.ediciones_dia_max=4;
 assert.equal((await edit('Ampliado')).publicidad.control_cambios170.ediciones_dia.cantidad,4);
 const active=ids=>w.publicityActiveMonthlyV101({db,cache,advertiserId:owner,admin,ids});
 for(let i=0;i<2;i++){await active(ids.slice(1));await active(ids);}
 await assert.rejects(active(ids.slice(1)),/Límite/);
 assert.equal(pieces.get(id).estado,'ACTIVA');
 assert.deepEqual(state.ediciones,stateBefore.ediciones);
 assert.deepEqual(state.reactivaciones,stateBefore.reactivaciones);
});

test('269 · Fuego Libre conserva su identidad y consumo al volver al tipo original',()=>{
 const aid='1ra4tst9',id='PUB-BFDCB81B8DF4',start='2026-01-01',end='2028-01-01';
 const admin={nivel:5,funcionalidades:['PUBLICIDAD'],funcionalidades_config:{PUBLICIDAD:{reglas_version:147,modalidad:'TRIMESTRAL',formatos_publicidad:{publicidad_imagen:1},cobertura_tipo:'CIUDADES',ciudades_ids:['D'],ubicaciones_ids:['GUIA'],vigente_desde:start,vigente_hasta:end}}};
 const state={guardadas:[id],activas:[id],iniciales_usadas:1,renovadas:[id]};
 const commercial={...w.publicityContractV101(admin,aid),tipo_publicidad:'COMERCIAL'};
 const target={...commercial,tipo_publicidad:'INTERES_PUBLICO',tipo_historico:'COMERCIAL'};
 assert.throws(()=>w.adTransfer269(state,{...target,activas_max:0},id,'COMERCIAL',true),/Cupo/);
 w.adTransfer269(state,target,id,'COMERCIAL',true);
 w.adTransfer269(state,{...commercial,tipo_historico:'COMERCIAL'},id,'INTERES_PUBLICO',true);
 assert.equal(w.adInitial261(state,{...commercial,tipo_historico:'COMERCIAL'}),1);
 assert.deepEqual(state.activas,[id]);assert.deepEqual(state.renovadas,[id]);
});

 test('262: política general por tipo, nivel y formato; derechos existentes no se reducen',()=>{
 const make=(levels,formats)=>({habilitada:true,niveles_habilitados:levels,formatos:formats});
 const raw={COMERCIAL:make([5,6],['IMAGEN']),INTERES_PUBLICO:make([1,6],['SHORT']),INSTITUCIONAL_GUIA_LOCAL:make([6],['CARRUSEL'])};
 const policy=w.adGeneralTypes262(raw);const owner='ANU-63f1cfcf-dfe8-4038-9747-5ca321069417';assert.deepEqual(policy,{...raw,INSTITUCIONAL_GUIA_LOCAL:{anunciante_id:owner,formatos:['CARRUSEL']}});
 assert.throws(()=>w.adGeneralTypes262({...raw,COMERCIAL:make([1],['IMAGEN'])}),/inválida/);
 const old={habilitada:true,nivel:6,activas_max:1,permite_short:true,formatos_publicidad:{publicidad_short:1}};
 assert.doesNotThrow(()=>w.adGeneralGrant262(policy,'COMERCIAL',6,old,old));
 assert.throws(()=>w.adGeneralGrant262(policy,'COMERCIAL',6,{...old,activas_max:2,formatos_publicidad:{publicidad_short:2}},old),/no autoriza/);
 assert.throws(()=>w.adGeneralGrant262(policy,'INTERES_PUBLICO',5,{habilitada:true,nivel:5,activas_max:1,permite_short:true},null),/no autoriza/);
 assert.doesNotThrow(()=>w.adGeneralGrant262(policy,'INTERES_PUBLICO',6,{habilitada:true,nivel:6,activas_max:1,permite_short:true},null));
 const institutional={habilitada:true,nivel:1,activas_max:1,permite_carrusel:true};
 for(const level of [1,2,3,4,5,6])assert.doesNotThrow(()=>w.adGeneralGrant262(policy,'INSTITUCIONAL_GUIA_LOCAL',level,institutional,null,owner));
 assert.throws(()=>w.adGeneralGrant262(policy,'INSTITUCIONAL_GUIA_LOCAL',6,institutional,null,'OTRO'),/reservada/);
 assert.throws(()=>w.adGeneralGrant262(policy,'INSTITUCIONAL_GUIA_LOCAL',6,{...institutional,permite_short:true},null,owner),/no autoriza/);
 assert.throws(()=>w.adGeneralTypes262({...raw,INSTITUCIONAL_GUIA_LOCAL:{anunciante_id:'OTRO',formatos:['CARRUSEL']}}),/inválida/);
 assert.deepEqual(w.adGeneralTypes262(policy),policy);
 const validated=w.gldFuncValidate166({PUBLICIDAD:{nombre:'Publicidad',activo:true,tipos_publicidad:raw}});
 assert.deepEqual(validated.PUBLICIDAD.tipos_publicidad,policy);assert.deepEqual(validated.PUBLICIDAD.niveles_habilitados,[5,6]);
 });

 test('262: conservar matriz histórica de cobertura sin crear cruces',async()=>{
 const old=[{segmentacion_id:'s1',ciudad_id:'A',ubicacion_id:'GUIA',categoria_id:'X',activo:true},{segmentacion_id:'s2',ciudad_id:'B',ubicacion_id:'EVENTOS',categoria_id:'Y',activo:true}];
 const cache={get:async key=>key==='territorio:public:v1'?{ciudades:[{ciudad_id:'A'},{ciudad_id:'B'}]}:{ubicaciones:[{ubicacion_id:'GUIA',activo:true},{ubicacion_id:'EVENTOS',activo:true}]}};
 const cfg={ciudades_ids:['A','B'],ubicaciones_ids:['GUIA','EVENTOS'],ciudades_sin_limite:true};
 const result=await w.publicityScopeV101(cache,{ciudades:['B','A'],ubicaciones:['EVENTOS','GUIA']},{segmentacion:old},cfg,'P');assert.deepEqual(result.segmentacion,old);
 const payload={ciudades:['B','A'],ubicaciones:['EVENTOS','GUIA'],matriz_copia:old};
 const copy=await w.publicityScopeV101(cache,payload,{},cfg,'COPY');
 assert.deepEqual(copy.segmentacion.map(s=>[s.publicidad_id,s.ciudad_id,s.ubicacion_id,s.categoria_id]),[['COPY','A','GUIA','X'],['COPY','B','EVENTOS','Y']]);
 await assert.rejects(w.publicityScopeV101(cache,{...payload,ciudades:['A']},{},cfg,'COPY'),/Cruce/);
 });

 test('262: condiciones por tipo validadas y heredadas sin modificar los valores comunes',()=>{
 const policy=w.adGeneralTypes262({COMERCIAL:{habilitada:true,niveles_habilitados:[6],formatos:['IMAGEN'],parametros:{titulo_max:80}},INTERES_PUBLICO:{habilitada:true,niveles_habilitados:[1],formatos:['SHORT']},INSTITUCIONAL_GUIA_LOCAL:{habilitada:true,niveles_habilitados:[6],formatos:['CARRUSEL']}});
 const general={titulo_max:100,cta_texto_max:40,tipos_publicidad:policy};
 assert.equal(w.adTypedRules262(general,'COMERCIAL').titulo_max,80);assert.equal(w.adTypedRules262(general,'INTERES_PUBLICO').titulo_max,100);assert.equal(w.adTypedRules262(general,'COMERCIAL').cta_texto_max,40);assert.equal(general.titulo_max,100);
 assert.throws(()=>w.adGeneralTypes262({...policy,COMERCIAL:{...policy.COMERCIAL,parametros:{carrusel_imagenes_min:6}}}),/inválida/);
 });

test('262: ficha limita formatos por política sin retirar derechos históricos',async()=>{
 const {readFileSync}=await import('node:fs');
 const html=readFileSync('plataforma/administracion.html','utf8');
 const fn=html.slice(html.indexOf('function ghPublicidadFormats_('),html.indexOf('function ghFunctionDisplayName_('));
 const render=new Function('esc',fn+';return ghPublicidadFormats_;')(String);
 const policy={habilitada:true,formatos:['SHORT']};
 const commercial=render({formatos_publicidad:{publicidad_imagen:2,publicidad_short:1}},false,policy,true);
 assert.match(commercial,/data-gh-unidades256="publicidad_imagen"[^>]*value="2" max="2"/);
 assert.match(commercial,/data-gh-unidades256="publicidad_carrusel"[^>]*max="0" disabled/);
 const fresh=render({},true,policy,false);
 assert.match(fresh,/data-gh-ad-flag="permite_imagen"[^>]*disabled/);
 assert.match(fresh,/data-gh-ad-flag="permite_short" checked/);
 const historical=render({permite_imagen:true,permite_short:true,permite_carrusel:false},true,policy,true);
 assert.match(historical,/data-gh-ad-flag="permite_imagen" checked/);
 assert.doesNotMatch(historical,/data-gh-ad-flag="permite_imagen"[^>]*disabled/);
});

test('262 · indicadores administrativos separados y ausencia de lectura sin falsear cero',()=>{
 const root={tipo_historico:'COMERCIAL',tipos_publicidad:{COMERCIAL:{habilitada:true,activas_max:2,guardadas_max:4},INTERES_PUBLICO:{habilitada:true,activas_max:1,guardadas_max:2}}};
 const rows=[{estado:'ACTIVA'},{tipo_publicidad:'INTERES_PUBLICO',estado:'INACTIVA'},{tipo_publicidad:'COMERCIAL',estado:'INACTIVA',administracion_publicacion:{estado:'ELIMINADA'}}];
 const out=w.adAdministrativeUsage262(rows,root);
 assert.equal(out.por_tipo.COMERCIAL.activas,1);
 assert.equal(out.por_tipo.COMERCIAL.guardadas,1);
 assert.equal(out.por_tipo.INTERES_PUBLICO.pausadas,1);
 assert.equal(out.por_tipo.INTERES_PUBLICO.guardadas_max,2);
 assert.equal(out.por_tipo.INSTITUCIONAL_GUIA_LOCAL.habilitada,false);
 assert.equal(w.adAdministrativeUsage262(null,root).por_tipo.COMERCIAL.disponible,false);
});

test('262 · radio combinado coincide con motor Worker sin incorporar ciudades sin coordenadas',async()=>{
 const {readFileSync}=await import('node:fs');
 const source=readFileSync('plataforma/publicidad-reglas147.js','utf8');
 const root={};new Function('window',source)(root);
 const cities=[{ciudad_id:'D',latitud:-36.31,longitud:-57.68},{ciudad_id:'C',latitud:-36,longitud:-57.8},{ciudad_id:'L',latitud:-34.8,longitud:-57.9},{ciudad_id:'M',latitud:-32.9,longitud:-60.7},{ciudad_id:'X'},{ciudad_id:'VIRTUAL',latitud:-36.31,longitud:-57.68}];
 for(const km of [100,200,300,500]){
  const actual=root.GLD_AD_RULES147.radiusCities262(cities,'D',km);
  const expected=w.geoCoverage260({tipo:'RADIO',ciudad_referencia:'D',radio_km:km},cities);
  assert.deepEqual(actual.ids.slice().sort(),expected.cities);
  assert.deepEqual(actual.missing,expected.missing);
 }
 assert.throws(()=>root.GLD_AD_RULES147.radiusCities262(cities,'X',100),/coordenadas/);
 assert.throws(()=>root.GLD_AD_RULES147.radiusCities262(cities,'VIRTUAL',100),/coordenadas/);
 assert.throws(()=>root.GLD_AD_RULES147.radiusCities262(cities,'D',150),/radio/);
});

test('262 · condiciones efectivas por tipo y proyección de excepciones de la ficha',()=>{
 const general={admite_excepciones:true,titulo_max:60,carrusel_imagenes_min:3,carrusel_imagenes_max:5,tipos_publicidad:{INTERES_PUBLICO:{parametros:{titulo_max:40,carrusel_imagenes_min:4}}}};
 const cfg={titulo_max:70,cta_texto_max:40,ediciones_dia_max:2};
 const result=w.adEffectiveConditions262(general,w.adConditionOverrides262(cfg),'INTERES_PUBLICO');
 assert.equal(result.titulo_max,70);assert.equal(result.cta_texto_max,35);assert.equal(result.carrusel_imagenes_min,4);assert.equal(result.ediciones_dia_max,2);
 assert.equal(w.adEffectiveConditions262({...general,admite_excepciones:false},cfg,'INTERES_PUBLICO').titulo_max,40);
 assert.throws(()=>w.adValidateConditions262({carrusel_imagenes_max:6}),/Condición/);
 assert.throws(()=>w.adValidateConditions262({titulo_max:-1}),/Condición/);
 const rows=Object.fromEntries(['COMERCIAL','INTERES_PUBLICO','INSTITUCIONAL_GUIA_LOCAL'].map(type=>[type,{habilitada:true,niveles_habilitados:[6],formatos:['CARRUSEL'],...(type==='INTERES_PUBLICO'?{parametros:{carrusel_imagenes_max:3}}:{})}]));
 assert.throws(()=>w.gldFuncValidate166({PUBLICIDAD:{nombre:'Publicidad',activo:true,carrusel_imagenes_min:5,carrusel_imagenes_max:5,tipos_publicidad:rows}}),/Rango de carrusel/);
});

test('262 · rectificación de adicionales por ruta oficial, revisión, preservación monetaria e idempotencia',async()=>{
 const rot='AD_E30E625EEAAF4AD2B911',geo='AD_C9C054A269FB43F1857F',dest='AD_3A12D17019B54AEE86FA';
 const make=(nombre,importe,modalidad_cobro='unidad')=>({nombre,descripcion:'Histórico',asociacion_tipo:'funcionalidad',asociacion_id:'publicidad',modalidad_cobro,niveles_habilitados:[6],importe,descuento_porcentaje:10,descuento_texto:'Vigente',activo:true});
 let stored={revision:8,precios:w.gldPreciosNormalizar162({adicionales:{[rot]:make('Rotación automática',75),[geo]:make('Cobertura geográfica',50),[dest]:make('Cobertura por funcionalidad',25,'funcionalidad_destino')}})},writes=0,puts=0;
 const original=structuredClone(stored.precios),next=structuredClone(original);
 next.adicionales[rot].modalidad_cobro='contratacion';next.adicionales[geo].modalidad_cobro='ciudad_destino';
 let cached={...structuredClone(stored),source_update_time:stamp267(stored.revision)};
 const report={operations:{},source_versions119:{}};
 const db={getVersioned:async()=>{throw Error('Lectura ordinaria prohibida')},patch:async(c,id,packet,opt)=>{assert.equal(c,'planes_precios');assert.equal(id,'CATALOGO');assert.equal(opt.updateTime,stamp267(stored.revision));stored=structuredClone(packet);writes++;report.source_versions119[c+'/'+id]=stamp267(stored.revision);}};
 const cache={get:async()=>structuredClone(cached),put:async(key,value)=>{cached=structuredClone(value);puts++;},del:async()=>{}};
 const call=async(revision,precios=next)=>w.gldRutaPreciosAdmin162({path:'/superadmin/catalogs/prices',request:new Request('https://test.invalid/superadmin/catalogs/prices',{method:'POST',body:JSON.stringify({revision,precios})}),env:{},db,cache,report});
 w.actor256({ok:true,rol:'ADMIN_LOCAL'});assert.equal((await call(8)).status,403);assert.equal(writes,0);
 w.actor256({ok:true,rol:'SUPERADMIN_PRINCIPAL'});assert.equal((await call(7)).status,409);assert.equal(writes,0);
 const wrong=structuredClone(next);wrong.adicionales[rot].importe=76;assert.equal((await call(8,wrong)).status,400);assert.equal(writes,0);
 const saved=await(await call(8)).json();assert.equal(saved.updated,true);assert.equal(saved.revision,9);assert.equal(writes,1);assert.equal(puts,2);
 for(const id of [rot,geo,dest])for(const key of ['importe','descuento_porcentaje','descuento_texto','nombre','descripcion','activo'])assert.deepEqual(stored.precios.adicionales[id][key],original.adicionales[id][key]);
 assert.deepEqual(Object.keys(stored.precios.adicionales).sort(),[rot,geo,dest].sort());
 assert.equal(stored.precios.adicionales[rot].modalidad_cobro,'contratacion');assert.equal(stored.precios.adicionales[geo].modalidad_cobro,'ciudad_destino');assert.deepEqual(stored.precios.adicionales[dest],original.adicionales[dest]);
 assert.equal((await(await call(9)).json()).updated,false);assert.equal(writes,1);
});

test('262 · pieza histórica con relaciones incrustadas vacías recupera medios originales y reutiliza preparación',async()=>{
 const copies=new Map(),id='PUB-BFDCB81B8DF4',piece={publicidad_id:id,relaciones_version:2,media:[],segmentacion:[],actualizado:'2026-12-17'};
 const media=[{media_id:'MED-4159AA68A31E',url:'https://example.invalid/fuego.jpg'}];let reads=0,puts=0;
 const cache={get:async key=>copies.get(key),put:async(key,value)=>{copies.set(key,value);puts++;}};
 const call=()=>w.getPreparedRelationsV1({cache,type:'publicity-media',id,current:piece,load:async()=>{reads++;return media;}});
 assert.deepEqual(await call(),media);assert.equal(reads,1);
 await w.putPreparedRelationsV1({cache,type:'publicity-media',id,next:piece,data:media});assert.equal(puts,1);
 assert.deepEqual(await call(),media);assert.equal(reads,1);
 const embedded={...piece,media};assert.deepEqual(await w.getPreparedRelationsV1({cache,type:'publicity-media',id,current:embedded,load:async()=>{throw Error('Lectura innecesaria');}}),media);
});

 test('264: persistencia de condiciones sin recarga y reserva institucional por ID',async()=>{
 const owner='ANU-63f1cfcf-dfe8-4038-9747-5ca321069417';
 const row={nombre:'Publicidad',activo:true,contratable:true,admite_excepciones:true,niveles_habilitados:[5,6],suscriptores_habilitados:false,titulo_max:83,ediciones_dia_max:0,ediciones_semana_max:-1,cta_texto_max:32,carrusel_imagenes_min:3,carrusel_imagenes_max:5,tipos_publicidad:{COMERCIAL:{habilitada:true,niveles_habilitados:[5,6],formatos:['IMAGEN','CARRUSEL','SHORT']},INTERES_PUBLICO:{habilitada:true,niveles_habilitados:[1,6],formatos:['SHORT'],parametros:{titulo_max:41}},INSTITUCIONAL_GUIA_LOCAL:{habilitada:false,niveles_habilitados:[6],formatos:['CARRUSEL']}}};
 let packet={revision:12,reglas:{PUBLICIDAD:row}},writes=0,puts=0;
 const report={operations:{},source_versions119:{}};
 const sourceKey=source.match(/const GLD_FUNC_KEY166\s*=\s*['"]([^'"]+)['"]/)[1];
 const commerceKey=source.match(/commerce:\s*["']([^"']+)["']/)[1];
 const projection=[{funcionalidad_id:'PUBLICIDAD',nombre:row.nombre,activo:row.activo}];
 const packets=new Map([[sourceKey,{...packet,source_update_time:stamp267(12)}],['admin:catalogs:v2',{funcionalidades:projection}],[commerceKey,{funcionalidades:projection,panel_function_rules210:packet}]]);
 const db={getVersioned:async()=>{throw Error('Lectura ordinaria prohibida')},patch:async(c,id,next,opts)=>{assert.equal(c,'configuracion_plataforma');assert.equal(id,'FUNCIONALIDADES');assert.equal(opts.updateTime,stamp267(packet.revision));packet=structuredClone(next);writes++;report.source_versions119[c+'/'+id]=stamp267(packet.revision)}};
 const cache={get:async key=>structuredClone(packets.get(key)),put:async(key,value)=>{packets.set(key,structuredClone(value));puts++},del:async()=>{}};
 const reglas=w.gldFuncValidate166({PUBLICIDAD:row});
 assert.equal(reglas.PUBLICIDAD.tipos_publicidad.INSTITUCIONAL_GUIA_LOCAL.anunciante_id,owner);
 assert.equal(w.adTypedRules262(reglas.PUBLICIDAD,'COMERCIAL').titulo_max,83);
 assert.equal(w.adTypedRules262(reglas.PUBLICIDAD,'COMERCIAL').ediciones_dia_max,0);
 assert.equal(w.adTypedRules262(reglas.PUBLICIDAD,'INTERES_PUBLICO').ediciones_semana_max,-1);
 assert.equal(w.adEffectiveConditions262(reglas.PUBLICIDAD,null,'INTERES_PUBLICO').titulo_max,41);
 const result=await(await w.saveFunctionalSettings245({db,cache,report,body:{revision:12,reglas:{PUBLICIDAD:row}},reglas})).json();
 assert.equal(result.updated,true);assert.equal(writes,1);assert.equal(puts,3);
 const reopened=structuredClone(packets.get(sourceKey).reglas);
 assert.equal(reopened.PUBLICIDAD.tipos_publicidad.INSTITUCIONAL_GUIA_LOCAL.anunciante_id,owner);
 assert(!Object.hasOwn(reopened.PUBLICIDAD.tipos_publicidad.INSTITUCIONAL_GUIA_LOCAL,'habilitada'));
 assert(!Object.hasOwn(reopened.PUBLICIDAD.tipos_publicidad.INSTITUCIONAL_GUIA_LOCAL,'niveles_habilitados'));
 assert.equal(reopened.PUBLICIDAD.titulo_max,83);assert(!Object.hasOwn(reopened.PUBLICIDAD.tipos_publicidad.COMERCIAL,'parametros'));
 const unchanged=await(await w.saveFunctionalSettings245({db,cache,report,body:{revision:13,reglas:reopened},reglas:w.gldFuncValidate166(reopened)})).json();
 assert.equal(unchanged.updated,false);assert.equal(writes,1);assert.equal(puts,3);
 reopened.PUBLICIDAD.tipos_publicidad.INTERES_PUBLICO.parametros.ediciones_dia_max=null;
 const edited=w.gldFuncValidate166(reopened);assert.equal(w.adTypedRules262(edited.PUBLICIDAD,'INTERES_PUBLICO').ediciones_dia_max,null);assert.equal(w.adTypedRules262(edited.PUBLICIDAD,'COMERCIAL').ediciones_dia_max,0);
 const stale=await w.saveFunctionalSettings245({db,cache,report,body:{revision:12,reglas:reopened},reglas:edited});assert.equal(stale.status,409);assert.equal(writes,1);
 });


test('265 · edición de Publicidad desde fuente vigente, delta, concurrencia y reapertura',async()=>{
 const historical={nombre:'Otro adicional',asociacion_tipo:'nivel',asociacion_id:'5',importe:100};
 let stored={revision:12,precios:w.gldPreciosNormalizar162({niveles:{5:{importe:750,publico:true}},funcionalidades:{actividades:{importe:300,publico:true},publicidad_imagen:{importe:75,publico:true}},adicionales:{AD_HISTORICO:historical},texto_comercial:[{titulo:'Contrato',contenido:'Contenido original'}]})},reads=0,writes=0,puts=0,deletes=0;
 const original=structuredClone(stored.precios);
 let cached={...structuredClone(stored),source_update_time:stamp267(stored.revision)};
 const report={operations:{},source_versions119:{}},liveFixed={...fixed,precios:cached};
 const db={getVersioned:async()=>{reads++;throw Error('Lectura ordinaria prohibida')},patch:async(c,id,packet,opt)=>{assert.equal(c,'planes_precios');assert.equal(id,'CATALOGO');assert.equal(opt.updateTime,stamp267(stored.revision));stored=structuredClone(packet);writes++;report.source_versions119[c+'/'+id]=stamp267(stored.revision)}};
 const cache={get:async()=>structuredClone(cached),put:async(key,value)=>{cached=structuredClone(value);puts++;if(!value.source_pending)liveFixed.precios=value},del:async()=>{deletes++}};
 w.actor256({ok:true,rol:'SUPERADMIN_PRINCIPAL'});w.fixture255(liveFixed,[]);
 const call=(method,body,editor=false)=>w.gldRutaPreciosAdmin162({path:'/superadmin/catalogs/prices',request:new Request('https://test.invalid/superadmin/catalogs/prices'+(editor?'?editor=publicidad':''),{method,...(method==='POST'?{body:JSON.stringify(body)}:{})}),env:{},db,cache,report});
 const daily=await(await call('GET')).json();assert.equal(daily.revision,12);assert.equal(reads,0);
 const live=await(await call('GET',null,true)).json();assert.equal(live.source,'commercial-current');assert.equal(live.revision,12);assert.equal(reads,0);
 const changedText=[{titulo:'Contrato',contenido:'Contenido corregido\n\n## Detalle'}],changes={texto_comercial:changedText,funcionalidades:{publicidad_imagen:{importe:80}}};
 assert.equal((await call('POST',{revision:4,cambios_publicidad:changes})).status,409);assert.equal(writes,0);
 assert.equal((await call('POST',{revision:12,cambios_publicidad:{funcionalidades:{actividades:{importe:1}}}})).status,400);
 assert.equal((await call('POST',{revision:12,cambios_publicidad:{adicionales:{AD_HISTORICO:{importe:1}}}})).status,400);
 assert.equal(writes,0);
 const saved=await(await call('POST',{revision:12,cambios_publicidad:changes})).json();
 assert.equal(saved.revision,13);assert.equal(saved.updated,true);assert.deepEqual(saved.precios.texto_comercial,changedText);assert.deepEqual([writes,puts,deletes],[1,2,1]);
 const expected=structuredClone(original);expected.texto_comercial=changedText;expected.funcionalidades.publicidad_imagen.importe=80;assert.deepEqual(stored.precios,expected);
 const reopened=await(await call('GET',null,true)).json();assert.deepEqual(reopened.precios,JSON.parse(JSON.stringify(expected)));assert.equal(reopened.revision,13);
 const unchanged=await(await call('POST',{revision:13,cambios_publicidad:changes})).json();assert.equal(unchanged.updated,false);assert.deepEqual([writes,puts,deletes],[1,2,1]);
 assert.equal(reads,0);assert.equal((await(await call('GET')).json()).revision,13);
});

test('266 · límites de piezas, biblioteca, cobertura y derechos comerciales independientes',()=>{
 const campaign={habilitada:true,reglas_version:147,modalidad:'CAMPANIA',posiciones:0,activas_max:-1,permite_imagen:true,permite_carrusel:false,permite_short:true,ciudades_sin_limite:true,cobertura_tipo:'TODAS',ciudades_ids:[],ubicaciones_ids:['GUIA'],vigente_desde:'2026-01-01',vigente_hasta:'2028-01-01',excepcion_motivo:'Interés público'};
 const admin={nivel:6,funcionalidades:['PUBLICIDAD'],funcionalidades_config:{PUBLICIDAD:{reglas_version:147,modalidad:'TRIMESTRAL',formatos_publicidad:{publicidad_imagen:2},ciudades_sin_limite:true,tipo_historico:'COMERCIAL',tipos_publicidad:{COMERCIAL:{habilitada:true},INTERES_PUBLICO:campaign}}}};
 for(const max of [-1,0,2]){
  campaign.activas_max=max;
  const root=w.publicityContractV101(structuredClone(admin),'A'),grant=w.adGrant261(root,'INTERES_PUBLICO'),paid=w.adGrant261(root,'COMERCIAL');
  assert.equal(grant.activas_max,max);assert.equal(grant.guardadas_max,max===-1?-1:max*2);
  assert(!('renovaciones_mes_max' in grant));assert.equal(root.activas_max,max===-1?-1:2+max);
  assert.equal(w.adAllowed254(grant,'IMAGEN',6,Date.parse('2027-01-01')),max!==0);
  assert.equal(w.adAllowed254(grant,'CARRUSEL',6,Date.parse('2027-01-01')),false);
  const counts=new Map();
  for(let i=0;i<5;i++)assert.equal(w.adCount254(counts,'A',grant,'IMAGEN'),max===-1||i<max);
  for(let i=0;i<5;i++)assert.equal(w.adCount254(counts,'A',paid,'IMAGEN'),i<2);
 }
 campaign.activas_max=-2;assert.equal(w.adGrant261(w.publicityContractV101(admin,'A'),'INTERES_PUBLICO').habilitada,false);
 campaign.activas_max=-1;
 const root=w.publicityContractV101(admin,'A'),grant=w.adGrant261(root,'INTERES_PUBLICO');
 assert.throws(()=>w.adGeneralGrant262({},'INTERES_PUBLICO',6,grant,{...grant,activas_max:2},'A'));
});
test('266 · la configuración histórica no limita espacios',()=>{
 for(const maximo of [-1,0,2]){
  const rules={GUIA:{habilitado:true,cada_tarjetas:2,ciudades:w.exceptions255({D:{maximo}})}};
  const rule=w.distribution255(rules,'GUIA','D');
  assert.equal(rule.maximo,undefined);
  assert.equal(w.capacity255(10,rule,[],{images:0,own:0,shorts:0,legacy:0},'A').capacidad,5);
 }
});

test('267: presupuesto privado reutiliza la ficha, conserva el límite territorial y rechaza una copia incompleta',async()=>{
 const auth={rol:'ADMIN_LOCAL',ciudades:['D']};
 for(const [cities,allowed] of [[['D'],true],[['D','E'],false],[Array(501).fill('D'),false]]){
  let calls=0;
  const env={GLD_PUBLIC_CACHE:{idFromName:n=>n,get(name){
   if(name==='internal-role-directory-v192')return {async fetch(req){const command=await req.json();assert.equal(command.collection,'anunciantes_sedes');assert.equal(command.snapshot,true);return Response.json({value:{revision:'a'.repeat(64),rows:cities.map(ciudad_id=>({anunciante_id:'A',ciudad_id}))}});}};
   assert.equal(name,'guide-save-v132:A');
   return {async fetch(req){
    calls++;assert.equal((await req.json()).op,'commerce-master-read209');
    return Response.json({response:{success:true,advertiser:{id:'A',datos:{id:'A'},sedes:cities.map(ciudad_id=>({anunciante_id:'A',ciudad_id}))}}});
   }};
  }}};
  const fail=()=>assert.fail('Lectura de Firestore');
  const db=w.ghSource267({get:fail,queryEqual:fail},env,true);
  const row=await db.get('anunciantes','A');
  const check=w.requireAdvertiserScope252(auth,db,row,'A');
  if(allowed)await check;else await assert.rejects(check,e=>e.status===403);
  assert.equal(calls,1);
 }
});

test('267: cotización y cierre recalculan la capacidad con la proyección vigente',async()=>{
 const packet=structuredClone(fixed);
 packet.territorio_comercial260=[{ciudad_id:'D',provincia_id:'BA',pais_id:'AR',latitud:0,longitud:0}];
 packet.reglas.reglas.PUBLICIDAD.distribucion={GUIA:{habilitado:true,cada_tarjetas:2,ciudades:{}}};
 w.live267(packet);w.closureFixture257();w.actor256({ok:true,rol:'ADMIN_LOCAL',ciudades:['D'],permisos:{acciones:['Comercial.calcular','Comercial.contratar']}});
 const catalog={ubicaciones:[{ubicacion_id:'GUIA',modulo:'GUIA',nombre:'Guía',activo:true}]};
 let cards=2,reads=0,writes=0;
 const env={GLD_CACHE_KV:{get:async()=>JSON.stringify(catalog)},GLD_PUBLIC_CACHE:{idFromName:n=>n,get(name){
  if(name==='guide-save-v132:A')return {fetch:async()=>Response.json({response:{success:true,advertiser:{id:'A',datos:{id:'A'},sedes:[]}}})};
  if(name==='internal-role-directory-v192')return {fetch:async req=>{
   const cmd=await req.json();
   if(cmd.kind==='version267')return Response.json({value:{doc:{nivel:6,funcionalidades:[]},updateTime:stamp267(1)}});
   assert.equal(cmd.collection,'anunciantes_sedes');
   return Response.json({value:{rows:[{anunciante_id:'A',ciudad_id:'D'}],revision:'a'.repeat(64)}});
  }};
  assert.equal(name,'public-city-v119:guide:city:v1:D');
  return {async fetch(req){const input=await req.json();assert.equal(input.op,'get');reads++;
   return Response.json({value:{ciudad_id:'D',anunciantes:Array.from({length:cards},(_,i)=>({anunciante_id:'A'+i,aprobado:true}))}});
  }};
 }}};
 const cache={get:async()=>catalog,catalogAction245:async()=>({doc:{rights:[]},updateTime:stamp267(1)}),put:async()=>{}};
 const base={commitPatches:async entries=>{
  assert.deepEqual(entries[0].relationGuards267,[{collection:'anunciantes_sedes',id:'A',revision:'a'.repeat(64)}]);
  writes++;return entries.map(e=>({...e.before,...e.patch}));
 }};
 const body={anunciante_id:'A',operacion_id:'CT_PRUEBA_CAPACIDAD_267',nivel:6,ciudades_ids:['D'],funcionalidades:{},formatos_publicidad:{publicidad_imagen:1},adicionales:{}};
 const route=async close=>{
  const db=w.ghSource267(base,env,true);
  const path='/superadmin/sales/'+(close?'contracts/close':'quote');
  const request=new Request('https://test.invalid'+path,{method:'POST',body:JSON.stringify(body),headers:{'content-type':'application/json'}});
  return (close?w.gldCerrarContrato185:w.gldCoefAdmin173)({path,request,env,cache,db,report:{operations:{}}});
 };
 const quote=await (await route(false)).json();assert.equal(quote.disponible,true,JSON.stringify(quote));
 assert.equal(quote.disponibilidad[0].tarjetas,2);
 Object.assign(body,{revision_precios:quote.revision_precios,revision_tarifaria:quote.revision_comercial,revision_reglas:quote.revision_reglas});
 cards=1;const denied=await route(true);assert.equal(denied.status,409);assert.match((await denied.json()).message,/espacio/);assert.equal(writes,0);
 cards=2;const accepted=await route(true);assert.equal(accepted.status,200,await accepted.text());assert.equal(writes,1);assert.equal(reads,3);
});

test('267: cierre comercial utiliza el diario de Guía y exige permiso de contratación',async()=>{
 const path='/superadmin/sales/contracts/close',url=new URL('https://test.invalid'+path);
 const body={anunciante_id:'A',operacion_id:'CT_PRUEBA_CAPACIDAD_267'};
 const calls=[];
 const env={GLD_PUBLIC_CACHE:{idFromName:n=>n,get(n){
  assert.equal(n,'guide-save-v132:A');
  return {async fetch(req){calls.push(await req.json());return Response.json({success:true});}};
 }}};
 const route=()=>w.routeGuideDispatch132({path,url,env,request:new Request(url,{method:'POST',body:JSON.stringify(body)})});
 w.actor256({ok:true,rol:'ADMIN_LOCAL',permisos:{acciones:['Comercial.calcular']}});
 await assert.rejects(route(),e=>e.status===403);assert.equal(calls.length,0);
 w.actor256({ok:true,rol:'ADMIN_LOCAL',permisos:{acciones:['Comercial.contratar']}});
 assert.equal((await route()).status,200);
 assert.equal(calls.length,1);assert.equal(calls[0].op,'guide-save132');assert.equal(calls[0].aid,'A');assert.deepEqual(calls[0].body,body);
});

test('267: proyección diferencial de Guía, reparación parcial y repetición de copia comercial',async()=>{
 const card={id:'A',nombre:'Comercio',ciudad_id:'D',aprobado:true,nivel:'3'};
 const city='guide:city:v1:D',base='guide:advertiser:v2:A';
 const rows=new Map([[city,{version:2,ciudad_id:'D',anunciantes:[card]}],[base,{cards:[card],template:card}]]);
 const writes=[];
 const cache={get:async k=>structuredClone(rows.get(k)),put:async(k,v)=>{writes.push(k);rows.set(k,structuredClone(v));}};
 const project=()=>w.patchGuideAdminFieldsV2({cache,advertiserId:'A',patch:{nivel:4}});
 assert.equal((await project()).changed,true);assert.deepEqual(writes,[city,base]);
 assert.equal((await project()).changed,false);assert.equal(writes.length,2);
 rows.set(city,{...rows.get(city),anunciantes:[]});
 assert.equal((await project()).changed,true);assert.deepEqual(writes,[city,base,city]);
 let stored=JSON.stringify({success:true,advertiser:{id:'A',datos:{id:'A'},administracion:{id:'A',nivel:3},sedes:[],revision_datos:'a'.repeat(64)}}),sqlWrites=0;
 const backup=new Map(),fences=new Map();
 const actor={guideAid132:'A',commerceTable209:true,env:{SERVER_SECRET:'test-secret',GLD_CACHE_KV:{get:async k=>backup.get(k)||null,put:async(k,v)=>backup.set(k,v)}},state:{storage:{transactionSync:fn=>fn()}},query(sql,...args){
  if(sql.includes('private_backup276')){
   if(sql.startsWith('CREATE'))return [];
   if(sql.startsWith('SELECT'))return fences.has(args[0])?[{value:fences.get(args[0])}]:[];
   if(sql.startsWith('INSERT')){fences.set(args[0],args[1]);return [];}
   if(sql.startsWith('UPDATE')){if(fences.get(args[1])===args[2])fences.set(args[1],args[0]);return [];}
  }
  if(sql.startsWith('SELECT'))return [{value:stored}];
  if(stored!==args[0]){sqlWrites++;stored=args[0];}return [];
 }};
 const apply=()=>w.GldPublicCache119.prototype.commerceMaster209.call(actor,{op:'commerce-master-update209',aid:'A',changes:[{c:'anunciantes_administracion',id:'A',row:{id:'A',nivel:4}}]});
 await apply();const archived=backup.get('private:backup:v276:master:A');assert(archived);
 await apply();assert.equal(sqlWrites,1);assert.equal(backup.get('private:backup:v276:master:A'),archived,'Un reintento idéntico no cifra ni escribe de nuevo');
});

test('267: consumos indirectos de ficha e invalidación se acumulan sin reiniciar KV',async()=>{
 const metrics={rows_read:1,rows_written:0};
 const kv={get_calls:2,put_calls:1,delete_calls:0,list_calls:0,failures:0};
 const raw={GLD_CACHE_KV:{get:async()=>null},GLD_PUBLIC_CACHE:{idFromName:n=>n,get(n){
  assert.equal(n,'guide-save-v132:A');
  return {async fetch(req){const body=await req.json();if(body.op==='commerce-master-read209')return Response.json({response:{success:true,advertiser:{id:'A',datos:{id:'A'},sedes:[]}},metrics,kv});
   assert.equal(body.op,'gh-detail-invalidate204');return Response.json({detail:null,metrics:{rows_read:1,rows_written:1},kv});}};
 }}};
 const report={operations:{}},env=w.observeKv117(raw,report);
 await env.GLD_CACHE_KV.get('a');await w.observeKv117(env,report).GLD_CACHE_KV.get('b');
 assert.equal(report.kv.get_calls,2);
 const db=w.ghSource267({get:()=>assert.fail('Firestore')},env,true);
 assert.equal((await db.get('anunciantes','A')).id,'A');
 await w.invalidateGhDetailsFromWrites210(env,[{collection:'anunciantes_administracion',id:'A'}]);
 assert.equal(report.kv.get_calls,6);assert.equal(report.kv.put_calls,2);
 assert.equal(report.commerce_store209.calls,1);assert.equal(report.gh_detail_store204.calls,1);
 assert.equal(report.gh_detail_store204.rows_written,1);
 const total=w.consumption136(report);
 assert.equal(total.cloudflare.kv.get_calls,6);assert.equal(total.cloudflare.kv.put_calls,2);
});

test('267: repetición de Guía devuelve sólo la ficha y sedes confirmadas sin origen',async()=>{
 const actor={commerceMaster209:async body=>{
  assert.equal(body.op,'commerce-master-read209');assert.equal(body.aid,'A');
  return {success:true,advertiser:{id:'A',datos:{id:'A',nombre:'Comercio'},sedes:[{id:'S',anunciante_id:'A'},{id:'T',anunciante_id:'A'}]}};
 }};
 const receipt={applied:true,references:[{collection:'anunciantes_sedes',id:'S'}]};
 const response=await w.GldPublicCache119.prototype.replayGuide132.call(actor,receipt,'A');
 const data=await response.json();assert.equal(response.status,200);assert.equal(data.operation_recovered,true);
 assert.equal(data.firestore_writes,0);assert.equal(data.datos.id,'A');assert.deepEqual(data.sedes.map(s=>s.id),['S']);
 assert.equal(Object.keys(data.revision_sedes).length,1);
 actor.commerceMaster209=async()=>null;
 await assert.rejects(w.GldPublicCache119.prototype.replayGuide132.call(actor,receipt,'A'),e=>e.status===503);
});
test('269 · límite territorial individual y conservación de contratos anteriores',()=>{
 const rule=w.distribution255({},'GUIA','D'),right={images:3,own:1,shorts:1,legacy:0};
 const check=(cards,images,rights=[],r=rule)=>w.capacity255(cards,r,rights,{...right,images},'A');
 assert.equal(check(0,0).limite_individual,0);
 assert.equal(check(2,0).limite_individual,1);
 assert.equal(check(100,3).limite_individual,5);
 assert.equal(check(100,3).disponible,true);
 assert.equal(check(100,4).disponible,false);
 const held=[{aid:'A',right:{...right,images:6}}];
 assert.equal(check(100,6,held).disponible,true);
 assert.equal(check(100,7,held).disponible,false);
 const local=w.distribution255({GUIA:{porcentaje_individual:15,ciudades:w.exceptions255({D:{porcentaje_individual:20}})}},'GUIA','D');
 assert.equal(check(100,8,[],local).limite_individual,10);
 assert.throws(()=>w.exceptions255({D:{porcentaje_individual:101}}));
});
test('269 · rotación por formato, precio, biblioteca y ciclo sin repeticiones',async()=>{
 const packet=structuredClone(fixed);
 packet.precios.precios.funcionalidades.publicidad_short={importe:50};
 const formatos_publicidad={publicidad_imagen:2,publicidad_short:1},rotacion_formatos=Object.keys(formatos_publicidad);
 const body={nivel:6,funcionalidades:{},formatos_publicidad,rotacion_formatos,adicionales:{AD_PRUEBA:2}};
 const result=await (await w.commercialQuote254({},body,packet)).json();
 assert.equal(result.subtotal,650);
 assert.deepEqual(result.rotacion_formatos,rotacion_formatos);
 assert.equal((await w.commercialQuote254({},{...body,adicionales:{AD_PRUEBA:1}},packet)).status,400);
 const grant=w.publicityContractV101({nivel:6,funcionalidades:['PUBLICIDAD'],funcionalidades_config:{PUBLICIDAD:{}},contratacion_actual:{estado:'CONFIRMADA',formatos_publicidad,rotacion_formatos:['publicidad_short'],rotacion_creatividades:true}});
 assert.equal(grant.guardadas_max,7);
 const rows=['A','B','C'].map(publicidad_id=>({publicidad_id,anunciante_id:'X',formato:'SHORT'})),map=new Map(rows.map(r=>[r.publicidad_id,grant]));
 const turn=at=>{const pool=[...rows];w.rotateLibrary269(pool,map,at);return pool[0].publicidad_id};
 const cycle=[0,1,2,3].map(i=>turn((4+i*12)*3600000));
 assert.equal(turn(15*3600000),cycle[0]);
 assert.equal(new Set(cycle.slice(0,3)).size,3);
 assert.equal(cycle[0],cycle[3]);
});

test('270 · una reserva territorial y una lectura de Guía para las tres secciones',async()=>{
 const fixed={territorio_comercial260:[{ciudad_id:'D'}],reglas:{reglas:{PUBLICIDAD:{distribucion:{GUIA:{cada_tarjetas:2},EVENTOS:{cada_tarjetas:50},ACTIVIDADES:{habilitado:false}}}}}};
 const body={ciudades_ids:['D'],formatos_publicidad:{publicidad_short:5},cobertura_funcionalidades:{extra:['EVENTOS','ACTIVIDADES']}};
 const calls=[];
 const env={GLD_CACHE_KV:{get:async()=>null},GLD_PUBLIC_CACHE:{idFromName:n=>n,get(name){
  calls.push(name);
  return {fetch:async()=>Response.json({value:{ciudad_id:'D',anunciantes:Array.from({length:100},(_,i)=>({anunciante_id:'A'+i,aprobado:true}))}})};
 }}};
 const rows=await w.liveAvailability267({env,report:{operations:{}}},body,{rol:'SUPERADMIN_PRINCIPAL'},fixed,{doc:{rights:[]}});
 assert.deepEqual(calls,['public-city-v119:guide:city:v1:D']);
 assert.deepEqual(rows.map(x=>[x.seccion,x.capacidad,x.limite_individual,x.disponible]),[['GUIA',50,5,true],['EVENTOS',50,5,true],['ACTIVIDADES',50,5,false]]);
});

test('270 · confirmar la misma biblioteca con reservas no escribe ni consume',async()=>{
 const rows=['ACTIVA','ROTACION'].map((estado,i)=>({estado,anunciante_id:'A',publicidad_id:'P'+i}));
 let reads=0;
 const db={queryEqual:async()=>{reads++;return rows}};
 const result=await w.publicityActiveMonthlyV101({db,advertiserId:'A',ids:['P1','P0'],admin:{nivel:6}});
 assert.equal(result.sin_cambios,true);
 assert.equal(reads,1);
});
