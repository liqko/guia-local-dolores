'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const raw=fs.readFileSync('worker/worker.txt','utf8');
const sf=ts.createSourceFile('worker.js',raw,ts.ScriptTarget.ESNext,true,ts.ScriptKind.JS);
const functions=Object.fromEntries(sf.statements.filter(ts.isFunctionDeclaration).filter(n=>n.name).map(n=>[n.name.text,n]));
const fields=functions.fieldsFromFs,from=functions.fromFs;
assert.ok(fields&&from,'Funciones reales de conversión Firestore');
test('Firestore: el contrato admite mapas y ausencia de campos, no arreglos ni cadenas',()=>{
 const tags=ts.getJSDocParameterTags(fields.parameters[0]);
 assert.equal(tags.length,1);
 const type=tags[0].typeExpression.type.getText(sf);
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'gld-contract-'));
 try{
  const file=path.join(tmp,'contract.js');
  const lines=[
   '/** @typedef {Record<string, unknown>} GLDRecord228 */',
   '/** @param {'+type+'} fields */',
   'function convert(fields) {}',
   'convert({a:{stringValue:"x"}, b:{integerValue:"2"}});',
   'convert({}); convert(null); convert(undefined);',
   'convert(["x"]);',
   'convert([]);',
   'convert("x");'
  ];
  fs.writeFileSync(file,lines.join('\n'));
  const program=ts.createProgram([file],{allowJs:true,checkJs:true,noEmit:true,strict:true,skipLibCheck:true,target:ts.ScriptTarget.ES2022,types:[]});
  const diagnostics=ts.getPreEmitDiagnostics(program);
  assert.deepEqual(diagnostics.map(d=>[d.code,d.file.getLineAndCharacterOfPosition(d.start).line+1]),[[2345,6],[2345,7],[2345,8]]);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
test('Firestore: conversión recursiva y rechazo de formas inválidas sin cambiar comportamiento',()=>{
 const context=vm.createContext({httpError:(message,status)=>Object.assign(new Error(message),{status})});
 const convert=vm.runInContext(from.getText(sf)+'\n'+fields.getText(sf)+'\nfieldsFromFs;',context);
 const plain=value=>JSON.parse(JSON.stringify(value));
 assert.deepEqual(plain(convert({name:{stringValue:'A'},count:{integerValue:'2'},enabled:{booleanValue:true},nested:{mapValue:{fields:{arr:{arrayValue:{values:[{doubleValue:2.5},{nullValue:null},{timestampValue:'2026-12-01T00:00:00Z'}]}}}}}})),{name:'A',count:2,enabled:true,nested:{arr:[2.5,null,'2026-12-01T00:00:00Z']}});
 for(const input of [undefined,null,{}])assert.deepEqual(plain(convert(input)),{});
 for(const input of [[],['a'],'x',42,true])assert.throws(()=>convert(input),e=>e.status===503);
 assert.throws(()=>convert({bad:[]}),e=>e.status===503);
});

test('Farmacias: un ciclo es un registro con participantes y sedes, no una cadena',()=>{
 const helpers=['parseLocalDateTime','fmtDate','fmtTime','requestedDay','gcd','sedeMap','sortedParticipants','turnosForCycle'];
 const code=helpers.map(n=>{assert.ok(functions[n],n);return functions[n].getText(sf)}).join('\n');
 const context=vm.createContext({text25:v=>String(v??'').trim()});
 const turnos=vm.runInContext(code+'\nturnosForCycle;',context);
 const cycle={ciclo_id:'C',fecha_inicio:'2026-12-01',hora_inicio:'00:00',duracion_horas:24,farmacias_por_turno:1,participantes:[{sede_id:'A',orden:1},{sede_id:'B',orden:2}],sedes:[{sede_id:'A',nombre_sede:'A'},{sede_id:'B',nombre_sede:'B'}]};
 assert.equal(turnos(cycle,'2026-12-01').length,1);
 assert.equal(turnos(cycle,'2026-12-01')[0].sede_id,'A');
 assert.equal(turnos(cycle,'2026-12-02')[0].sede_id,'B');
 assert.equal(turnos({...cycle,participantes:null},'2026-12-01').length,0);
 const declaration=ts.getJSDocParameterTags(functions.turnosForCycle.parameters[0]);
 assert.equal(declaration[0].typeExpression.type.getText(sf),'GLDFarmCycle231');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'gld-farm-contract-'));
 try{
  const file=path.join(tmp,'contract.js');
  const lines=['/** @typedef {Record<string, unknown>} GLDRecord228 */',raw.split('\n').find(x=>x.includes('@typedef')&&x.endsWith(' GLDFarmCycle231 */')),'/** @param {GLDFarmCycle231} cycle */','function project(cycle) {}','project({participantes:[{sede_id:"A"}],sedes:[]});','project("A");','project({participantes:"A"});'];
  assert.ok(lines[1]);
  fs.writeFileSync(file,lines.join('\n'));
  const program=ts.createProgram([file],{allowJs:true,checkJs:true,noEmit:true,strict:true,skipLibCheck:true,target:ts.ScriptTarget.ES2022,types:[]});
  assert.deepEqual(ts.getPreEmitDiagnostics(program).map(d=>[d.code,d.file.getLineAndCharacterOfPosition(d.start).line+1]),[[2345,6],[2322,7]]);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
test('Moderación: contenido ausente no concede permiso a administrador local',()=>{
 const context=vm.createContext({adminCityIdsV71:v=>v||[],httpError:(message,status)=>Object.assign(Error(message),{status})});
 const code=['adultFlag','publicationRecentScope155','adminCanCityV71','assertAdminCityV71','guideCardVisible155'].map(n=>functions[n].getText(sf)).join('\n');
 const f=vm.runInContext(code+'\n({adminCanCityV71,assertAdminCityV71,guideCardVisible155});',context);
 const local={rol:'ADMIN_LOCAL',ciudades:['A']};
 assert.equal(f.adminCanCityV71(local,null),false);
 assert.equal(f.adminCanCityV71(local,{ciudad_id:'A'}),true);
 assert.equal(f.adminCanCityV71(local,{ciudad_id:'B'}),false);
 assert.throws(()=>f.assertAdminCityV71(local,null),e=>e.status===403);
 assert.equal(f.guideCardVisible155(null),false);
});
