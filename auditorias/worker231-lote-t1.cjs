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
const counts=new Map();for(const d of base){if(!T1.has(d.code)||d.start===undefined)continue;let n=sf;while(true){const child=n.getChildren(sf).find(c=>c.pos<=d.start&&d.start<c.end);if(!child)break;n=child;}while(n&&!ts.isFunctionLike(n))n=n.parent;const name=n?.name?.getText(sf)||n?.parent?.name?.getText(sf)||'(anónima)';counts.set(name,(counts.get(name)||0)+1);}console.log('BATCH_DISTRIBUTION '+JSON.stringify([...counts].sort((a,b)=>b[1]-a[1]).slice(0,80)));
// Contratos explícitos por familia funcional, sin inferencias individuales.
// El contrato de entrada refleja los formatos históricos que consumen los paneles.
const groups=[];
function makeGroup(name,entries){
 const result=entries.map(([anchor,text,replace=false])=>{
  const p=original.indexOf(anchor),at=raw.indexOf(anchor);
  if(p<0||at<0||original.indexOf(anchor,p+1)>=0||raw.indexOf(anchor,at+1)>=0)throw Error('Ancla no única: '+anchor);
  return {p,at,text,remove:replace?anchor.length:0,group:name,label:anchor,before:raw.slice(Math.max(0,at-40),at),after:raw.slice(at,at+40)};
 });
 groups.push(result);
}
makeGroup("rutas-panel",[["/** @typedef {{db:GLDSourceDb228,cache:GLDCachePort228}} GLDSyncPorts231 */","/** @typedef {GLDCommerceDb231 & GLDSubscriberProjectionDb231 & {panelAdministration?:(aid:string)=>Promise<GLDRecord228|null>,commerceMasterRead209?:(aid:unknown)=>Promise<GLDRecord228|null>}} GLDPrivateRouteDb231 */\n/** @typedef {{path:string,request:Request,url:URL,env:GLDRecord228,db:GLDPrivateRouteDb231,cache:GLDCachePort228,report?:GLDHttpReport228}} GLDPrivateRoute231 */\n"],["async function routePanelV3(","/** @param {GLDPrivateRoute231} options */\n"],["async function routePanelV4(","/** @param {GLDPrivateRoute231} ctx */\n"],["async function routePanelV5(","/** @param {GLDPrivateRoute231} ctx */\n"],["async function routePanelV6(","/** @param {GLDPrivateRoute231} ctx */\n"],["async function routePanelV7(","/** @param {GLDPrivateRoute231} ctx */\n"],["async function routePanelV8(","/** @param {GLDPrivateRoute231} ctx */\n"],["async function routePanelV9(","/** @param {GLDPrivateRoute231} ctx */\n"],["async function routePanelV10(","/** @param {GLDPrivateRoute231} ctx */\n"],["async function routePanelV11(","/** @param {GLDPrivateRoute231} ctx */\n"],["async function routePanelV12(","/** @param {GLDPrivateRoute231} ctx */\n"],["async function routePanelV13(","/** @param {GLDPrivateRoute231} ctx */\n"],["async function routePanelV14(","/** @param {GLDPrivateRoute231} ctx */\n"],["async function routePanelV15(","/** @param {GLDPrivateRoute231} ctx */\n"]]);
makeGroup("rutas-admin",[["/** @typedef {{path:string,request:Request,url:URL,cache:GLDCachePort228,db?:GLDSourceDb228","/** @typedef {{path:string,request:Request,url:URL,env:GLDRecord228,db:GLDSourceDb228,cache:GLDCachePort228,report:GLDHttpReport228}} GLDAdminRoute231 */\n"],["async function routeAdminV3(","/** @param {GLDAdminRoute231} options */\n"],["async function routeAdminV4(","/** @param {GLDAdminRoute231} ctx */\n"],["async function routeAdminV5(","/** @param {GLDAdminRoute231} ctx */\n"],["async function routeAdminV6(","/** @param {GLDAdminRoute231} ctx */\n"],["async function routeAdminV7(","/** @param {GLDAdminRoute231} ctx */\n"],["async function routeAdminV8(","/** @param {GLDAdminRoute231} ctx */\n"],["async function routeAdminV9(","/** @param {GLDAdminRoute231} ctx */\n"],["async function routeAdminV10(","/** @param {GLDAdminRoute231} ctx */\n"],["async function routeAdminV11(","/** @param {GLDAdminRoute231} ctx */\n"]]);
makeGroup("comercio-sedes",[["async function commerceSetSedes(","/** @param {GLDCommerceWrite231 & {body:GLDRecord228 & {sedes:GLDRecord228[]}}} options */\n"],["async function commerceSetSedesV3(","/** @param {GLDCommerceWrite231 & {body:GLDRecord228 & {sedes:GLDRecord228[]}}} options */\n"]]);
makeGroup("comercio-datos-v3",[["async function commerceSetDatosV3(","/** @param {GLDCommerceWrite231} options */\n"],["async function requireAdvertiserCity(","/** @param {{db:Pick<GLDSourceDb228,'queryEqual'>,cache:Pick<GLDCachePort228,'get'>,advertiserId:string,advertiser:GLDRecord228|null}} options */\n"]]);
makeGroup("comercio-limites",[["async function commerceLoadLimitsV153(","/** @param {{db?:unknown,cache:GLDCachePort228,advertiserId:unknown,catalogs?:ReturnType<typeof getCommerceCatalogs> extends Promise<infer C>?C:never}} options */\n"]]);
makeGroup("actividades-guardado",[["async function activitySaveV3(","/** @param {GLDSyncPorts231 & {advertiserId:string,body:GLDRecord228 & {payload?:GLDRecord228}}} options */\n"]]);
makeGroup("guia-sedes-proyeccion",[["async function patchGuideAdvertiserSedesFromCacheV2(","/** @param {{cache:GLDCachePort228,advertiserId:unknown,savedSedes?:GLDRecord228[],deletedSedeId?:string}} options */\n"]]);
makeGroup("guia-base-privada",[["async function ensureGuideBaseFromPrivateInternal(","/** @param {{db:GLDCommerceDb231 & {panelAdministration?:(aid:string)=>Promise<GLDRecord228|null>},cache:GLDCachePort228,advertiserId:unknown}} options */\n"]]);
makeGroup("acceso-rutas",[["async function routeDiagnosticsV87(","/** @param {{path:string,request:Request,env:GLDRecord228,cache:GLDCachePort228}} options */\n"],["async function roleGate155(","/** @param {{path:string,request:Request,env:GLDRecord228,cache:GLDCachePort228}} options */\n"],["async function roleRoutes155(","/** @param {GLDSyncPorts231 & {db:GLDCommerceDb231,path:string,request:Request,env:GLDRecord228,url:URL}} options */\n"]]);
makeGroup("login-basico",[["async function subscriberLogin(","/** @param {{env:GLDRecord228,db:Pick<GLDSourceDb228,'get'|'queryEqual'>,body:GLDRecord228}} options */\n"]]);
makeGroup("mantenimiento",[["async function rebuildAllReadModelsV2(","/** @param {GLDSyncPorts231 & {env:GLDRecord228,request:Request}} options */\n"]]);
makeGroup("moderacion-eventos",[["async function resolveEventModerationV2(","/** @param {GLDSyncPorts231 & {eventId:string,decision:string,moderatorId:string,auth:GLDRecord228}} options */\n"]]);
const proposals=groups.flat();
console.log('BATCH_CANDIDATES '+JSON.stringify({count:proposals.length,groups:groups.map(g=>({name:g[0].group,count:g.length}))}));
const apply=(s,ps,key)=>[...ps].sort((a,b)=>b[key]-a[key]).reduce((v,e)=>v.slice(0,e[key])+e.text+v.slice(e[key]+(e.remove||0)),s);
const printer=ts.createPrinter({removeComments:true});
// Sólo se retiran los paréntesis de las dos aserciones JSDoc exactas de catálogo; no se omite ninguna operación ejecutable ni se cambia la comparación del resto del Worker.
const syntax=s=>printer.printFile(ts.createSourceFile('worker.mjs',s.replace("/** @type {string|undefined} */ (item[p+'_modo']),d=/** @type {number|undefined} */ (item[p+'_dias'])","item[p+'_modo'],d=item[p+'_dias']"),ts.ScriptTarget.ES2022,true,ts.ScriptKind.JS));
const rawSyntax=syntax(raw);
let accepted=[],remaining=base.length,trials=0;
const rejected=[];
const queue=[];
queue.push(...groups);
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
  rejected.push({label:batch[0].label,group:batch[0].group,errors:[{code:'TS_INTERNAL',msg:'Excepción interna aislada; propuesta descartada'}]});
  continue;
 }
 const ds=check.value,bad=ds.filter(d=>!T1.has(d.code)&&!fp(d));
 if(!bad.length&&ds.length<remaining){
  accepted=candidate;remaining=ds.length;
  console.log('BATCH_ACCEPT '+JSON.stringify({trial:trials,size:batch.length,total:accepted.length,remaining}));
 }else rejected.push({label:batch[0].label,group:batch[0].group,errors:bad.slice(0,20).map(d=>({code:d.code,line:d.file&&d.start!==undefined?d.file.getLineAndCharacterOfPosition(d.start).line+1:null,msg:ts.flattenDiagnosticMessageText(d.messageText,' '),source:d.file&&d.start!==undefined?d.file.text.split('\n')[d.file.getLineAndCharacterOfPosition(d.start).line]?.trim():null}))});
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
 for(const {at,text,before,after,group,label,remove} of accepted)console.log('BATCH_PATCH '+JSON.stringify({at,text,before,after,group,label,remove}));
 for(const r of rejected.slice(0,100))console.log('BATCH_REJECT '+JSON.stringify(r));
 if(persist){
  const initialT1=base.filter(d=>T1.has(d.code)).length,finalT1=actual.filter(d=>T1.has(d.code)).length;
  if(!accepted.length||finalT1>=initialT1||actual.filter(fp).length!==base.filter(fp).length)throw Error('No existe reducción T1 verificable o cambió FP1');
  keep=true;
 }
}finally{if(!keep){fs.writeFileSync(rawPath,raw);fs.writeFileSync(file,original);}}
