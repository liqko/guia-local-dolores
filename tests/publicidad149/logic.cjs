const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx={URL,location:{href:'https://www.guialocal.ar/'}};ctx.window=ctx;vm.runInNewContext(fs.readFileSync('plataforma/publicidad-reglas147.js','utf8'),ctx);vm.runInNewContext(fs.readFileSync('plataforma/publicidad-distribucion.js','utf8'),ctx);
const R=ctx.GLD_AD_RULES147,S=ctx.GLD_PUBLICIDAD.sequence;
const cfg={reglas_version:147,posiciones:3,activas_max:5,modalidad:'DIARIA',excepcion_motivo:'Circo',cobertura_tipo:'CIUDADES',ciudades_ids:['D'],ubicaciones_ids:['G'],vigente_desde:'2026-11-01',vigente_hasta:'2026-11-14'};
assert.doesNotThrow(()=>R.validate(cfg));assert.equal(R.days(cfg),14);
for(const patch of [{posiciones:0},{posiciones:1.5},{ciudades_ids:[]},{ubicaciones_ids:[]},{vigente_desde:'2026-02-30'},{vigente_hasta:'2026-10-01'},{excepcion_motivo:''}])assert.throws(()=>R.validate({...cfg,...patch}));
assert.equal(R.section({modulo:'PROMOCIONES'}),'');assert.equal(R.section({modulo:'EVENTOS'}),'Eventos');
const ad=(aid,id,extra={})=>({reglas_version:147,anunciante_id:aid,publicidad_id:id,posiciones:1,nivel:5,...extra});
let rows=[ad('A','A1'),ad('A','A2'),ad('A','A3'),ad('B','B1')];let seq=S(rows,12,{});
for(let i=0;i<12;i+=4)assert.equal(new Set(seq.slice(i,i+4).map(x=>x.publicidad_id)).size,4);
rows=[ad('A','A1',{posiciones:3}),ad('B','B1')];seq=S(rows,12,{});assert.equal(seq.filter(x=>x.anunciante_id==='A').length,6);assert.equal(seq.filter(x=>x.anunciante_id==='B').length,6);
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
  const out=formats({},true);assert.ok(out.includes('permite_imagen')&&out.includes('permite_short')&&out.includes('permite_carrusel'),'campaign '+level);
 }
 const level=make(range('function ghEsNivelCampania150(','function ghFunctionEditor_('),['GH_CATALOG_CACHE','GLD_CLASSIFICATION'],[{niveles_anunciante:[{id:'N1',numero:1},{id:'N2',numero:2},{id:'N6',numero:6}]},{ids:x=>[x.id],levelNumber:x=>x.numero}],'ghEsNivelCampania150');
 assert.equal(level('N1'),true);assert.equal(level('N2'),true);assert.equal(level(1),true);assert.equal(level('N6'),false);
 const ad=make(range('function ghEsAdPublicidad176(','function ghAdModo183('),['esc','ghCotizarNiveles189'],[esc,()=>[1,2,5,6]],'({row:ghAdRow176,price:ghAdPrecioRow176,levels:ghAdNivelesHtml190,quote:ghAdNivelesElegibles190})');
 const rotation=ad.row('AD_ROTACION_TEST',{modalidad_cobro:'contratacion',niveles_habilitados:[6],activo:false});
 assert.ok(rotation.includes('Por formato · Sí/No · un cargo por formato')&&rotation.includes('carruseles completos y Shorts')&&rotation.includes('Nivel 6 exclusivamente'));
 assert.ok(!rotation.includes('data-ad-campo176="importe"'));
 assert.ok(ad.price('AD_TEST01',{}).includes('data-ad-campo176="importe"')&&!ad.price('AD_TEST01',{}).includes('data-ad-campo176="nombre"'));
 assert.ok(ad.levels('funcionalidad','publicidad',[2,6]).includes('Nivel 2 · histórico'));
 assert.ok(!ad.levels('funcionalidad','publicidad').includes('Nivel 2'));
 assert.equal(JSON.stringify(ad.quote('funcionalidad','publicidad')),JSON.stringify([1,2,5,6]));
 const source=range('function ghTextoComercialFuente150(','function ghEsAdPublicidad176(');
 const state={precios:{}},fieldContract={value:''};
 const document={getElementById:id=>id==='ghTextoComercialDocumento265'?fieldContract:null};
 const editor=make(source,['GH_PUBLICIDAD_EDICION265','document','esc','ghCommercialPermission125'],[state,document,esc,()=>true],'({source:ghTextoComercialFuente150,read:ghTextoComercialLeer150,encode:ghTextoComercialDocumento265})');
 state.precios.texto_comercial=JSON.parse(fs.readFileSync('worker/worker.txt','utf8').match(/const commercialSeed254=(.*);/)[1]);
 const seed=editor.source(),headings=[...markdown.matchAll(/^### (.+)$/gm)];
 assert.equal(seed.length,headings.length);
 for(let i=0;i<headings.length;i++){
  assert.equal(seed[i].titulo,headings[i][1]);
  assert.equal(seed[i].contenido,markdown.slice(headings[i].index+headings[i][0].length,headings[i+1]?.index??markdown.length).trim());
 }
 fieldContract.value=editor.encode(seed);
 assert.deepEqual(editor.read(),seed);delete state.precios.texto_comercial;
 const reversed=seed.slice().reverse();fieldContract.value=editor.encode(reversed);assert.throws(()=>editor.read(),/Falta el contrato vigente/);
 state.precios.texto_comercial=seed;
 assert.equal(editor.read()[0].titulo,seed[seed.length-1].titulo);
 fieldContract.value=editor.encode(reversed.slice(0,-1));assert.equal(editor.read().length,seed.length-1);
 fieldContract.value='';assert.throws(()=>editor.read(),/No se permite vaciar el contrato/);
 const pub={nombre:'Cobertura',descripcion:'',asociacion_tipo:'funcionalidad',asociacion_id:'publicidad',importe:100,descuento_porcentaje:null,descuento_texto:'',modalidad_cobro:'funcionalidad_destino',activo:true};
 const historical={...pub,asociacion_tipo:'nivel',asociacion_id:'6'};
 const prices={precios:{adicionales:{AD_TEST01:pub,AD_TEST02:historical}}};
 const definition={dataset:{adicionalId176:'AD_TEST01'},querySelector:q=>field(q),querySelectorAll:()=>[{value:'5'},{value:'6'}]};
 const price={dataset:{adicionalPrecio176:'AD_TEST01'},querySelector:q=>field(q)};
 let mode='funcionalidad_destino',amount='100';
 const field=q=>{const k=q.match(/data-ad-campo176="([^"]+)"/)?.[1];const values={nombre:'Cobertura',descripcion:'',importe:amount,descuento_porcentaje:'',descuento_texto:'',modalidad_cobro:mode};return k==='activo'?{checked:true}:Object.hasOwn(values,k)?{value:values[k]}:null;};
 const dom={querySelectorAll:q=>q.includes('data-adicional-precio176')?[price]:[definition]};
 const read=make(range('function ghAdLeer176(','async function ghAdConfigAbrir176('),['GH_PUBLICIDAD_EDICION265','document','ghEsAdPublicidad176','ghAdNivelesPublicitarios150','structuredClone'],[prices,dom,x=>x.asociacion_id==='publicidad',()=>[5,6],x=>JSON.parse(JSON.stringify(x))],'ghAdLeer176');
 assert.equal(JSON.stringify(read()),JSON.stringify(prices.precios.adicionales));
 amount='200';assert.equal(read().AD_TEST01.importe,200);assert.equal(JSON.stringify(read().AD_TEST02),JSON.stringify(historical));
 mode='contratacion';assert.throws(()=>read(),/sin cambiar el importe ni el descuento/);amount='100';assert.deepEqual(read().AD_TEST01.niveles_habilitados,[6]);assert.equal(read().AD_TEST01.modalidad_cobro,mode);assert.equal(read().AD_TEST01.importe,100);
}

gh150Checks(fs.readFileSync('plataforma/administracion.html','utf8'),fs.readFileSync('docs/PUBLICIDAD_TEXTO_COMERCIAL.md','utf8'),assert);
console.log('PASS GH #150: formatos, niveles, cargo por formato, valores separados, texto exacto y protección de datos históricos');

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
 assert.equal(paid.length,6);assert.equal(paid.filter(x=>x.community).length,3);
 const placement=ctx.GLD_PUBLICIDAD.pageSlots(5,5,3);
 assert.equal(placement.offset,1);assert.equal(placement.slots,2);assert.equal(placement.index(1),0);assert.equal(placement.index(4),1);
 assert.doesNotThrow(()=>R.validate({...cfg,modalidad:'CAMPANIA',posiciones:0,permite_imagen:true,permite_short:false,permite_carrusel:false}));
 assert.doesNotThrow(()=>R.validate({...cfg,modalidad:'CAMPANIA',posiciones:0,permite_imagen:false,permite_short:false,permite_carrusel:true}));
 assert.throws(()=>R.validate({...cfg,modalidad:'CAMPANIA',posiciones:0,permite_imagen:false,permite_short:false,permite_carrusel:false}));
 console.log('PASS publicidad 255 · composición, Shorts, rotación, campañas y continuidad');
}


async function presentation150(read,assert){
 const c={};for(const path of ['plataforma/planes-resumen.js','plataforma/planes-funcionalidades.js'])new Function('globalThis',read(path))(c);
 const fmt=c.GLD_PLANES_RESUMEN,groups=fmt.sections({numero:6,servicios_iconos_habilitados:true,adicionales_habilitados:true,sedes_publicadas_max:0,contactos_visibles_max:0,logo_habilitado:true,gold_habilitado:true});
 assert.equal(groups.map(x=>x.title).join('|'),'Información del anunciante|Información de cada sede|Distintivos e insignias');
 const rendered=fmt.renderGroups(groups);assert(rendered.includes('<h4>Información de cada sede</h4>'));assert(rendered.includes('<strong>Prestaciones</strong>'));assert(!rendered.includes('Información adicional'));assert(rendered.includes('Todas las sedes habilitadas'));
 const detail=c.GLD_FUNCIONALIDADES_RESUMEN.detail('PUBLICIDAD',{activas_max:123,guardadas_max:456,carrusel_imagenes_min:3,carrusel_imagenes_max:5});assert(!detail.includes('123')&&!detail.includes('456'));assert(detail.includes('Guía incluida'));
 const h=read('plataforma/administracion.html'),range=(a,b)=>{const i=h.indexOf(a),j=h.indexOf(b,i+1);assert(i>=0&&j>i);return h.slice(i,j);};
 assert(!range('function ghRenderResumenNiveles108','async function ghCargarResumenNiveles').includes('Parámetros generales de carga'));
 const host={innerHTML:''},state={revision:7,precios:{niveles:{},funcionalidades:{eventos_vip:{importe:40}},adicionales:{ROT:{nombre:'Rotación',modalidad_cobro:'contratacion',importe:20},DEST:{nombre:'Cobertura',modalidad_cobro:'funcionalidad_destino',importe:30}},texto_comercial:[{titulo:'texto aprobado'}]}};
 new Function('document','GH_PRECIOS_ESTADO162','GH_COBERTURA_DESTINOS183','esc',range('function ghCotizarAdicionalesArmar181','let GH_COTIZA_SEQ173')+';ghCotizarAdicionalesArmar181();')({getElementById:()=>host},state,[{id:'EVENTOS',nombre:'Eventos'},{id:'ACTIVIDADES',nombre:'Actividades'},{id:'PROMOCIONES',nombre:'Promociones'}],s=>String(s??''));
 for(const format of ['imagen','carrusel','short'])assert(host.innerHTML.includes('type="checkbox" value="1" data-gh-adicional181="ROT" data-rotacion269="publicidad_'+format+'"'));assert(host.innerHTML.includes('checked disabled> Guía'));assert(!host.innerHTML.includes('Promociones'));
 const sent=[],inputs=[],nodes=new Map(),doc={getElementById(id){if(!nodes.has(id))nodes.set(id,{});return nodes.get(id);}};
 const save=new Function('document','GH_PRECIOS_ESTADO162','GH_PRECIOS_ESQUEMA162','ghCommercialPermission125','ghLeerPrecioCampo162','ghAdLeer176','ghTextoComercialLeer150','ghAdminRequest_','ghRenderResumenFuncionesVentas','ghRenderResumenNiveles108','ghAdRender176','GH_FIXED_PACKET169','structuredClone','GH_PUBLICIDAD_EDICION265','GH_PUBLICIDAD_CARGANDO265',range('const GH_PRECIOS_SEGMENTOS162','async function ghCargarPrecios162')+';return ghGuardarTodosPrecios162;')(doc,state,['eventos_vip','publicidad_imagen'],()=>true,(key)=>{inputs.push(key);return {importe:100};},()=>{throw Error('No leer borrador ajeno');},()=>{throw Error('No leer texto ajeno');},async(path,payload)=>{sent.push({path,payload});return {success:true,revision:8,updated:true};},()=>{},()=>{},()=>{},null,x=>JSON.parse(JSON.stringify(x)),null,false);
 await save('niveles');assert.equal(sent.length,1,doc.getElementById('ghTodosPreciosStatus162').textContent);assert.equal(sent[0].payload.revision,7);assert.equal(sent[0].payload.precios.funcionalidades.eventos_vip.importe,40);assert.equal(sent[0].payload.precios.adicionales.ROT.importe,20);assert.equal(inputs.length,6);
 await save('niveles');assert.equal(sent.length,1);
 console.log('PASS #150 presentación compartida, contratación binaria, cobertura y guardado aislado sin escrituras redundantes');
}

presentation150(path=>fs.readFileSync(path,'utf8'),assert).catch(e=>{console.error(e);process.exitCode=1;});

{
 const D=ctx.GLD_PUBLICIDAD,short=(aid,id,nivel,tags=[])=>ad(aid,id,{nivel,formato:'SHORT',tags,media:[{url:'https://youtu.be/12345678901'}]});
 const pool=[short('A','A1',6,['carne']),short('A','A2',6,['carne']),short('B','B1',6),short('C','C1',6),short('D','D1',5,['carne'])];
 const small={constrained:true,query:'carne',totalSlots:1};
 const ex=D.exceptional(pool,D.sequence(pool,1,small),small);
 assert.deepEqual(Array.from(ex,x=>x.anunciante_id).sort(),['A','B','C']);
 const large={...small,totalSlots:9},all=D.sequence(pool,9,large);
 assert.equal(D.exceptional(pool,all.slice(0,2),large).length,0);
 assert.equal(all.slice(0,2).every(x=>['A','D'].includes(x.anunciante_id)),true);
 assert.deepEqual(Array.from(D.sequence(pool,3,{...large,offset:0}).concat(D.sequence(pool,6,{...large,offset:3})),x=>x.publicidad_id),Array.from(all,x=>x.publicidad_id));
 const shorts=Array.from({length:4},(_,i)=>short('S','S'+i,6));
 assert.equal(new Set(D.sequence(shorts,4,{}).map(x=>x.publicidad_id)).size,4);
 const general=D.sequence([short('L5','5',5),short('L6','6',6)],2,{});
 assert.equal(general[0].nivel,6);
 console.log('PASS 260 · excepcional integral, suficiencia de búsqueda, continuidad, prioridad y secuencia de Shorts');
}

{
 const D=ctx.GLD_PUBLICIDAD;
 const classified=(id,type,level=6)=>ad(type==='COMERCIAL'?id:'GL',id,{tipo_publicidad:type,nivel:level,posiciones:type==='COMERCIAL'?1:0,formato:'SHORT',media:[{url:'https://youtu.be/12345678901'}]});
 const commercial=classified('F','COMERCIAL'),campaigns=[1,2,3,4].map(i=>classified('P'+i,'INTERES_PUBLICO')),institutionals=[1,2].map(i=>classified('I'+i,'INSTITUCIONAL_GUIA_LOCAL'));
 const five=[commercial,...campaigns],rotation=D.sequence(five,8,{});
 assert.equal(rotation.length,8);assert(rotation.every(x=>x.publicidad_id==='F'));
 assert.deepEqual(Array.from(rotation,x=>!!x.community),[false,true,false,true,false,true,false,true]);
 assert.equal(new Set(rotation.filter(x=>x.community).map(x=>x.community.publicidad_id)).size,4);
 const rows=[...five,...institutionals],whole=D.sequence(rows,16,{});
 assert.deepEqual(Array.from(whole.filter(x=>x.community),x=>x.community.tipo_publicidad),Array.from({length:8},(_,i)=>i%2?'INSTITUCIONAL_GUIA_LOCAL':'INTERES_PUBLICO'));
 assert.deepEqual([...D.sequence(rows,5,{}),...D.sequence(rows,11,{offset:5})],Array.from(whole));
 assert.equal(new Set(D.sequence(campaigns,4,{}).map(x=>x.publicidad_id)).size,4);
 assert.deepEqual(Array.from(D.exceptional(rows,[],{constrained:true,totalSlots:0}),x=>x.publicidad_id),['F']);
 for(const p of [commercial,campaigns[0],institutionals[0]])assert(D.render(p,0).includes({'COMERCIAL':'Publicidad comercial','INTERES_PUBLICO':'Campaña de interés público','INSTITUCIONAL_GUIA_LOCAL':'Institucional Guía Local'}[p.tipo_publicidad]));
 assert(!D.sequence([classified('X','NO_AUTORIZADO')],3,{}).length);
 console.log('PASS tres tipos: frecuencia, rotación de cinco piezas, continuidad, rótulos y excepcional exclusivo');
}
{
 const D=ctx.GLD_PUBLICIDAD;
 const context={constrained:true,query:'carne',categories:['alimentos'],totalSlots:2};
 const direct=ad('A','direct',{tags:['carne']}),related=ad('B','related',{categoria_ids:['alimentos']});
 const six=Array.from({length:20},(_,i)=>ad('S'+i,'s'+i,{nivel:6,formato:'SHORT'}));
 const pool=[...six,related,direct];
 assert.deepEqual(Array.from(S(pool,2,context),x=>x.publicidad_id),['direct','related']);
 const expanded={...context,totalSlots:4};
 assert.equal(D.exceptionalHtml(pool,S(pool,4,expanded),expanded).split('role="region"').length-1,2);
 for(const linkedType of ['EVENTO','ACTIVIDAD']){
  const linked=[5,6].map(n=>ad('L'+n,'L'+n,{nivel:n,cta_tipo:linkedType,contenido_id:String(n),formato:'SHORT'}));
  const c={linkedType,contentIds:new Set(['5','6']),totalSlots:1};
  const one=S(linked,1,c);
  assert.equal(one[0].nivel,6);
  assert.match(D.exceptionalHtml(linked,one,c),/comercial vinculada/);
  assert.equal(D.exceptionalHtml(linked,S(linked,2,{...c,totalSlots:2}),{...c,totalSlots:2}),'');
  assert.equal(D.exceptional(six,[],{...c,totalSlots:0}).length,20);
 }
}
{
 const D=ctx.GLD_PUBLICIDAD;
 const pool=[6,6,6,5,5].map((nivel,i)=>ad(i<2?'A':'B','piece'+i,{nivel,formato:'SHORT',posiciones:i+1}));
 const full=S(pool,15);
 for(let i=0;i<15;i+=5){
  assert.deepEqual(Array.from(full.slice(i,i+5),b=>b.nivel),[6,6,6,5,5]);
  assert.equal(new Set(full.slice(i,i+5).map(b=>b.publicidad_id)).size,5);
 }
 assert.notEqual(full[0].publicidad_id,full[5].publicidad_id);
 assert.notEqual(full[3].publicidad_id,full[8].publicidad_id);
 const pages=[0,7,14,21,28].flatMap(start=>{
  const {slots,offset}=D.pageSlots(start,Math.min(7,30-start),2);
  return S(pool,slots,{offset});
 });
 assert.deepEqual(pages,Array.from(full));
 const images=pool.map(b=>({...b,formato:'IMAGEN'}));
 const groups=S(images,4).map(b=>b.shared||[b]);
 assert.equal(new Set(groups.flat().map(b=>b.publicidad_id)).size,5);
 assert(groups.every(g=>g.length<=3&&new Set(g.map(b=>b.anunciante_id)).size===g.length));
}
