import assert from 'node:assert/strict';
import {test} from 'node:test';
import {source} from '../observabilidad/worker-source.mjs';
const w=await import('data:text/javascript;base64,'+Buffer.from(source+`
export {exceptions255,distribution255,progressive255,netPrice255,capacity255,commitRights255,waitAd255,commercialQuote254};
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
