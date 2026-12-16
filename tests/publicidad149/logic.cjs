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
for(const file of ['plataforma/login.html','plataforma/administracion.html','plataforma/eventos.html','plataforma/actividades.html','plataforma/promos.html'])for(const [,attrs,js]of fs.readFileSync(file,'utf8').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))if(!/\bsrc\s*=/.test(attrs)&&!/type=["'](?:application\/ld\+json|module)/.test(attrs))new vm.Script(js,{filename:file});
console.log('PASS contract validation; daily duration; tags and relevance; positions distinct from pieces; inline scripts');


function gh150Checks(html,markdown,assert){
 const range=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return html.slice(i,j);};
 const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
 const make=(code,args,values,ret)=>new Function(...args,code+'\nreturn '+ret)(...values);
 assert.ok(!/ghVentaConfigTab|configuracion_comercial/.test(html));
 assert.ok(html.indexOf('id="ghCoefPanel173"')>html.indexOf('data-cfgpane="comercial"')&&!html.includes('data-venta-tab="valores"'));
 const formats=make(range('function ghPublicidadFormats_(','function ghPublicidadFormatsChanged_('),['esc'],[esc],'ghPublicidadFormats_');
 assert.ok(formats({},false).includes('Carrusel propio de 3 a 5 imágenes'));
 for(const level of [1,2]){
  const out=formats({},true);assert.ok(out.includes('permite_imagen')&&out.includes('permite_short')&&!out.includes('permite_carrusel'),'campaign '+level);
 }
 const level=make(range('function ghEsNivelCampania150(','function ghFunctionEditor_('),['GH_CATALOG_CACHE','GLD_CLASSIFICATION'],[{niveles_anunciante:[{id:'N1',numero:1},{id:'N2',numero:2},{id:'N6',numero:6}]},{ids:x=>[x.id],levelNumber:x=>x.numero}],'ghEsNivelCampania150');
 assert.equal(level('N1'),true);assert.equal(level('N2'),true);assert.equal(level(1),true);assert.equal(level('N6'),false);
 const ad=make(range('function ghEsAdPublicidad176(','function ghAdModo183('),['esc','ghCotizarNiveles189'],[esc,()=>[1,2,5,6]],'({row:ghAdRow176,price:ghAdPrecioRow176,levels:ghAdNivelesHtml190,quote:ghAdNivelesElegibles190})');
 const rotation=ad.row('AD_ROTACION_TEST',{modalidad_cobro:'contratacion',niveles_habilitados:[6],activo:false});
 assert.ok(rotation.includes('Por contratación · Sí/No · cargo único')&&rotation.includes('No admite Shorts')&&rotation.includes('Nivel 6 exclusivamente'));
 assert.ok(!rotation.includes('data-ad-campo176="importe"'));
 assert.ok(ad.price('AD_TEST01',{}).includes('data-ad-campo176="importe"')&&!ad.price('AD_TEST01',{}).includes('data-ad-campo176="nombre"'));
 assert.ok(ad.levels('funcionalidad','publicidad',[2,6]).includes('Nivel 2 · histórico'));
 assert.ok(!ad.levels('funcionalidad','publicidad').includes('Nivel 2'));
 assert.equal(JSON.stringify(ad.quote('funcionalidad','publicidad')),JSON.stringify([1,2,5,6]));
 const source=range('function ghTextoComercialFuente150(','function ghEsAdPublicidad176(');
 const state={precios:{}},rows=[];
 const document={getElementById:()=>({querySelectorAll:()=>rows})};
 const editor=make(source,['GH_PRECIOS_ESTADO162','document','esc','ghCommercialPermission125'],[state,document,esc,()=>true],'({source:ghTextoComercialFuente150,read:ghTextoComercialLeer150})');
 state.precios.texto_comercial=JSON.parse(fs.readFileSync('worker/worker.txt','utf8').match(/const commercialSeed254=(.*);/)[1]);
 const seed=editor.source(),headings=[...markdown.matchAll(/^### (.+)$/gm)];
 assert.equal(seed.length,headings.length);
 for(let i=0;i<headings.length;i++){
  assert.equal(seed[i].titulo,headings[i][1]);
  assert.equal(seed[i].contenido,markdown.slice(headings[i].index+headings[i][0].length,headings[i+1]?.index??markdown.length).trim());
 }
 const row=x=>({querySelector:q=>({value:q.includes('titulo')?x.titulo:x.contenido})});
 rows.push(...seed.map(row));
 assert.deepEqual(editor.read(),seed);delete state.precios.texto_comercial;
 rows.reverse();assert.throws(()=>editor.read(),/Falta el catálogo/);
 state.precios.texto_comercial=seed;
 assert.equal(editor.read()[0].titulo,seed[seed.length-1].titulo);
 rows.pop();assert.equal(editor.read().length,seed.length-1);
 const pub={nombre:'Cobertura',descripcion:'',asociacion_tipo:'funcionalidad',asociacion_id:'publicidad',importe:100,descuento_porcentaje:null,descuento_texto:'',modalidad_cobro:'funcionalidad_destino',activo:true};
 const historical={...pub,asociacion_tipo:'nivel',asociacion_id:'6'};
 const prices={precios:{adicionales:{AD_TEST01:pub,AD_TEST02:historical}}};
 const definition={dataset:{adicionalId176:'AD_TEST01'},querySelector:q=>field(q),querySelectorAll:()=>[{value:'5'},{value:'6'}]};
 const price={dataset:{adicionalPrecio176:'AD_TEST01'},querySelector:q=>field(q)};
 let mode='funcionalidad_destino',amount='100';
 const field=q=>{const k=q.match(/data-ad-campo176="([^"]+)"/)?.[1];const values={nombre:'Cobertura',descripcion:'',importe:amount,descuento_porcentaje:'',descuento_texto:'',modalidad_cobro:mode};return k==='activo'?{checked:true}:Object.hasOwn(values,k)?{value:values[k]}:null;};
 const dom={querySelectorAll:q=>q.includes('data-adicional-precio176')?[price]:[definition]};
 const read=make(range('function ghAdLeer176(','function ghAdConfigAbrir176('),['GH_PRECIOS_ESTADO162','document','ghEsAdPublicidad176','ghAdNivelesPublicitarios150','structuredClone'],[prices,dom,x=>x.asociacion_id==='publicidad',()=>[5,6],x=>JSON.parse(JSON.stringify(x))],'ghAdLeer176');
 assert.equal(JSON.stringify(read()),JSON.stringify(prices.precios.adicionales));
 amount='200';assert.equal(read().AD_TEST01.importe,200);assert.equal(JSON.stringify(read().AD_TEST02),JSON.stringify(historical));
 mode='contratacion';assert.deepEqual(read().AD_TEST01.niveles_habilitados,[6]);assert.equal(read().AD_TEST01.modalidad_cobro,mode);
}

gh150Checks(fs.readFileSync('plataforma/administracion.html','utf8'),fs.readFileSync('docs/PUBLICIDAD_TEXTO_COMERCIAL.md','utf8'),assert);
console.log('PASS GH #150: formatos, niveles, cargo único, valores separados, texto exacto y protección de datos históricos');

{
 const image=(aid,n=1)=>ad(aid,aid,{formato:'IMAGEN',posiciones:n,media:[{url:'a'},{url:'b'}]});
 const pack=S([image('A'),image('B'),image('C')],1)[0];
 assert.equal(pack.shared.length,3);
 assert.equal(new Set(pack.shared.map(x=>x.anunciante_id)).size,3);
 assert(pack.shared.every(x=>x.media_items.length===1));
 const pool=[image('A',2),image('B'),image('C'),image('D'),ad('S','S',{formato:'SHORT',media:[{url:'short1'},{url:'short2'}]})];
 const full=S(pool,12);
 assert.deepEqual([...S(pool,5),...S(pool,7,{offset:5})],Array.from(full));
 assert.deepEqual(Array.from(full.filter(x=>x.formato==='SHORT'),x=>x.media_items[0].url),['short1','short2','short1','short2']);
 const rotation={...image('Z'),nivel:6,rotacion_creatividades:true};
 assert.deepEqual(Array.from(S([rotation],2),x=>x.media_items[0].url),['a','b']);
 const own={...rotation,formato:'CARRUSEL',media:[1,2].flatMap(conjunto=>[1,2,3].map(n=>({conjunto,url:conjunto+'-'+n})))};
 assert.deepEqual(Array.from(S([own],2),x=>x.media_items.map(m=>m.url)),[['1-1','1-2','1-3'],['2-1','2-2','2-3']]);
 const campaign=ad('P','P',{nivel:1,posiciones:0});
 const paid=S([campaign,...pool],6);
 assert.equal(paid.length,6);assert.equal(paid.filter(x=>x.community).length,1);
 const placement=ctx.GLD_PUBLICIDAD.pageSlots(5,5,3);
 assert.equal(placement.offset,1);assert.equal(placement.slots,2);assert.equal(placement.index(1),0);assert.equal(placement.index(4),1);
 assert.doesNotThrow(()=>R.validate({...cfg,modalidad:'CAMPANIA',posiciones:0,permite_imagen:true,permite_short:false,permite_carrusel:false}));
 console.log('PASS publicidad 255 · composición, Shorts, rotación, campañas y continuidad');
}
