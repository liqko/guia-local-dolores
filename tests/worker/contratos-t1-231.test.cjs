'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const raw=fs.readFileSync('worker/worker206.txt','utf8');
const sf=ts.createSourceFile('worker206.js',raw,ts.ScriptTarget.ESNext,true,ts.ScriptKind.JS);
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
