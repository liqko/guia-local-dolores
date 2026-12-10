const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx={URL,location:{href:'https://www.guialocal.ar/'}};ctx.window=ctx;vm.runInNewContext(fs.readFileSync('plataforma/publicidad-reglas147.js','utf8'),ctx);vm.runInNewContext(fs.readFileSync('plataforma/publicidad-distribucion.js','utf8'),ctx);
const R=ctx.GLD_AD_RULES147,S=ctx.GLD_PUBLICIDAD.sequence;
const cfg={reglas_version:147,posiciones:3,activas_max:5,modalidad:'DIARIA',excepcion_motivo:'Circo',cobertura_tipo:'CIUDADES',ciudades_ids:['D'],ubicaciones_ids:['G'],vigente_desde:'2026-11-01',vigente_hasta:'2026-11-14'};
assert.doesNotThrow(()=>R.validate(cfg));assert.equal(R.days(cfg),14);
for(const patch of [{posiciones:0},{posiciones:1.5},{ciudades_ids:[]},{ubicaciones_ids:[]},{vigente_desde:'2026-02-30'},{vigente_hasta:'2026-10-01'},{excepcion_motivo:''}])assert.throws(()=>R.validate({...cfg,...patch}));
assert.equal(R.section({modulo:'PROMOCIONES'}),'');assert.equal(R.section({modulo:'EVENTOS'}),'Eventos');
const ad=(aid,id,extra={})=>({reglas_version:147,anunciante_id:aid,publicidad_id:id,posiciones:1,nivel:5,...extra});
let rows=[ad('A','A1'),ad('A','A2'),ad('A','A3'),ad('B','B1')];let seq=S(rows,12,{});assert.equal(seq.filter(x=>x.anunciante_id==='A').length,6);assert.equal(seq.filter(x=>x.anunciante_id==='B').length,6);assert.equal(new Set(seq.filter(x=>x.anunciante_id==='A').map(x=>x.publicidad_id)).size,3);
rows=[ad('A','A1',{posiciones:3}),ad('B','B1')];seq=S(rows,12,{});assert.equal(seq.filter(x=>x.anunciante_id==='A').length,9);assert.equal(seq.filter(x=>x.anunciante_id==='B').length,3);
rows=[ad('A','z',{tags:['zunga']}),ad('B','carne',{tags:['carne'],posiciones:50}),ad('C','ropa',{busqueda147:{categoria_ids:['ROPA']}})];
assert(S(rows,4,{query:'zungas',constrained:true,categories:['ROPA']}).every(x=>x.anunciante_id==='A'));
assert(S(rows,4,{query:'camperas',constrained:true,categories:['ROPA']}).every(x=>x.anunciante_id==='C'));
assert.equal(new Set(S(rows,6,{query:'inexistente',constrained:true,categories:['X']}).map(x=>x.anunciante_id)).size>0,true);

// Autorización institucional: contrastar las mismas reglas del Worker y del cliente.
const worker=fs.readFileSync('worker/worker.txt','utf8');
function workerBlock(a,b){const start=worker.indexOf(a),end=worker.indexOf(b,start);assert.ok(start>=0&&end>start,a);return worker.slice(start,end);}
const institutionalRoot={};
const institutionalRules=new Function('adRulesRoot228',
 workerBlock("(function(root){\n 'use strict';\n const normalize=(/** @type {unknown} */ v)","})(adRulesRoot228);")+"})(adRulesRoot228);\n"+
 workerBlock('function institutionalAdvertising246(','/**\n* @param {GLDRecord228} row\n* @param {string} type\n* @param {string} aid')+
 workerBlock('function publicityContractV101(','function publicityMonthV101(')+
 'return {institutionalAdvertising246,institutionalFormatAllowed246,advertisingPlacementAllowed154,publicityContractV101};')(institutionalRoot);
const authorization={...cfg,modalidad:'CAMPANIA',posiciones:0,activas_max:2,permite_imagen:true,permite_short:true,permite_carrusel:false,excepcion_motivo:'Prevención de interés público'};
for(const validate of [R.validate,institutionalRoot.GLD_AD_RULES147.validate]){
 assert.doesNotThrow(()=>validate(authorization));
 for(const patch of [{posiciones:1},{activas_max:0},{permite_carrusel:true},{permite_imagen:'true'},{permite_imagen:false,permite_short:false},{excepcion_motivo:''},{vigente_hasta:'2026-10-01'},{ciudades_ids:[]},{ubicaciones_ids:[]}])assert.throws(()=>validate({...authorization,...patch}));
 assert.doesNotThrow(()=>validate({...authorization,modalidad:'TRIMESTRAL',posiciones:2}));
}
for(const n of [1,2,3,4,5,6]){
 const institutional=[1,2].includes(n);
 const effective=institutionalRules.publicityContractV101({nivel:n,funcionalidades_config:{PUBLICIDAD:{...authorization,permite_carrusel:true,posiciones:3}}});
 assert.equal(effective.campania_institucional,institutional);
 assert.equal(effective.posiciones,institutional?0:3);
 assert.equal(effective.permite_carrusel,!institutional);
 assert.equal(institutionalRules.institutionalFormatAllowed246(n,'CARRUSEL'),!institutional);
}
for(const n of [1,2]){
 for(const section of ['Guía','Eventos','Actividades'])assert.ok(institutionalRules.advertisingPlacementAllowed154(section,'FICHA_ANUNCIANTE',n));
 assert.equal(institutionalRules.advertisingPlacementAllowed154('Promociones','FICHA_ANUNCIANTE',n),false);
 assert.equal(institutionalRules.advertisingPlacementAllowed154('Eventos','EVENTO',n),false);
}

// 10/12/2026: campañas independientes, fuera del cupo comercial.
const commercial=[ad('P1','p1',{nivel:6,formato:'IMAGEN'}),ad('P2','p2',{nivel:6,formato:'IMAGEN'}),ad('M1','m1',{nivel:5,formato:'IMAGEN'})];
const campaigns=[ad('C1','c1',{nivel:1,formato:'IMAGEN',posiciones:50,media:[{url:'https://example.com/a.jpg'},{url:'https://example.com/b.jpg'}]}),ad('C2','c2',{nivel:2,formato:'SHORT',media:[{url:'https://www.youtube.com/shorts/abcdefghijk'}]}),ad('C3','c3',{nivel:2,formato:'CARRUSEL'})];
const levels=arr=>Array.from(arr,x=>x.nivel),ids=arr=>Array.from(arr,x=>x.publicidad_id);
const D=ctx.GLD_PUBLICIDAD;
for(const version of [101,147]){
 const paid=commercial.map(x=>({...x,reglas_version:version})),pool=[...paid,...campaigns.map(x=>({...x,reglas_version:version}))];
 for(const page of [1,2,3,4,5,6])for(const slots of [0,1,2,3,5]){
  const plan=D.plan(pool,slots,{page});
  assert.deepEqual(ids(plan.commercial),ids(S(paid,slots,{page})));
  assert.ok([1,2].includes(plan.campaign.nivel));assert.ok(['IMAGEN','SHORT'].includes(plan.campaign.formato));
  assert.ok(plan.boundary>=0&&plan.boundary<=plan.commercial.length);
  if(!slots)assert.ok(D.remainingCampaignHtml(plan).includes('Campaña institucional'));
 }
 const three=D.plan(pool,3,{});assert.deepEqual(levels(three.commercial),[6,6,5]);assert.equal(three.boundary,2);
 const shown=new Set(Array.from({length:8},(_,i)=>D.plan(pool,3,{page:i+1}).campaign.publicidad_id));assert.equal(shown.size,2);
 const image=pool.find(x=>x.publicidad_id==='c1'),short=pool.find(x=>x.publicidad_id==='c2');
 const imageHtml=D.render(image,'campaign');assert.equal((imageHtml.match(/<img\b/g)||[]).length,1);assert.ok(!imageHtml.includes('b.jpg'));assert.ok(imageHtml.includes('Campaña institucional'));
 assert.ok(D.render(short,'campaign').includes('<iframe'));
}
const related=[ad('P','p',{nivel:6,tags:['ropa']}),ad('C','c',{nivel:1,formato:'IMAGEN',tags:['carne']}),ad('M','m',{nivel:5,tags:['carne']})];
const pertinent=D.plan(related,2,{constrained:true,query:'carne'});assert.deepEqual(levels(pertinent.commercial),[5,6]);assert.equal(pertinent.campaign.nivel,1);assert.equal(pertinent.boundary,1);
assert.equal(D.plan(related,2,{constrained:true,query:'inexistente'}).campaign,null);
assert.deepEqual(levels(D.exceptional([...commercial,...campaigns],[],{constrained:true})),[6,6]);

for(const file of ['plataforma/login.html','plataforma/granhermano.html','plataforma/eventos.html','plataforma/actividades.html','plataforma/promos.html'])for(const [,attrs,js]of fs.readFileSync(file,'utf8').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))if(!/\bsrc\s*=/.test(attrs)&&!/type=["'](?:application\/ld\+json|module)/.test(attrs))new vm.Script(js,{filename:file});
console.log('PASS contract validation; daily duration; tags and relevance; positions distinct from pieces; inline scripts');
