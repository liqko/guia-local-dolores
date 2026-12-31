const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
const source=fs.readFileSync('plataforma/busqueda-voz.js','utf8');
// Extraer la dependencia real del Worker, sin duplicar su lógica en los fixtures VM.
function noticeBaseSource276(worker){
 const start=worker.indexOf('function noticeBase276('),end=worker.indexOf('\n}',start);
 assert.ok(start>=0&&end>start,'noticeBase276 ausente del Worker');
 return worker.slice(start,end+2)+'\n';
}
function fixture(supported=true){
 let rec,events=0,confirms=0,starts=0,now=0,seq=0,stops=0,aborts=0;const timers=new Map(),listeners={};let observer;
 const make=()=>({dataset:{},attrs:{},listeners:{},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,fn){this.listeners[k]=fn;this[k]=fn},before(el){this.wrap=el},append(...els){this.children=els},after(el){this.status=el},isConnected:true,disabled:false,readOnly:false,maxLength:100,value:'',dispatchEvent(e){assert.equal(e.type,'input');events++;this.listeners.input?.(e)}});
 const input=make(),window={addEventListener(k,fn){listeners[k]=fn}};if(supported)window.SpeechRecognition=function(){rec=this;this.start=()=>starts++;this.abort=()=>{aborts++;this.onerror?.({error:'aborted'});this.onend?.()};this.stop=()=>{stops++;this.onend?.()}};
 const document={createElement:make,head:{appendChild(){}}};
 function advance(ms){const until=now+ms;while(true){const next=[...timers].filter(([,t])=>t.at<=until).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;now=next[1].at;timers.delete(next[0]);next[1].fn()}now=until}
 vm.runInNewContext(source,{window,document,setTimeout:(fn,ms)=>{const id=++seq;timers.set(id,{fn,at:now+ms});return id},clearTimeout:id=>timers.delete(id),MutationObserver:class{constructor(fn){observer=fn}observe(){}},Event:class{constructor(type){this.type=type}}});
 const btn=window.GLDVozBusqueda.mount(input,{confirm:()=>confirms++});
 return {input,btn,window,make,advance,disable(){input.disabled=true;observer()},hide(){listeners.pagehide()},get timers(){return timers.size},get rec(){return rec},get events(){return events},get confirms(){return confirms},get starts(){return starts},get stops(){return stops},get aborts(){return aborts}};
}
const p=(text,isFinal=true)=>Object.assign([{transcript:text}],{isFinal});
test('voz: acción explícita, texto literal, resultado único y finalización manual',()=>{
 const a=fixture();assert.equal(a.starts,0);a.btn.click();assert.equal(a.starts,1);assert.equal(a.rec.continuous,true);assert.equal(a.rec.interimResults,true);
 const event={results:[p('Hola quiero buscar'),p('una panadería'),p('parcial',false)]};a.rec.onresult(event);a.rec.onresult(event);
 assert.equal(a.events,0);a.btn.click();assert.equal(a.input.value,'Hola quiero buscar una panadería');assert.equal(a.events,1);assert.equal(a.confirms,1);assert.equal(a.btn.attrs['aria-pressed'],'false');assert.equal(a.timers,0);
});
test('voz: pausa suficiente, reinicio temprano y segmentos conservados',()=>{
 const a=fixture();a.btn.click();a.rec.onresult({results:[p('Hola quiero buscar')]});const first=a.rec;a.advance(700);first.onend();a.advance(150);assert.equal(a.starts,2);first.onresult({results:[p('intruso')]});a.rec.onspeechstart();a.advance(2000);assert.equal(a.events,0);
 a.rec.onresult({results:[p('una panadería')]});a.rec.onspeechend();a.advance(1799);assert.equal(a.events,0);a.advance(1);assert.equal(a.input.value,'Hola quiero buscar una panadería');assert.equal(a.events,1);assert.equal(a.confirms,1);assert.equal(a.stops,0);assert.equal(a.aborts,1);assert.equal(a.timers,0);
});
test('voz: resultado sin eventos de voz finaliza por pausa y no duplica',()=>{
 const a=fixture();a.btn.click();a.rec.onresult({results:[p('carnicería')]});a.advance(1000);a.rec.onresult({results:[p('carnicería')]});a.advance(799);assert.equal(a.events,0);a.advance(1);assert.equal(a.input.value,'carnicería');assert.equal(a.confirms,1);assert.equal(a.stops,0);assert.equal(a.aborts,1);assert.equal(a.timers,0);
});
test('voz: transcripción definitiva visible, speechend ausente o tardío y end ausente',()=>{
 for(const delayed of [false,true]){
  const a=fixture();a.btn.click();const r=a.rec;r.onspeechstart();r.stop=()=>{};r.abort=()=>{};r.onresult({results:[p('estoy buscando una panadería')]});
  assert.match(a.input.wrap.status.textContent,/Escuchando.*panadería/);a.advance(1200);
  if(delayed)r.onspeechend();r.onresult({results:[p('estoy buscando una panadería')]});
  a.advance(599);assert.equal(a.events,0);a.advance(1);assert.equal(a.input.value,'estoy buscando una panadería');assert.equal(a.events,1);assert.equal(a.confirms,1);assert.equal(a.btn.attrs['aria-pressed'],'false');assert.equal(a.timers,0);
  r.onspeechend();r.onend();r.onresult({results:[p('intruso')]});assert.equal(a.confirms,1);
 }
});
test('voz: parcial cambiante conserva escucha y no se confirma; final tardío durante stop',()=>{
 const a=fixture();a.btn.click();const r=a.rec;r.onspeechstart();r.onresult({results:[p('busco',false)]});a.advance(1700);
 r.onresult({results:[p('busco una',false)]});a.advance(1700);assert.equal(a.events,0);
 r.onresult({results:[p('busco una panadería',false)]});r.stop=()=>{};a.advance(1799);assert.equal(a.events,0);a.advance(1);assert.equal(a.events,0);
 r.onresult({results:[p('busco una panadería')]});r.onend();assert.equal(a.input.value,'busco una panadería');assert.equal(a.confirms,1);assert.equal(a.timers,0);
 const b=fixture();b.input.value='texto anterior';b.btn.click();b.rec.onresult({results:[p('incompleto',false)]});b.advance(1800);assert.equal(b.input.value,'texto anterior');assert.equal(b.confirms,0);
});
test('voz: nueva frase cancela pausa; resultados parciales sostienen escucha hasta máximo de 15 segundos',()=>{
 const a=fixture();a.btn.click();a.rec.onspeechstart();a.rec.onresult({results:[p('búsqueda larga')]});a.advance(1000);a.rec.onspeechstart();a.advance(999);assert.equal(a.events,0);
 for(let i=0;i<13;i++){a.rec.onresult({results:[p('búsqueda larga'),p('continuación '+i,false)]});a.advance(1000);}
 assert.equal(a.events,0);a.advance(1);assert.equal(a.input.value,'búsqueda larga');assert.equal(a.confirms,1);assert.equal(a.stops,1);assert.equal(a.timers,0);
});
test('voz: silencio recuperable y plazo compartido; no confirma vacío',()=>{
 const a=fixture();a.input.value='texto previo';a.btn.click();a.rec.onerror({error:'no-speech'});a.advance(150);assert.equal(a.starts,2);a.advance(14850);assert.equal(a.input.value,'texto previo');assert.equal(a.confirms,0);assert.equal(a.btn.attrs['aria-pressed'],'false');assert.equal(a.timers,0);
});
test('voz: permisos, error, recuperación y eventos tardíos',()=>{
 const a=fixture();a.input.value='original';a.btn.click();const first=a.rec;first.onerror({error:'not-allowed'});assert.match(a.input.wrap.status.textContent,/no autorizado/);assert.equal(a.input.value,'original');assert.equal(a.events,0);assert.equal(a.timers,0);
 a.btn.click();first.onend();first.onresult({results:[p('intruso')]});a.rec.onerror({error:'network'});assert.equal(a.events,0);a.btn.click();a.rec.onresult({results:[p('nuevo')]});a.btn.click();assert.equal(a.input.value,'nuevo');assert.equal(a.confirms,1);
});
test('voz: stop sin end, excepción, longitud máxima, sin duplicaciones',()=>{
 const a=fixture();a.input.maxLength=4;a.btn.click();a.rec.onresult({results:[p('abcdef')]});const r=a.rec;r.stop=()=>{};a.btn.click();a.advance(1000);assert.equal(a.input.value,'abcd');assert.equal(a.confirms,1);r.onend();assert.equal(a.confirms,1);assert.equal(a.timers,0);
 a.btn.click();a.rec.onresult({results:[p('otra')]});a.rec.stop=()=>{throw Error('stop')};a.btn.click();assert.equal(a.input.value,'otra');assert.equal(a.confirms,2);
});
test('voz: preservar búsqueda escrita, controles inhabilitados y navegación',()=>{
 const a=fixture();a.btn.click();a.rec.onresult({results:[p('voz')]});a.input.value='escrita';a.input.listeners.input();assert.equal(a.input.value,'escrita');assert.equal(a.confirms,0);assert.equal(a.timers,0);
 a.btn.click();a.disable();assert.equal(a.btn.disabled,true);assert.equal(a.btn.attrs['aria-pressed'],'false');assert.equal(a.confirms,0);a.input.disabled=false;a.btn.click();a.hide();assert.equal(a.confirms,0);assert.equal(a.timers,0);
});
test('voz: navegador incompatible, montaje único, sin transporte propio ni interpretación',()=>{assert.equal(fixture(false).btn,null);const a=fixture();assert.equal(a.window.GLDVozBusqueda.mount(a.input),null);assert.deepEqual(Object.keys(a.window.GLDVozBusqueda),['mount']);assert.doesNotMatch(source,/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|normalizeQuery)\s*\(/);});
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
  textoGlobalItem:x=>[x.nombre,...(x.tags||[]),...x.sedes.flatMap(y=>[y.nombre_sede,y.ciudad])].join(' '),
  canonicalCategoriaIds:x=>x.cats||[],sedeActIds:x=>x.acts||[],permisoNivel_:n=>n===5,
  catalogosGlobales:{prestaciones:[{prestacion_id:'rampa'}]}
 });
 const rows=[{nombre:'panadería',sinonimos:'panaderías',tipo:'servicio'},{nombre:'rampa de acceso',sinonimos:'silla de ruedas',tipo:'prestacion',referencia_id:'rampa'},{nombre:'facturas',relacionados:'panadería',tipo:'producto'},{nombre:'carnicería',sinonimos:'carnicerías',tipo:'categoria',referencia_id:'cat_carne'},{nombre:'envío a domicilio',sinonimos:'delivery',tipo:'actividad',referencia_id:'act_envio'},{nombre:'término retirado',sinonimos:'carnicería',tipo:'servicio',activo:false}];
 const item={nombre:'Panadería Centro',nivel:5},sede={nombre_sede:'Centro',servicios_iconos:'rampa'};
 const search=(q,x=item,y=null)=>match(x,y,plan(q,rows));
 assert.equal(search('Hola, quiero buscar una panadería'),true);
 assert.equal(search('PANADERÍAS'),true);
 assert.equal(search('panadería con silla de ruedas',item,sede),true);
 assert.equal(search('panadería con silla de ruedas'),false);
 assert.equal(search('panadería con silla de ruedas',{...item,nivel:3},sede),false);
 assert.equal(search('panadería con silla de ruedas',item,{servicios_iconos:'otra'}),false);
 assert.equal(search('facturas',item,sede),false);
 assert.equal(search('pan'),true); // Contrato del titular 10/12: coincidencias parciales.
 const exact='Hola, disculpame la molestia, quisiera encontrar una carnicería en Dolores';
 const carne={nombre:'El corte',nivel:5,cats:['cat_carne']},dolores={nombre_sede:'Centro',ciudad:'Dolores',servicios_iconos:'rampa',acts:['act_envio']};
 assert.equal(JSON.stringify(plan(exact,rows).map(x=>x.phrase)),JSON.stringify(['carniceria','dolores']));
 assert.equal(search(exact,carne,dolores),true);
 assert.equal(search('Buenas tardes, me gustaría encontrar una carnicería en Dolores, por favor',carne,dolores),true);
 assert.equal(search('Carnicería en Dolores, muchas gracias',carne,dolores),true);
 assert.equal(search(exact,carne,{...dolores,ciudad:'Castelli'}),false);
 assert.equal(search(exact,{...carne,nombre:'Carnicería',cats:[]},dolores),false);
 assert.equal(search(exact,{...carne,ciudad:'Dolores'}),true);
 assert.equal(search('carnicería con delivery en Dolores',carne,dolores),true);
 assert.equal(search('carnicería con delivery en Dolores',carne,{...dolores,acts:[]}),false);
 assert.equal(search('carnicería con rampa de acceso en Dolores',carne,dolores),true);
 assert.equal(search('carnicería con rampa de acceso en Dolores',{...carne,nivel:3},dolores),false);
 assert.equal(search('carnicería con productos inexistentes en Dolores',carne,dolores),false);
});


test('catálogo: carga inicial completa, recuperación, no duplicación ni sobrescritura y retiro del botón',async()=>{
 const worker=fs.readFileSync('worker/worker.txt','utf8'),admin=fs.readFileSync('plataforma/administracion.html','utf8');
 const section=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j);};
 const src=noticeBaseSource276(worker)+worker.match(/^var text79 =.*$/m)[0]+'\n'+section(worker,'function active3(','async function listAdminCatalogV2')+section(worker,'function catalogRevisionMetadata267(','/** @param {GLDRecord228} row */\nfunction mandatoryAssistanceDog234')+section(worker,'function termKey234(','async function saveAdminCatalogV2');
 const {seed,key,project}=vm.runInNewContext(src+'\n({seed:seedSearchTerms234,key:termKey234,project:searchTermsProjection245})',{
  ADMIN_KEY2:'admin',KEYS:{commerce:'commerce'},GH_FIXED_PACKET_KEY169:'fixed',sourceStamp119:x=>x||'',
  httpError:(m,status)=>Object.assign(Error(m),{status}),gldPrestacionesCatalogo200:rows=>rows||[],sameValueV1:(a,b)=>JSON.stringify(a)===JSON.stringify(b)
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
 const confirm=()=>{
  const {full,active}=project([...docs.values()]);
  packets.set('admin',{...packets.get('admin'),terminos_busqueda:full,terminos_busqueda_preparado:true});
  packets.set('commerce',{...packets.get('commerce'),terminos_busqueda:active,terminos_busqueda_preparado:true});
 };
 await assert.rejects(seed({db,cache,items}),/no está confirmada/);
 confirm();
 assert.equal(complete([changed,manual]),false);
 await assert.rejects(seed({db,cache,items}),/interrupted/);
 assert.equal(counts.writes,400);assert.equal(complete([...docs.values()]),false);
 failAt=0;
 const recovered=await seed({db,cache,items});
 assert.equal(recovered.added,items.length-402);assert.equal(docs.size,items.length);
 assert.deepEqual(docs.get(changed.id),changed);assert.deepEqual(docs.get(manual.id),manual);
 assert.equal(packets.get('commerce').terminos_busqueda.length,items.length-1);assert.equal(complete(recovered.results),true);
 assert.equal(packets.get('admin').terminos_busqueda_preparado,true);assert.equal(packets.get('commerce').terminos_busqueda_preparado,true);
 const before={...counts};
 const repeat=await seed({db,cache,items});
 assert.equal(repeat.added,0);assert.equal(counts.writes,before.writes);assert.equal(counts.batches,before.batches);
 assert.equal(counts.puts,before.puts);assert.equal(counts.dels,before.dels);assert.equal(counts.reads-before.reads,0);
 // Una edición confirmada por el mecanismo privado prevalece sobre una carga repetida.
 const later={...docs.get(items[2].termino_id),nombre:'Edición posterior',activo:false,sinonimos:'nuevo alias'};
 docs.set(later.id,later);confirm();
 const afterEdit=await seed({db,cache,items});
 assert.equal(afterEdit.added,0);assert.deepEqual(docs.get(later.id),later);
 assert.equal(counts.writes,before.writes);assert.equal(packets.get('admin').terminos_busqueda.find(x=>x.termino_id===later.id).nombre,later.nombre);
 assert.equal(packets.get('commerce').terminos_busqueda.some(x=>x.termino_id===later.id),false);
 assert.equal(complete(afterEdit.results),true);
});

test('prestaciones: lotes técnicos, revisiones, recuperación parcial y operaciones reales',async()=>{
 const worker=fs.readFileSync('worker/worker.txt','utf8');
 const part=(a,b)=>worker.slice(worker.indexOf(a),worker.indexOf(b,worker.indexOf(a)+1));
 const save=vm.runInNewContext(noticeBaseSource276(worker)+part('function comparable(', '// reconstruccion/worker/modules/promos-v2.js')+part('const GLD_PRESTACIONES_DEFAULT200=', '// PRECIOS UNIFICADOS:')+'\nsavePrestacionesBatch234',{KEYS:{commerce:'commerce'},GH_FIXED_PACKET_KEY169:'fixed',sourceStamp119:x=>x||'',httpError:(m,status)=>Object.assign(Error(m),{status})});
 const docs=new Map(),packets=new Map([['admin:catalogs:v2',{prestaciones:[],catalog_complete267:['prestaciones']}],['commerce',{prestaciones:[]}]]),counts={gets:0,reads:0,commits:0,writes:0,kvGets:0,puts:0,dels:0};let failureAt=0;const report={source_versions119:{}};const stamp='2026-12-18T18:00:00.000000000Z',versions=new Map();
 const clone=x=>JSON.parse(JSON.stringify(x));
 const db={async getVersionedMany(){counts.gets++;throw Error('Lectura ordinaria prohibida');},async commitPatches(entries){counts.commits++;assert.ok(entries.length<=500);if(counts.commits===failureAt)throw Error('interrumpido');for(const e of entries){if((e.options.updateTime??(e.options.mustNotExist?'new':''))!==(versions.get(e.id)||'new'))throw Error('El catálogo cambió');}return entries.map(e=>{counts.writes++;const row={...docs.get(e.id),...e.patch,id:e.id};docs.set(e.id,row);versions.set(e.id,stamp);report.source_versions119[e.collection+'/'+e.id]=stamp;return clone(row);});}};
 const cache={async get(k){counts.kvGets++;return packets.has(k)?clone(packets.get(k)):null;},async put(k,v){counts.puts++;packets.set(k,clone(v));},async del(k){counts.dels++;packets.delete(k);}};
 const items=Array.from({length:501},(_,i)=>({prestacion_id:'pr_'+i,nombre:'Prestación '+i,icono:'',activo:true}));
 const run=items=>{report.source_versions119={};return save({db,cache,items,report});};
 failureAt=2;await assert.rejects(run(items),/interrumpido/);assert.equal(docs.size,500);assert.equal(counts.puts,2);assert.equal(counts.dels,1);
 failureAt=0;const r=await run(items);assert.equal(r.changed,1);assert.equal(docs.size,501);assert.equal(counts.writes,501);
 const before={...counts};const repeat=await run(items);assert.equal(repeat.changed,0);assert.equal(counts.reads,before.reads);assert.equal(counts.writes,before.writes);assert.equal(counts.puts,before.puts);assert.equal(counts.dels,before.dels);
 const changed=items.slice(0,20).map(x=>({...x,icono:'square'})),baseline={...counts};await run(changed);
 assert.equal(counts.gets-baseline.gets,0);assert.equal(counts.reads-baseline.reads,0);assert.equal(counts.commits-baseline.commits,1);assert.equal(counts.writes-baseline.writes,20);assert.equal(counts.puts-baseline.puts,2);assert.equal(counts.dels-baseline.dels,1);
 const groupItem={...changed[1],grupo:'Gastronomía',esperado:{nombre:changed[1].nombre,icono:'square',activo:true,eliminado:false,grupo:'Generales'}};
 const groupBase={...counts};await run([groupItem]);
 assert.equal(docs.get('pr_1').grupo,'Gastronomía');
 assert.equal(packets.get('commerce').prestaciones.find(x=>x.prestacion_id==='pr_1').grupo,'Gastronomía');
 assert.equal(counts.gets-groupBase.gets,0);assert.equal(counts.writes-groupBase.writes,1);
 const groupRepeat={...counts};await run([groupItem]);assert.equal(counts.writes,groupRepeat.writes);
 await assert.rejects(run([{...groupItem,grupo:'Accesibilidad'}]),/El catálogo cambió/);
 await assert.rejects(run([{...groupItem,grupo:'   '}]),/Grupo de prestación inválido/);
 const stale={...changed[0],icono:'clock',esperado:{nombre:changed[0].nombre,icono:'',activo:true,eliminado:false}};
 const beforeStale={...counts};await assert.rejects(run([stale]),/El catálogo cambió/);assert.equal(counts.reads,beforeStale.reads);assert.equal(counts.writes,beforeStale.writes);
 docs.set('pr_0',{...docs.get('pr_0'),nombre:'Cambio concurrente'});versions.set('pr_0','2026-12-18T18:01:00.000000000Z');
 const writeCount=counts.writes;await assert.rejects(run([{...changed[0],icono:'clock'}]),/El catálogo cambió/);assert.equal(counts.writes,writeCount);
 await assert.rejects(run([{prestacion_id:'perros_asistencia',nombre:'Perro guía',icono:'dog',activo:true}]),/inválida/);
 console.log('Prestaciones aisladas: 20 ediciones = 0 lecturas Firestore, revisiones en copia, 1 commit, 20 escrituras, 2 GET KV, 2 PUT KV, 1 DELETE KV. 501 altas: recuperación del segundo lote sin repetir las primeras 500.');
});

test('guía: destacado abre su ficha, volver restaura resultados y búsqueda abandona la ficha sin recargar',()=>{
 const html=fs.readFileSync('plataforma/anunciantes.html','utf8');
 const start=html.indexOf('function gldNormalizarTermino_'),end=html.indexOf('function actualizarBotonesModulosVisibles()',start);
 assert.ok(start>=0&&end>start);
 const handlers={},buttonHandlers={},inputHandlers={},buscadorGlobal={value:'',addEventListener:(name,fn)=>inputHandlers[name]=fn};
 const aviso={hidden:true,querySelector:()=>({})},destacadasBar={innerHTML:''};
 const controls={fichaCompartidaAviso:aviso,verTodaGuia:{addEventListener:(name,fn)=>buttonHandlers.back=fn},gldBuscarConfirmar:{addEventListener:(name,fn)=>buttonHandlers.search=fn},gldFiltrosAmpliados:{open:true,addEventListener(){}},gldBusquedaRapida:{open:true,addEventListener(){}}};
 const doc={getElementById:id=>controls[id],addEventListener:(name,fn)=>handlers[name]=fn};
 const fichaCompartida=new Map(),normalizar=s=>s.toLowerCase().trim(),serviciosData=[{id:'black',nombre:'Destacado',nivel:6,segmentos:['otro'],sedes:[]},{id:'guerra',nombre:'Guerra',nivel:3,segmentos:['comercio'],sedes:[]}];
 const window={GLD_PAGINACION:{pageCount:(n,size)=>Math.max(1,Math.ceil(n/size)),clamp:(p,t)=>Math.max(1,Math.min(p,t)),slice:(a,p,s)=>a.slice((p-1)*s,p*s)}};
 vm.runInNewContext(fs.readFileSync('plataforma/anunciantes-utilidades.js','utf8'),{globalThis:window});
 vm.runInNewContext(fs.readFileSync('plataforma/publicidad-distribucion.js','utf8'),{window});
 const observed={ids:[],renders:0},selectClasificacion={value:''},selectSegmento={value:''},selectCategoria={value:''},cercaCheck={checked:false};
 const ctx={
  document:doc,window,GLD_ANUNCIANTES_UI:window.GLD_ANUNCIANTES_UI,URL,location:{href:'https://guialocal.ar/plataforma/anunciantes.html',origin:'https://guialocal.ar'},
  fichaCompartida,buscadorGlobal,normalizar,serviciosData,selectClasificacion,selectSegmento,selectCategoria,
  catalogosGlobales:{terminosBusqueda:[{nombre:'Guerra',sinonimos:'comercio guerra',tipo:'servicio'}],prestaciones:[]},
  accionesSeleccionadas:()=>[],actividadesElegidas:new Set(),canonicalSegmentoIds:x=>x.segmentos||[],canonicalCategoriaIds:()=>[],sedesPublicables_:x=>x.sedes,
  textoGlobalItem:x=>x.nombre,cercaCheck,cercaPosicion:null,cercaRadio:{value:'2'},compararNivelesGuia:(a,b)=>b.nivel-a.nivel,
  getDestacadas:xs=>xs.filter(x=>x.nivel===6),resultadosPorPagina:10,paginaActual:1,totalPaginas:1,publicidadContexto:{},publicidadDistribucion194:{cada_tarjetas:2},paginationBar:{},
  buildPaginationBar(){},renderDestacadas(){},renderDestacadasCarrusel(){},renderNormales(xs){observed.ids=xs.map(x=>x.id).join(',');observed.renders++},
  contenedor:{},destacadasBar,actualizarAccesosDirectos(){},setTimeout(){},scrollInicioResultados_(){},requestAnimationFrame(){},actualizarFlechas(){}
 };
 const aplicarFiltro=vm.runInNewContext(html.slice(start,end)+'\nrender();aplicarFiltrosGuia_;',ctx);
 buscadorGlobal.value='Guerra';inputHandlers.input();
 assert.equal(observed.ids,'guerra');
 const click=()=>{const link={href:'https://guialocal.ar/plataforma/anunciantes.html?anunciante_id=black',closest:()=>true};let prevented=false;handlers.click({button:0,target:{closest:()=>link},preventDefault(){prevented=true}});assert.equal(prevented,true);};
 click();assert.equal(observed.ids,'black');assert.equal(aviso.hidden,false);assert.equal(buscadorGlobal.value,'Guerra');
 buttonHandlers.back();assert.equal(observed.ids,'guerra');assert.equal(aviso.hidden,true);
 click();buscadorGlobal.value='Guerra';inputHandlers.input();assert.equal(observed.ids,'guerra');assert.equal(fichaCompartida.has('anunciante_id'),false);
 click();buttonHandlers.search();assert.equal(observed.ids,'guerra');assert.equal(fichaCompartida.has('anunciante_id'),false);
 const count=observed.renders;buttonHandlers.search();assert.equal(observed.renders,count);
 click();inputHandlers.keydown({key:'Enter',isComposing:false,preventDefault(){}});assert.equal(observed.ids,'guerra');
 click();buscadorGlobal.value='';inputHandlers.input();assert.equal(fichaCompartida.has('anunciante_id'),false);assert.equal(aviso.hidden,true);
 buscadorGlobal.value='comercio guerra';inputHandlers.input();assert.equal(observed.ids,'guerra');
 selectSegmento.value='comercio';aplicarFiltro();assert.equal(observed.ids,'guerra');
 click();assert.equal(observed.ids,'black');buttonHandlers.back();assert.equal(observed.ids,'guerra');assert.equal(selectSegmento.value,'comercio');
 click();selectSegmento.value='otro';buscadorGlobal.value='';aplicarFiltro();assert.equal(observed.ids,'black');assert.equal(fichaCompartida.has('anunciante_id'),false);
 assert.match(html,/selectClasificacion\.addEventListener\('change',aplicarFiltrosGuia_\)/);
});

test('guía: logo de ficha y destacado reutiliza la conversión GLD_MEDIA',()=>{
 const html=fs.readFileSync('plataforma/anunciantes.html','utf8');
 const source=html.match(/function gldCardImageAttrs\(url,kind\)\{[\s\S]*?\n    \}/)[0];
 const calls=[],original='https://lh3.googleusercontent.com/d/example';
 const GLD_MEDIA={imageUrl:u=>{calls.push(['imageUrl',u]);return original;},previewUrl:(u,kind)=>{calls.push(['previewUrl',u,kind]);return u;},imageAttr:u=>u};
 const window={GLD_MEDIA,GLD_CARD_IMAGES:{attributes:(u,original)=>{calls.push(['attributes',u,original]);return u;}}};
 const attrs=vm.runInNewContext(source+'\ngldCardImageAttrs',{window,GLD_MEDIA});
 const input='https://drive.google.com/file/d/example/view';
 assert.equal(attrs(input,'logo'),original);
 assert.deepEqual(calls,[['imageUrl',input],['previewUrl',original,'logo'],['attributes',original,original]]);
 assert.equal((html.match(/gldCardImageAttrs\(item\.logo,'logo'\)/g)||[]).length,2);
});

test('buscador: regresión parcial sobre campos preparados, normalización y prestaciones',()=>{
 const html=fs.readFileSync('plataforma/anunciantes.html','utf8');
 const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)+1));
 const catalogosGlobales={segmentos:[],segmentosPublicos:[],categorias:[{categoria_id:'CAT002',nombre:'Alimentos y Bebidas'}],actividades:[],acciones:[],nodos:[],prestaciones:[{prestacion_id:'rampa',activo:true}]};
 const src=slice('function textoTags(','// Una ficha abierta desde la navegación actual');
 const {plan,match}=vm.runInNewContext(src+'\n({plan:gldPlanBusqueda_,match:gldCoincideBusqueda_})',{
  catalogosGlobales,metaPorIdGlobal:{},canonicalSegmentoIds:x=>[],canonicalCategoriaIds:x=>x.categoria_ids||[],
  sedeActIds:x=>(x.relaciones?.actividades||[]).map(a=>a.actividad_id),sedeAccIds:x=>[],
  permisoNivel_:n=>n===5
 });
 const sede={nombre_sede:'Centro',relaciones:{actividades:[],acciones:[],nodos:[]}};
 const items=[{nombre:'CARNES GUERRA',actividad:'Carnicería',categoria_ids:['CAT002'],nivel:3,sedes:[sede]},{nombre:'CARNICERÍA LA SEXTA',actividad:'Carnicería',nivel:3,sedes:[sede]},{nombre:'NORCAR',actividad:'Automotores',nivel:3,sedes:[sede]},{nombre:'Panadería Norte',nivel:5,sedes:[sede]}];
 const results=(q,rows=[])=>items.filter(x=>match(x,x.sedes[0],plan(q,rows))).map(x=>x.nombre).join('|');
 assert.equal(results('CAR'),'CARNES GUERRA|CARNICERÍA LA SEXTA|NORCAR');
 assert.equal(results('  CÁRN  '),'CARNES GUERRA|CARNICERÍA LA SEXTA');
 assert.equal(results('carneS gue'),'CARNES GUERRA');
 assert.equal(results('carnicería'),'CARNES GUERRA|CARNICERÍA LA SEXTA');
 assert.equal(results('alimen'),'CARNES GUERRA');
 assert.equal(results('carne norte'),'');
 assert.equal(results('PAN'),'Panadería Norte');
 assert.equal(results('car'),results('CAR'));
 const rows=[{nombre:'carnicería',sinonimos:'carnicerías',tipo:'servicio'},{nombre:'rampa de acceso',sinonimos:'silla de ruedas',tipo:'prestacion',referencia_id:'rampa'},{nombre:'facturas',relacionados:'panadería',tipo:'producto'}];
 assert.equal(results('carnicerías',rows),'CARNES GUERRA|CARNICERÍA LA SEXTA');
 const query='Hola, disculpame la molestia, quisiera encontrar una carnicería en Dolores';
 const expected='CARNES GUERRA|CARNICERÍA LA SEXTA';
 const territorialResults=q=>items.filter(x=>match(x,{...x.sedes[0],ciudad:'Dolores'},plan(q,rows))).map(x=>x.nombre).join('|');
 assert.equal(territorialResults(query),expected);
 assert.equal(territorialResults('carnicería en Dolores'),expected);
 assert.equal(territorialResults('carnicería en Castelli'),'');
 assert.equal(match(items[0],{...sede,ciudad:'Castelli'},plan(query,rows)),false);
 assert.equal(results('facturas',rows),'');
 const a={nombre:'Taller',nivel:5,tags:['Reparación','Mecánica'],palabras_clave:['Electricidad','Automotriz'],sedes:[sede]};
 const b={...sede,servicios_iconos:'rampa',relaciones:{actividades:[{actividad_id:'A',nombre:'Turismo'}]}};
 const c={...sede,relaciones:{actividades:[{actividad_id:'B',nombre:'Deporte'}]}};
 assert.equal(match(a,b,plan('mecá electri',rows)),true);
 assert.equal(match(a,b,plan('silla de ruedas',rows)),true);
 assert.equal(match(a,c,plan('silla de ruedas',rows)),false);
 assert.equal(match({...a,nivel:3},b,plan('silla de ruedas',rows)),false);
 assert.equal(match({...a,actividades_clave:[{nombre:'Turismo'}]},c,plan('turis',rows)),false);
 assert.equal(match(a,b,plan('turis',rows)),true);
 assert.equal(match(a,b,plan('sin resultados',rows)),false);
});

test('buscador: bootstrap usa el catálogo confirmado y no vuelve a consultar',async()=>{
 const html=fs.readFileSync('plataforma/anunciantes.html','utf8'),start=html.indexOf('function iniciarBootstrapCompleto('),end=html.indexOf('function normId(',start);
 const ctx={catalogosGlobales:{},relacionesSedesGlobales:{},metaPorIdGlobal:{},bootstrapCompletoPromise:null,jsonpApi:()=>assert.fail('No debe descargar otro catálogo')};
 const load=vm.runInNewContext(html.slice(start,end)+'\niniciarBootstrapCompleto',ctx);
 const terms=[{nombre:'carnicería',sinonimos:'carnicerías',tipo:'servicio'}];
 const data={success:true,terminos_busqueda:terms,prestaciones:[{prestacion_id:'rampa'}],niveles_anunciante:[{nivel_id:'5'}]};
 const [one,two]=await Promise.all([load(data),load(data)]);assert.equal(one,two);
 assert.equal(ctx.catalogosGlobales.terminosBusqueda,terms);assert.equal(ctx.catalogosGlobales.prestaciones,data.prestaciones);
 assert.equal(ctx.catalogosGlobales.niveles,data.niveles_anunciante);
 assert.match(html,/await iniciarBootstrapCompleto\(dataResponse\?\.commercialCatalog\)/);
});
test('catálogo comercial: proyección explícita de términos y lectura por huella sin SQL redundante',async()=>{
 const worker=fs.readFileSync('worker/worker.txt','utf8');
 const section=(a,b)=>{const i=worker.indexOf(a),j=worker.indexOf(b,i+1);assert.ok(i>=0&&j>i);return worker.slice(i,j);};
 const terms=[{termino_id:'a',nombre:'Carne',tipo:'producto',sinonimos:'carnes',relacionados:'Carnicería',interno:'privado'},{termino_id:'b',nombre:'Oculto',activo:false}];
 const base={segmentos:[],categorias:[],actividades_clave:[],acciones:[],nodos:[],niveles_anunciante:[],prestaciones:[]};
 const active3=x=>x.activo!==false;let commerce=base;
 const project=vm.runInNewContext(section('async function publicGuideCatalogsV2(', '/** @param {GLDPublicRoute231} ctx */')+'\npublicGuideCatalogsV2',{getCommerceCatalogs:async()=>commerce,gldPrestacionesCatalogo200:x=>x,active3});
 assert.equal((await project({})).terminos_busqueda.length,0);
 commerce={...base,terminos_busqueda:terms};const body=await project({});
 assert.equal(body.terminos_busqueda.length,1);assert.equal(body.terminos_busqueda[0].interno,undefined);assert.equal(body.terminos_busqueda[0].sinonimos,'carnes');
 let reads=0;const revision='a'.repeat(64),cutoff=1000;
 const complete={...body,cobertura_publicidad_destinos:[],precios:{},precios_detalle:{},funcionalidades_parametros:{}};
 let row=complete;
 const read=vm.runInNewContext(section('function validCommercialCatalog232(', '/** @param {GLDRequestEnvironment231} env @param')+'\n({'+section('confirmedCommercialForCity241(checkpoint,known){',' /**\n  * Los cuerpos inmutables')+'}).confirmedCommercialForCity241');
 const checkpoint={cutoff,gh_summary:{cutoff,catalogRevision:revision}}, actor={query(){reads++;return [{body:JSON.stringify(row)}]}};
 assert.equal(read.call(actor,checkpoint,revision).revision,revision);assert.equal(reads,0);
 assert.equal(read.call(actor,checkpoint,'').data.terminos_busqueda.length,1);assert.equal(reads,1);
 row={...complete};delete row.terminos_busqueda;assert.equal(read.call(actor,checkpoint,''),null);assert.equal(reads,2);
 assert.equal(read.call(actor,{...checkpoint,cutoff:cutoff+1},''),null);assert.equal(reads,2);
});

test('catálogo comercial: preparación reutiliza fuentes existentes y no confunde ausencia con vacío',async()=>{
 const worker=fs.readFileSync('worker/worker.txt','utf8');
 const start=worker.indexOf('async function projectCommercialCatalog232('),end=worker.indexOf('/** @param {GLDRequestEnvironment231} env */',start);
 const terms=[{termino_id:'a',nombre:'Carne',activo:true}],base={segmentos:[],categorias:[],actividades_clave:[],acciones:[],nodos:[],niveles_anunciante:[],prestaciones:[]};
 let commerce={...base},admin={terminos_busqueda:terms},reads=0;
 const data=()=>({commerce,prices:{precios:{}},settings:{reglas:{}},'admin:catalogs:v2':admin});
 const ctx={KEYS:{commerce:'commerce'},GLD_PRECIOS_CLAVE162:'prices',GLD_FUNC_KEY166:'settings',URL,Request,createCache:()=>({get:async key=>{reads++;return data()[key]}}),validCommercialCatalog232:()=>true,routePublicV5:async({cache})=>({ok:true,json:async()=>({success:true,terminos_busqueda:(await cache.get('commerce')).terminos_busqueda})})};
 const prepare=vm.runInNewContext(worker.slice(start,end)+'\nprojectCommercialCatalog232',ctx);
 assert.equal((await prepare({})).terminos_busqueda,terms);assert.equal(reads,4);
 commerce={...base,terminos_busqueda:[]};assert.equal((await prepare({})).terminos_busqueda.length,0);assert.equal(reads,8);
 commerce=base;admin={};await assert.rejects(prepare({}),/Falta el catálogo de términos/);assert.equal(reads,12);
});

test('catálogo comercial: productor completo, recuperación del corte sin nuevas reglas y reutilización',async()=>{
 const worker=fs.readFileSync('worker/worker.txt','utf8');
 const part=(a,b)=>worker.slice(worker.indexOf(a),worker.indexOf(b,worker.indexOf(a)+1));
 const src=noticeBaseSource276(worker)+worker.match(/^var text79 =.*$/m)[0]+'\n'+part('function active3(', 'async function listAdminCatalogV2')+part('function catalogRevisionMetadata267(', '/** @param {GLDRecord228} row */\nfunction mandatoryAssistanceDog234')+part('function searchTermsProjection245(', 'async function seedSearchTerms234(')+part('async function projectCommercialCatalog232(', '/** @param {GLDRequestEnvironment231} env */')+part('async function prepareCommercialCatalog232(', '/** @param {GLDHostingEnv231} env @param {number} cutoff */');
 const cutoff=Date.parse('2026-12-11T04:00:00.000Z'),limit='2026-12-11T04:00:00.000000000Z';
 const terms=[{id:'a',termino_id:'a',nombre:'Carne',activo:true},{id:'b',termino_id:'b',nombre:'Retirado',activo:false}];
 const base={segmentos:[],categorias:[],actividades_clave:[],acciones:[],nodos:[],niveles_anunciante:[],prestaciones:[],otro:'conservar'};
 const fresh=()=>new Map([['commerce',{...base}],['prices',{precios:{}}],['settings',{reglas:{}}],['admin:catalogs:v2',{version:2,otra:'conservar'}],['fixed',{version:169}]]);
 let packets=fresh(),rows=terms,stamp=limit,readCalls=0,gets=0,puts=0,dels=0,states=0,later=false,change=false;
 const report={operations:{},source_versions119:{}};
 const clone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
 const cache={async get(k){gets++;return clone(packets.get(k))},async put(k,v){puts++;packets.set(k,clone(v))},async del(k){dels++;packets.delete(k)}};
 const db={async listCollection(c){assert.equal(c,'terminos_busqueda');readCalls++;for(const row of rows)if(stamp)report.source_versions119[c+'/'+row.id]=stamp;return clone(rows)}};
 const ctx={KEYS:{commerce:'commerce'},ADMIN_KEY2:'admin:catalogs:v2',GH_FIXED_PACKET_KEY169:'fixed',GLD_PRECIOS_CLAVE162:'prices',GLD_FUNC_KEY166:'settings',URL,Request,Date,createCache:()=>cache,validCommercialCatalog232:()=>true,routePublicV5:async({cache})=>({ok:true,json:async()=>({success:true,terminos_busqueda:(await cache.get('commerce')).terminos_busqueda})}),sameValueV1:(a,b)=>JSON.stringify(a)===JSON.stringify(b),hasCityBookActor:()=>true,cityBookDay:()=>1,cityBookSharedState:async(_env,q)=>q.op==='city-book-checkpoint'?{gh_summary:{catalogRevision:'previous'}}:{later,generation:change?++states:1},commercialCatalogRevision232:async()=> 'new-digest',createDb:()=>db,observeDbV41:x=>x,sourceStamp119:()=>limit};
 const {prepare,project,ready}=vm.runInNewContext(src+'\n({prepare:prepareCommercialCatalog232,project:projectCommercialCatalog232,ready:preparedSearchTerms245})',ctx);
 const env={__gldRequestReport119:report};
 await assert.rejects(project(env),/Falta el catálogo de términos/);assert.equal(readCalls,0);
 await assert.rejects(prepare(env,cutoff,cache),/copia confirmada/);
 assert.deepEqual([readCalls,puts,dels],[0,0,0]);
 const confirm=rows=>{
  Object.assign(packets.get('admin:catalogs:v2'),{terminos_busqueda:rows,terminos_busqueda_preparado:true});
  Object.assign(packets.get('commerce'),{terminos_busqueda:rows.filter(r=>r.activo),terminos_busqueda_preparado:true});
 };
 confirm(terms);
 const result=await prepare(env,cutoff,cache);
 assert.equal(result.data.terminos_busqueda.length,1);assert.equal(result.data.terminos_busqueda[0].id,'a');
 assert.equal(packets.get('commerce').otro,'conservar');assert.equal(packets.get('admin:catalogs:v2').otra,'conservar');
 assert.equal(packets.get('admin:catalogs:v2').terminos_busqueda.length,2);assert.ok(ready(packets.get('admin:catalogs:v2'),packets.get('commerce')));
 const before={gets,puts,dels,readCalls};await prepare(env,cutoff,cache);
 assert.equal(gets-before.gets,4);assert.equal(puts,before.puts);assert.equal(dels,before.dels);assert.equal(readCalls,before.readCalls);
 later=true;await assert.rejects(prepare(env,cutoff,cache),/después del cierre/);
 later=false;change=true;await assert.rejects(prepare(env,cutoff,cache),/durante la preparación/);
 change=false;confirm([]);const empty=await prepare(env,cutoff,cache);assert.equal(empty.data.terminos_busqueda.length,0);
 assert.deepEqual([readCalls,puts,dels],[0,0,0]);
 assert.doesNotMatch(worker.slice(worker.indexOf('async function runCut223('),worker.indexOf('async function runCut223(')+6000),/prepareCommercialCatalog232/);
});

test('catálogo comercial: Guía protegida utiliza el mismo validador sin otra solicitud',async()=>{
 const html=fs.readFileSync('plataforma/anunciantes.html','utf8'),start=html.indexOf('async function jsonpApi('),end=html.indexOf('async function gldFetchJson(',start);
 const catalog={success:true,terminos_busqueda:[]};let requests=0,received=0;
 const reader={commercialKnown:async()=> 'a'.repeat(64),commercialFrom:async payload=>{received++;assert.equal(payload.success,true);return catalog}};
 const load=vm.runInNewContext(html.slice(start,end)+'\njsonpApi',{gldPaquetePublico:async()=>null,window:{GLD_PAQUETE_CIUDAD:reader},URL,AbortController,setTimeout,clearTimeout,GLD_WORKER_ORIGIN:'https://example.invalid',fetch:async url=>{requests++;const u=new URL(url);assert.equal(u.pathname,'/guide');assert.equal(u.searchParams.get('catalog_known'),'a'.repeat(64));return {ok:true,json:async()=>({success:true,results:[]})}}});
 const response=await load({action:'guia',ciudad_id:'DOL'});assert.equal(response.commercialCatalog,catalog);assert.equal(requests,1);assert.equal(received,1);
});

test('catálogos: corte, seed y edición serializan las dos copias con escritores ajenos',async()=>{
 const worker=fs.readFileSync('worker/worker.txt','utf8');
 const part=(a,b)=>{const i=worker.indexOf(a),j=worker.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return worker.slice(i,j)};
 const src=part('const commercialWriter276=', 'function commercialJournal276(')+noticeBaseSource276(worker)+part('const CITY_BOOK_EPOCH153=', 'function cityBookHistory(')+worker.match(/^var text79 =.*$/m)[0]+'\n'+part('function active3(', 'async function listAdminCatalogV2')+part('function catalogRevisionMetadata267(', '/** @param {GLDRecord228} row */\nfunction mandatoryAssistanceDog234')+part('function termKey234(', '// PRECIOS UNIFICADOS:')+part('async function projectCommercialCatalog232(', '/** @param {GLDRequestEnvironment231} env */')+part('async function prepareCommercialCatalog232(', '/** @param {GLDHostingEnv231} env @param {number} cutoff */')+'\nclass Actor {\n'+part(' async fetch(request){\n  const internalHost=', ' async process127(')+'\nasync process127(request){return this.catalogAction245(await request.json())}\n}\n({Actor,seed:seedSearchTerms234,save:saveAdminCatalogV2,prepare:prepareCommercialCatalog232})';
 const clone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
 const cutoff=Date.parse('2026-12-11T04:00:00Z'),stamp='2026-12-11T04:00:00.000000000Z';
 const row={id:'a',termino_id:'a',nombre:'Carne',tipo:'producto',activo:true};
 const base={segmentos:[],categorias:[],actividades_clave:[],acciones:[],nodos:[],niveles_anunciante:[],prestaciones:[],otro:'anterior'};
 const packets=new Map([['commerce',{...base}],['admin:catalogs:v2',{version:2,otra:'anterior',categorias:[]}],['prices',{precios:{}}],['settings',{reglas:{}}]]);
 const docs=new Map([['a',row]]),counts={get:0,put:0,del:0,list:0,write:0};let release,entered,report,fail=false;
 const paused=new Promise(r=>entered=r),resume=new Promise(r=>release=r);let pause=true;
 const db={async listCollection(c){assert.equal(c,'terminos_busqueda');counts.list++;if(pause){pause=false;entered();await resume;}for(const x of docs.values())report.source_versions119[c+'/'+x.id]=stamp;return [...docs.values()].map(clone)},
 async patch(c,id,patch,options){counts.write++;if(fail)throw Error('interrumpido');if(c==='categorias')assert.equal(options?.mustNotExist,true);if(c==='terminos_busqueda'){if(options)assert.equal(options.updateTime??(options.mustNotExist?'new':''),docs.has(id)?stamp:'new');const x={...docs.get(id),...patch,id};docs.set(id,x);report.source_versions119[c+'/'+id]=stamp;return clone(x);}report.source_versions119[c+'/'+id]=stamp;return {...patch,id};},
 async commitPatches(entries){return Promise.all(entries.map(e=>this.patch(e.collection,e.id,e.patch)));}};
 const raw={async get(k){counts.get++;if(pause){pause=false;entered();await resume;}return clone(packets.get(k))},async put(k,v){counts.put++;packets.set(k,clone(v));},async del(k){counts.del++;packets.delete(k);}};
 let actor;
 const createCache=(_env,local=false)=>({...raw,catalogAction245:local?null:async(action,input)=>{const r=await actor.fetch(new Request('https://public-cache.internal/',{method:'POST',body:JSON.stringify({action,input,mark:action!=='prepare-cut'})}));const result=await r.json();if(!result.ok)throw Error(result.error);return result.value;}});
 const ctx={KEYS:{commerce:'commerce'},ADMIN_KEY2:'admin:catalogs:v2',GH_FIXED_PACKET_KEY169:'fixed',GH_FIXED_CATALOGS169:['categorias','terminos_busqueda'],GLD_PRECIOS_CLAVE162:'prices',GLD_FUNC_KEY166:'settings',URL,Request,Response,Date,createCache,validCommercialCatalog232:()=>true,routePublicV5:async({cache})=>({ok:true,json:async()=>({success:true,terminos_busqueda:(await cache.get('commerce')).terminos_busqueda})}),sameValueV1:(a,b)=>JSON.stringify(a)===JSON.stringify(b),hasCityBookActor:()=>true,cityBookDay:()=>1,cityBookBoundary:()=>cutoff,commercialCatalogRevision232:async()=> 'digest',createDb:()=>db,observeDbV41:(_db,r)=>{report=r;report.source_versions119={};return db},observeKv117:(env,r)=>({...env,__gldRequestReport119:r,GLD_CACHE_KV:{}}),requestCache121:x=>x,requestDb119:x=>x,sourceStamp119:x=>x||'',sharedKvWrite235:async(_env,_kv,_key,write)=>write(),httpError:(m,status)=>Object.assign(Error(m),{status}),httpFailureStatus228:e=>e.status||503,errorMessage227:e=>e.message,gldPrestacionesCatalogo200:x=>x||[],changedFieldsV1:(a,b)=>Object.fromEntries(Object.entries(b).filter(([k,v])=>k!=='actualizado_en'&&JSON.stringify(a?.[k])!==JSON.stringify(v))),defs:{terminos_busqueda:{idField:'termino_id',collection:'terminos_busqueda'},categorias:{idField:'categoria_id',collection:'categorias',moduleKey:'commerce',moduleField:'categorias'}},upsert4:(rows,key,value)=>[...rows.filter(x=>x[key]!==value[key]),value]};
 const f=vm.runInNewContext(src,ctx);actor=new f.Actor();actor.env={};actor.metrics={};actor.syncFixed267=()=>{};actor.cityBookShared=q=>q.op==='city-book-checkpoint'?{gh_summary:{catalogRevision:'previous'}}:{later:false,generation:1};
 let alarm=null,scheduled=0;
 actor.state={storage:{getAlarm:async()=>alarm,setAlarm:async at=>{scheduled++;alarm=at;}}};
 const cache=createCache({});
 Object.assign(packets.get('commerce'),{terminos_busqueda:[row],terminos_busqueda_preparado:true});
 Object.assign(packets.get('admin:catalogs:v2'),{terminos_busqueda:[row],terminos_busqueda_preparado:true,catalog_source_versions267:{'terminos_busqueda/a':stamp}});
 const cut=f.prepare({},cutoff,cache);await paused;
 const other=f.save({db,cache,tipo:'categorias',item:{categoria_id:'c',nombre:'Nueva categoría',activo:true}});
 release();await cut;await other;
 assert.equal(packets.get('admin:catalogs:v2').categorias[0].nombre,'Nueva categoría');assert.equal(packets.get('commerce').categorias[0].nombre,'Nueva categoría');
 assert.equal(packets.get('admin:catalogs:v2').terminos_busqueda[0].nombre,'Carne');assert.equal(packets.get('commerce').terminos_busqueda[0].nombre,'Carne');
 const item={termino_id:'seed_b',nombre:'Pan',tipo:'producto',sinonimos:'',relacionados:'',referencia_id:''};
 await Promise.all([f.seed({db,cache,items:[item]}),f.save({db,cache,tipo:'terminos_busqueda',item:{...row,nombre:'Carnes'}})]);
 assert.equal(scheduled,1,'Los guardados concurrentes reutilizan la alarma pendiente');
 assert.equal(packets.get('admin:catalogs:v2').terminos_busqueda.length,2);assert.equal(packets.get('commerce').terminos_busqueda.find(x=>x.id==='a').nombre,'Carnes');
 assert.equal(packets.get('admin:catalogs:v2').categorias[0].nombre,'Nueva categoría');assert.equal(packets.get('commerce').categorias[0].nombre,'Nueva categoría');
 // El guardado ordinario no reconstruye una copia ausente ni escribe al no cambiar.
 const unchanged={...counts};
 const saved=packets.get('admin:catalogs:v2').terminos_busqueda.find(x=>x.id==='a');
 const noop=await f.save({db,cache,tipo:'terminos_busqueda',item:saved});
 assert.equal(noop.updated,false);
 for(const key of ['list','write','put','del'])assert.equal(counts[key],unchanged[key],key);
 const confirmed=packets.get('admin:catalogs:v2');
 packets.set('admin:catalogs:v2',{...confirmed,terminos_busqueda_preparado:false});
 const missing={...counts};
 await assert.rejects(f.save({db,cache,tipo:'terminos_busqueda',item:{...saved,nombre:'No confirmado'}}),/copia de términos no está confirmada/);
 for(const key of ['list','write','put','del'])assert.equal(counts[key],missing[key],key);
 packets.set('admin:catalogs:v2',confirmed);
 const {categorias:ignored,...incomplete}=confirmed;
 packets.set('admin:catalogs:v2',incomplete);
 const absent={...counts};
 await assert.rejects(f.save({db,cache,tipo:'categorias',item:{categoria_id:'c',nombre:'No confirmado'}}),/copia privada del catálogo no está preparada/);
 for(const key of ['list','write','put','del'])assert.equal(counts[key],absent[key],key);
 packets.set('admin:catalogs:v2',confirmed);
 fail=true;await assert.rejects(f.save({db,cache,tipo:'terminos_busqueda',item:{...row,nombre:'Fallido'}}),/interrumpido/);fail=false;
 assert.equal(packets.get('admin:catalogs:v2').terminos_busqueda_preparado,true);assert.equal(docs.get('a').nombre,'Carnes');
 await f.prepare({},cutoff,cache);
 assert.equal(packets.get('admin:catalogs:v2').terminos_busqueda_preparado,true);assert.equal(packets.get('admin:catalogs:v2').terminos_busqueda.find(x=>x.id==='a').nombre,'Carnes');
 assert.equal(packets.get('commerce').categorias[0].nombre,'Nueva categoría');assert.equal(counts.list,0);
 const before={...counts};await f.prepare({},cutoff,cache);
 assert.equal(counts.get-before.get,4);assert.equal(counts.list,before.list);assert.equal(counts.put,before.put);assert.equal(counts.del,before.del);
 assert.match(worker,/if\(body\.op==='city-book-catalog-action245'\)return await this\.catalogAction245\(body\)/);
});

// Los tags se conservan para coincidencias, nunca para contenido visible de las fichas.
test('guía: los tags internos no se muestran en tarjetas ni fichas públicas',()=>{
 const source=fs.readFileSync('plataforma/anunciantes.html','utf8');
 assert.doesNotMatch(source,/class=["']tags-ficha["']/);
 assert.doesNotMatch(source,/permisoNivel_\([^\n]*['"]tags_habilitados['"]/);
 assert.match(source,/textoTags\(item\.tags\)/);
});

test('preparación #167: exige copia privada, conserva IDs y bloquea duplicados o retiradas',()=>{
 const {prepare,known,groups}=require('../scripts/preparar-prestaciones-167.cjs');
 const rows=known.map(prestacion_id=>({prestacion_id,nombre:prestacion_id,activo:true}));
 const snapshot={success:true,source:'private-current',catalogos:{prestaciones:rows}};
 assert.throws(()=>prepare({...snapshot,source:'public'}),/copia privada/);
 const plan=prepare(snapshot);assert.equal(plan.ready,true);
 assert.equal(plan.items.length,Object.values(groups).flat().length);
 assert.equal(new Set(plan.items.map(x=>x.prestacion_id)).size,plan.items.length);
 assert.ok(plan.items.every(x=>x.esperado===null&&!known.includes(x.prestacion_id)));
 rows.push({prestacion_id:'qr_existente',nombre:'Pago con QR',activo:true});
 const reused=prepare(snapshot);assert.equal(reused.ready,true);
 assert.ok(reused.reused.some(x=>x.id==='qr_existente'));
 assert.ok(!reused.items.some(x=>x.prestacion_id==='pago_qr'));
 rows[rows.length-1].eliminado=true;assert.equal(prepare(snapshot).ready,false);
 rows[rows.length-1].eliminado=false;rows.push({prestacion_id:'qr_otro',nombre:'Pago QR',activo:true});
 assert.equal(prepare(snapshot).items.length,0);
});
