const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
const source=fs.readFileSync('plataforma/busqueda-voz.js','utf8');
function fixture(supported=true){
 let rec,events=0,confirms=0,starts=0;
 const make=()=>({dataset:{},attrs:{},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,fn){this[k]=fn},before(el){this.wrap=el},append(...els){this.children=els},after(el){this.status=el},isConnected:true,disabled:false,readOnly:false,maxLength:100,value:'',dispatchEvent(e){assert.equal(e.type,'input');events++}});
 const input=make(),window={};if(supported)window.SpeechRecognition=function(){rec=this;this.start=()=>starts++;this.abort=()=>this.onerror({error:'aborted'})};
 const document={createElement:make,head:{appendChild(){}}};
 vm.runInNewContext(source,{window,document,MutationObserver:class{observe(){}},Event:class{constructor(type){this.type=type}}});
 const btn=window.GLDVozBusqueda.mount(input,{confirm:()=>confirms++});
 return {input,btn,get rec(){return rec},get events(){return events},get confirms(){return confirms},get starts(){return starts}};
}
test('voz: acción explícita, resultado único, mismo buscador, cancelación y permiso',()=>{
 const a=fixture();assert.equal(a.starts,0);a.btn.click();assert.equal(a.starts,1);
 const event={results:[Object.assign([{transcript:' Panadería '}],{isFinal:true})]};a.rec.onresult(event);a.rec.onresult(event);
 assert.equal(a.input.value,'Panadería');assert.equal(a.events,1);assert.equal(a.confirms,1);a.rec.onend();assert.equal(a.btn.attrs['aria-pressed'],'false');
 a.btn.click();a.rec.onerror({error:'not-allowed'});assert.match(a.input.wrap.status.textContent,/no autorizado/);a.btn.click();a.btn.click();assert.equal(a.events,1);assert.equal(a.btn.attrs['aria-pressed'],'false');
});
test('voz: navegador incompatible y sin transporte propio',()=>{assert.equal(fixture(false).btn,null);assert.doesNotMatch(source,/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon)\s*\(/)});
test('voz: conexiones a las seis pantallas',()=>{for(const [file,id] of [['inicio.html','buscarCiudad'],['anunciantes.html','buscadorGlobal'],['eventos.html','search'],['actividades.html','search'],['empleo.html','f-q'],['promos.html','search']]){const s=fs.readFileSync('plataforma/'+file,'utf8');assert.ok(s.includes('/plataforma/busqueda-voz.js'));assert.ok(s.includes("GLDVozBusqueda?.mount(document.getElementById('"+id+"')"));}});
test('prestaciones: se retira el alta histórica y se excluye la admisión obligatoria',()=>{
 const s=fs.readFileSync('plataforma/administracion.html','utf8');
 assert.doesNotMatch(s,/Incorporar prestaciones de accesibilidad|ghAgregarAccesibilidad_/);
 const part=s.slice(s.indexOf('function ghPrestacionObligatoria_'),s.indexOf('function ghFilaPrestacion_'));
 const mandatory=vm.runInNewContext(part+'\nghPrestacionObligatoria_');
 assert.equal(mandatory({prestacion_id:'perros_asistencia'}),true);
 assert.equal(mandatory({nombre:'Perro guía'}),true);
 assert.equal(mandatory({nombre:'Rampa de acceso'}),false);
});
test('buscador: lenguaje natural, sinónimos y prestación declarada y autorizada por sede',()=>{
 const s=fs.readFileSync('plataforma/anunciantes.html','utf8');
 const part=s.slice(s.indexOf('function gldNormalizarTermino_'),s.indexOf('// Una ficha abierta desde la navegación actual'));
 const {plan,match}=vm.runInNewContext(part+'\n({plan:gldPlanBusqueda_,match:gldCoincideBusqueda_})',{
  textoGlobalItem:x=>[x.nombre,...(x.tags||[]),...x.sedes.map(y=>y.nombre_sede)].join(' '),
  canonicalCategoriaIds:x=>x.cats||[],sedeActIds:x=>x.acts||[],permisoNivel_:n=>n===5,
  catalogosGlobales:{prestaciones:[{prestacion_id:'rampa'}]}
 });
 const rows=[{nombre:'panadería',sinonimos:'panaderías',tipo:'servicio'},{nombre:'rampa de acceso',sinonimos:'silla de ruedas',tipo:'prestacion',referencia_id:'rampa'},{nombre:'facturas',relacionados:'panadería',tipo:'producto'}];
 const item={nombre:'Panadería Centro',nivel:5},sede={nombre_sede:'Centro',servicios_iconos:'rampa'};
 const search=(q,x=item,y=null)=>match(x,y,plan(q,rows));
 assert.equal(search('Hola, quiero buscar una panadería'),true);
 assert.equal(search('PANADERÍAS'),true);
 assert.equal(search('panadería con silla de ruedas',item,sede),true);
 assert.equal(search('panadería con silla de ruedas'),false);
 assert.equal(search('panadería con silla de ruedas',{...item,nivel:3},sede),false);
 assert.equal(search('panadería con silla de ruedas',item,{servicios_iconos:'otra'}),false);
 assert.equal(search('facturas',item,sede),false);
 assert.equal(search('pan'),false);
});


test('catálogo: carga inicial completa, recuperación, no duplicación ni sobrescritura y retiro del botón',async()=>{
 const worker=fs.readFileSync('worker/worker.txt','utf8'),admin=fs.readFileSync('plataforma/administracion.html','utf8');
 const section=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j);};
 const src=worker.match(/^var text79 =.*$/m)[0]+'\n'+section(worker,'function active3(','async function listAdminCatalogV2')+section(worker,'function termKey234(','async function saveAdminCatalogV2');
 const {seed,key}=vm.runInNewContext(src+'\n({seed:seedSearchTerms234,key:termKey234})',{
  ADMIN_KEY2:'admin',KEYS:{commerce:'commerce'},GH_FIXED_PACKET_KEY169:'fixed',
  httpError:(m,status)=>Object.assign(Error(m),{status}),gldPrestacionesCatalogo200:rows=>rows||[]
 });
 const items=JSON.parse(admin.match(/const GH_TERMINOS_INICIALES_\s*=\s*(\[[^\n]*\])\s*;/)[1]);
 assert.ok(items.length>2000&&items.length<=5000);
 assert.equal(new Set(items.map(x=>x.termino_id)).size,items.length);
 assert.equal(new Set(items.map(x=>[x.tipo,key(x.nombre),x.referencia_id].join('|'))).size,items.length);
 const complete=vm.runInNewContext(section(admin,'function ghTerminosCargaCompleta_(','function ghRenderTerminosBusqueda_')+'\nghTerminosCargaCompleta_',{ghTerminosIniciales_:()=>items});
 const clone=x=>JSON.parse(JSON.stringify(x)),docs=new Map(),packets=new Map();
 const counts={writes:0,batches:0,puts:0,dels:0,reads:0};let failAt=2;
 const cache={async get(k){return packets.get(k)},async put(k,v){counts.puts++;packets.set(k,clone(v))},async del(k){counts.dels++;packets.delete(k)}};
 const db={async listCollection(collection){assert.equal(collection,'terminos_busqueda');counts.reads+=docs.size;return [...docs.values()].map(clone)},
  async commitPatches(entries){counts.batches++;if(counts.batches===failAt)throw Error('interrupted');
   assert.ok(entries.length<=400);
   for(const e of entries){assert.equal(e.collection,'terminos_busqueda');assert.equal(e.options.mustNotExist,true);assert.equal(docs.has(e.id),false);}
   return entries.map(e=>{counts.writes++;const x={...e.patch,id:e.id};docs.set(e.id,x);return clone(x);});
  }};
 const changed={...items[0],nombre:'Nombre editado por administrador',activo:false,sinonimos:'personalizado',id:items[0].termino_id};
 const manual={...items[1],termino_id:'tb_manual',id:'tb_manual',nombre:items[1].nombre.toUpperCase(),activo:true,sinonimos:'manual'};
 docs.set(changed.id,changed);docs.set(manual.id,manual);
 assert.equal(complete([changed,manual]),false);
 await assert.rejects(seed({db,cache,items}),/interrupted/);
 assert.equal(counts.writes,400);assert.equal(complete([...docs.values()]),false);
 failAt=0;
 const recovered=await seed({db,cache,items});
 assert.equal(recovered.added,items.length-402);assert.equal(docs.size,items.length);
 assert.deepEqual(docs.get(changed.id),changed);assert.deepEqual(docs.get(manual.id),manual);
 assert.equal(packets.get('commerce').terminos_busqueda.length,items.length-1);assert.equal(complete(recovered.results),true);
 const before={...counts};
 const repeat=await seed({db,cache,items});
 assert.equal(repeat.added,0);assert.equal(counts.writes,before.writes);assert.equal(counts.batches,before.batches);
 assert.equal(counts.puts,before.puts);assert.equal(counts.dels,before.dels);assert.equal(counts.reads-before.reads,items.length);
 // Una edición posterior en la fuente prevalece incluso si la proyección está desactualizada.
 const later={...docs.get(items[2].termino_id),nombre:'Edición posterior',activo:false,sinonimos:'nuevo alias'};
 docs.set(later.id,later);
 const afterEdit=await seed({db,cache,items});
 assert.equal(afterEdit.added,0);assert.deepEqual(docs.get(later.id),later);
 assert.equal(counts.writes,before.writes);assert.equal(packets.get('admin').terminos_busqueda.find(x=>x.termino_id===later.id).nombre,later.nombre);
 assert.equal(packets.get('commerce').terminos_busqueda.some(x=>x.termino_id===later.id),false);
 assert.equal(complete(afterEdit.results),true);
});
