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

// 10/12/2026: campañas institucionales elegibles entre las bandas 6 y 5.
const mix=[ad('P1','p1',{nivel:6}),ad('P2','p2',{nivel:6}),ad('P3','p3',{nivel:6}),ad('P4','p4',{nivel:6}),ad('C1','c1',{nivel:1}),ad('C2','c2',{nivel:2}),ad('M1','m1',{nivel:5})];
const levels=arr=>Array.from(arr,x=>x.nivel);
for(const version of [101,147]){
 const pool=mix.map(x=>({...x,reglas_version:version}));
 const three=levels(S(pool,3,{}));assert.equal(three[0],6);assert.ok([1,2].includes(three[1]));assert.equal(three[2],5);
 const five=levels(S(pool,5,{}));assert.deepEqual(five.slice(0,3),[6,6,6]);assert.ok([1,2].includes(five[3]));assert.equal(five[4],5);
 const two=levels(S(pool,2,{page:1})),twoNext=levels(S(pool,2,{page:2}));assert.equal(two[0],6);assert.ok([1,2].includes(two[1]));assert.deepEqual(twoNext,[6,5]);
 const one=Array.from({length:3},(_,i)=>levels(S(pool,1,{page:i+1}))[0]);assert.equal(one[0],6);assert.ok([1,2].includes(one[1]));assert.equal(one[2],5);
 const campaigns=new Set(Array.from({length:8},(_,i)=>S(pool,3,{page:i+1})[1].anunciante_id));assert.equal(campaigns.size,2);
}
const related=[ad('P','p',{nivel:6,tags:['ropa']}),ad('C','c',{nivel:1,tags:['carne']}),ad('M','m',{nivel:5,tags:['carne']})];
const pertinent=levels(S(related,3,{constrained:true,query:'carne'}));assert.deepEqual(pertinent.slice(0,2).sort(),[1,5]);assert.equal(pertinent[2],6);
assert.deepEqual(levels(ctx.GLD_PUBLICIDAD.exceptional(mix,[],{constrained:true})),[6,6,6,6]);
const historic=ad('H','h',{nivel:4});assert.deepEqual(levels(S([mix[0],mix[6],historic],3,{})),[6,5,4]);

for(const file of ['plataforma/login.html','plataforma/granhermano.html','plataforma/eventos.html','plataforma/actividades.html','plataforma/promos.html'])for(const [,attrs,js]of fs.readFileSync(file,'utf8').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))if(!/\bsrc\s*=/.test(attrs)&&!/type=["'](?:application\/ld\+json|module)/.test(attrs))new vm.Script(js,{filename:file});
console.log('PASS contract validation; daily duration; tags and relevance; positions distinct from pieces; inline scripts');
