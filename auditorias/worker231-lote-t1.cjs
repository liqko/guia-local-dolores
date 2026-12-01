'use strict';
// Aplicación de contratos compartidos en lote; sólo propuestas verificadas, jamás publicación.
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),cp=require('node:child_process'),crypto=require('node:crypto');
const rawPath='worker/worker206.txt',file=path.resolve('entregas/worker231.mjs');
const raw=fs.readFileSync(rawPath,'utf8'),original=fs.readFileSync(file,'utf8');
const native=path.join(path.dirname(require.resolve('@cloudflare/workers-types/package.json')),'index.d.ts');
const opts={allowJs:true,checkJs:true,noEmit:true,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,skipLibCheck:true,lib:['lib.es2022.d.ts','lib.webworker.d.ts'],strict:true};
const T1=new Set([7006,7031,7023,7024,7034,7005,7019,7022,7008]);
const fp=d=>d.code===2339&&d.file&&d.start!==undefined&&ts.flattenDiagnosticMessageText(d.messageText,' ').includes("Property 'reload' does not exist")&&d.file.text.slice(d.file.getPositionOfLineAndCharacter(d.file.getLineAndCharacterOfPosition(d.start).line,0),d.start+15).includes('root.location.reload');
let source=original,version=0;
const host={getScriptFileNames:()=>[file],getScriptVersion:f=>f===file?String(version):'0',getScriptSnapshot:f=>{const s=f===file?source:ts.sys.readFile(f);return s===undefined?undefined:ts.ScriptSnapshot.fromString(s)},getCurrentDirectory:()=>process.cwd(),getCompilationSettings:()=>opts,getDefaultLibFileName:o=>ts.getDefaultLibFilePath(o),fileExists:ts.sys.fileExists,readFile:ts.sys.readFile,readDirectory:ts.sys.readDirectory,directoryExists:ts.sys.directoryExists,getDirectories:ts.sys.getDirectories};
let ls=ts.createLanguageService(host);
// Una excepción interna del compilador invalida únicamente la inferencia
// que la provocó. Los errores ajenos a TypeScript y las puertas finales
// nunca se absorben. Reconstruir el servicio evita reutilizar estado dañado.
const isTsInternal=error=>/^Debug Failure\b/.test(String(error?.message||''))&&/typescript[\\/]lib[\\/]typescript\.js/.test(String(error?.stack||''));
const isolatedInference=(operation,reject)=>{try{return {ok:true,value:operation()};}catch(error){if(!isTsInternal(error))throw error;reject(error);return {ok:false};}};
function resetService(){ls.dispose();ls=ts.createLanguageService(host);}
function verifyIsolation(){
 const assert=require('node:assert/strict');
 const problem=new Error('Debug Failure. False expression.');
 problem.stack+='\n at fake (node_modules/typescript/lib/typescript.js:1:1)';
 const rejected=[],values=[];
 for(const n of [1,2,3]){
  const r=isolatedInference(()=>{if(n===2)throw problem;return n;},e=>rejected.push(e.message));
  if(r.ok)values.push(r.value);
 }
 assert.deepEqual(values,[1,3]);assert.equal(rejected.length,1);
 assert.throws(()=>isolatedInference(()=>{throw new Error('I/O error');},()=>{}),/I\/O error/);
 console.log('INFERENCE_ISOLATION_OK');
}
verifyIsolation();
const diagnostics=()=>[...ls.getSyntacticDiagnostics(file),...ls.getSemanticDiagnostics(file)];
const base=diagnostics(),baseBad=base.filter(d=>!T1.has(d.code)&&!fp(d));
if(baseBad.length)throw Error('La base tiene diagnósticos ajenos a T1: '+baseBad.length);
const sf=ls.getProgram().getSourceFile(file),checker=ls.getProgram().getTypeChecker();
const dpos=base.filter(d=>[7006,7031,7019].includes(d.code)).map(d=>d.start);
const common=new Set(['path','request','url','cache','db','advertiserId','cityId','subscriberId','aid','sid','report']);
const identifiers=new Set(['id','id4','key','collection','field','kind','type','role','action','method','name','c','f','eventId','activityId','publicityId','promoId','efemerideId','cycleId','sedeId','moderatorId','city','moduleName','scopeId','section','prefix','idField','relationId','sessionId','sourceId','sourceKey','targetId','actorId','idFromPath','rawId','dayKey','status','decision','permisosKey','query','categoryId','segmentoId','excludeId','fallbackCity','previousCity','deletedSedeId']);
const records=new Set(['row','current','previous','next','body','data','payload','patch','admin','advertiser','subscriber','card','catalogs','territory','auth','config','cfg','packet','marker','before','after','entry','item','result','record','scope','context','permissions','permisos','command','input','doc','snapshot']);
const rowArrays=new Set(['rows','sedes','programacion','horarios','entries','items','records','relations','cards','changes','writes','updates','previousProgramacion']);
const strings=new Set(['ids','cityIds','affectedCityIds','previousCityIds','previousCities','allowedCityIds','keys','names','roles']);
const numeric=new Set(['limit','offset','max','min','count','total','cupo','cupoMax','cupoFromAdmin','pageSize','cutoff','cityBookCutoff','day','days','statusCode','ttl','expirationTtl','revision','at']);
const bools=new Set(['active','activo','enabled','featureAllowed','featureEnabled','canSee','write','force','rebuild','recoverCurrent','includeCatalogs','visibilityOnly','allowVirtualLinkless','embedded','validateLocations','deleted','required','optional','fallback','saveCompaction','shareReads','readOnly126']);
const textSafe=/^(?:text\d*|norm\d*|bool\d*|truthy\d*|String|Number|Boolean|parseInt|parseFloat)$/;
function typeFor(name,local,body,p){
 if(name==='request2')return 'Request';
 if(name==='url')return /\burl\.(?:pathname|searchParams|origin|hostname|href)\b/.test(body)?'URL':undefined;
 if(name==='request')return /\brequest\.(?:json|headers|method|url|clone|text|body)\b/.test(body)?'Request':undefined;
 if(name==='cache'||name==='db'){
  const methods=[...new Set([...body.matchAll(new RegExp('\\b'+local+'\\??\\.(\\w+)','g'))].map(x=>x[1]))];
  const allowed=name==='cache'?['get','put','del']:['get','getVersioned','queryEqual','listCollection','listPage102','patch','delete','commitPatches'];
  if(methods.some(m=>!allowed.includes(m)))return undefined;
  const port=name==='cache'?'GLDCachePort228':'GLDSourceDb228';
  // Cuando el puerto se reenvía a otra función, no perder las capacidades
  // que el consumidor indirecto puede necesitar. La validación del lote
  // rechaza automáticamente todo contrato no compatible con sus llamadas.
  const forwarded=new RegExp('(?:[,(]\\s*'+local+'\\s*[,)]|[,{]\\s*'+local+'\\s*[,}])').test(body);
  if(forwarded)return port;
  if(name==='cache'&&methods.length===2&&methods.includes('get')&&methods.includes('put'))return 'GLDReadWriteCache231';
  if(name==='db'&&methods.length===3&&['get','queryEqual','listCollection'].every(m=>methods.includes(m)))return 'GLDReadDb231';
  return methods.length?('Pick<'+port+','+methods.map(m=>"'"+m+"'").join('|')+'>'):port;
 }
 if(name==='env'){
  const methods=[...new Set([...body.matchAll(/\benv\??\.(\w+)/g)].map(x=>x[1]))];
  if(methods.length&&methods.every(m=>['FIREBASE_PROJECT_ID','FIREBASE_CLIENT_EMAIL','FIREBASE_PRIVATE_KEY'].includes(m)))return 'GLDFirestoreCredentials228';
  if(methods.length===1&&methods[0]==='SERVER_SECRET')return '{SERVER_SECRET:unknown}';
  return undefined;
 }
 // No decidir tipos por nombres. Exigir evidencia de operaciones del cuerpo y no
 // reducir un parámetro que contempla formas alternativas o valores ausentes.
 const esc=local.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&');
 const match=pattern=>new RegExp(pattern.replaceAll('@',()=>esc)).test(body);
 const nullable=match('\\b@\\s*(?:==|===|!=|!==)\\s*(?:null|undefined|void 0)|\\b@\\?\\.|\\b@\\s*\\|\\||\\b@\\s*\\?\\?|\\bif\\s*\\(\\s*!@\\b|\\bif\\s*\\(\\s*@\\s*\\)');
 const rejectsArray=match('Array\\.isArray\\(\\s*@\\s*\\)\\s*\\)\\s*throw');
 const arrayUse=match('\\b@\\.(?:map|filter|reduce|forEach|flatMap|every|some|find|findIndex|sort|push|join|slice|includes)\\s*\\(|\\bof\\s+@\\b|\\.\\.\\.\\s*@\\b');
 const objectUse=match('Object\\.(?:entries|keys|values|hasOwn)\\(\\s*@\\b|\\b@\\??\\.(?!map\\b|filter\\b|reduce\\b|forEach\\b|flatMap\\b|every\\b|some\\b|find\\b|findIndex\\b|sort\\b|push\\b|join\\b|slice\\b|includes\\b|length\\b|trim\\b|split\\b|startsWith\\b|endsWith\\b|toUpperCase\\b|toLowerCase\\b|replace\\b|match\\b|substring\\b)[A-Za-z_$][\\w$]*');
 const strUse=match('\\b@\\??\\.(?:trim|split|startsWith|endsWith|toUpperCase|toLowerCase|replace|match|substring|charAt)\\s*\\(');
 const suffix=nullable?'|null|undefined':'';
 if(name==='report')return undefined;
 if(common.has(name)&&['advertiserId','cityId','subscriberId','aid','sid','path'].includes(name)&&strUse)return "GLDCommonPorts228['"+name+"']"+suffix;
 if(identifiers.has(name)&&strUse&&!arrayUse&&!objectUse)return 'string'+suffix;
 if(numeric.has(name)&&match('\\b@\\s*(?:[-*/%]|[<>]=?)\\s*\\d|\\bNumber\\.(?:isInteger|isSafeInteger|isFinite)\\(\\s*@\\s*\\)')&&!objectUse&&!arrayUse)return 'number'+suffix;
 if(bools.has(name)&&match('\\b@\\s*(?:===|!==)\\s*(?:true|false)\\b'))return 'boolean'+suffix;
 if(strings.has(name)&&arrayUse&&!objectUse&&!rejectsArray)return undefined; // la colección no acredita el tipo de sus elementos
 if(rowArrays.has(name)&&arrayUse&&!rejectsArray)return undefined; // inferir los elementos desde usos o llamadas reales
 if(records.has(name)&&objectUse&&!arrayUse&&!strUse)return 'GLDRecord228'+suffix;
 if(name==='fields'&&rejectsArray&&match('Object\\.entries\\(\\s*@\\b'))return 'GLDRecord228'+suffix;
 if(name==='now')return new RegExp('\\b'+local+'\\.(?:slice|split|substring)').test(body)?'string':new RegExp('\\b'+local+'\\s*[-+*/<>]|(?:Date\\.now\\(\\)|\\d+)\\s*[-+*/<>]\\s*'+local+'\\b').test(body)?'number':undefined;
 if(name==='value'||name==='raw'||name==='v'||name==='x'){
  // Sólo entradas consumidas por una conversión o comparación, no registros con propiedades no validadas.
  const safe=new RegExp('\\b(?:text\\d*|norm\\d*|bool\\d*|truthy\\d*|String|Number|Boolean|parseInt|parseFloat)\\(\\s*'+local+'\\b');
  if(safe.test(body)&&!new RegExp('\\b'+local+'\\??\\.|\\b'+local+'\\[').test(body))return 'unknown';
 }
 return undefined;
}
function mapAt(p){
 for(const n of [120,80,48,24]){
  if(p<n||p+n>original.length)continue;
  const anchor=original.slice(p-n,p+n),i=raw.indexOf(anchor);
  if(i>=0&&raw.indexOf(anchor,i+1)<0)return i+n;
 }
 return -1;
}
const proposals=[],used=new Set();
function add(p,text,group,label){
 if(!text||/\bany\b|@ts-|@satisfies/.test(text))return;
 // No aceptar inferencias exclusivamente nulas: no describen contratos de datos.
 if(/@(?:type|param)\s*\{(?:null|undefined)\}/.test(text))return;
 const at=mapAt(p);
 if(at<0||used.has(p))return;
 used.add(p);proposals.push({p,at,text,group,label,before:raw.slice(Math.max(0,at-40),at),after:raw.slice(at,at+40)});
}
function visit(n){
 if(ts.isFunctionLike(n)&&n.body&&n.parameters.length){
  const body=n.body.getText(sf),label=n.name?.getText(sf)||'anónimo';
  const declaration=ts.isFunctionDeclaration(n)&&!n.jsDoc?.length;
  const annotations=[];
  for(const p of n.parameters){
   const a=p.name.getStart(sf),b=p.name.end;
   if(!dpos.some(x=>x>=a&&x<b)||ts.getJSDocType(p)||p.dotDotDotToken)continue;
   let type,group;
   if(ts.isIdentifier(p.name)){
    const name=p.name.text;type=typeFor(name,name,body,p);group=name==='cache'||name==='db'||name==='env'?'ports':records.has(name)||rowArrays.has(name)?'records':'scalar';
   }else if(ts.isObjectBindingPattern(p.name)){
    const fields=[],shared=[];
    let valid=true;
    for(const e of p.name.elements){
     if(e.dotDotDotToken||!ts.isIdentifier(e.name)||e.propertyName&&!ts.isIdentifier(e.propertyName)){valid=false;break;}
     const name=e.propertyName?.text||e.name.text,local=e.name.text;
     let t=typeFor(name,local,body,e);
     if(e.initializer){
      const jt=ts.getJSDocType(e.initializer);
      if(jt)t=jt.getText(sf);
      if(!t){const it=checker.typeToString(checker.getTypeAtLocation(e.initializer));if(/^(string|number|boolean)$/.test(it))t=it;}
     }
     if(!t){valid=false;break;}
     if(common.has(name)&&!e.initializer&&t==="GLDCommonPorts228['"+name+"']")shared.push(name);
     else fields.push(name+(e.initializer?'?':'')+':'+t);
    }
    if(valid&&fields.length+shared.length){
     const parts=[];
     if(shared.length)parts.push('Pick<GLDCommonPorts228,'+shared.map(x=>"'"+x+"'").join('|')+'>');
     if(fields.length)parts.push('{'+fields.join(',')+'}');
     type=parts.join(' & ');group='context';
    }
   }
   if(!type||/\bany\b/.test(type))continue;
   if(declaration){annotations.push({name:ts.isIdentifier(p.name)?p.name.text:'options',type,group});}
   else {
    // No alterar la sintaxis de flechas sin paréntesis ni comentarios preexistentes.
    if(ts.isArrowFunction(n)&&n.parameters.length===1&&original.slice(n.getStart(sf),p.getStart(sf)).trimEnd().slice(-1)!=='(')continue;
    add(p.getStart(sf),'/** @type {'+type+'} */ ',group,label);
   }
  }
  if(annotations.length){
   const pos=n.getStart(sf),group=annotations.some(a=>a.group==='context')?'context':annotations.some(a=>a.group==='ports')?'ports':annotations.some(a=>a.group==='records')?'records':'scalar';
   add(pos,'/** '+annotations.map(a=>'@param {'+a.type+'} '+a.name).join(' ')+' */\n'+(original.slice(original.lastIndexOf('\n',pos-1)+1,pos).match(/^\s*$/)?.[0]||''),group,label);
  }
 }
 ts.forEachChild(n,visit);
}
visit(sf);
// Vincular llamadas directas al símbolo de la función, no a su nombre textual.
// Aceptar únicamente argumentos cuya forma esté acreditada por todos los usos
// visibles; no inferir contratos si una función escapa como callback o valor.
const references=new Map();
function collectRefs(n){
 if(ts.isIdentifier(n)){
  const symbol=checker.getSymbolAtLocation(n);
  const decl=symbol?.valueDeclaration;
  if(decl&&ts.isFunctionDeclaration(decl)&&decl.name&&n!==decl.name&&decl.getSourceFile()===sf){
   const entry=references.get(decl)||{calls:[],escape:false};
   if(ts.isCallExpression(n.parent)&&n.parent.expression===n&&!n.parent.arguments.some(ts.isSpreadElement))entry.calls.push(n.parent);
   else entry.escape=true;
   references.set(decl,entry);
  }
 }
 ts.forEachChild(n,collectRefs);
}
collectRefs(sf);
const format=ts.TypeFormatFlags.NoTruncation|ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope;
// Conservar cada expresión de tipo íntegra: una barra puede pertenecer a un genérico,
// a una unión dentro de un arreglo, a una función o incluso a un literal de cadena.
function composeUnion(types){
 const distinct=[...new Set(types)];
 if(!distinct.length)return null;
 return distinct.length===1?distinct[0]:distinct.map(t=>'('+t+')').join('|');
}
function verifyUnionComposition(){
 const assert=require('node:assert/strict');
 const inputs=[['(string|number)[]','null'],["Pick<GLDCachePort228,'get'|'put'>",'undefined'],['(x:string|number)=>boolean','null'],["'a|b'",'number']];
 for(const types of inputs){
  const composed=composeUnion([...types,types[0]]);
  const test=ts.createSourceFile('union-test.ts','type Probe = '+composed+';',ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
  assert.equal(test.parseDiagnostics.length,0,composed);
  const union=test.statements[0].type;
  assert.ok(ts.isUnionTypeNode(union),composed);
  assert.deepEqual(union.types.map(t=>{assert.ok(ts.isParenthesizedTypeNode(t));return t.type.getText(test)}),types);
 }
 assert.equal(composeUnion(['string','string']),'string');
 assert.equal(composeUnion([]),null);
 console.log('UNION_COMPOSITION_OK');
}
verifyUnionComposition();
function observedType(type,node){
 if(type.flags&(ts.TypeFlags.Any|ts.TypeFlags.Unknown|ts.TypeFlags.Never|ts.TypeFlags.TypeParameter))return null;
 if(type.isUnion()){
  const types=type.types.map(t=>observedType(t,node));
  return types.every(Boolean)?composeUnion(types):null;
 }
 if(type.flags&ts.TypeFlags.StringLike)return 'string';
 if(type.flags&ts.TypeFlags.NumberLike)return 'number';
 if(type.flags&ts.TypeFlags.BooleanLike)return 'boolean';
 if(type.flags&ts.TypeFlags.Null)return 'null';
 if(type.flags&ts.TypeFlags.Undefined)return 'undefined';
 if(checker.isTupleType(type)){
  const out=checker.typeToString(type,node,format);
  return out.length<=400&&!/\b(?:any|unknown|never)\b|typeof |import\(|__type/.test(out)?out:null;
 }
 if(checker.isArrayType(type)){
  const element=checker.getTypeArguments(type)[0];
  const t=element&&observedType(element,node);
  return t?'('+t+')[]':null;
 }
 const name=type.aliasSymbol?.getName()||type.getSymbol()?.getName();
 if(name&&(/^(?:GLD[A-Za-z0-9_]+|Request|Response|URL|Headers|Date|Uint8Array|ArrayBuffer)$/.test(name))){
  const out=checker.typeToString(type,node,format);
  return out.length<=180&&!/\bany\b|typeof import|__type/.test(out)?out:null;
 }
 // Las formas estructurales sólo se toman de argumentos cuyo tipo está
 // resuelto por el compilador; nunca del nombre de una variable.
 if(type.flags&ts.TypeFlags.Object){
  const out=checker.typeToString(type,node,format|ts.TypeFormatFlags.InTypeAlias);
  if(out.startsWith('{')&&out.endsWith('}')&&out.length<=400&&
     !/\b(?:any|unknown|never)\b|typeof |import\(|__type|__object/.test(out))return out;
 }
 return null;
}
let direct=0;
for(const [decl,{calls,escape}] of references){
 if(escape||!calls.length||!decl.body||decl.modifiers?.some(x=>x.kind===ts.SyntaxKind.ExportKeyword))continue;
 for(let i=0;i<decl.parameters.length;i++){
  const p=decl.parameters[i];
  if(!ts.isIdentifier(p.name)||p.dotDotDotToken||ts.getJSDocType(p)||!dpos.some(x=>x>=p.name.getStart(sf)&&x<p.name.end))continue;
  const args=calls.map(c=>c.arguments[i]);
  if(args.some(a=>!a))continue; // no reducir una firma con llamada omitida
  const types=args.map(a=>observedType(checker.getTypeAtLocation(a),a));
  if(!types.every(Boolean))continue;
  const t=composeUnion(types);
  if(!t||types.every(x=>x==='null'||x==='undefined'||/^\(?null\)?\|\(?undefined\)?$/.test(x)||/^\(?undefined\)?\|\(?null\)?$/.test(x))||t.length>600)continue;
  const previous=proposals.length;
  add(p.getStart(sf),'/** @type {'+t+'} */ ','callsites',decl.name.text);
  if(proposals.length>previous)direct++;
 }
}
console.log('CALLSITE_INFERENCE '+JSON.stringify({functions:references.size,direct}));
 // Inferencia de TypeScript basada en usos reales, sólo inserciones JSDoc sin tipos de escape.
const inferenceDeadline=Date.now()+150*1000;
let inferred=0,attempted=0,inferenceFailures=0;
for(const d of base){
 if(Date.now()>inferenceDeadline||attempted>=900)break;
 if(![7006,7031,7019,7023,7024,7008].includes(d.code)||d.start===undefined||!d.length)continue;
 let n=ts.getTokenAtPosition(sf,d.start);
 while(n&&!ts.isFunctionLike(n))n=n.parent;
 if(n&&proposals.some(p=>p.p===n.getStart(sf)))continue;
 attempted++;
 const outcome=isolatedInference(()=>ls.getCodeFixesAtPosition(file,d.start,d.start+d.length,[d.code],{},{}),error=>{
  inferenceFailures++;
  const loc=sf.getLineAndCharacterOfPosition(d.start);
  console.log('INFERENCE_REJECT '+JSON.stringify({code:d.code,line:loc.line+1,column:loc.character+1,label:n?.name?.getText(sf)||'anónimo',reason:error.message}));
  resetService();
 });
 if(!outcome.ok)continue;
 const fixes=outcome.value;
 for(const fix of fixes){
  if(!/infer/i.test(fix.fixName+' '+fix.description)||fix.changes.length!==1||fix.changes[0].fileName!==file)continue;
  const edits=fix.changes[0].textChanges;
  if(edits.length!==1)continue;
  const e=edits[0];
  if(e.span.length!==0||!/^\s*\/\*\*[\s\S]*?\*\/\s*$/.test(e.newText)||!/@(?:param|type|returns?)\b/.test(e.newText)||/\b(?:any|unknown|Function|Object)\b|@ts-|@satisfies/.test(e.newText))continue;
  const previous=proposals.length;
  add(e.span.start,e.newText,'inferred',n?.name?.getText(sf)||'inferencia');
  if(proposals.length>previous)inferred++;
  break;
 }
}
console.log('INFERENCE '+JSON.stringify({attempted,inferred,inferenceFailures}));
console.log('BATCH_CANDIDATES '+JSON.stringify({count:proposals.length,groups:Object.fromEntries(['callsites','scalar','ports','inferred','records','context'].map(g=>[g,proposals.filter(p=>p.group===g).length]))}));
const apply=(s,ps,key)=>[...ps].sort((a,b)=>b[key]-a[key]).reduce((v,e)=>v.slice(0,e[key])+e.text+v.slice(e[key]),s);
const printer=ts.createPrinter({removeComments:true});
const syntax=s=>printer.printFile(ts.createSourceFile('worker.mjs',s,ts.ScriptTarget.ES2022,true,ts.ScriptKind.JS));
const rawSyntax=syntax(raw);
let accepted=[],remaining=base.length,trials=0;
const rejected=[];
const queue=[];
for(const group of ['ports','context','records','callsites','scalar','inferred']){
 const members=proposals.filter(x=>x.group===group);
 // Priorizar puertos y contextos que propagan tipos a consumidores.
 const width=['ports','context','records'].includes(group)?32:12;
 for(let i=0;i<members.length;i+=width)queue.push(members.slice(i,i+width));
}
const maxTrials=Number(process.env.GLD_T1_MAX_TRIALS||260),deadline=Date.now()+12*60*1000;
while(queue.length&&trials<maxTrials&&Date.now()<deadline){
 const batch=queue.shift();trials++;
 const candidate=[...accepted,...batch];
 source=apply(original,candidate,'p');version++;
 const check=isolatedInference(diagnostics,error=>{
  console.log('BATCH_INTERNAL_REJECT '+JSON.stringify({trial:trials,labels:batch.map(p=>p.label),reason:error.message}));
  resetService();
 });
 if(!check.ok){
  if(batch.length>1){const mid=Math.ceil(batch.length/2);queue.unshift(batch.slice(0,mid),batch.slice(mid));}
  else rejected.push({label:batch[0].label,group:batch[0].group,errors:[{code:'TS_INTERNAL',msg:'Excepción interna aislada; propuesta descartada'}]});
  continue;
 }
 const ds=check.value,bad=ds.filter(d=>!T1.has(d.code)&&!fp(d));
 if(!bad.length&&ds.length<remaining){
  accepted=candidate;remaining=ds.length;
  console.log('BATCH_ACCEPT '+JSON.stringify({trial:trials,size:batch.length,total:accepted.length,remaining}));
 }else if(batch.length>1){
  const mid=Math.ceil(batch.length/2);queue.unshift(batch.slice(0,mid),batch.slice(mid));
 }else rejected.push({label:batch[0].label,group:batch[0].group,errors:bad.slice(0,2).map(d=>({code:d.code,msg:ts.flattenDiagnosticMessageText(d.messageText,' ')}))});
}
ls.dispose();
const finalRaw=apply(raw,accepted,'at');
if(syntax(finalRaw)!==rawSyntax)throw Error('El lote cambió la sintaxis ejecutable');
const persist=process.env.GLD_PERSIST_VERIFIED_BATCH==='1';
let keep=false;
try{
 fs.writeFileSync(rawPath,finalRaw);
 cp.execFileSync(process.execPath,['scripts/compilar-worker226.mjs','231'],{stdio:'pipe'});
 const actual=ts.getPreEmitDiagnostics(ts.createProgram([file],opts));
 const bad=actual.filter(d=>!T1.has(d.code)&&!fp(d));
 if(bad.length||actual.length>remaining)throw Error('Validación compilada discrepante: '+actual.length+' / '+remaining+' / otros '+bad.length);
 const nativeDiagnostics=ts.getPreEmitDiagnostics(ts.createProgram([file,native],{...opts,strict:false,target:ts.ScriptTarget.ESNext,lib:['lib.es2022.d.ts'],types:[]}));
 if(nativeDiagnostics.some(d=>d.file?.fileName===file))throw Error('Regresión nativa Cloudflare');
 const ordinary=ts.getPreEmitDiagnostics(ts.createProgram([file],{...opts,strict:false,target:ts.ScriptTarget.ESNext,lib:undefined}));
 if(ordinary.length)throw Error('Regresión ordinaria: '+ordinary.length);
 console.log('BATCH_META '+JSON.stringify({sourceLength:raw.length,sha256:crypto.createHash('sha256').update(raw).digest('hex'),base:base.length,strict:actual.length,t1:actual.filter(d=>T1.has(d.code)).length,other:bad.length,accepted:accepted.length,proposals:proposals.length,trials,remainingGroups:queue.length}));
 for(const {at,text,before,after,group,label} of accepted)console.log('BATCH_PATCH '+JSON.stringify({at,text,before,after,group,label}));
 for(const r of rejected.slice(0,100))console.log('BATCH_REJECT '+JSON.stringify(r));
 if(persist){
  const initialT1=base.filter(d=>T1.has(d.code)).length,finalT1=actual.filter(d=>T1.has(d.code)).length;
  if(!accepted.length||finalT1>=initialT1||actual.filter(fp).length!==base.filter(fp).length)throw Error('No existe reducción T1 verificable o cambió FP1');
  keep=true;
 }
}finally{if(!keep){fs.writeFileSync(rawPath,raw);fs.writeFileSync(file,original);}}
