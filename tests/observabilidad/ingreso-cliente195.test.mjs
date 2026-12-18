import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../../plataforma/administracion.html',import.meta.url),'utf8');
const extension=await readFile(new URL('../../plataforma/gh-listados.js',import.meta.url),'utf8');
function declaration(name){const match=new RegExp('(?:async )?function '+name+'\\(').exec(html);assert(match,name);return html.slice(match.index,html.indexOf('\n}',match.index)+2);}
function setup(packet,{token='',navigation={},role='SUPERADMIN_PRINCIPAL'}={}){
 const nodes=new Map(),calls=[];const node=()=>({style:{},dataset:{},hidden:false,value:'',children:[],textContent:'',classList:{toggle(){},add(){},remove(){}},setAttribute(){},toggleAttribute(){},removeAttribute(){},replaceChildren(){this.children=[];},appendChild(x){this.children.push(x);}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);};
 get('mail').value='principal@example.invalid';get('clave').value='solo-ensayo';get('ghSoporteEstado').value='ABIERTAS';
 const state=new Map(token?[['gld_superadmin_token',token]]:[]),nav={...navigation},tabs=['inicio','configuracion','ventas','anunciantes'].map(view=>({...node(),dataset:{view},hidden:role!=='SUPERADMIN_PRINCIPAL'&&view==='configuracion'})),configs=['territorio','roles_internos','funcionalidades'].map(cfg=>({...node(),dataset:{cfg}}));
 get('login').style.display='none';get('app').style.display='none';
 const context={console,Date,Intl,Map,Promise,JSON,Object,Array,Error,Event:function(type){this.type=type;},CustomEvent:function(type,options){this.type=type;this.detail=options?.detail;},window:{scrollTo(){},dispatchEvent(){},gldConsumoAdminV68(){},ghCalendarDashboardV83(){},GLD_CIUDAD_ETIQUETA:{set:()=>true}},
 document:{getElementById:get,createElement:()=>node(),querySelectorAll:selector=>selector==='#ghTabs .tab[data-view]'?tabs:selector==='#cfgTabs [data-cfg]'?configs:[],querySelector:()=>node()},localStorage:{getItem:k=>state.get(k)||null,setItem:(k,v)=>state.set(k,v),removeItem:k=>state.delete(k)},sessionStorage:{removeItem:()=>Object.keys(nav).forEach(k=>delete nav[k])},GH_NAV_STATE_KEY:'nav',
 fetch:async url=>{calls.push(url);if(url.endsWith('/superadmin/session/login'))return {ok:true,status:200,json:async()=>({...packet,token:'sesion-ensayo'})};if(url.endsWith('/superadmin/dashboard'))return {ok:true,status:200,json:async()=>packet};throw Error('Carga adicional no permitida al ingresar: '+url);},
 TERRITORY_API_ORIGIN:'https://test.invalid',TOKEN:token,GH_ADMIN_ACCESS:{rol:role},GH_DAILY_ENTRY195:null,GH_FIXED_PACKET169:null,GH_FIXED_SUPPORTED169:false,GH_FIXED_PROMISE169:null,GH_FUNC_SAVE_READY170:false,GH_FUNC_GLOBAL166:null,GH_PRECIOS_ESTADO162:null,GH_CATALOG_CACHE:{},GH_CITIES:[],GH_COUNTRIES:[],GH_PROVINCES:[],GH_CITY_STATS:{},
 GH_REVISION_LOADING:null,GH_REVISION_SOURCES:new Map(),GH_REVISION_ERRORS:[],GH_REVISION_READY:false,GH_REVISION_ROWS:[],GH_PENDING_EVENTS:[],GH_PENDING_ACTIVITIES:[],GH_PENDING_ADVERTISERS:[],GH_SUPPORT_ROWS:[],GH_SUPPORT_ACTIVE_COUNT:null,
 ghNavRead:()=>({...nav}),ghNavWrite:update=>Object.assign(nav,update),ghGrupoNavegacion(){},ghApplyAccessV72(){},ghServicios256(){},ghSincronizarTerritorio195(){},ghRecuperacion229Preparar(){},ghPermissionSignal155:{connect(){},stop(){}},ghCommercialPermission125:()=>true,ghVentasCargar172(){},ghRolesCargar183(){},GH_CATALOGOS:[],ghRenderTodo(){},ghRenderAnunciantesPendientes(){},ghRenderReviewQueues(){},ghRenderRequestSummary(){},ghRenderEventos(){},informarAltura(){},ghAgruparRevision:rows=>rows,esc:s=>String(s)};
 const functions=['ghFixedApply195','ghDailyApply195','ghTerritoryApply195','ghCargarCiudades','ghCargarSoporteV73','ghRevisionUnificada','ghGoView','ghRestaurarNavegacion','ghNavigationVisible','ghReservedViewAllowed','ghSelectConfig','ghVentasSelect172','ghMostrarVigenciaInicio195','ghMostrarIndicadoresInicio195','ghCerrarSesionRevocada155','abrirApp','login'];
 const territoryState=html.match(/^let GH_TERRITORY_(?:PENDING|LOADED_FOR)195=[^;]*;/gm);
 assert.equal(territoryState?.length,2,'Falta el estado territorial que usa la página');
 vm.createContext(context);
 vm.runInContext([...territoryState,...functions.map(declaration)].join('\n'),context);
 context.oldGo=context.ghGoView;context.ensure=()=>{};context.defs={vip:{},free:{},actividades:{},promos:{},publicidad:{},moderadores:{}};context.updateCities=()=>{};context.load=()=>{throw Error('No se debe abrir otro listado al ingresar');};context.search=context.load;
 const a=extension.indexOf('ghGoView=function(name,options)'),b=extension.indexOf('\n};',a)+3;vm.runInContext(extension.slice(a,b),context);
 return {context,nodes,calls,state,nav};
}
const packet={success:true,entry_version:195,resumen:{suscriptores:4,anunciantes:2,ciudades:0,eventos_vip:2,eventos_free:3,actividades:4,publicidad:5},gh_fixed_packet_version:169,functional_settings_version:170,cumpleanos:{preparado:true,periodo_dias:7,results:[]},entrada:{corte:1,preparado_en:'2026-11-12T04:00:00Z',fixed:{version:169,catalogos:{niveles_anunciante:[]},reglas:{reglas:{}},precios:{precios:{}}},territory:{ciudades:[],paises:[],provincias:[]},inbox:{success:true,moderation:{eventos:[],actividades:[],anunciantes:[]},blocked:[],adult:[],support:{success:true,results:[],cantidades:{recuperacion:0,soporte:0,total:0}}}}};
test('cliente real de ingreso consume la respuesta completa sin repetir fixed, inbox, territorio ni soporte',async()=>{
 const h=setup(packet);await h.context.login();await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(h.calls,['https://test.invalid/superadmin/session/login']);assert.equal(h.nodes.get('stSus').textContent,4);assert.equal(h.nodes.get('stEvtPub').textContent,2);assert.equal(h.nodes.get('stEvtFreePub').textContent,3);assert.equal(h.nodes.get('stActPub').textContent,4);assert.equal(h.nodes.get('stPub').textContent,5);assert.equal(h.context.GH_REVISION_READY,true);assert(h.context.GH_FIXED_PACKET169);assert.equal(h.context.GH_CITIES.length,0);
 await h.context.ghCargarCiudades();assert.equal(h.calls.length,1);assert.equal(h.nodes.get('login').style.display,'none');
});
test('una copia inicial ausente muestra el pendiente y no dispara consultas para reconstruirla',async()=>{
 const h=setup({success:false,code:'GH_DAILY_NOT_PREPARED',message:'Copia diaria sin preparar.'},{token:'sesion-ensayo'});h.context.fetch=async url=>{h.calls.push(url);return {ok:false,status:503,json:async()=>({success:false,code:'GH_DAILY_NOT_PREPARED',message:'Copia diaria sin preparar.'})};};
 await h.context.abrirApp();assert.deepEqual(h.calls,['https://test.invalid/superadmin/dashboard']);assert.equal(h.nodes.get('ghSesionConexionEstado').textContent,'Copia diaria sin preparar.');
});

test('selector de capacidades del GH usa la respuesta de ingreso, sin consulta independiente a la raíz del Worker',async()=>{
 const listeners=new Map(),fields=[{id:'adulto'},{id:'evento'}];let reads=0;
 const context={window:{fetch:async()=>{reads++;throw Error('No se debe consultar versión al entrar');},addEventListener:(name,fn)=>listeners.set(name,fn)},document:{body:{},querySelector:()=>({hasAttribute:()=>true}),querySelectorAll:()=>fields},MutationObserver:class{observe(){}}};
 vm.runInNewContext(await readFile(new URL('../../plataforma/contenido-adulto.js',import.meta.url),'utf8'),context);assert.equal(reads,0);
 listeners.get('gld-admin-entry195')({detail:{version:195,event_scope_version:1}});assert.equal(context.window.GLD_ADULT_SUPPORTED,true);assert.equal(context.window.GLD_EVENT_SCOPE_SUPPORTED,true);assert.equal(reads,0);
});

test('tres recargas independientes validan una vez la sesión y restauran la pantalla guardada sin login',async()=>{
 for(const navigation of [{view:'inicio'},{view:'configuracion',cfg:'roles_internos'},{view:'ventas',ventas:'funcionalidades'}]){
  const h=setup(packet,{token:'sesion-ensayo',navigation});
  let release;h.context.fetch=url=>{h.calls.push(url);return new Promise(resolve=>{release=resolve;});};
  const first=h.context.abrirApp(),second=h.context.abrirApp();
  assert.equal(h.nodes.get('login').style.display,'none');assert.equal(h.nodes.get('app').style.display,'none');assert.equal(h.calls.length,1);
  release({ok:true,status:200,json:async()=>packet});await Promise.all([first,second]);
  assert.deepEqual(h.calls,['https://test.invalid/superadmin/dashboard']);
  assert.equal(h.nodes.get('app').style.display,'block');assert.equal(h.nodes.get('login').style.display,'none');
  assert.deepEqual(h.nav,navigation);
 }
});
test('una recarga sin sesión no consulta el Worker',async()=>{
 const h=setup(packet);await h.context.abrirApp();assert.equal(h.calls.length,0);assert.equal(h.nodes.get('login').style.display,'block');assert.equal(h.nodes.get('app').style.display,'none');
});
test('una denegación de sesión incluso sin JSON elimina el token y la navegación',async()=>{
 for(const status of [401,403]){
  const h=setup(packet,{token:'sesion-ensayo',navigation:{view:'configuracion'}});
  h.context.fetch=async url=>{h.calls.push(url);return {ok:false,status,json:async()=>{throw Error('sin JSON');}};};
  await h.context.abrirApp();assert.equal(h.calls.length,1);assert.equal(h.context.TOKEN,'');assert.equal(h.state.has('gld_superadmin_token'),false);assert.deepEqual(h.nav,{});assert.equal(h.nodes.get('login').style.display,'block');assert.equal(h.nodes.get('app').style.display,'none');
 }
});
test('un error de red mantiene la sesión pero no abre el panel ni pide credenciales; reintento explícito',async()=>{
 const h=setup(packet,{token:'sesion-ensayo',navigation:{view:'ventas',ventas:'niveles'}});
 const recover=h.context.fetch;h.context.fetch=async url=>{h.calls.push(url);throw Error('sin conexión');};
 await h.context.abrirApp();assert.equal(h.context.TOKEN,'sesion-ensayo');assert.equal(h.nodes.get('login').style.display,'none');assert.equal(h.nodes.get('app').style.display,'none');assert.equal(h.nodes.get('ghArranqueReintentar').hidden,false);
 h.context.fetch=recover;await h.context.abrirApp();assert.equal(h.calls.length,2);assert.equal(h.nodes.get('app').style.display,'block');assert.equal(h.nav.ventas,'niveles');
});
test('navegación guardada no concede acceso a una pestaña revocada',async()=>{
 const h=setup(packet,{token:'sesion-ensayo',navigation:{view:'configuracion'},role:'ADMIN_LOCAL'});
 await h.context.abrirApp();assert.equal(h.nav.view,'inicio');assert.equal(h.calls.length,1);
});

test('navegación principal y subpestañas conservan el scroll y el estado sin operaciones adicionales',async()=>{
 const h=setup(packet,{token:'sesion-ensayo',navigation:{view:'configuracion',cfg:'roles_internos'}});
 const w=h.context.window;w.scrollY=320;
 const scrolls=[];w.scrollTo=(options)=>{scrolls.push(options);w.scrollY=options.top;};
 await h.context.abrirApp();
 h.context.ghGoView('inicio');
 h.context.ghGoView('configuracion');
 h.context.ghSelectConfig('funcionalidades');
 h.context.ghGoView('ventas');
 h.context.ghVentasSelect172('niveles');
 h.context.ghGoView('ventas');
 h.context.ghGoView('inicio');
 assert.deepEqual(scrolls,[]);
 assert.equal(w.scrollY,320);
 assert.deepEqual(h.nav,{view:'inicio',cfg:'funcionalidades',ventas:'niveles'});
 assert.deepEqual(h.calls,['https://test.invalid/superadmin/dashboard']);
});
