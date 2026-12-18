import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture,city} from '../efemerides140/fixture.mjs';
import {source} from '../observabilidad/worker-source.mjs';
const worker=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
test('252: dos países homónimos, baja sin cascadas y sincronización de ambos catálogos',async t=>{
 const h=fixture(worker.GldPublicCache119,{cities:[city('DOL')]});
 const original=globalThis.fetch;t.after(()=>{globalThis.fetch=original});globalThis.fetch=h.network;
 const call=async(path,method,body,role)=>h.call(worker.default,'/superadmin/'+path,{method,body,role});
 for(const pais_id of ['CHL','CHL2']){
  assert.equal((await call('countries/create','POST',{item:{pais_id,nombre:'Chile'}})).status,200);
 }
 assert.equal((await call('provinces/create','POST',{item:{pais_id:'CHL',provincia_id:'RM',nombre:'Metropolitana'}})).status,200);
 const del=(kind,id,confirmacion,role)=>call(kind+'/'+id,'DELETE',{id,confirmacion},role);
 for(const role of ['ADMIN_LOCAL','SUPERADMIN'])assert.ok([401,403].includes((await del('countries','CHL2','Chile',role)).status));
 assert.equal((await del('countries','CHL2','Otro')).status,409);
 assert.equal((await del('countries','CHL','Chile')).status,409);
 assert.equal((await del('provinces','P','Buenos Aires')).status,409);
 const result=await del('countries','CHL2','Chile');
 assert.equal(result.status,200,JSON.stringify(result.result));
 assert.equal((await call('countries/create','POST',{item:{pais_id:'CHL2',nombre:'Retirado'}})).status,409);
 for(const key of ['territorio:admin:v1','territorio:public:v1']){
  const packet=JSON.parse(h.kv.get(key));
  assert.deepEqual(packet.paises.filter(row=>row.nombre==='Chile').map(row=>row.pais_id),['CHL']);
  assert.ok(packet.provincias.some(row=>row.provincia_id==='RM'));
 }
 assert.equal((await call('provinces/RM','PATCH',{item:{nombre:'Región Metropolitana'}})).status,200);
 assert.equal((await del('provinces','RM','Región Metropolitana')).status,200);
 assert.equal((await del('countries','CHL','Chile')).status,200);
 assert.equal(h.counts['firestore.DELETE']||0,0);
});

test('259: completar coordenadas históricas por la misma edición territorial, sin repetir consultas ni escrituras',async t=>{
 const h=fixture(worker.GldPublicCache119,{cities:[city('DOL','Dolores'),{...city('SUSP','Dolores'),activa:false},city('DUDOSA','Ambigua')]});
 const original=globalThis.fetch;t.after(()=>{globalThis.fetch=original});
 let geographicCalls=0;
 globalThis.fetch=async(input,options)=>{
  const url=new URL(typeof input==='string'?input:input.url||String(input));
  if(url.hostname!=='apis.datos.gob.ar')return h.network(input,options);
  geographicCalls++;
  assert.equal(url.pathname,'/georef/api/v2.0/localidades');
  assert.equal(url.searchParams.get('provincia'),'Provincia');
  assert.equal(url.searchParams.get('exacto'),'true');
  const name=url.searchParams.get('nombre');
  return Response.json({total:name==='Ambigua'?2:1,localidades:[{nombre:name,provincia:{nombre:'Provincia'},centroide:{lat:-36.31,lon:-57.68}}]});
 };
 const call=(id,item,role='SUPERADMIN_PRINCIPAL')=>h.call(worker.default,'/superadmin/cities/'+id,{method:'PATCH',body:{item},role});
 const missing=await call('DOL',{coordenadas_auto:true},'ADMIN_LOCAL');
 assert.ok([401,403].includes(missing.status));assert.equal(geographicCalls,0);
 const first=await call('DOL',{coordenadas_auto:true});
 assert.equal(first.status,200,JSON.stringify(first.result));assert.equal(first.result.ciudad.latitud,-36.31);assert.equal(first.result.ciudad.longitud,-57.68);
 assert.equal(first.result.ciudad.ciudad_id,'DOL');assert.equal(first.result.ciudad.provincia_id,'P');
 assert.equal(h.docs.get('ciudades/DOL').fields.latitud.doubleValue,-36.31);
 assert.equal(h.docs.get('ciudades/DOL').fields.longitud.doubleValue,-57.68);
 assert(!Object.hasOwn(h.docs.get('ciudades/DOL').fields,'coordenadas_auto'));
 assert.equal(h.packet().ciudades.find(c=>c.ciudad_id==='DOL').latitud,-36.31);
 assert.equal(geographicCalls,1);
 h.reset();
 const repeat=await call('DOL',{coordenadas_auto:true});
 assert.equal(repeat.status,200);assert.equal(repeat.result.updated,false);assert.equal(geographicCalls,1);
 assert.equal(h.counts['firestore.PATCH']||0,0);assert.equal(h.counts['kv.put']||0,0);
 const suspended=await call('SUSP',{coordenadas_auto:true});
 assert.equal(suspended.status,200);assert.equal(suspended.result.ciudad.activa,false);assert(!h.packet().ciudades.some(c=>c.ciudad_id==='SUSP'));
 h.reset();
 const ambiguous=await call('DUDOSA',{coordenadas_auto:true});assert.equal(ambiguous.status,422);assert.equal(h.counts['firestore.PATCH']||0,0);
 for(const bad of [{latitud:91,longitud:0},{latitud:0},{latitud:'0',longitud:0},{latitud:0,longitud:181}]){
  assert.equal((await call('DOL',bad)).status,422);
 }
 assert.equal(h.counts['firestore.PATCH']||0,0);
 assert.equal((await call('FALTANTE',{coordenadas_auto:true})).status,404);
 assert.equal(geographicCalls,3);
 const manual=await call('DOL',{latitud:0,longitud:0});assert.equal(manual.status,200);assert.equal(manual.result.ciudad.latitud,0);assert.equal(manual.result.ciudad.longitud,0);
 assert.equal(h.packet().ciudades.find(c=>c.ciudad_id==='DOL').longitud,0);assert.equal(geographicCalls,3);
});

test('267: alta, edición, no-op y conflicto territorial usan la revisión de la copia, nunca GET de Firestore',async t=>{
 const h=fixture(worker.GldPublicCache119,{cities:[city('DOL','Dolores')]});const original=globalThis.fetch;t.after(()=>{globalThis.fetch=original});globalThis.fetch=h.network;
 const call=(path,method,item)=>h.call(worker.default,'/superadmin/'+path,{method,body:{item}});
 h.reset();const created=await call('countries/create','POST',{pais_id:'CHL',nombre:'Chile'});
 assert.equal(created.status,200,JSON.stringify(created.result));assert.equal(h.counts['firestore.GET']||0,0);
 h.reset();const edit=await call('cities/DOL','PATCH',{latitud:-36.3,longitud:-57.6});
 assert.equal(edit.status,200,JSON.stringify(edit.result));assert.equal(h.counts['firestore.GET']||0,0);
 h.reset();const same=await call('cities/DOL','PATCH',{latitud:-36.3,longitud:-57.6});assert.equal(same.result.updated,false);assert.equal(h.counts['firestore.GET']||0,0);assert.equal(h.counts['firestore.PATCH']||0,0);assert.equal(h.counts['kv.put']||0,0);
 const source=h.docs.get('ciudades/DOL');source.updateTime='2026-10-25T00:10:00.000Z';
 h.reset();const conflict=await call('cities/DOL','PATCH',{latitud:0,longitud:0});assert.equal(conflict.status,409,JSON.stringify(conflict.result));assert.equal(h.counts['firestore.GET']||0,0);assert.equal(h.counts['kv.put']||0,0);
 assert.equal(h.snapshot().pending,null);
 h.reset();const other=await call('countries/CHL','PATCH',{nombre:'Chile editado'});assert.equal(other.status,200,JSON.stringify(other.result));assert.equal(h.counts['firestore.GET']||0,0);
});
