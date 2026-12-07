import vm from 'node:vm';
import {accessBinding201} from './access-fixture201.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {source} from './worker-source.mjs';
const w=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {ghFixedPacket169,gldFuncPacket166,gldLeerPrecios162,gldCoefRead173,ghConfirmedFixed195,ghFixedForRole195,gldRutaPreciosAdmin162,gldFuncEndpoint166,gldCoefAdmin173,ghFixedEndpoint169,issue2,saveAdminCatalogV2,listAdminCatalogV2,recoverPromoCategories129,categoryFrom,getPublicidadCatalogs};').toString('base64'));
test('configuración, resumen y valores reutilizan los mismos paquetes; configuración comercial mantiene su propio documento',async()=>{
 const values=new Map([['admin:catalogs:v2',{}]]),reads=[];
 const cache={get:async key=>structuredClone(values.get(key)||null),put:async(key,value)=>values.set(key,structuredClone(value))};
 const db={get:async(c,id)=>{reads.push([c,id]);if(id==='FUNCIONALIDADES')return {revision:4,reglas:{PUBLICIDAD:{posiciones_max:3}}};if(id==='CATALOGO')return {revision:2,precios:{}};if(id==='COEFICIENTES_COMERCIALES')return {revision:7,levels:{}};throw Error('Lectura no esperada '+c+'/'+id);}};
 let packet=await w.ghFixedPacket169({cache,db});assert.equal(packet.reglas.reglas.PUBLICIDAD.posiciones_max,3);
 assert.deepEqual(reads,[['configuracion_plataforma','FUNCIONALIDADES'],['planes_precios','CATALOGO']]);
 // Las pestañas independientes consumen las mismas reglas y precios existentes.
 await Promise.all([w.ghFixedPacket169({cache,db}),w.gldFuncPacket166(cache,db,true),w.gldLeerPrecios162({cache,db,reconstruir:true})]);
 assert.equal(reads.length,2);
 await w.gldCoefRead173({cache,db,rebuild:true});await w.gldCoefRead173({cache,db,rebuild:true});assert.equal(reads.length,3);
 // Simula la publicación que hace el guardado: modifica la copia común e invalida el paquete derivado.
 values.set('admin:functional-settings:v1',{revision:5,reglas:{PUBLICIDAD:{posiciones_max:6}}});values.delete('admin:gh:fixed:v169');
 packet=await w.ghFixedPacket169({cache,db});assert.equal(packet.reglas.reglas.PUBLICIDAD.posiciones_max,6);assert.equal(reads.length,3);
});

test('GET comercial usa únicamente la edición privada confirmada, incluida la anterior; coeficientes reservados al principal',async t=>{
 const fixed={version:169,catalogos:{niveles_anunciante:[{nivel_id:'NIVEL_6'}]},reglas:{revision:4,reglas:{PUBLICIDAD:{posiciones_max:3}}},precios:{revision:2,precios:{niveles:{'6':{importe:1234}},funcionalidades:{},adicionales:{}}},coeficientes:{revision:7,levels:{'6':{'1':10}},configured:true}};
 let edition={preparado:false,ultimo:{preparado:true,admin:{fixed}}},reads=0;
 const env={SERVER_SECRET:'fixture-comercial',GLD_PUBLIC_CACHE:{idFromName:n=>n,get(n){assert.equal(n,'city-book-shared-v1');return {async fetch(req){const body=await req.json();assert.equal(body.action,'read');reads++;return Response.json({value:edition,metrics:{rows_read:1,rows_written:0}});}};}}};
 env.GLD_PUBLIC_CACHE=accessBinding201(w,env,env.GLD_PUBLIC_CACHE,t);
 const forbidden=new Proxy({},{get(){throw Error('Una consulta publicada no puede usar KV ni Firestore');}});
 const invoke=async(path,fn,rol='SUPERADMIN_PRINCIPAL')=>{
  const token=await w.issue2(env,{sid:'fixture-'+rol,rol});
  const request=new Request('https://test.invalid'+path,{headers:{Authorization:'Bearer '+token}});
  return fn({path,request,env,cache:forbidden,db:forbidden});
 };
 const prices=await (await invoke('/superadmin/catalogs/prices',w.gldRutaPreciosAdmin162)).json();
 assert.equal(prices.precios.niveles['6'].importe,1234);
 assert.equal(prices.source,'private-daily');
 const rules=await (await invoke('/superadmin/catalogs/functional-settings',w.gldFuncEndpoint166)).json();
 assert.equal(rules.reglas.PUBLICIDAD.posiciones_max,3);
 const coeff=await (await invoke('/superadmin/sales/coefficients',w.gldCoefAdmin173)).json();
 assert.equal(coeff.levels['6']['1'],10);
 const secondary=await (await invoke('/superadmin/gh/fixed',w.ghFixedEndpoint169,'SUPERADMIN')).json();
 assert.equal(secondary.coeficientes,undefined);assert.equal(secondary.precios.revision,2);
 assert.equal((await invoke('/superadmin/sales/coefficients',w.gldCoefAdmin173,'SUPERADMIN')).status,403);
 assert.equal(reads,4);
 edition={preparado:false};await assert.rejects(invoke('/superadmin/catalogs/prices',w.gldRutaPreciosAdmin162),/edición privada confirmada/);
});
test('cliente comercial no solicita valores al abrir; un fallo no se marca como carga terminada',async()=>{
 const html=await readFile(new URL('../../plataforma/administracion.html',import.meta.url),'utf8');
 const extract=(start,end)=>{const i=html.indexOf(start),j=html.indexOf(end,i+1);assert(i>=0&&j>i);return html.slice(i,j);};
 const nodes=new Map();const get=id=>{if(!nodes.has(id))nodes.set(id,{dataset:{},textContent:'',disabled:false});return nodes.get(id);};
 let rendered=0;
 const context={GH_FIXED_PACKET169:{},GH_CATALOG_CACHE:{niveles_anunciante:[]},GH_FUNC_GLOBAL166:{reglas:{}},GH_PRECIOS_ESTADO162:{revision:3,precios:{niveles:{},funcionalidades:{},adicionales:{}}},document:{getElementById:get},ghRenderResumenNiveles108(){rendered++},ghRenderResumenFuncionesVentas(){rendered++},ghAdRender176(){},ghCotizarAdicionalesArmar181(){},ghAdminRequest_(){throw Error('No consultar otra fuente')}};
 vm.createContext(context);
 vm.runInContext(extract('async function ghCargarPrecios162(){','\nlet GH_COTIZACION171')+'\n'+extract('async function ghCargarResumenNiveles(){','\n\n\n/* Definición de roles')+'\n'+extract('function ghVentasCargar172(){','\nconst GH_COTIZAR_FUNC_ID189'),context);
 context.ghVentasCargar172();await new Promise(setImmediate);
 assert.equal(get('view-ventas').dataset.loaded,'1');assert.equal(get('ghGuardarTodosPrecios162').disabled,false);assert.equal(rendered,2);
 context.ghVentasCargar172();await new Promise(setImmediate);assert.equal(rendered,2);
 get('view-ventas').dataset.loaded='0';context.GH_PRECIOS_ESTADO162=null;
 context.ghVentasCargar172();await new Promise(setImmediate);
 assert.equal(get('view-ventas').dataset.loaded,'0');assert.equal(get('ghGuardarTodosPrecios162').disabled,true);assert.equal(rendered,4);
});

test('Promociones: recuperación conserva IDs y estados; alta, edición, pausa, reactivación y baja lógica usan el catálogo común',async()=>{
 const initial=[{categoria_id:'OLD',nombre:'Existente',activo:true},{categoria_id:'PAUSED',nombre:'Pausada',activo:false}];
 const values=new Map([['admin:catalogs:v2',{version:2}],['catalogs:promos:v1',{categorias:[initial[0]]}]]);
 const persisted=new Map(initial.map(x=>[x.categoria_id,structuredClone(x)]));
 const counts={source:0,writes:0,puts:0,del:0};
 const cache={get:async k=>structuredClone(values.get(k)??null),put:async(k,v)=>{counts.puts++;values.set(k,structuredClone(v));},del:async k=>{counts.del++;values.delete(k);}};
 const db={listCollection:async c=>{assert.equal(c,'promos_categorias');counts.source++;return [...persisted.values()].map(x=>structuredClone(x));},patch:async(c,id,patch,options)=>{assert.equal(c,'promos_categorias');assert.equal(options.mustExist,persisted.has(id));if(!persisted.has(id))assert.equal(options.mustNotExist,true);counts.writes++;const saved={...persisted.get(id),...patch};persisted.set(id,saved);return saved;}};
 const list=()=>w.listAdminCatalogV2({cache,tipo:'promos_categorias'});
 const save=item=>w.saveAdminCatalogV2({db,cache,tipo:'promos_categorias',item});
 const active=()=>cache.get('catalogs:promos:v1');
 assert.equal((await list()).success,false);
 await assert.rejects(save({categoria_id:'NEW',nombre:'Nueva',activo:true}),/todavía no está preparado/);
 assert.equal(counts.writes,0);
 assert.equal(await w.recoverPromoCategories129({db,cache,admin:await cache.get('admin:catalogs:v2')}),true);
 assert.equal(await w.recoverPromoCategories129({db,cache,admin:await cache.get('admin:catalogs:v2')}),false);
 assert.equal(counts.source,1);assert.equal(counts.writes,0);
 assert.deepEqual((await list()).results.map(x=>x.categoria_id).sort(),['OLD','PAUSED']);
 assert.equal(w.categoryFrom(await active(),'PAUSED'),null);
 await save({categoria_id:'NEW',nombre:'Nueva',activo:true});
 await save({categoria_id:'OLD',nombre:'Renombrada'});
 assert.equal(w.categoryFrom(await active(),'OLD').nombre,'Renombrada');
 const before={...counts};await save({categoria_id:'OLD',nombre:'Renombrada'});assert.deepEqual(counts,before);
 await save({categoria_id:'OLD',activo:false});assert.equal(w.categoryFrom(await active(),'OLD'),null);
 assert.equal((await list()).results.find(x=>x.categoria_id==='OLD').activo,false);
 await save({categoria_id:'OLD',activo:true});assert.equal(w.categoryFrom(await active(),'OLD').nombre,'Renombrada');
 await save({categoria_id:'OLD',eliminado:true});
 assert.equal(w.categoryFrom(await active(),'OLD'),null);assert.equal(persisted.get('OLD').eliminado,true);assert.equal(persisted.get('OLD').activo,false);
 assert.equal(persisted.get('OLD').categoria_id,'OLD');assert.equal(counts.source,1);assert.equal(counts.writes,5);
 await assert.rejects(save({categoria_id:'OLD',activo:true}),/referencias históricas/);
 values.set('catalogs:publicidad:v1',{ubicaciones:[{ubicacion_id:'P',modulo:'PROMOCIONES',activo:true}],categorias:[{ubicacion_id:'P',categoria_id:'OLD',categoria_key:'P:OLD',activo:true}]});
 const ads=await w.getPublicidadCatalogs(cache);
 assert.equal(ads.categorias.find(x=>x.categoria_key==='P:OLD').categoria_heredada,true);
 assert.equal(ads.categorias.find(x=>x.categoria_key==='P:NEW').categoria_heredada,undefined);
});

test('Anunciante y Usuario conservan identidad de categoría sin agrupar por nombre; pausa y baja no son opciones de alta',async()=>{
 const [login,promos]=await Promise.all(['login.html','promos.html'].map(file=>readFile(new URL('../../plataforma/'+file,import.meta.url),'utf8')));
 const extract=(html,start,end)=>{const i=html.indexOf(start),j=html.indexOf(end,i+1);assert(i>=0&&j>i);return html.slice(i,j);};
 const context=vm.createContext({});
 vm.runInContext(extract(login,'function promoCategoryRows(items){','function promoFillCategorySelect')+extract(promos,'function promoCategoryKey(row){','// Render categories bar with logo at start'),context);
 const rows=[{categoria_id:'CAT1',nombre:'Nuevo nombre',activo:true},{categoria_id:'CAT2',nombre:'Nuevo nombre',activo:true},{categoria_id:'CAT3',nombre:'Pausada',activo:false},{categoria_id:'CAT4',nombre:'Eliminada',eliminado:true}];
 assert.deepEqual(JSON.parse(JSON.stringify(context.promoCategoryRows(rows))),[{id:'CAT1',label:'Nuevo nombre'},{id:'CAT2',label:'Nuevo nombre'}]);
 const historical=[{categoria_id:'CAT1',categoria:'Anterior'},{categoria_id:'CAT1',categoria:'Nuevo nombre'},{categoria_id:'CAT2',categoria:'Nuevo nombre'}];
 const groups=context.promoCategoryGroups(historical);
 assert.equal(groups.size,2);assert.equal(groups.get('id:CAT1').aliases.size,2);assert.equal(context.promoCategoryKey(historical[0]),context.promoCategoryKey(historical[1]));assert.notEqual(context.promoCategoryKey(historical[1]),context.promoCategoryKey(historical[2]));
});
