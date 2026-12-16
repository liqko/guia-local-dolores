import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

// El editor territorial vive en Gran Hermano (administracion.html).
const html=readFileSync('plataforma/administracion.html','utf8');
const territory=readFileSync('plataforma/ciudad-etiqueta.js','utf8');
const a=html.indexOf('const GH_CITY_EDIT_PENDING='),b=html.indexOf('function ghRenderTodo()',a);
assert(a>=0&&b>a,'Editor territorial encontrado');
const block=html.slice(a,b);
const clickStart=html.indexOf("document.getElementById('ciuResultados').addEventListener('click'");
const clickEnd=html.indexOf("\n});",clickStart)+4;
assert(clickStart>=0&&clickEnd>clickStart,'Acción real del resultado territorial encontrada');
const click=html.slice(clickStart,clickEnd);
function setup({confirms=[],prompts=[],steps=[],select=true}={}){
 const calls=[],alerts=[],controls={
  // El selector de edición es independiente del resultado de búsqueda.
  ciuSelect:{value:'OTRA-CIUDAD',innerHTML:''},
  ciuQ:{value:'General Belgranno'},
  ciuResultados:{innerHTML:'',addEventListener(event,handler){assert.equal(event,'click');this.click=handler;}},
  ghTerrPage:{textContent:''},ghTerrPrev:{disabled:false},ghTerrNext:{disabled:false},
  ciudadDetalle:{innerHTML:'',textContent:'',querySelector(selector){
   const id=selector.slice(1);
   if(!this.innerHTML.includes('id="'+id+'"'))return null;
   return controls[id]??(controls[id]={});
  }},
  ghTerrRecovery:{hidden:true},
  ghCiudadEstadoEdicion:{textContent:''}
 };
 const original={ciudad_id:'CITY-TEST',ciudad_visible:'General Belgranno',nombre:'General Belgranno',ciudad:'General Belgranno',pais_id:'AR',provincia_id:'BA',activa:true};
 const ctx={
  document:{getElementById:id=>controls[id]||null},
  GH_CITIES:[original],
  GH_TERRITORY_PENDING195:null,
  GH_TERRITORY_PENDING:new Set(),
  GH_PROVINCES:[{provincia_id:'BA',pais_id:'AR',nombre:'Buenos Aires'}],
  GH_COUNTRIES:[{pais_id:'AR',nombre:'Argentina'}],
  GH_ADMIN_ACCESS:{rol:'SUPERADMIN_PRINCIPAL'},
  TERRITORY_API_ORIGIN:'https://worker.test',
  TOKEN:'test-token',
  ghNorm:s=>String(s).toLowerCase(),
  esc:s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;'),
  informarAltura:()=>{},ghInvalidarCatalogoPublicoCiudades:()=>{},
  alert:m=>alerts.push(m),
  confirm:()=>confirms.length?confirms.shift():true,
  prompt:()=>prompts.shift()??null,
  fetch:async(url,opts)=>{
   calls.push({url,opts});
   if(opts.method==='PATCH'){
    const patch=JSON.parse(opts.body).item;
    const current=ctx.GH_CITIES.find(row=>row.ciudad_id===patch.ciudad_id);
    assert(current,'La edición opera sobre la ciudad existente');
    return {ok:true,json:async()=>({success:true,ciudad:{...current,...patch}})};
   }
   const next=steps.shift();return {ok:next.status<400,json:async()=>next.body};
  },
  Set,Promise,Object,JSON,String,Error
 };
 ctx.window=ctx;
 vm.createContext(ctx);
 vm.runInContext(territory,ctx);
 vm.runInContext(block,ctx);
 vm.runInContext(click,ctx);
 ctx.ghRenderBusquedaCiudades();
 assert.match(controls.ciuResultados.innerHTML,/data-ciudad-id="CITY-TEST"/);
 if(select){
  controls.ciuResultados.click({target:{closest(selector){assert.equal(selector,'button[data-ciudad-id]');return {dataset:{ciudadId:'CITY-TEST'}};}}});
  assert.match(controls.ciudadDetalle.innerHTML,/CITY-TEST/);
  assert.equal(controls.ciuSelect.value,'OTRA-CIUDAD','La selección del buscador no modifica el formulario de edición');
  assert.equal(calls.length,0,'Buscar y elegir una ciudad no consulta el servidor');
 }
 return {ctx,calls,alerts,controls};
}

// Ninguna mutación puede comenzar sin seleccionar un resultado.
{
 const {ctx,calls}=setup({select:false});
 await ctx.ghCambiarEstadoCiudad();
 await ctx.ghEliminarCiudad146();
 assert.equal(calls.length,0,'El selector de edición no autoriza una operación del detalle');
}
// Cambiar el estado no edita la identidad ni las relaciones y no recarga el catálogo.
{
 const {ctx,calls,alerts,controls}=setup();
 await controls.ghCiudadActivar.onclick();
 assert.equal(calls.length,1,'Desactivar requiere un solo PATCH');
 assert.equal(calls[0].opts.method,'PATCH');
 const item=JSON.parse(calls[0].opts.body).item;
 assert.deepEqual(item,{ciudad_id:'CITY-TEST',activa:false},'El PATCH sólo modifica estado');
 assert.equal(ctx.GH_CITIES[0].ciudad_visible,'General Belgranno');
 assert.equal(ctx.GH_CITIES[0].provincia_id,'BA');
 assert.equal(ctx.GH_CITIES[0].pais_id,'AR');
 assert.equal(ctx.GH_CITIES[0].activa,false);
 await controls.ghCiudadActivar.onclick();
 assert.equal(calls.length,2,'Reactivar requiere un solo PATCH');
 assert.equal(ctx.GH_CITIES[0].activa,true);
 assert.equal(ctx.GH_CITIES[0].ciudad_visible,'General Belgranno');
 assert.equal(ctx.GH_CITIES[0].provincia_id,'BA');
 assert.equal(ctx.GH_CITIES[0].pais_id,'AR');
 assert.equal(alerts.length,0);
}
// La carga territorial en curso bloquea mutaciones simultáneas.
{
 const {ctx,calls}=setup();
 ctx.GH_TERRITORY_PENDING.add('coordenadas259');
 await ctx.ghCambiarEstadoCiudad();await ctx.ghEliminarCiudad146();
 assert.equal(calls.length,0,'Sin mutaciones durante completado de coordenadas');
}
// La simulación bloquea cualquier dependencia sin ejecutar la baja.
{
 const {ctx,calls,alerts,controls}=setup({steps:[{status:200,body:{success:true,plan_id:'PLAN-1',inventario:{'eventos.ciudad_id':2}}}]});
 await controls.ghCiudadEliminar.onclick();assert.equal(calls.length,2);assert.match(alerts.at(-1),/eventos.ciudad_id/);assert.equal(ctx.GH_CITIES.length,1);
}
{
 const {ctx,calls,alerts,controls}=setup({prompts:['General Belgranno'],steps:[{status:200,body:{success:true,plan_id:'PLAN-1',inventario:{}}},{status:200,body:{success:true,eliminada:true}}]});
 await controls.ghCiudadEliminar.onclick();assert.equal(calls.length,3);
 assert.equal(JSON.parse(calls[1].opts.body).modo,'simular');
 assert.deepEqual(JSON.parse(calls[2].opts.body),{modo:'ejecutar',plan_id:'PLAN-1',confirmacion:'General Belgranno'});
 assert.equal(ctx.GH_CITIES.length,0);assert.match(alerts.at(-1),/Ciudad eliminada/);
}
// Nombre distinto: no se ejecuta; la ciudad queda suspendida y sin borrar.
{
 const {ctx,calls,alerts}=setup({prompts:['otra'],steps:[{status:200,body:{success:true,plan_id:'PLAN-1',inventario:{}}}]});
 await ctx.ghEliminarCiudad146();
 assert.equal(calls.length,2,'sólo suspensión e inventario');assert.match(alerts[0],/No se eliminó nada/);assert.equal(ctx.GH_CITIES.length,1);
}
// Cancelar en el inventario: tampoco se ejecuta.
{
 const {ctx,calls}=setup({confirms:[true,false],steps:[{status:200,body:{success:true,plan_id:'PLAN-1',inventario:{}}}]});
 await ctx.ghEliminarCiudad146();assert.equal(calls.length,2);
}
// Reintento tras una interrupción: continúa con el plan en curso.
{
 const {ctx,calls}=setup({prompts:['General Belgranno'],steps:[{status:409,body:{success:false,code:'CITY_DELETION_IN_PROGRESS',plan_id:'PLAN-9'}},{status:200,body:{success:true,eliminada:true}}]});
 ctx.GH_CITIES[0].activa=false;await ctx.ghEliminarCiudad146();
 assert.equal(calls.length,2,'sin nueva suspensión');assert.equal(JSON.parse(calls[1].opts.body).plan_id,'PLAN-9');assert.equal(ctx.GH_CITIES.length,0);
}
// Un rol de administración general no puede iniciar la suspensión para borrar.
{
 const {ctx,calls}=setup();
 ctx.GH_ADMIN_ACCESS.rol='SUPERADMIN';
 await ctx.ghEliminarCiudad146();
 assert.equal(calls.length,0);
}
console.log('PASS desactivar/reactivar; eliminación con suspensión, inventario, confirmación escrita, lotes y reintento sobre administracion.html');
