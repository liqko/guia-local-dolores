import assert from 'node:assert/strict';
import {test} from 'node:test';
import {source} from '../observabilidad/worker-source.mjs';
const w=await import('data:text/javascript;base64,'+Buffer.from(source+`
export function actor256(actor){verifyAdmin=async()=>actor}
export {getPublicidadCatalogs,gldRutaPreciosAdmin162,gldCoefAdmin173,quantityBands256,ghFixedForRole195,adRight255,prepareRights255,exceptions255,distribution255,progressive255,netPrice255,capacity255,commitRights255,waitAd255,commercialQuote254};
export function fixture255(fixed,availability){ghConfirmedFixed195=async()=>fixed;availability255=async()=>availability}
`).toString('base64'));
const fixed={precios:{revision:1,precios:{niveles:{6:{importe:100}},funcionalidades:{publicidad_imagen:{importe:50}},adicionales:{AD_PRUEBA:{asociacion_tipo:'funcionalidad',asociacion_id:'publicidad',importe:200,modalidad_cobro:'contratacion',niveles_habilitados:[6]}}}},coeficientes:{revision:1,levels:{6:{1:0}}},cobertura_publicidad_destinos:[]};
test('Frecuencia heredada, máximo explícito y tres anunciantes distintos',()=>{
 const dist={GUIA:{habilitado:true,cada_tarjetas:2,ciudades:w.exceptions255({D:{maximo:1},E:{cada_tarjetas:3}})}};
 assert.equal(w.distribution255(dist,'GUIA','E').cada_tarjetas,3);
 assert.equal(w.distribution255(dist,'GUIA','F').maximo,null);
 assert.throws(()=>w.exceptions255({D:{cada_tarjetas:0}}));
 const ad={images:1,own:0,shorts:0,legacy:0},rows=['A','B'].map(aid=>({aid,right:ad}));
 const check=x=>w.capacity255(6,w.distribution255(dist,'GUIA','D'),rows,x,'C');
 assert.equal(check(ad).disponible,true);
 assert.equal(check({...ad,images:2}).disponible,false);
 assert.equal(check({...ad,images:0,shorts:1}).disponible,false);
 assert.equal(check({...ad,images:0,own:1}).disponible,false);
 assert.equal(check(ad).contratadas,2);
});
test('Tramos marginales, cero, tope y coeficiente ausente',async()=>{
 const tramos=[{desde:0,tasa:0},{desde:100,tasa:20}];
 assert.throws(()=>w.progressive255({tramos:tramos.slice().reverse(),tope:30}));
 assert.throws(()=>w.progressive255({tramos:[{desde:1,tasa:10},{desde:2,tasa:5}],tope:20}));
 assert.equal(w.netPrice255(350,200,0,w.progressive255({tramos,tope:2})),343);
 w.fixture255(fixed,[]);
 const quote=async()=> (await w.commercialQuote254({},{nivel:6,funcionalidades:{},formatos_publicidad:{publicidad_imagen:1},adicionales:{AD_PRUEBA:1}})).json();
 assert.equal((await quote()).total,350);
 fixed.coeficientes.progresivo=w.progressive255({tramos,tope:30});
 assert.equal((await quote()).total,330);
 delete fixed.coeficientes.levels[6][1];assert.equal((await quote()).total,null);
});
test('Dos cierres sobre la misma revisión sólo comprometen una vez',async()=>{
 let revision='initial';
 const db={commitPatches:async entries=>{
  assert.equal(entries.length,2);assert.equal(entries[0].options.updateTime,'profile');
  if(entries[1].options.updateTime!==revision)throw Error('conflicto');
  revision='saved';return [entries[0].patch];
 }};
 const close=aid=>w.commitRights255(db,{get:async()=>({})},{doc:{rights:[]},updateTime:'initial'},aid,{doc:{nivel:6},updateTime:'profile'},{funcionalidades:['PUBLICIDAD'],funcionalidades_config:{PUBLICIDAD:{activas_max:1}}});
 const r=await Promise.allSettled([close('A'),close('B')]);assert.deepEqual(r.map(x=>x.status),['fulfilled','rejected']);
});
test('Espera voluntaria sin reserva, sin duplicados y sin consulta ajena',async()=>{
 w.fixture255(fixed,[{disponible:false,seccion:'GUIA'}]);
 const records=new Map(),ctx={env:{},db:{getVersioned:async(c,id)=>({doc:records.get(id)}),patch:async(c,id,row)=>{assert.equal(c,'publicidad_espera');records.set(id,row)}}};
 const body={accion:'espera',ciudades_ids:['D'],formatos_publicidad:{publicidad_short:1},contacto:'prueba@example.invalid'};
 await assert.rejects(w.waitAd255(ctx,{},body));assert.equal(records.size,0);
 for(let n=0;n<2;n++)await w.waitAd255(ctx,{},{...body,consentimiento:true});
 assert.equal(records.size,1);await assert.rejects(w.waitAd255(ctx,{},{accion:'listar_espera'}));
});
test('256 · tramos por nivel, funcionalidad nueva, Publicidad única y base marginal neta',async()=>{
 const cantidad=w.quantityBands256({6:[{desde:1,tasa:0},{desde:2,tasa:10},{desde:3,tasa:25}]});
 for(const desde of [0,1,1.5])assert.throws(()=>w.quantityBands256({6:[{desde:1,tasa:0},{desde,tasa:10}]}));
 const packet=structuredClone(fixed);
 packet.coeficientes={revision:2,cantidad,progresivo:{tope:50,tramos:[{desde:100,tasa:20}]}};
 packet.reglas={reglas:{NUEVA:{nombre:'Nueva',niveles_habilitados:[6]},EVENTOS_FREE:{activo:true},GRATIS:{activo:true}}};
 Object.assign(packet.precios.precios.funcionalidades,{nueva:{importe:100,descuento_porcentaje:20},gratis:{importe:0},publicidad_short:{importe:50}});
 const visible=w.ghFixedForRole195(packet,{rol:'ADMIN_LOCAL'});
 assert(!('coeficientes' in visible));assert(!visible.servicios_comerciales.some(s=>s.id==='EVENTOS_FREE'));
 w.fixture255(packet,[]);
 const body={nivel:6,funcionalidades:{nueva:2},formatos_publicidad:{publicidad_imagen:6,publicidad_short:1},adicionales:{AD_PRUEBA:1}};
 const result=await (await w.commercialQuote254({},body)).json();
 // 100 de nivel + 160 de la nueva + 350 de Publicidad + 200 del adicional.
 assert.equal(result.subtotal,810);
 assert.equal(result.total,Math.round(810*.9-(710*.9-100)*.2));
 assert(!('coeficientes' in result));
 packet.coeficientes.progresivo.tope=12;
 assert.equal((await (await w.commercialQuote254({},body)).json()).total,Math.round(810*.88));
 assert.equal((await w.commercialQuote254({},{...body,funcionalidades:{gratis:1}})).status,400);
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
 w.fixture255({...fixed,reglas:{revision:1,reglas:{NUEVA:{nombre:'Nueva',niveles_habilitados:[4]}}}},[]);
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
