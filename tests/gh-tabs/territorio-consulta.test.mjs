import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
// Execute the actual functions of the HTML currently published by this repo.
// No network, credentials, or production data are used by this client test.
const html=await readFile(new URL('../../plataforma/administracion.html',import.meta.url),'utf8');
const block=(start,end)=>{const a=html.indexOf(start),b=html.indexOf(end,a);assert(a>=0&&b>a,start);return html.slice(a,b);};
const source=[block('function ghTerritoryApply195(j){','\nfunction ghDetalleEvento'),block('const GH_CITY_EDIT_PENDING=','async function ghEliminarCiudad146'),block('const GH_VIEW_GRUPOS=','function ghTerrId_'),block('function ghSelectConfig(name){',"document.getElementById('ghCoefPanel173')"),block('function ghTerrId_','async function buscarSus(')].join('\n');
function fixture(territory={paises:[{pais_id:'AR',nombre:'Argentina'}],provincias:[{provincia_id:'BA',pais_id:'AR',nombre:'Buenos Aires'}],ciudades:[{ciudad_id:'DOL',nombre:'Dolores',ciudad_visible:'Dolores',pais_id:'AR',provincia_id:'BA',activa:true},{ciudad_id:'CHA',nombre:'Chascomús',pais_id:'AR',provincia_id:'BA',activa:false}]}){
 const nodes=new Map(),requests=[],alerts=[];const get=id=>{if(!nodes.has(id))nodes.set(id,{id,value:'',innerHTML:'',textContent:'',style:{},dataset:{},hidden:false,classList:{toggle(){}},setAttribute(){},children:[],querySelectorAll(){return []},replaceChildren(){this.controls={}},querySelector(k){return this.controls?this.controls[k]??={value:'',after(){},validity:{valid:true,badInput:false}}:{} }});return nodes.get(id);};
 const context={crypto:globalThis.crypto,GH_DAILY_ENTRY195:{territory},GH_CITIES:[],GH_COUNTRIES:[],GH_PROVINCES:[],GH_ADMIN_ACCESS:{rol:'SUPERADMIN_PRINCIPAL'},TOKEN:'test-only',TERRITORY_API_ORIGIN:'https://fixture.invalid',GH_CATALOGOS:[],GH_CATALOG_CACHE:{},CSS:{escape:x=>x},
  ghNavRead:()=>({cfg:'territorio'}),ghNavWrite(){},informarAltura(){},ghNorm:v=>String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''),ghEliminarCiudad146(){},esc:v=>String(v??'').replaceAll('&','&amp;').replaceAll('"','&quot;'),alert:m=>alerts.push(m),confirm:()=>false,window:{GLD_CIUDAD_ETIQUETA:{subscribe(){},set(){return true},attrs(){return ''},label(x,c){return [x.nombre,c?.provincias[0]?.nombre,c?.paises[0]?.nombre].join(' ')}},scrollTo(){}},
  document:{createElement:()=>({}),getElementById:get,querySelector:s=>s==='#ghTabs [data-gh-submenu="administracion"]'?{querySelector:()=>null,querySelectorAll:()=>[{dataset:{view:'configuracion'},hidden:false,style:{}}]}:s.startsWith('#cfgTabs [data-cfg=')?{dataset:{cfg:'territorio'}}:s==='#cfgTabs .active'?{dataset:{cfg:'territorio'}}:null,querySelectorAll:()=>[]},
  fetch:async(...args)=>{requests.push(args);throw Error('Unexpected network request');}
 };
 const ctx=vm.createContext(context);vm.runInContext(source,ctx);return {ctx,nodes,requests,alerts,get,async settle(){await Promise.resolve();await Promise.resolve();await Promise.resolve();}};
}
test('abrir Configuración/Territorio desde su pestaña principal usa la edición del ingreso sin nuevas llamadas',async()=>{
 const h=fixture();h.ctx.ghElegirGrupo('configuracion');await h.settle();
 assert.equal(h.requests.length,0);assert.equal(h.ctx.GH_CITIES.length,2);assert.match(h.get('ciuResultados').innerHTML,/Dolores/);assert.match(h.get('ciuResultados').innerHTML,/Chascomús/);
});
test('volver veinte veces reutiliza los datos; Actualizar fuerza una sola lectura',async()=>{
 const h=fixture();
 for(let i=0;i<20;i++){h.ctx.ghSelectConfig('territorio');await h.settle();}
 const handler=block("document.getElementById('btnCiudadesRefresh').onclick=","document.getElementById('ciuQ').addEventListener");
 vm.runInContext(handler,h.ctx);
 assert.equal(h.requests.length,0);
 h.ctx.fetch=async(...args)=>{h.requests.push(args);return Response.json({success:true,...h.ctx.GH_DAILY_ENTRY195.territory});};
 const refresh=h.get('btnCiudadesRefresh');
 h.get('ghTerrRecovery').hidden=false;
 await Promise.all([refresh.onclick(),refresh.onclick()]);
 assert.equal(h.get('ghTerrRecovery').hidden,true);assert.equal(h.requests.length,1);assert.match(h.requests[0][0],/superadmin\/territory$/);assert.equal(h.ctx.GH_CITIES.length,2);
});
test('buscar con acentos y seleccionar ciudad sólo opera sobre la lista cargada',async()=>{
 const h=fixture();await h.ctx.ghCargarCiudades();h.get('ciuQ').value='chascomus';h.ctx.ghRenderCiudades();assert.match(h.get('ciuResultados').innerHTML,/Chascomús/);assert.doesNotMatch(h.get('ciuResultados').innerHTML,/Dolores/);
 h.get('ciuQ').value='';h.ctx.ghSeleccionarCiudad('DOL');h.ctx.ghRenderCiudades();assert.match(h.get('ciudadDetalle').innerHTML,/Argentina/);assert.match(h.get('ciudadDetalle').innerHTML,/Buenos Aires/);assert.match(h.get('ciudadDetalle').innerHTML,/Dolores/);assert.equal(h.requests.length,0);
});
test('edición diaria válida vacía no se interpreta como falta de datos que exige recargar',async()=>{
 const h=fixture({paises:[],provincias:[],ciudades:[]});await h.ctx.ghCargarCiudades();h.ctx.ghGoView('configuracion');await h.settle();assert.equal(h.requests.length,0);assert.equal(h.ctx.GH_CITIES.length,0);
});
test('abrir formularios de país, provincia y ciudad no crea registros; cancelar tampoco',async()=>{
 const h=fixture();await h.ctx.ghCargarCiudades();for(const kind of ['pais','provincia','ciudad']){
  h.get('ghTerrTipo').value=kind;h.get('ghTerrPais').value='AR';h.get('ghTerrProv').value='BA';h.ctx.ghTerrFormulario();
  const box=h.get('territorioAlta');assert.match(box.innerHTML,/Cancelar/);
  box.querySelector('[data-terr-nombre]').value='Prueba';box.querySelector('[data-terr-cancelar]').onclick();
  assert.equal(box.querySelector('[data-terr-nombre]').value,'');
 }assert.equal(h.requests.length,0);
});
test('cancelar una desactivación no envía escrituras',async()=>{
 const h=fixture();await h.ctx.ghCargarCiudades();h.ctx.ghSeleccionarCiudad('DOL');await h.ctx.ghCambiarEstadoCiudad();assert.equal(h.requests.length,0);assert.equal(h.ctx.GH_CITIES[0].activa,true);
});

test('las vistas se reubican sin duplicación y la administración contiene ambos grupos operativos',()=>{
 const nav=block('<nav id="ghTabs"','</nav>');
 const primary=nav.slice(0,nav.indexOf('data-gh-submenu="administracion"'));
 for(const view of ['inicio','sistema','configuracion','soporte','ventas','pruebas'])assert.match(primary,new RegExp('data-view="'+view+'"'));
 assert.doesNotMatch(primary,/data-gh-group="(?:funcionalidades|especiales)"/);
 const administration=nav.slice(nav.indexOf('data-gh-submenu="administracion"'),nav.indexOf('data-gh-submenu="funcionalidades"'));
 for(const view of ['anunciantes','suscriptores','moderadores'])assert.match(administration,new RegExp('data-view="'+view+'"'));
 for(const group of ['funcionalidades','especiales'])assert.match(administration,new RegExp('data-gh-group="'+group+'"'));
 for(const view of ['configuracion','soporte','pruebas','ventas','anunciantes','suscriptores','moderadores','eventos','promos','publicidad','actividades','empleo','farmacias','efemerides'])assert.equal([...nav.matchAll(new RegExp('data-view="'+view+'"','g'))].length,1);
});
test('las pantallas reservadas no se abren por navegación directa de un rol delegado',async()=>{
 const h=fixture();h.ctx.GH_ADMIN_ACCESS={rol:'ADMIN_LOCAL',permisos:{acciones:['Catálogos.consultar','Personal.consultar']}};
 for(const view of ['configuracion','soporte','pruebas','ciudades']){
  assert.equal(h.ctx.ghReservedViewAllowed(view),false);
  h.ctx.ghGoView(view);
 }
 h.ctx.ghSelectConfig('territorio');await h.settle();
 assert.equal(h.requests.length,0);assert.equal(h.ctx.GH_CITIES.length,0);
 assert.equal(h.ctx.ghReservedViewAllowed('anunciantes'),true);
 assert.equal(h.ctx.ghReservedViewAllowed('farmacias'),true);
});
