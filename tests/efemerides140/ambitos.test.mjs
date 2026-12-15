import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const source=await readFile(new URL('../../worker/worker.txt',import.meta.url),'utf8');
const w=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {efemPermisos,efemContract251,normalizeEfemCommercial251,efemCatalog251,canSee2,targetsFor,efemSaveV3,efemToggleV3,efemDeleteV3,rebuildEfemeridesAllV3,efemeridesPanelData,efemDelegatedModules251,publicRelation155,teamFeatures249};').toString('base64'));
const territory={paises:[{pais_id:'AR'},{pais_id:'UY'}],provincias:[{provincia_id:'BA',pais_id:'AR'},{provincia_id:'MO',pais_id:'UY'}],ciudades:[{ciudad_id:'DOL',provincia_id:'BA',pais_id:'AR'},{ciudad_id:'CAS',provincia_id:'BA'},{ciudad_id:'MVD',provincia_id:'MO',pais_id:'UY'}]};
const national={tipo:'NACIONAL',pais_id:'AR'},local={tipo:'LOCAL',ciudad_id:'DOL'},prov={tipo:'PROVINCIAL',provincia_id:'BA'};
const canonical=(ambitos,extra={})=>({funcionalidades:['EFEMERIDES'],funcionalidades_config:{EFEMERIDES:{ambitos,...extra}}});
test('concesiones históricas: tres ámbitos, sin acceso nacional nuevo',()=>{
 const a={funcionalidades:['EFEMERIDES_GRL','EFEMERIDES_PROVINCIAL','EFEMERIDES_LOCAL'],funcionalidades_config:{EFEMERIDES_PROVINCIAL:{provincias:['BA']},EFEMERIDES_LOCAL:{ciudades:['DOL']}}};
 const p=w.efemPermisos(a);
 for(const row of [{tipo:'GENERAL'},prov,local])assert.equal(w.canSee2(row,p),true);
 for(const row of [national,{tipo:'LOCAL',ciudad_id:'CAS'},{tipo:'PROVINCIAL',provincia_id:'MO'}])assert.equal(w.canSee2(row,p),false);
 const patch={funcionalidades:['EFEMERIDES','EVENTOS']};w.normalizeEfemCommercial251(a,patch);
 assert.deepEqual(patch.funcionalidades,['EVENTOS','EFEMERIDES']);
 assert.deepEqual(w.efemPermisos({...a,...patch}),p);
 assert.deepEqual(Object.keys(patch.funcionalidades_config),['EFEMERIDES']);
 assert.equal(a.funcionalidades.length,3);
 const disabled={funcionalidades:[]};w.normalizeEfemCommercial251({...a,...patch},disabled);
 assert.equal(w.canSee2(local,w.efemPermisos({...a,...patch,...disabled})),false);
});
test('país autorizado, revocación canónica y administrador local',()=>{
 const a=canonical(['NACIONAL'],{paises:['AR']});
 assert.equal(w.canSee2(national,w.efemPermisos(a)),true);
 for(const row of [{tipo:'NACIONAL',pais_id:'UY'},{tipo:'NACIONAL'},local,{tipo:'GENERAL'}])assert.equal(w.canSee2(row,w.efemPermisos(a)),false);
 assert.equal(w.canSee2(national,w.efemPermisos({...a,funcionalidades:['EFEMERIDES_GRL'],efemerides_grl:true})),false);
 const p=w.efemPermisos({rol:'ADMIN_LOCAL',ciudades:['DOL']},'admin');
 assert.equal(w.canSee2(local,p),true);assert.equal(w.canSee2(national,p),false);
});
test('catálogo único, precedencia canónica sin modificar registros',()=>{
 const rows=[{id:'EFEMERIDES_GRL',activo:true},{id:'EFEMERIDES_LOCAL',activo:true},{id:'EVENTOS',activo:true}];
 const out=w.efemCatalog251(rows);assert.equal(out.length,2);assert.equal(out.find(r=>r.id==='EFEMERIDES').activo,true);assert.equal(rows.length,3);
 assert.equal(w.efemCatalog251([...rows,{id:'EFEMERIDES',activo:false}]).find(r=>r.id==='EFEMERIDES').activo,false);
});
test('publicación territorial: cuatro ámbitos y país heredado de provincia',()=>{
 for(const [row,ids] of [[{tipo:'GENERAL'},['DOL','CAS','MVD']],[national,['DOL','CAS']],[prov,['DOL','CAS']],[local,['DOL']],[{tipo:'NACIONAL'},[]]])assert.deepEqual([...w.targetsFor(row,territory)],ids);
});
test('CRUD nacional, rechazo territorial, retirada y una sola lectura de catálogo por alta',async()=>{
 const records=new Map(),packets=new Map([['territorio:public:v1',territory]]),reads=[],writes=[],veto=[];
 const db={get:async(c,id)=>records.get(id),patch:async(c,id,patch)=>{const row={...records.get(id),...patch};records.set(id,row);writes.push(id);return row;},delete:async(c,id)=>records.delete(id),queryEqual:async(c,k,v)=>[...records.values()].filter(r=>r[k]===v),listCollection:async()=>[...records.values()]};
 const cache={get:async k=>{reads.push(k);return packets.get(k)},put:async(k,v)=>packets.set(k,v),efemBookSync239:async v=>{veto.push(v);return {generation:1}}};
 const permisos=w.efemPermisos(canonical(['NACIONAL'],{todos_paises:true}));
 const args={db,cache,advertiserId:'A',permisos};
 const body={...national,titulo:'Fecha nacional',nombre:'Fecha nacional',tipo_fecha:'FIJA',mes:5,dia:25,activo:true};
 const out=await w.efemSaveV3({...args,body});const id=out.efemeride.efemeride_id;
 const cityRows=city=>packets.get('efemerides:city:v2:'+city)?.efemerides||[];
 assert.equal(reads.filter(x=>x==='territorio:public:v1').length,1);
 assert.equal(cityRows('DOL').length,1);assert.equal(cityRows('CAS').length,1);assert.equal(cityRows('MVD').length,0);
 assert.equal(veto[0].entry.scope,'NACIONAL:AR');
 await assert.rejects(w.efemSaveV3({...args,body:{...body,pais_id:'XX'}}),/Territorio/);assert.equal(writes.length,1);
 await w.efemSaveV3({...args,body:{efemeride_id:id,pais_id:'UY'}});
 assert.equal(cityRows('DOL').length,0);assert.equal(cityRows('MVD').length,1);
 const panel=await w.efemeridesPanelData({db,permisos:async()=>w.efemPermisos(canonical(['NACIONAL'],{paises:['AR']})),advertiserId:'A',canSee:w.canSee2});assert.equal(panel.efemerides.length,0);
 await w.efemToggleV3({...args,id,activo:false});assert.equal(cityRows('MVD').length,0);
 await w.efemToggleV3({...args,id,activo:true});assert.equal(cityRows('MVD').length,1);
 await w.efemDeleteV3({...args,id});assert.equal(cityRows('MVD').length,0);assert.equal(records.size,0);
});

test('reconstrucción de paquetes: mismos límites territoriales sin filas inactivas',async()=>{
 const rows=[{efemeride_id:'G',tipo:'GENERAL'},{efemeride_id:'N',...national},{efemeride_id:'P',...prov},{efemeride_id:'L',...local},{efemeride_id:'X',...national,activo:false}];
 const packets=new Map(),reads=[];
 const db={listCollection:async name=>{reads.push(name);return rows}};
 const cache={get:async key=>{reads.push(key);return territory;},put:async(key,value)=>packets.set(key,value)};
 await w.rebuildEfemeridesAllV3({db,cache});
 const ids=city=>packets.get('efemerides:city:v2:'+city).efemerides.map(r=>r.efemeride_id);
 assert.deepEqual(ids('DOL'),['G','N','P','L']);assert.deepEqual(ids('CAS'),['G','N','P']);assert.deepEqual(ids('MVD'),['G']);
 assert.deepEqual(reads,['efemerides_bis','territorio:public:v1']);
});
test('calendario Usuario: reconoce los cuatro ámbitos y conserva las fechas históricas',async()=>{
 const script=await readFile(new URL('../../plataforma/efemerides-calendario.js',import.meta.url),'utf8'),context=vm.createContext({});
 vm.runInContext(script,context);
 const calendar=context.GLDEphemeridesCalendar,date=new Date(2026,4,25);
 for(const row of [{tipo:'GENERAL'},national,prov,local]){
  assert.equal(calendar.scope(row),row.tipo);assert.equal(calendar.matches({...row,tipo_fecha:'FIJA',mes:5,dia:25},date),true);
 }
 assert.equal(calendar.scope({}), 'GENERAL');
 assert.equal(calendar.matches({tipo:'NACIONAL',tipo_fecha:'FIJA',mes:5,dia:25},date),false);
 assert.equal(calendar.matches({...national,tipo_fecha:'FIJA',mes:5,dia:25,activo:false},date),false);
});

test('permisos de equipo históricos se presentan con una sola función sin cambiar otras concesiones',()=>{
 const historic='EVENTOS, EFEMERIDES_LOCAL, EFEMERIDES_PROVINCIAL';
 assert.deepEqual(w.efemDelegatedModules251(historic),['EFEMERIDES','EVENTOS']);
 assert.equal(w.publicRelation155({permisos:historic}).permisos,'EFEMERIDES, EVENTOS');
 assert.equal(w.publicRelation155({permisos:'PROMOS, EVENTOS'}).permisos,'PROMOS, EVENTOS');
 const modules=w.teamFeatures249({funcionalidades:['EFEMERIDES_LOCAL','EFEMERIDES_PROVINCIAL','EVENTOS']});
 assert.equal(modules.filter(x=>x.startsWith('EFEMERIDES')).length,1);
 assert.ok(modules.includes('EFEMERIDES')&&modules.includes('EVENTOS'));
});
