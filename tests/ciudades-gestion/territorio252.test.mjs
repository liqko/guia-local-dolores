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
