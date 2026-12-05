// Paso 4: contrapruebas aisladas sin Cloudflare, Firebase ni escritura real.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const login=fs.readFileSync(path.join(__dirname,'../plataforma/login.html'),'utf8');
const worker=fs.readFileSync(path.join(__dirname,'../worker/worker206.txt'),'utf8');

test('P4-0002: respuesta incierta de baja de sede recarga por puente del mismo ámbito',async()=>{
  assert.match(login,/window\.gldLoadCommerceProfileForTags147\s*=\s*loadCommerceUI/);
  assert.match(login,/reload:\(\)=>window\.gldLoadCommerceProfileForTags147\(\)/);
  const sedeDelete=login.slice(login.indexOf('async function deleteSedeCard('),login.indexOf("document.addEventListener('click', function(e)",login.indexOf('async function deleteSedeCard(')));
  assert.doesNotMatch(sedeDelete,/reload:\(\)=>loadCommerceUI\(\)/);
  const expression=login.match(/reload:(\(\)=>window\.gldLoadCommerceProfileForTags147\(\))/)?.[1];
  assert(expression,'Falta callback verificable');
  let calls=0;
  const cb=Function('window','return '+expression)({gldLoadCommerceProfileForTags147:async()=>{calls++;return true;}});
  assert.equal(await cb(),true);
  assert.equal(calls,1);
});

test('P4-0009: no se reescribe KV público si Promociones no cambia; sí ante cambios',async()=>{
  const start=worker.indexOf('async function syncPromo(');
  const end=worker.indexOf('async function getPromosCity(',start);
  assert(start>=0&&end>start);
  const src=worker.slice(start,end);
  assert.match(src,/GLD_BUSINESS143\.equal\(packet2\.promos\|\|\[\],sorted\)/);
  let writes=0,adminUpdates=0,reads=0;
  const packet={version:1,ciudad_id:'DOLORES',promos:[{promo_id:'P-1',ciudad_id:'DOLORES',promo:'Oferta'}]};
  const cache={get:async()=>{reads++;return packet;},put:async()=>{writes++;}};
  const injected=`
    const text5=v=>String(v??'').trim();
    const promoCityKey=id=>'promos:city:v1:'+id;
    const visible=p=>p.estado!=='PAUSADA';
    const publicPromo=p=>({promo_id:p.promo_id,ciudad_id:p.ciudad_id,promo:p.promo});
    const sort=rows=>[...rows].sort((a,b)=>a.promo.localeCompare(b.promo));
    const GLD_BUSINESS143={equal:(a,b)=>JSON.stringify(a)===JSON.stringify(b)};
    const syncAdminPromoV91=async()=>{adminUpdates();};
  `;
  const sync=Function('adminUpdates',injected+src+';return syncPromo')(()=>{adminUpdates++;});
  // Función auxiliar inyectada: en este ensayo no afecta el contador de escrituras públicas.
  await sync({cache,current:{promo_id:'P-1',ciudad_id:'DOLORES',promo:'Oferta'},next:{promo_id:'P-1',ciudad_id:'DOLORES',promo:'Oferta'}});
  assert.equal(writes,0,'El paquete idéntico no debe escribirse');
  await sync({cache,current:{promo_id:'P-1',ciudad_id:'DOLORES',promo:'Oferta'},next:{promo_id:'P-1',ciudad_id:'DOLORES',promo:'Otra oferta'}});
  assert.equal(writes,1,'Una modificación visible debe escribir el paquete');
  assert.equal(reads,2,'Se mantiene una lectura por sincronización');
});

test('P4-0010: ficha de Guía apunta al módulo real de Actividades publicado por Hosting',()=>{
  const guide=fs.readFileSync(path.join(__dirname,'../plataforma/anunciantes.html'),'utf8');
  const hosting=JSON.parse(fs.readFileSync(path.join(__dirname,'../firebase.json'),'utf8'));
  assert.match(guide,/const ACTIVIDADES_PAGE_URL = '\/plataforma\/actividades\.html';/);
  assert.match(guide,/const EVENTS_PAGE_URL = '\/plataforma\/eventos\.html';/);
  assert.match(guide,/const PROMOS_PAGE_URL = '\/plataforma\/promos\.html';/);
  assert(fs.existsSync(path.join(__dirname,'../plataforma/eventos.html')));
  assert(fs.existsSync(path.join(__dirname,'../plataforma/promos.html')));
  assert(!hosting.hosting.rewrites.some(x=>['/eventos/','/promos/'].includes(x.source)));
  assert.match(guide,/renderActividadesActivasButton\(item\)/);
  const util=fs.readFileSync(path.join(__dirname,'../plataforma/anunciantes-utilidades.js'),'utf8');
  const root={};
  new Function('globalThis','URL',util)(root,URL);
  const {filtroActividades,actividadCoincide}=root.GLD_ANUNCIANTES_UI;
  const filtro=filtroActividades(new URLSearchParams('anunciante_id=A&anunciante_id=B'));
  assert(actividadCoincide({anunciante_id:'A'},filtro));
  assert(actividadCoincide({anunciante_id:'B'},filtro));
  assert(!actividadCoincide({anunciante_id:'C'},filtro));
  assert(actividadCoincide({anunciante_id:'C'},filtroActividades(new URLSearchParams('ciudad_id=DOLORES'))));
  assert(fs.existsSync(path.join(__dirname,'../plataforma/actividades.html')));
  assert.equal(hosting.hosting.public,'hosting-public');
  assert(!hosting.hosting.rewrites.some(x=>x.source==='/actividades/'),'No existe rewrite para el enlace antiguo');
});


test('P4-0011/P4-0014: el filtro de Promos usa el contexto explícito y excluye homónimos',()=>{
  const src=fs.readFileSync(path.join(__dirname,'../plataforma/promos.html'),'utf8');
  const worker=fs.readFileSync(path.join(__dirname,'../worker/worker206.txt'),'utf8');
  const start=src.indexOf('function normalizeFilterText(');
  const end=src.indexOf('function showPromoFilterNotice(',start);
  assert(start>0&&end>start,'Falta filtro actual de Promos');
  assert.match(worker.slice(worker.indexOf('function publicPromo('),worker.indexOf('function sort(rows)')),/anunciante_id:\s*text5\(p\.anunciante_id/);
  const read=new Function('pageParams',src.slice(start,end)+';return {readIncomingPromoFilter,promoMatchesIncomingFilter}');
  const item={promo_id:'P_1',anunciante_id:'ANU_ACP',sede_id:'SEDE_A',anunciante:'Comercio',promo:'Oferta 1'};
  const matches=(row,query)=>{
    const {readIncomingPromoFilter,promoMatchesIncomingFilter}=read(new URLSearchParams(query));
    return promoMatchesIncomingFilter(row,readIncomingPromoFilter());
  };
  assert(matches(item,'id_comercio=ANU_OTRO&id_comercio=ANU_ACP&sede_id=SEDE_A&sede_id=SEDE_B'));
  assert(!matches(item,'id_comercio=ANU_OTRO&anunciante=Comercio&sede_id=SEDE_A'));
  assert(!matches(item,'id_comercio=ANU_ACP&sede_id=SEDE_B&anunciante=Comercio'));
  assert(matches(item,'id_comercio=ANU_ACP'));
  assert(matches(item,'sede_id=SEDE_A'));
  assert(matches({anunciante:'Comércio'},'id_comercio=ANU_ACP&anunciante=Comercio'));
  assert(matches(item,'anunciante=Comercio'));
  assert(matches(item,'ciudad_id=DOLORES'));
});

test('P4-0013: inline Favoritos preserva apóstrofos sin romper callback AUD',()=>{
  const src=fs.readFileSync(path.join(__dirname,'../plataforma/anunciantes.html'),'utf8');
  const marker='gldToggleFavoritoAnunciante(this,this.dataset.anuncianteId,';
  const pos=src.indexOf(marker);
  assert(pos>0&&src.indexOf(marker,pos+1)<0,'El onclick debe tener una sola entrada AUD');
  const region=src.slice(pos,pos+400);
  assert.match(region,/safeNombre\.replace\(\/\\\\\/g,"\\\\\\\\"\)/,'Debe escapar backslashes');
  assert.match(region,/\.replace\(\/'\/g,"\\\\x27"\)/,'Debe escapar apóstrofos para literal JS');
  const escaped=name=>name.replace(/\\/g,"\\\\").replace(/'/g,"\\x27").replace(/\r/g,"\\r").replace(/\n/g,"\\n");
  for(const original of ["O'Connor","Barra \\\\ y O'Brien","Otra\nlínea","Sin apóstrofos"]){
    const call="gldToggleFavoritoAnunciante(this,this.dataset.anuncianteId,'"+escaped(original)+"')";
    let passed;
    const invoke=new Function('gldToggleFavoritoAnunciante','return function(){'+call+'}')((btn,id,name)=>{passed=name});
    invoke.call({dataset:{anuncianteId:'A1'}});
    assert.equal(passed,original);
  }
});

test('P4-0013: Carcasa sólo abre Ingresar para un pedido del marco de Guía',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../plataforma/carcasa.html'),'utf8');
 const start=html.indexOf("    if(d.tipo==='gldSolicitarLogin'");
 const end=html.indexOf("    if(d && (d.type==='guialocal:scrollToSelector'",start);
 assert(start>=0&&end>start,'El pedido de ingreso debe tener un receptor');
 const currentFrame={};
 const frame={contentWindow:currentFrame,dataset:{modulo:'guia'}};
 let opens=0;
 const receive=new Function('window','frame','gldShowSubscriberLogin',`
  let gldModuloPendienteLogin='',gldModuloPendienteOpciones={};
  return (e,gldModuloCargando,logged)=>{
   const d=e.data;
   const gldIsSubscriberLogged=()=>logged;
   (()=>{
    ${html.slice(start,end)}
   })();
   return gldModuloPendienteLogin;
  };
 `)({location:{origin:'https://fixture.invalid'}},frame,()=>{opens++;});
 const request={origin:'https://fixture.invalid',source:currentFrame,data:{tipo:'gldSolicitarLogin',origen:'anunciantes'}};
 assert.equal(receive({...request,source:{}}),'');
 assert.equal(receive({...request,origin:'https://otro.invalid'}),'');
 assert.equal(receive(request,true,false),'');
 assert.equal(receive(request,false,true),'');
 frame.dataset.modulo='promos';
 assert.equal(receive(request),'');
 frame.dataset.modulo='guia';
 assert.equal(opens,0);
 assert.equal(receive(request),'guia-favoritos');
 assert.equal(opens,1);
});

test('P4-0012: GET anterior no puede restaurar favorito eliminado luego de POST exitoso',async()=>{
  const src=fs.readFileSync(path.join(__dirname,'../plataforma/anunciantes.html'),'utf8');
  const start=src.indexOf('let gldFavoritosAnunciantes=new Set();');
  const end=src.indexOf("const CITY_CONTEXT_KEY=",start);
  assert(start>0&&end>start);
  let resolveGet;
  const fetchStub=async(url,opts={})=>{
    if(opts.method==='GET')return new Promise(resolve=>{resolveGet=resolve});
    assert.equal(opts.method,'POST');
    assert.equal(JSON.parse(opts.body).action,'quitar_favorito');
    return {ok:true,json:async()=>({success:true})};
  };
  const store=new Map([['gld_favoritos_anunciantes_v2:S1',JSON.stringify({ids:['A1']})]]);
  const localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)};
  const btn={dataset:{anuncianteId:'A1'},classList:{toggle(){}},textContent:'♥',title:'Quitar de favoritos',disabled:false};
  const document={querySelectorAll:()=>[btn],getElementById:()=>null};
  const api=new Function('localStorage','document','fetch','gldGetSubscriberSession','gldGetSubscriberToken','GLD_SUSCRIPTORES_API','ciudadSeleccionada','gldIsSubscriberLogged',src.slice(start,end)+
    ';return {load:gldCargarFavoritosAnunciantes,toggle:gldToggleFavoritoAnunciante,has:id=>gldFavoritosAnunciantes.has(id)}')(
      localStorage,document,fetchStub,()=>({suscriptor_id:'S1'}),()=>('TOKEN'),'https://example.test/suscriptores','DOL',()=>true);
  const pending=api.load();
  await api.toggle(btn,'A1',"O'Connor");
  resolveGet({ok:true,json:async()=>({success:true,favoritos:[{referencia_id:'A1'}]})});
  await pending;
  assert.equal(api.has('A1'),false,'GET obsoleto no debe pisar POST');
  assert.equal(btn.textContent,'♡');
  assert.deepEqual(JSON.parse(store.get('gld_favoritos_anunciantes_v2:S1')).ids,[]);
});

test('P4-0012: sin copia, un GET pendiente o fallido no invierte el favorito',async()=>{
  const src=fs.readFileSync(path.join(__dirname,'../plataforma/anunciantes.html'),'utf8');
  const start=src.indexOf('let gldFavoritosAnunciantes=new Set();');
  const end=src.indexOf('const CITY_CONTEXT_KEY=',start);
  const requests=[];
  let complete;
  let session='S1';
  let failPost=false;
  const fetchStub=async(url,opts)=>{
    requests.push(opts);
    return opts.method==='POST'
      ? {ok:!failPost,json:async()=>({success:!failPost})}
      : new Promise(resolve=>{complete=resolve;});
  };
  const values=new Map();
  const localStorage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
  const btn={dataset:{anuncianteId:'A1'},classList:{toggle(){}},disabled:false};
  const status={textContent:''};
  const doc={querySelectorAll:()=>[btn],getElementById:()=>status};
  const api=new Function('localStorage','document','fetch','gldGetSubscriberSession','gldGetSubscriberToken','GLD_SUSCRIPTORES_API','ciudadSeleccionada','gldIsSubscriberLogged','console',
    src.slice(start,end)+';return {load:gldCargarFavoritosAnunciantes,toggle:gldToggleFavoritoAnunciante}')(
      localStorage,doc,fetchStub,()=>({suscriptor_id:session}),()=>session,'https://fixture.invalid/suscriptores','DOL',()=>true,{warn(){},error(){}});
  const initial=api.load();
  await api.toggle(btn,'A1','Comercio');
  assert.deepEqual(requests.map(r=>r.method),['GET']);
  complete({ok:false,json:async()=>({success:false})});
  await initial;
  assert.match(status.textContent,/reintentar/);
  assert.equal(values.size,0);

  const recovery=api.toggle(btn,'A1','Comercio');
  await api.toggle(btn,'A1','Comercio');
  assert.deepEqual(requests.map(r=>r.method),['GET','GET']);
  complete({ok:true,json:async()=>({success:true,favoritos:[{referencia_id:'A1'}]})});
  await recovery;
  assert.equal(btn.textContent,'♥');
  assert.match(status.textContent,/Volvé a tocar/);
  await api.toggle(btn,'A1','Comercio');
  assert.equal(JSON.parse(requests.at(-1).body).action,'quitar_favorito');
  assert.deepEqual(JSON.parse(values.get('gld_favoritos_anunciantes_v2:S1')).ids,[]);
  assert.equal(btn.textContent,'♡');

  const reload=api.load();
  complete({ok:false,json:async()=>({success:false})});
  await reload;
  assert.equal(btn.textContent,'♡');
  failPost=true;
  await api.toggle(btn,'A1','Comercio');
  assert.equal(JSON.parse(requests.at(-1).body).action,'agregar_favorito');
  assert.deepEqual(JSON.parse(values.get('gld_favoritos_anunciantes_v2:S1')).ids,[]);
  assert.match(status.textContent,/No se pudo confirmar/);
  failPost=false;
  await api.toggle(btn,'A1','Comercio');
  assert.equal(JSON.parse(requests.at(-1).body).action,'agregar_favorito');
  assert.deepEqual(JSON.parse(values.get('gld_favoritos_anunciantes_v2:S1')).ids,['A1']);

  const previousAccount=api.load();
  const completePrevious=complete;
  session='S2';
  const switchAccount=api.toggle(btn,'A1','Comercio');
  assert.equal(requests.at(-1).method,'GET');
  assert.equal(requests.at(-1).headers.Authorization,'Bearer S2');
  complete({ok:true,json:async()=>({success:true})});
  await switchAccount;
  completePrevious({ok:true,json:async()=>({success:true,favoritos:[{referencia_id:'A1'}]})});
  await previousAccount;
  assert(!values.has('gld_favoritos_anunciantes_v2:S2'));
  assert.equal(btn.textContent,'♡');
});

test('P4-0018: Gran Hermano valida el rango de niveles antes de guardar altas y ediciones',async()=>{
 const html=fs.readFileSync(path.join(__dirname,'../plataforma/administracion.html'),'utf8');
 const start=html.indexOf('function ghNuevoCatalogo('),end=html.indexOf('function ghNodoTipoOptions(',start);
 const inputs=new Map();
 let rendered='';
 const document={
  getElementById:()=>({insertAdjacentHTML:(_,value)=>{rendered=value;}}),
  querySelector:selector=>inputs.get(selector)
 };
 const rows=[{nivel_id:'N1',numero:1,nombre:'Nivel inicial',orden:0,activo:true}];
 const cache={niveles_anunciante:rows},calls=[],alerts=[];
 const api=new Function('document','GH_CATALOG_CACHE','api','alert',`
  const GH_CATALOGOS=[{tipo:'niveles_anunciante',box:'niveles',idField:'nivel_id'}],
    CSS={escape:String},GLD_CLASSIFICATION={active:row=>row.activo,levelNumber:row=>row.numero},
    GH_FIXED_PACKET169=null,esc=String,ghCatalogoIdNuevo=()=> 'NUEVO',
    ghRenderCatalogo=()=>{},ghCargaGeneralRender=()=>{},ghRenderResumenNiveles108=()=>{};
  ${html.slice(start,end)}
  return {create:ghNuevoCatalogo,save:ghGuardarCatalogo};
 `)(document,cache,async(_,request)=>{calls.push(request.item);return {success:true};},value=>alerts.push(value));
 api.create('niveles_anunciante');
 assert.match(rendered,/min="1" max="6" step="1" data-cat-numero="NUEVO" value="2"/);
 for(const id of ['N1','NUEVO']){
  inputs.set('[data-cat-nombre="'+id+'"]',{value:id==='N1'?'Nivel inicial':'Nivel seis'});
  inputs.set('[data-cat-orden="'+id+'"]',{value:'0'});
  inputs.set('[data-cat-activo="'+id+'"]',{checked:true});
  for(const value of ['', '0', '7', '2.5']){
   inputs.set('[data-cat-numero="'+id+'"]',{value});
   await api.save('niveles_anunciante',id);
   assert.match(alerts.at(-1),/entero del 1 al 6/);
  }
 }
 assert.deepEqual(calls,[]);
 inputs.set('[data-cat-numero="N1"]',{value:'1'});
 await api.save('niveles_anunciante','N1');
 assert.deepEqual(calls,[],'El guardado idéntico no debe escribir');
 inputs.set('[data-cat-numero="NUEVO"]',{value:'6'});
 await api.save('niveles_anunciante','NUEVO');
 assert.deepEqual(calls,[{nivel_id:'NUEVO',nombre:'Nivel seis',activo:true,numero:6,prioridad:0,orden:0}]);
});

test('P4-0031: diagnóstico privado distingue operaciones de Guía sin añadir solicitudes',async()=>{
 const source=fs.readFileSync(path.join(__dirname,'../plataforma/consumo-v44.js'),'utf8');
 const config=source.slice(source.indexOf('const origin='),source.indexOf('let memory='));
 const capture=source.slice(source.indexOf('window.fetch=async function'),source.indexOf('function mount()'));
 const rows=[],requests=[];
 const originalFetch=async(input,options)=>{
  requests.push({input,options});
  return Response.json({success:true},{headers:{'X-GLD-Action':'commerce'}});
 };
 const window={};
 new Function('window','originalFetch','save','location',`
   ${config}
   const diagnosticReady=Promise.resolve(),authorized=()=>true,measurement=()=>null;
   const deviceId=()=>'',interfaz=()=>'',detailHeader=()=>null,cloudflareMetrics=()=>({}),
     operationsText=()=>'',cacheText=()=>'',numberHeader=()=>null;
   ${capture}
 `)(window,originalFetch,row=>rows.push(row),{href:'https://fixture.invalid/',pathname:'/plataforma/login.html'});
 const origin='https://login.liqkoargentina.workers.dev';
 for(const action of ['save_ficha','delete_sede','set_relaciones_sede']){
  await window.fetch(origin+'/commerce',{method:'POST',body:JSON.stringify({action,id:'NO_REGISTRAR'})});
 }
 await window.fetch(origin+'/commerce?action=permisos_panel&id=NO_REGISTRAR');
 await window.fetch(origin+'/commerce',{method:'OPTIONS'});
 await window.fetch(origin+'/otra-ruta',{method:'POST',body:'{"action":"delete_sede"}'});
 assert.deepEqual(rows.map(row=>row.accion),['save_ficha','delete_sede','set_relaciones_sede','permisos_panel','commerce','commerce']);
 assert.equal(rows[4].metodo,'OPTIONS');
 assert.equal(requests.length,6);
 assert.equal(rows.length,6);
 assert(!JSON.stringify(rows).includes('NO_REGISTRAR'));
});

test('P4-0033: Promocioná sólo prepara contenido guardado tras una carga vigente con cupo',async()=>{
 const source=fs.readFileSync(path.join(__dirname,'../plataforma/publicidad-panel147.js'),'utf8');
 const panel=fs.readFileSync(path.join(__dirname,'../plataforma/login.html'),'utf8');
 const destination=panel.slice(panel.indexOf('function pubUiDestination_('),panel.indexOf('function pubTags107('));
 const elements=new Map();
 class Field{
  constructor(){this.value='';this.options=[];this.style={};this.closet={};this.clicked=0;}
  replaceChildren(...items){this.options=items;this.value='';}
  add(item){this.options.push(item);}
  closest(){return this.closet;}
  getAttribute(){return null;}
  setAttribute(){}
  click(){this.clicked++;}
  scrollIntoView(){}
 }
 const document={getElementById:id=>{
  if(!elements.has(id))elements.set(id,new Field());
  return elements.get(id);
 }};
 const reads=[],alerts=[],messages=[];
 let complete;
 let resets=0;
 const window={
  __lastEvents:[{evento_id:'E1',nombre_evento:'Evento de ensayo'}],
  loadDashboardModule147:key=>{reads.push(key);return new Promise(resolve=>{complete=resolve;});}
 };
 const state={loaded:true,cupo:{activas_max:1,guardadas:0,guardadas_max:2}};
 const api=new Function('document','window','alert','setMsg','publicidadState','actividadesState','Option','onReset',`
  let sesion={id:'A1'},gldSubscriberToken='T1',pubDraftRequestKey='D';
  function pubUiReset_(){onReset();pubDraftRequestKey+='N';document.getElementById('pub-contenido').value='';}
  ${source}
  ${destination}
  return {open:pubDesdeContenido147,switchAccount:()=>{sesion={id:'A2'};gldSubscriberToken='T2';}};
 `)(document,window,message=>alerts.push(message),(_,__,message)=>messages.push(message),state,
  {loaded:true,actividades:[{actividad_id:'AC1',nombre:'Actividad de ensayo'}]},
  class Option{constructor(text,value){Object.assign(this,{text,value});}},()=>{resets++;});
 const tab=document.getElementById('tab-publicidad');
 tab.hidden=true;
 await api.open('EVENTO','E1');
 assert.match(alerts.at(-1),/habilitad/);
 assert.deepEqual(reads,[]);
 tab.hidden=false;
 const failed=api.open('EVENTO','E1');
 complete(false);
 await failed;
 assert.equal(resets,0,'Un error de consulta no debe usar un formulario cargado antes');
 const beforeMissing=reads.length;
 await api.open('EVENTO','DESCARTADO');
 assert.match(alerts.at(-1),/actividad guardados/);
 assert.equal(reads.length,beforeMissing);

 state.cupo.activas_max=0;
 const noContract=api.open('EVENTO','E1');
 complete(true);
 await noContract;
 assert.match(messages.at(-1),/No tenés cupo/);
 assert.equal(resets,0);

 state.cupo.activas_max=1;
 for(const [type,id,title] of [['EVENTO','E1','Evento de ensayo'],['ACTIVIDAD','AC1','Actividad de ensayo']]){
  const before=reads.length;
  const opening=api.open(type,id);
  await api.open(type,id);
  complete(true);
  await opening;
  assert.deepEqual(reads.slice(before),['publicidad']);
  assert.equal(document.getElementById('pub-contenido').value,id);
  assert.equal(document.getElementById('pub-titulo').value,title);
 }
 assert.equal(resets,2);

 const outdated=api.open('EVENTO','E1');
 api.switchAccount();
 complete(true);
 await outdated;
 assert.equal(resets,2);
 assert.equal(document.getElementById('pub-contenido').value,'AC1');
});

test('P4-0037: Actividades publica una vez y evita KV put idéntico; cambios sí actualizan',async()=>{
 const source=fs.readFileSync(path.join(__dirname,'../worker/worker206.txt'),'utf8');
 const begin=source.indexOf('async function syncActivityPreparedV2(');
 const end=source.indexOf('async function getActivitiesCityV2(',begin);
 assert(begin>0&&end>begin);
 const sync=new Function('text16','activityCityKeyV2','sort5','isPublic3','putPreparedRelationsV1','bool8','GLD_BUSINESS143',source.slice(begin,end)+';return syncActivityPreparedV2')(
  v=>String(v??'').trim(),id=>'activities:city:v2:'+id,
  rows=>rows.slice().sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre))),
  a=>a.activo===true,
  async()=>{},v=>v===true, {equal:(a,b)=>JSON.stringify(a)===JSON.stringify(b)}
 );
 const packets=new Map();let puts=0,gets=0;
 const cache={get:async key=>(gets++,packets.get(key)),put:async(key,v)=>(puts++,packets.set(key,v))};
 const base={actividad_id:'ACT-1',ciudad_id:'DOL',nombre:'Taller',activo:true};
 const horarios=[{ciudad_id:'DOL',activo:true,dia:'LUNES'}];
 await sync({cache,next:base,horarios});
 assert.equal(puts,1,'La primera publicación debe generar paquete');
 await sync({cache,current:base,next:base,horarios,previousCities:['DOL']});
 assert.equal(puts,1,'Una segunda publicación igual no debe escribir KV');
 const changed={...base,nombre:'Taller actualizado'};
 await sync({cache,current:base,next:changed,horarios,previousCities:['DOL']});
 assert.equal(puts,2,'Cambio visible debe persistirse');
 assert.equal(packets.get('activities:city:v2:DOL').actividades[0].nombre,'Taller actualizado');
 assert.equal(gets,3,'Una lectura de paquete por intento');
});

test('P4-0009: índice administrativo Promos evita reescribir igual y conserva bajas',async()=>{
 const src=fs.readFileSync(path.join(__dirname,'../worker/worker206.txt'),'utf8');
 const from=src.indexOf('async function syncAdminPromoV91(');
 const to=src.indexOf('/** @param {Record<string, any>} row */',from);
 assert(from>0&&to>from);
 const authority=src.slice(src.indexOf('function publicationAuthority('),src.indexOf('function checkPublicationWrite('));
 const sync=new Function('PROMOS_ADMIN_PREFIX_V91','GLD_BUSINESS143',authority+src.slice(from,to)+';return syncAdminPromoV91')(
  'admin:promos:item:v91:',{equal:(a,b)=>JSON.stringify(a)===JSON.stringify(b)}
 );
 const store=new Map();let puts=0,gets=0;
 const cache={get:async k=>(gets++,store.get(k)),put:async(k,v)=>(puts++,store.set(k,v))};
 const one={promo_id:'P-1',promo:'Oferta',ciudad_id:'DOL'};
 await sync(cache,null,one);
 assert.equal(puts,1,'Alta escribe índice');
 await sync(cache,one,{...one});
 assert.equal(puts,1,'Repetir la misma proyección no reescribe índice');
 await sync(cache,one,{...one,promo:'Oferta nueva'});
 assert.equal(puts,2,'Cambio de oferta sí escribe');
 await sync(cache,one,null);
 assert.equal(puts,3,'Baja escribe tombstone');
 assert.equal(store.get('admin:promos:item:v91:P-1').deleted,true);
 await sync(cache,one,null);
 assert.equal(puts,3,'Baja idéntica no reescribe tombstone');
 assert.equal(gets,5,'Una comprobación por sincronización');
});


test('P4-0035/P4-0011: alta idempotente recuperada completa la proyección KV pendiente',async()=>{
 const src=fs.readFileSync(path.join(__dirname,'../worker/worker206.txt'),'utf8');
 const from=src.indexOf('async function promoCreateV2(');
 const to=src.indexOf('async function promoUpdateV2(',from);
 assert(from>0&&to>from);
 const id='11111111-1111-4111-8111-111111111111';
 const row={promo_id:'PRO-'+id,anunciante_id:'A1',operation_fingerprint143:'same',ciudad_id:'DOL',promo:'Oferta'};
 const actions=[];
 let fail=false;
 const create=new Function('text29','fieldRevisionInternal','httpError','syncPromo',
   src.slice(from,to)+'; return promoCreateV2')(
      v=>String(v??'').trim(),async()=> 'same',(message,status)=>Object.assign(new Error(message),{status}),
      async opts=>{actions.push(opts);if(fail)throw new Error('KV no disponible');}
   );
 const db={get:async(collection,key)=>{assert.equal(collection,'promos');assert.equal(key,row.promo_id);return row;}};
 const body={operation_id:id,payload:{promo:'Oferta'}};
 const recovered=await create({db,cache:{},advertiserId:'A1',body,cupoFromAdmin:()=>1});
 assert.equal(recovered.success,true);
 assert.equal(recovered.operation_recovered,true);
 assert.equal(actions.length,1,'Recuperar alta debe volver a publicar la promoción existente');
 assert.deepEqual(actions[0].next,row);
 fail=true;
 await assert.rejects(create({db,cache:{},advertiserId:'A1',body,cupoFromAdmin:()=>1}),/KV no disponible/,'No confirmar éxito cuando sigue pendiente KV');
 const alien={...row,anunciante_id:'A2'};
 const dbAlien={get:async()=>alien};
 const previous=actions.length;
 await assert.rejects(create({db:dbAlien,cache:{},advertiserId:'A1',body,cupoFromAdmin:()=>1}),/otra promoción/);
 assert.equal(actions.length,previous,'No sincronizar alta idempotente de otro anunciante');
});


test('P4-0020: GH reutiliza carga territorial por sesión pero Actualizar fuerza GET',async()=>{
  const src=fs.readFileSync(path.join(__dirname,'../plataforma/administracion.html'),'utf8');
  const from=src.indexOf('let GH_TERRITORY_PENDING195=null;');
  const to=src.indexOf('function ghDetalleEvento(',from);
  assert(from>0&&to>from);
  let requests=0;
  const fetch=async(_url,_options)=>{requests++;return{ok:true,json:async()=>({success:true,ciudades:[{ciudad_id:'DOL'}]})}};
  const factory=new Function('fetch',`
    let GH_CITIES=[],GH_DAILY_ENTRY195=null,TOKEN='S1';
    const TERRITORY_API_ORIGIN='https://worker.test';
    function ghTerritoryApply195(data){GH_CITIES=data.ciudades||[];}
    ${src.slice(from,to)}
    return {load:ghCargarCiudades,setToken:value=>TOKEN=value};
  `);
  const gh=factory(fetch);
  await Promise.all([gh.load(),gh.load()]);
  assert.equal(requests,1,'Solicitudes concurrentes deben compartir Promise');
  await gh.load();
  assert.equal(requests,1,'Reabrir otra vista en misma sesión no debe leer');
  await gh.load(true);
  assert.equal(requests,2,'Botón Actualizar debe consultar');
  gh.setToken('S2');
  await gh.load();
  assert.equal(requests,3,'Otra sesión no debe reutilizar la copia anterior');
  assert.match(src,/btnCiudadesRefresh'\)\.onclick=async function\(\)\{[^]*?await ghCargarCiudades\(true\)/);
  assert.match(src,/GLD_CATALOGO_TERRITORIAL\.load\(\)/,'El catálogo público de roles conserva permisos y ruta independiente');
});


test('P4-0020: un cambio de sesión no reutiliza ni aplica la lectura territorial anterior', async () => {
  const html=fs.readFileSync(path.join(__dirname,'../plataforma/administracion.html'),'utf8');
  const start=html.indexOf('let GH_TERRITORY_PENDING195=null;');
  const end=html.indexOf('function ghDetalleEvento(',start);
  const reads=[];
  const client=Function('fetch',`
    let TOKEN='primera',GH_DAILY_ENTRY195=null;
    const applied=[],TERRITORY_API_ORIGIN='https://worker.test';
    function ghTerritoryApply195(data){applied.push(data.ciudades[0].ciudad_id);}
    ${html.slice(start,end)}
    return {load:ghCargarCiudades,applied,switchTo:token=>{TOKEN=token;}};
  `)((_url,{headers})=>new Promise(resolve=>reads.push({token:headers.Authorization,resolve})));
  const old=client.load();
  client.switchTo('segunda');
  const fresh=client.load();
  assert.deepEqual(reads.map(read=>read.token),['Bearer primera','Bearer segunda']);

  const response=id=>({ok:true,json:async()=>({success:true,ciudades:[{ciudad_id:id}]})});
  reads[0].resolve(response('anterior'));
  await old;
  const sameSession=client.load();
  assert.equal(reads.length,2);
  reads[1].resolve(response('vigente'));
  await Promise.all([fresh,sameSession]);
  await client.load();
  assert.deepEqual(client.applied,['vigente']);
  assert.equal(reads.length,2);
});


test('P4-0039: compartir usa alternativas y nunca informa éxito con popup bloqueado',async()=>{
  const source=fs.readFileSync(path.join(__dirname,'../plataforma/anunciantes-utilidades.js'),'utf8');
  const gui=fs.readFileSync(path.join(__dirname,'../plataforma/anunciantes.html'),'utf8');
  const root={};
  new Function('globalThis','URL',source)(root,URL);
  const datos={id:"A-O'Brien",nombre:"Comercio O'Brien & Cía",sede_id:"S&A",contexto:{ciudad_id:"DOL (BUE - ARG)"}};
  const expected=root.GLD_ANUNCIANTES_UI.urlFicha(datos.id,datos.contexto,datos.sede_id);
  assert.equal(new URL(expected).searchParams.get('anunciante_id'),datos.id);
  assert.equal(new URL(expected).searchParams.get('sede_id'),datos.sede_id);
  let opened='';
  const blank={
    opener:root,
    document:{
      createElement:()=>({click(){opened=this.href;assert.equal(this.rel,'noreferrer');assert.equal(blank.opener,null);}}),
      body:{appendChild(){}}
    }
  };
  const open=(url)=>{assert.equal(url,'about:blank');return blank;};
  const fallback=await root.GLD_ANUNCIANTES_UI.compartir(datos,{},open);
  assert.equal(fallback,'whatsapp');
  assert.equal(new URL(opened).searchParams.get('text').includes(expected),true);
  assert.equal(await root.GLD_ANUNCIANTES_UI.compartir(datos,{},()=>null),'bloqueado');
  assert.equal(await root.GLD_ANUNCIANTES_UI.compartir(datos,{},()=>{throw new Error('Pop-up denegado')}),'bloqueado');
  let copied='';
  assert.equal(await root.GLD_ANUNCIANTES_UI.compartir(datos,{clipboard:{writeText:async value=>{copied=value}}},()=>{throw Error('No abrir')}),'copiado');
  assert(copied.includes(expected));
  let shared=0;
  assert.equal(await root.GLD_ANUNCIANTES_UI.compartir(datos,{share:async()=>{shared++}},()=>null),'compartido');
  assert.equal(shared,1);
  assert.match(gui,/resultado==='bloqueado'/);
  assert.match(gui,/window\.prompt\('No se pudo abrir la opción para compartir/);
  assert.match(gui,/GLD_ANUNCIANTES_UI\.urlFicha\(btn\.dataset\.anuncianteId/);
});


test('P4-0011/P4-0009: reconstruir Promos vacía ciudad con sólo pausadas y omite PUT idéntico',async()=>{
 const from=worker.indexOf('async function rebuildPromosAll({ db, cache }) {'),to=worker.indexOf('\nvar text6 =',from);
 assert(from>0&&to>from);
 const rebuild=new Function('text5','visible','publicPromo','promoCityKey','sort','GLD_BUSINESS143',
  worker.slice(from,to)+';return rebuildPromosAll;')(
   v=>String(v??'').trim(),
   p=>p.pausado!==true&&p.estado_moderacion!=='RECHAZADO',
   p=>({promo_id:p.promo_id,ciudad_id:p.ciudad_id,promo:p.promo}),
   city=>'promos:city:v1:'+city,
   rows=>[...rows].sort((a,b)=>a.promo.localeCompare(b.promo)),
   {equal:(a,b)=>JSON.stringify(a)===JSON.stringify(b)}
  );
 const stale={version:1,ciudad_id:'DOL',updated_at:'anterior',promos:[{promo_id:'P-A',ciudad_id:'DOL',promo:'Ya pausada'}]};
 const ready={version:1,ciudad_id:'OTRA',updated_at:'anterior',promos:[{promo_id:'P-B',ciudad_id:'OTRA',promo:'Vigente'}]};
 const packets=new Map([['promos:city:v1:DOL',stale],['promos:city:v1:OTRA',ready]]);
 const put=[],get=[];
 const cache={
  get:async key=>{get.push(key);return packets.get(key)||null},
  put:async(key,value)=>{put.push([key,value]);packets.set(key,value)}
 };
 const db={listCollection:async name=>{
  assert.equal(name,'promos');
  return[{promo_id:'P-A',ciudad_id:'DOL',promo:'Ya pausada',pausado:true},
         {promo_id:'P-B',ciudad_id:'OTRA',promo:'Vigente',pausado:false}];
 }};
 const result=await rebuild({db,cache});
 assert.equal(result.success,true);
 assert.deepEqual(packets.get('promos:city:v1:DOL').promos,[],'Un paquete obsoleto no puede seguir mostrando una promo pausada');
 assert.deepEqual(put.map(x=>x[0]),['promos:city:v1:DOL'],'La ciudad con paquete idéntico no necesita otra escritura KV');
 await rebuild({db,cache});
 assert.equal(put.length,1,'Segunda reconstrucción idéntica no escribe KV');
 assert.equal(get.length,4,'Dos lecturas KV por reconstrucción son costo observable del algoritmo');
});


test('P4-0020: un refresco administrativo prevalece sobre copia diaria obsoleta incluso si queda vacío',async()=>{
 const html=fs.readFileSync(path.join(__dirname,'../plataforma/administracion.html'),'utf8');
 const start=html.indexOf('let GH_TERRITORY_PENDING195=null;');
 const end=html.indexOf('function ghDetalleEvento(',start);
 assert(start>=0&&end>start);
 let reads=0,returned=[{ciudad_id:'NUEVA'}];
 const fetch=async()=>{reads++;return {ok:true,json:async()=>({success:true,ciudades:returned})};};
 const factory=new Function('fetch',`
   let GH_CITIES=[],GH_DAILY_ENTRY195={territory:{ciudades:[{ciudad_id:'ANTIGUA'}]}},TOKEN='S1';
   const TERRITORY_API_ORIGIN='https://worker.test';
   function ghTerritoryApply195(v){GH_CITIES=v.ciudades||[];}
   ${html.slice(start,end)}
   return {load:ghCargarCiudades,cities:()=>GH_CITIES.map(c=>c.ciudad_id),token:v=>TOKEN=v,daily:v=>GH_DAILY_ENTRY195={territory:v}};
 `);
 const gh=factory(fetch);
 await gh.load();assert.deepEqual(gh.cities(),['ANTIGUA']);assert.equal(reads,0,'Paquete diario evita GET inicial');
 await gh.load(true);assert.deepEqual(gh.cities(),['NUEVA']);assert.equal(reads,1);
 await gh.load();assert.deepEqual(gh.cities(),['NUEVA'],'Copia diaria anterior no debe sobrescribir refresh');
 assert.equal(reads,1);
 returned=[];
 await gh.load(true);assert.deepEqual(gh.cities(),[]);
 await gh.load();assert.deepEqual(gh.cities(),[],'Catálogo vacío fresco no debe reemplazarse por uno antiguo');
 assert.equal(reads,2);
 gh.token('S2');gh.daily({ciudades:[{ciudad_id:'OTRA_SESION'}]});
 await gh.load();assert.deepEqual(gh.cities(),['OTRA_SESION'],'Nueva sesión puede consumir su nuevo paquete diario');
});


test('P3-17 / P4-0029: exportación dinámica Promos GH tiene consumidor real y archivo cargado',()=>{
 const admin=fs.readFileSync(path.join(__dirname,'../plataforma/administracion.html'),'utf8');
 const module=fs.readFileSync(path.join(__dirname,'../plataforma/gh-promos.js'),'utf8');
 const script=admin.match(/<script src="([^"]*gh-promos\.js[^"]*)"/);
 assert(script,'Gran Hermano no carga el módulo Promos');
 assert.match(module,/window\.ghPromosLoadV91\s*=\s*function\s*\(force\s*=\s*false\)/,'No hay exportación del controlador');
 const entry=admin.match(/if\(name==='promos'\)\{[^\n]*window\.ghPromosLoadV91\(\)/);
 assert(entry,'Navegación de GH no invoca la exportación');
 assert.match(admin,/if\(tipo==='PROMO'\)window\.ghPromosLoadV91\?\.\(true\)/,'La resolución de moderación no recarga Promos');
 assert.match(module,/return requestRaw143\(path,body\)/,'La consulta debe seguir el permiso admin');
 assert.match(module,/Authorization:'Bearer '\+TOKEN/);
 // Estas pruebas certifican el enlace estático cruzado, NO sesión ni render funcional live.
});


// Cargar el contrato territorial real, compartido por ambos ensayos aislados.
function ghTerritoryFixture(window, cities){
 const source=fs.readFileSync(path.join(__dirname,'../plataforma/ciudad-etiqueta.js'),'utf8');
 Function('window',source)(window);
 const catalog={ciudades:cities,provincias:[{provincia_id:'BUE',nombre:'Buenos Aires',pais_id:'ARG'}],paises:[{pais_id:'ARG',nombre:'Argentina'}]};
 window.GLD_CIUDAD_ETIQUETA.set(catalog);
 return row=>window.GLD_CIUDAD_ETIQUETA.label(row,catalog);
}

test('Gran Hermano usa un solo botón de actualización por listado y trae los cambios del servidor',async()=>{
 const admin=fs.readFileSync(path.join(__dirname,'../plataforma/administracion.html'),'utf8');
 const script=fs.readFileSync(path.join(__dirname,'../plataforma/gh-listados.js'),'utf8');
 const elements=new Map();
 const requests=[];
 let revision=1;
 const createElement=()=>({
   children:[],style:{},value:'',
   set id(id){elements.set(id,this);},
   setAttribute(){},
   append(...children){this.children.push(...children);},
   replaceChildren(){this.children=[];},
   before(){},
   set textContent(value){this.text=value;this.children=[];},
   get textContent(){return this.text;}
 });
 for(const id of ['activitiesAll102','ghPromosList','ghPublicidadList'])elements.set(id,createElement());
 const window={};
 const document={getElementById:id=>elements.get(id),createElement};
 const api=async(route,params)=>{
   requests.push({route,params});
   return {preparado:true,total:1,results:[{id:'fixture',titulo:params.tipo+' '+revision,estado:'ACTIVA'}]};
 };
 const cities=[{ciudad_id:'DOLORES',nombre:'Dolores',provincia_id:'BUE'}];
 const label=ghTerritoryFixture(window,cities);
 const openView=Function('window','document','GH_ADMIN_ACCESS','GH_CITIES','ghAdminRequest_','informarAltura','ghCiudadEtiqueta',`
   let ghGoView=()=>{},ghRenderEventos=()=>{},ghPublicidadLoad101,ghPublicidadPrepare101,buscarAnu,buscarSus;
   ${script}
   return ghGoView;
 `)(window,document,{rol:'SUPERADMIN'},cities,api,()=>{},label);
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 for(const [view,boxId] of [['promos','ghPromosList'],['publicidad','ghPublicidadList']]){
   const section=admin.match(new RegExp('<section id="view-'+view+'"[^>]*>[\\s\\S]*?</section>'))?.[0];
   assert(section);
   assert.doesNotMatch(section,/>Actualizar listado<\/button>/);
   revision=1;
   openView(view);
   await settle();
   const box=elements.get(boxId);
   assert.equal(box.children[0].children[0].textContent,view+' 1 · ACTIVA');
   assert.equal(elements.get('dir-'+view+'-city').children[1].textContent,'DOLORES - BUENOS AIRES - ARGENTINA');
   assert.equal(elements.get('dir-'+view+'-city').children[1].value,'DOLORES');
   const buttons=elements.get('dir-'+view).children.filter(el=>el.textContent==='Actualizar listado');
   assert.equal(buttons.length,1);
   const before=requests.length;
   revision=2;
   buttons[0].onclick();
   await settle();
   assert.equal(requests.length,before+1);
   assert.equal(requests.at(-1).route,'/listados');
   assert.equal(requests.at(-1).params.tipo,view);
   assert.equal(box.children[0].children[0].textContent,view+' 2 · ACTIVA');
 }
});

test('P4-0011: fallo de lectura de Promos GH permite reintento en nueva apertura',async()=>{
 const source=fs.readFileSync(path.join(__dirname,'../plataforma/gh-promos.js'),'utf8');
 const start=source.indexOf('window.ghPromosLoadV91=function(');
 const end=source.indexOf('window.ghPromosPrepareV91=',start);
 assert(start!==-1&&end>start);
 const section=source.slice(start,end);
 let attempts=0,loaded=false,prepared=false,loading=null,rows=[],renderCount=0,message='';
 const win={};
 const make=Function('window','el','request','render','state',`
 let loaded=false,prepared=false,loading=null,rows=[];
 ${section}
 return {get loaded(){return loaded;},get rows(){return rows;}};
 `);
 const context=make(win,()=>({set textContent(v){message=v;}}),async()=>{
   attempts++;
   if(attempts===1)throw Error('fallo temporal');
   return {preparado:true,results:[{promo_id:'RECUPERADA'}],next_cursor:null};
 },()=>{renderCount++;});
 await win.ghPromosLoadV91();
 assert.equal(context.loaded,false,'No se debe dejar el flag cargado tras una excepción');
 assert.match(message,/fallo temporal/);
 await win.ghPromosLoadV91();
 assert.equal(attempts,2,'La apertura siguiente debe solicitar de nuevo los datos');
 assert.equal(context.loaded,true);
 assert.equal(context.rows[0].promo_id,'RECUPERADA');
 assert.equal(renderCount,1);
});


test('P4-0011: Gran Hermano comparte la elegibilidad de la copia pública de Promociones',async()=>{
 const {promoStateV91,directoryProjection102,syncPromo}=await import(
  'data:text/javascript;base64,'+Buffer.from(worker+'\nexport {promoStateV91,directoryProjection102,syncPromo};').toString('base64')
 );
 const city='DOL (BUE - ARG)', aid='ACP-SINTETICO';
 const references={advertisers:new Map([[aid,{ciudad_ids:[city]}]]),cities:new Map(),subscribers:new Map()};
 const stored=new Map();
 const cache={get:async key=>stored.get(key),put:async (key,data)=>stored.set(key,data)};
 const base={ciudad_id:city,anunciante_id:aid,estado:'ACTIVA',estado_moderacion:'PUBLICADO',hasta:'2099-12-31'};
 const fixtures=[
  ['activa',{},'ACTIVA'],
  ['inactiva',{estado:'INACTIVA'},'NO PUBLICADA'],
  ['borrador',{estado:'BORRADOR'},'NO PUBLICADA'],
  ['sin-ciudad',{ciudad_id:' '},'NO PUBLICADA'],
  ['pendiente',{estado_moderacion:'PENDIENTE'},'PENDIENTE'],
  ['pausada',{pausado:'sí'},'PAUSADA'],
  ['rechazada',{estado:'RECHAZADA'},'RECHAZADA'],
  ['adulto-sin-aprobacion',{contenido_adulto:true},'NO PUBLICADA'],
 ];
 const rows=[];
 for(const [id,patch,expected] of fixtures){
  const row={...base,...patch,promo_id:id,promo:id};
  rows.push({...row,estado_panel:promoStateV91(row)});
  assert.equal(rows.at(-1).estado_panel,expected,id);
  assert.equal(directoryProjection102(row,'promos',references).estado,expected,id);
  await syncPromo({cache,next:row});
 }
 assert.deepEqual(stored.get('promos:city:v1:'+city).promos.map(row=>row.promo_id),['activa']);
 assert.equal(stored.get('admin:promos:item:v91:borrador').row.estado,'BORRADOR');
 assert.equal(stored.has('promos:city:v1:'),false);
 assert.equal(directoryProjection102({...base,hasta:'2000-01-01'},'promos',references).estado,'VENCIDA');
 assert.equal(directoryProjection102({...base,revision_definitiva:true},'promos',references).estado,'BLOQUEADA');

 const source=fs.readFileSync(path.join(__dirname,'../plataforma/gh-promos.js'),'utf8');
 const suppliedRows=[...rows,{promo_id:'sin-estado-servidor',promo:'Sin estado del servidor',ciudad_id:city}];
 const elements=new Map();
 const element=id=>{
  if(!elements.has(id))elements.set(id,{value:'',textContent:'',innerHTML:'',querySelectorAll:()=>[]});
  return elements.get(id);
 };
 const win={};
 const fetch=async()=>({ok:true,json:async()=>({success:true,preparado:true,results:suppliedRows})});
 const cities=[{ciudad_id:city,nombre:'Dolores',provincia_id:'BUE'}];
 const label=ghTerritoryFixture(win,cities);
 Function('window','document','fetch','TERRITORY_API_ORIGIN','TOKEN','ghNorm','GH_CITIES','esc','ghCiudadEtiqueta',source)(
  win,{getElementById:element},fetch,'https://worker.test','fixture',String,cities,String,label
 );
 await win.ghPromosLoadV91();
 assert.match(element('ghPromosSummary').textContent,/1 activa\(s\).*4 no publicada\(s\)/);
 element('ghPromosState').value='ACTIVA';
 win.ghPromosFilterV91();
 assert.match(element('ghPromosList').innerHTML,/<b>activa<\/b>/);
 assert.doesNotMatch(element('ghPromosList').innerHTML,/<b>(borrador|inactiva|Sin estado del servidor)<\/b>/);
 element('ghPromosState').value='NO PUBLICADA';
 win.ghPromosFilterV91();
 assert.match(element('ghPromosList').innerHTML,/<b>borrador<\/b>.*NO PUBLICADA/);
});

test('P4-0009: identidad de promo antigua, inválida o distinta no corrompe el paquete',async()=>{
 const start=worker.indexOf('async function syncPromo('),end=worker.indexOf('async function getPromosCity(',start);
 assert(start>=0&&end>start);
 const run=Function('syncAdminPromoV91',`
 const text5=v=>String(v??'').trim();
 const promoCityKey=id=>'promos:'+id;
 const visible=p=>!p.pausado;
 const publicPromo=p=>({...p,promo_id:p.promo_id||p.id});
 const sort=r=>r;
 const GLD_BUSINESS143={equal:(a,b)=>JSON.stringify(a)===JSON.stringify(b)};
 ${worker.slice(start,end)}
 return syncPromo;
 `);
 let reads=0,writes=0,admin=0;
 let data={promos:[{id:'P1',promo:'antigua'},{promo_id:'P2',promo:'otra'}]};
 const cache={get:async()=>{reads++;return data;},put:async(k,v)=>{writes++;data=v;}};
 const sync=run(async()=>{admin++;});
 await assert.rejects(sync({cache,next:{ciudad_id:'DOL'}}),/Identidad/);
 await assert.rejects(sync({cache,current:{promo_id:'P1'},next:{promo_id:'P2'}}),/Identidad/);
 await sync({cache});
 assert.deepEqual([reads,writes,admin],[0,0,0]);
 await sync({cache,current:{id:'P1',ciudad_id:'DOL'},next:{promo_id:'P1',ciudad_id:'DOL',promo:'nueva'}});
 assert.deepEqual(data.promos.map(p=>p.promo_id||p.id),['P2','P1']);
 assert.equal(data.promos[1].promo,'nueva');
 await sync({cache,current:{promo_id:'P1',ciudad_id:'DOL'}});
 assert.deepEqual(data.promos.map(p=>p.promo_id||p.id),['P2']);
 assert.deepEqual([reads,writes,admin],[2,2,2]);
});


test('P4-0012: proyección privada confirma bajas históricas y recupera fallo parcial sin repetir escritura',async()=>{
 const a=worker.indexOf('async function executeFavoriteProjection('),b=worker.indexOf('async function listFavoritesV2(',a);
 assert(a>=0&&b>a);
 const run=Function('text','typeOf','favoriteDocId','httpError',worker.slice(a,b)+';return executeFavoriteProjection;')(
  v=>String(v??'').trim(),v=>['ANUNCIANTE','EVENTO','PROMO','ACTIVIDAD','CIUDAD'].includes(String(v??'').toUpperCase())?String(v).toUpperCase():'',
  async(s,t,r)=>'FAV-'+s+'-'+t+'-'+r,(m,status)=>Object.assign(Error(m),{status}));
 const source=new Map([['OLD',{id:'OLD',suscriptor_id:'S',tipo:'ANUNCIANTE',referencia_id:'A',activo:true}],
 ['FAV-S-ANUNCIANTE-A',{id:'FAV-S-ANUNCIANTE-A',suscriptor_id:'S',tipo:'ANUNCIANTE',referencia_id:'A',activo:true}],
 ['B',{id:'B',suscriptor_id:'S',tipo:'ANUNCIANTE',referencia_id:'B',activo:true}]]);
 let packet=null,reads=0,writes=0,commits=0,storeReads=0,storeWrites=0,fail=false;
 const db={queryEqual:async(c,f,sid)=>{assert.equal(c,'suscriptor_favoritos');reads++;return [...source.values()].filter(r=>r.suscriptor_id===sid);},
 commitPatches:async entries=>{commits++;for(const e of entries){writes++;if(e.remove)source.delete(e.id);else source.set(e.id,{...source.get(e.id),...e.patch,id:e.id});}if(fail)throw Error('lost ack');}};
 const call=(command,sid='S')=>run({sid,command,db,load:async()=>{storeReads++;return packet?structuredClone(packet):null;},save:async p=>{storeWrites++;packet=structuredClone(p);}});
 assert.equal((await call({action:'list'})).favoritos.length,2);
 await call({action:'remove',tipo:'ANUNCIANTE',ref:'A'});
 assert.deepEqual((await call({action:'list'})).favoritos.map(x=>x.referencia_id),['B']);
 assert(!source.has('OLD')&&!source.has('FAV-S-ANUNCIANTE-A'));
 assert.deepEqual([reads,writes,commits,storeReads,storeWrites],[1,2,1,3,3]);
 await call({action:'remove',tipo:'ANUNCIANTE',ref:'A'});
 assert.deepEqual([reads,writes,commits,storeWrites],[1,2,1,3]);
 await assert.rejects(call({action:'list'},'OTRA'),/Identidad/);
 fail=true;await assert.rejects(call({action:'add',tipo:'ANUNCIANTE',ref:'C',nombre_ref:'C'}),/lost ack/);
 assert.equal(packet.dirty,true);
 fail=false;assert.deepEqual((await call({action:'list'})).favoritos.map(x=>x.referencia_id),['B','C']);
 await call({action:'add',tipo:'ANUNCIANTE',ref:'C',nombre_ref:'C'});
 assert.deepEqual([reads,writes,commits,storeWrites],[2,3,2,5]);
});
test('P4-0027: el encabezado distingue la copia GH de la autorización',()=>{
 const a=worker.indexOf('function consumption136(report)');
 const b=worker.indexOf('function consumptionBase136(report)',a);
 const measure=Function('consumptionBase136',worker.slice(a,b)+';return consumption136;')(
  ()=>({cloudflare:{kv:{get_calls:0},auth_store:{calls:1}},coverage:{missing:[]}}));
 const gh={calls:1,rows_read:1,rows_written:0,cache_misses:1,kv:{get_calls:3,list_calls:1}};
 const report=measure({gh_detail_store204:gh});
 assert.deepEqual(report.cloudflare.gh_detail_store,gh);
 assert.equal(report.cloudflare.auth_store.calls,1);
 assert.equal(report.cloudflare.kv.get_calls,0);
});

test('P4-0006: verificación compacta aplica la máscara y no guarda contenido provisional',async t=>{
 const start=worker.indexOf('function compactPublicVisibility('), end=worker.indexOf('async function routeAdult(',start);
 assert(start>=0&&end>start);
 let authorizations=0;
 const run=Function('adultGrant','adultPublic',worker.slice(start,end)+';return adultPublicResponse;')(
  async()=>{authorizations++;return false;},value=>value);
 const input={success:true,promos:[{promo_id:'P',descripcion:'x'.repeat(3000)},{promo_id:'R',sedes:[{bloqueado18:true}]}]};
 const spec={field:'promos',id:'promo_id'};
 const normal=await run(Response.json(input),{},{}),compact=await run(Response.json(input),{},{},spec);
 assert.deepEqual(await normal.json(),input);
 const result=await compact.text();
 assert.deepEqual(JSON.parse(result),{success:true,promos:[{promo_id:'P'},{promo_id:'R',bloqueado18:true}]});
 assert.equal(authorizations,2);
 assert.equal(compact.headers.get('Cache-Control'),'private, no-store');
 assert(Buffer.byteLength(result)<Buffer.byteLength(JSON.stringify(input)));
 t.diagnostic('Bytes de cuerpo simulados: '+Buffer.byteLength(JSON.stringify(input))+' → '+Buffer.byteLength(result));

 const source=fs.readFileSync(path.join(__dirname,'../plataforma/promos.html'),'utf8');
 const from=source.indexOf('    function loadData()'),to=source.indexOf("    document.getElementById('search')",from);
 const cards={},requests=[],renders=[],states=[];
 const published={promo_id:'P',promo:'Publicado',hasta:'2026-12-31'};
 const book={modules:{promos:{success:true,promos:[published]}}};
 const {readEdition}=require('../plataforma/paquete-ciudad.js');
 let edition=book;
 const window={GLD_PAQUETE_CIUDAD:{readEdition:(_city,...args)=>readEdition(edition,...args)}};
 const load=Function('window','document','fetch','renderCards','gldPromoAvisar',`
  const DATA_URL='https://local.invalid/promos',ciudadContexto={ciudad_id:'DOL'},currentPage=1;
  const toBoolPausado=()=>false,isPromoVigenteHasta=()=>true,hasMeaningfulData=()=>true;
  const readIncomingPromoFilter=()=>null,renderCategoriesBar=()=>{},escapeHtml=String;
  const bannersPromise=Promise.resolve([]),console={error(){}};
  let comerciosData,incomingPromoFilter,filtrados,categoriasSet,banners;
  ${source.slice(from,to)}
  return loadData;
 `)(window,{getElementById:id=>id==='cards'?cards:null},async url=>{
  requests.push(new URL(url).searchParams.get('vista'));
  return Response.json({success:true,promos:[{promo_id:'P',promo:'Editado'},{promo_id:'N',promo:'Alta'}]});
 },rows=>renders.push(rows.map(row=>row.promo)),state=>states.push(state));
 await load();
 edition={modules:{},needsVerification:book};
 await load();
 edition=null;
 await load();
 assert.deepEqual(renders,[['Publicado'],['Publicado']]);
 assert.deepEqual(requests,['visibilidad']);
 assert.deepEqual(states,['ready','ready','error']);
});

test('P4-0025: la base de relaciones omite la revisión sin perder bajas de deltas',async()=>{
 const base=worker.slice(worker.indexOf('  async function revision(key)'),worker.indexOf('  async function relationRows('));
 const reader=worker.slice(worker.indexOf('  const advertiserRelationKey104='),worker.indexOf('  async function relationOwners('));
 assert(base&&reader);
 const key='gh:advertiser-relations:v104:A';
 const stored=new Map([
  [key+':initial',JSON.stringify({version:46,data:[{id:'A-1'},{id:'A-2'}]})],
  [key+':delta:A-1',JSON.stringify({id:'A-1',deleted:true})],
  [key+':delta:A-3',JSON.stringify({id:'A-3',data:{id:'A-3'}})]
 ]);
 async function run(code){
  const calls=[];
  const kv={async get(k){calls.push(['get',k]);return stored.get(k);},
   async list({prefix}){calls.push(['list',prefix]);return {keys:[...stored.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true};}};
  const read=Function('kv','text','db','remember','dirty',base+code+';return cachedAdvertiserRelations104;')(
   kv,v=>String(v??''),{queryEqual(){assert.fail('La base caliente no requiere Firestore');}},(_c,rows)=>rows,new Set());
  return {rows:await read('A'),calls};
 }
 const before=await run(reader.replace("read(key,'initial')","read(key)"));
 const after=await run(reader);
 assert.deepEqual(after.rows,[{id:'A-2'},{id:'A-3'}]);
 assert.deepEqual(after.rows,before.rows);
 assert.deepEqual(before.calls,[['get',key+':revision'],...after.calls]);
 assert.equal(after.calls.filter(([op])=>op==='list').length,1);
});

test('P4-0035-T08: Favoritos devuelve 401 ante una sesión denegada',async()=>{
 const a=worker.indexOf('async function sessionOrThrow(');
 const b=worker.indexOf('// Single private projection',a);
 assert(a>=0&&b>a);
 const verify=Function('verifySubscriberSession','httpError',worker.slice(a,b)+';return sessionOrThrow;');
 const error=(message,status)=>Object.assign(Error(message),{status});
 const denied=verify(async()=>({ok:false,message:'Sesión vencida'}),error);
 await assert.rejects(denied({},{}),{status:401,message:'Sesión vencida'});
 const allowed={ok:true,sid:'A'};
 assert.equal(await verify(async()=>allowed,error)({},{}),allowed);
});

test('P4-0012: rutas de favoritos usan proyección serializada e identidad autenticada',()=>{
 const a=worker.indexOf('async function listFavoritesV2('),b=worker.indexOf('return {listFavoritesV2',a);
 const src=worker.slice(a,b);
 assert.equal((src.match(/sessionOrThrow\(env,request\)/g)||[]).length,3);
 assert.equal((src.match(/favoriteProjectionCommand\(env,text\(session.sid\)/g)||[]).length,3);
 assert.match(worker,/body\.op==='private-favorites'\)return await this\.privateFavoritesProjection\(body\)/);
 const reportStart=worker.indexOf('function consumption136(');
 const reportEnd=worker.indexOf('\n}',reportStart);
 assert(reportStart>=0&&reportEnd>reportStart);
 assert.match(worker.slice(reportStart,reportEnd),/private_favorites_store\s*[:=]\s*report\.private_favorites_store/);
});



test('P4-0001: el manifiesto PWA de raiz entra en el artefacto de Firebase Hosting',()=>{
  const yaml=fs.readFileSync(path.join(__dirname,'../.github/workflows/firebase-hosting-merge.yml'),'utf8');
  const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'../manifest.webmanifest'),'utf8'));
  const firebase=JSON.parse(fs.readFileSync(path.join(__dirname,'../firebase.json'),'utf8'));
  assert.equal(firebase.hosting.public,'hosting-public');
  assert.match(yaml,/cp manifest\.webmanifest hosting-public\/manifest\.webmanifest/);
  assert.match(yaml,/git diff --name-only "[^"]+" "\$GITHUB_SHA" -- plataforma\/ firebase\.json manifest\.webmanifest/);
  // Cloudflare ejecuta el corte; Hosting no puede reintroducir otro cron.
  const triggers=yaml.slice(yaml.indexOf('\non:'),yaml.indexOf('\nenv:'));
  assert.doesNotMatch(triggers,/^\s+(?:schedule|cron):/m,'No duplicar el programador de Cloudflare');
  assert.match(triggers,/workflow_dispatch:/);
  assert.match(yaml,/GLD_HOSTING_COORDINATION: ['"]1['"]/);
  assert.match(yaml,/scripts\/publicar-paquetes-ciudad\.mjs preserve hosting-public/);
  assert.equal(manifest.start_url,'/elegi-tu-ciudad');
  assert(manifest.icons.some(x=>x.src&&fs.existsSync(path.join(__dirname,'..',x.src.replace(/^\//,'')))));
  for(const page of ['inicio.html','carcasa.html','suscriptores.html','app-prueba.html']){
    const html=fs.readFileSync(path.join(__dirname,'../plataforma',page),'utf8');
    assert.match(html,/\/manifest\.webmanifest/,page+' debe referenciar el manifiesto');
  }
});

test('E2: autenticación compartida por petición, entorno y rol sin contaminar permisos',async()=>{
 const start=worker.indexOf('var GLD_ACTIONS138 = (() => {');
 const end=worker.indexOf(' function identify(path,method)',start);
 assert(start>=0&&end>start);
 const core=Function(worker.slice(start,end)+'return {authenticate,seed};})();return GLD_ACTIONS138;')();
 let admin=0,subscriber=0;
 const env={},request={};
 const av=async()=>{admin++;return {ok:true,rol:'SUPERADMIN',nested:{value:1}};};
 const sv=async()=>{subscriber++;return {ok:false,message:'No subscriber'};};
 const [a,b,s]=await Promise.all([core.authenticate(env,request,av),core.authenticate(env,request,av),core.authenticate(env,request,sv,'subscriber')]);
 assert.equal(admin,1);assert.equal(subscriber,1);assert.equal(s.ok,false);
 a.nested.value=99;assert.equal(b.nested.value,1);
 assert.equal((await core.authenticate(env,request,av)).nested.value,1);
 await core.authenticate({},request,av);await core.authenticate(env,{},av);assert.equal(admin,3);
 const seeded={};core.seed(env,seeded,{ok:true,rol:'SUPERADMIN'},{});
 assert.equal((await core.authenticate(env,seeded,av)).rol,'SUPERADMIN');
 assert.equal((await core.authenticate(env,seeded,sv,'subscriber')).ok,false);
 assert.equal(admin,3);assert.equal(subscriber,2);
 assert.match(worker,/verifySubscriberSessionRaw143,'subscriber'/);
});
test('P4-0006: un lote comparte la autorización y conserva la contingencia parcial',async ()=>{
 const source=fs.readFileSync(path.join(__dirname,'../plataforma/anunciantes.html'),'utf8');
 const client=source.slice(source.indexOf('    const verificacionesAgrupadas='),source.indexOf('    async function jsonpApi('));
 const batch=worker.slice(worker.indexOf('function compactPublicVisibility('),worker.indexOf('async function routeAdult('));
 const fields={guide:'results',events:'events',promos:'promos',activities:'actividades',ads:'publicidades'};
 const specs=Object.fromEntries(Object.entries(fields).map(([name,field])=>[name,{path:'/'+name,field,id:'id',query:{action:'publicas'}}]));
 let grants=0,requests=0;
 const reads=[];
 const run=Function('PUBLIC_FEATURES191','adultGrant','adultPublic','routePublicV12','json',batch+';return publicVisibilityBatch;')(
  specs,async()=>{grants++;return false;},(body,grant)=>{assert.equal(grant,false);return body;},
  async ({url,request,cache})=>{
   assert.equal(request.url,url.href);
   assert.equal(url.searchParams.get('ciudad_id'),'DOL');
   assert.equal(cache,'compartida');
   const name=url.pathname.slice(1);
   reads.push(name);
   if(name==='promos')throw Error('fallo parcial');
   return Response.json({success:true,[fields[name]]:[{id:'42',detalle:{bloqueado18:true},texto:'omitido'}]});
  },(body,status,headers)=>Response.json(body,{status,headers}));
 const verify=Function('gldFetchJson','GLD_WORKER_ORIGIN','verificarPublicacion',client+';return visibilidadAgrupada;')(
  async input=>{
   requests++;
   const url=new URL(input);
   const response=await run({url,request:new Request(url),cache:'compartida'});
   assert.equal(response.headers.get('Cache-Control'),'private, no-store');
   return {data:await response.json()};
  },'https://local.invalid',(_book,_family,data)=>data);
 const book={needsVerification:{},modules:{activities:{success:true,actividades:[]}}};
 const [guide,events,promos,ads]=await Promise.all(['guide','events','promos','ads'].map(name=>verify(book,'DOL',name)));
 assert.deepEqual(guide.results,[{id:'42',bloqueado18:true}]);
 assert.deepEqual(events.events,guide.results);
 assert.deepEqual(ads.publicidades,guide.results);
 assert.equal(promos,null);
 assert.deepEqual(reads,['guide','events','promos','ads']);
 assert.equal(grants,1);
 assert.equal(requests,1);
});

test('P4-0006: Guía y Publicidad piden visibilidad sólo cuando verifican copia local',async t=>{
 const source=fs.readFileSync(path.join(__dirname,'../plataforma/anunciantes.html'),'utf8');
 const guide=source.slice(source.indexOf('    async function jsonpApi('),source.indexOf('    async function gldFetchJson('));
 const reader=source.slice(source.indexOf('    async function leerEdicionGuia('),source.indexOf('    let gldLiberarCargaSecundaria'));
 const {readEdition}=require('../plataforma/paquete-ciudad.js');
 const calls=[];
 const previous={modules:{guide:{success:true,results:[{anunciante_id:'A',nombre:'Edición'}]},
  ads:{success:true,publicidades:[{publicidad_id:'P',titulo:'Edición'}]}}};
 let book={needsVerification:previous,modules:{}};
 const api=Function('window','gldFetchJson','GLD_WORKER_ORIGIN','ciudadSeleccionada','publicidadPublicaUrl','visibilidadAgrupada',
  guide+reader+';return {guide:jsonpApi,ads:obtenerBannersPromise};')(
   {GLD_PAQUETE_CIUDAD:{readEdition:(_city,...args)=>readEdition(book,...args)}},
   async input=>{const url=new URL(input);calls.push(url);return {data:{success:true,results:[{anunciante_id:'A',nombre:'Vivo'}],publicidades:[{publicidad_id:'P',titulo:'Vivo'}]}};},
   'https://local.invalid','DOL',()=> 'https://local.invalid/publicidad?action=publicas',async()=>null);
 assert.equal((await api.guide({action:'guia',ciudad_id:'DOL'})).results[0].nombre,'Edición');
 assert.equal((await api.ads()).publicidades[0].titulo,'Edición');
 book={stale:true,modules:{}};
 await assert.rejects(api.guide({action:'guia',ciudad_id:'DOL'}),/edición de Guía/);
 assert.equal(await api.ads(),null);
 assert.deepEqual(calls.map(url=>[url.pathname,url.searchParams.get('vista')]),
  [['/guide','visibilidad'],['/publicidad','visibilidad']]);
 assert.equal(calls[0].searchParams.get('compact'),'1');

 const start=worker.indexOf('function compactPublicVisibility('),end=worker.indexOf('async function adultPublicResponse(',start);
 const compact=Function(worker.slice(start,end)+';return compactPublicVisibility;')();
 const fixtures=[
  [{field:'results',id:'anunciante_id'},{success:true,results:[{anunciante_id:'A',sedes:[{bloqueado18:true}],descripcion:'x'.repeat(3000)}]}],
  [{field:'publicidades',id:'publicidad_id'},{success:true,distribucion:{habilitado:true},publicidades:[{publicidad_id:'P',descripcion:'x'.repeat(3000)}]}]
 ];
 const [guideRow,adsRow]=fixtures.map(([spec,value])=>compact(value,spec));
 assert.deepEqual(guideRow.results,[{anunciante_id:'A',bloqueado18:true}]);
 assert.deepEqual(adsRow,{success:true,distribucion:{habilitado:true},publicidades:[{publicidad_id:'P'}]});
 for(const [spec,value] of fixtures)t.diagnostic(spec.field+': '+Buffer.byteLength(JSON.stringify(value))+' → '+Buffer.byteLength(JSON.stringify(compact(value,spec)))+' B');
});
