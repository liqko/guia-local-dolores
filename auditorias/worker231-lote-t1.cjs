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
// Contratos explícitos por familia funcional, sin inferencias individuales.
// El contrato de entrada refleja los formatos históricos que consumen los paneles.
const groups=[];
function makeGroup(name,entries){
 const result=entries.map(([anchor,text])=>{
  const p=original.indexOf(anchor),at=raw.indexOf(anchor);
  if(p<0||at<0||original.indexOf(anchor,p+1)>=0||raw.indexOf(anchor,at+1)>=0)throw Error('Ancla no única: '+anchor);
  return {p,at,text,group:name,label:anchor,before:raw.slice(Math.max(0,at-40),at),after:raw.slice(at,at+40)};
 });
 groups.push(result);
}
makeGroup("duplicados-eventos",[["rows,/** @type {GLDRecord228} */ data){\n const city=text30","/** @type {GLDRecord228[]|null|undefined} */ "],["/** @typedef {{db:GLDSourceDb228,cache:GLDCachePort228}} GLDSyncPorts231 */","/** @typedef {GLDFarmPanelDb231 & {cachedPanelRows?:(collection:string,field:string,value:unknown)=>Promise<GLDRecord228[]|null>,notePanelCacheCheck?:(entry:object)=>void}} GLDDuplicateDb231 */\n/** @typedef {{db:GLDDuplicateDb231,advertiserId:string,data:GLDRecord228}} GLDDuplicateEvent231 */\n"],["async function eventDuplicateCheckV75(","/** @param {GLDDuplicateEvent231} options */\n"],["async function similarFree(","/** @param {GLDDuplicateEvent231} options */\n"],["async function checkFreeDuplicatesV2(","/** @param {Omit<GLDDuplicateEvent231,'data'> & {payload:GLDRecord228}} options */\n"]]);
makeGroup("lectura-publica",[["{ cache, cityId }) {\n  const city = text4(cityId);","/** @type {{cache:Pick<GLDCachePort228,'get'>,cityId:unknown}} */ "],["async function guidePublic(","/** @param {{url:URL,cache:Pick<GLDCachePort228,'get'>,at?:number}} options */\n"],["async function getEventsCityV2(","/** @param {GLDCityRead231 & {at?:number|null}} options */\n"]]);
makeGroup("catalogos-escritura",[["/** @typedef {{db:GLDSourceDb228,advertiserId:unknown,body:GLDRecord228}} GLDDeleteSede231 */","/** @typedef {GLDRecord228 & {icono?:string,nombre?:string,vigencia_con_titular_modo?:string,vigencia_sin_titular_modo?:string,vigencia_con_titular_dias?:number,vigencia_sin_titular_dias?:number}} GLDCatalogItem231 */\n"],["async function saveAdminCatalogV2(","/** @param {GLDSyncPorts231 & {tipo:string,item:GLDCatalogItem231,cityId?:string}} options */\n"]]);
makeGroup("relaciones-lectura",[["async function getPreparedRelationsV1(","/** @param {{cache:Pick<GLDCachePort228,'get'>,type:string,id:unknown,current:GLDRecord228,load:()=>Promise<unknown>}} options */\n"]]);
makeGroup("comercio-datos",[["/** @typedef {GLDReadDb231 & {panelReadDb?","/** @typedef {GLDSourceDb228 & {panelReadDb?:(scope?:{advertiserId?:string})=>GLDSourceDb228,rememberPanelRows?:(collection:string,rows:unknown)=>void}} GLDCommerceDb231 */\n/** @typedef {{db:GLDCommerceDb231,cache:GLDCachePort228,advertiserId:string,body:GLDRecord228}} GLDCommerceWrite231 */\n"],["async function commerceSetDatos(","/** @param {GLDCommerceWrite231} options */\n"],["async function commerceSetRelacionesSede(","/** @param {GLDDeleteSede231} options */\n"]]);
makeGroup("rutas-publicas",[["/** @typedef {{cache:GLDCachePort228,cityId:unknown}} GLDCityRead231 */","/** @typedef {{path:string,request:Request,url:URL,cache:GLDCachePort228,db:GLDSourceDb228,cityBookCutoff?:number,publicVisibilityOnly?:boolean}} GLDPublicRoute231 */\n"],["async function routePublicV4(","/** @param {GLDPublicRoute231} options */\n"],["async function routePublicV5(","/** @param {GLDPublicRoute231} ctx */\n"],["async function routePublicV6(","/** @param {GLDPublicRoute231} ctx */\n"],["async function routePublicV7(","/** @param {GLDPublicRoute231} ctx */\n"],["async function routePublicV9(","/** @param {GLDPublicRoute231} ctx */\n"],["async function routePublicV10(","/** @param {GLDPublicRoute231} ctx */\n"],["async function routePublicV12(","/** @param {GLDPublicRoute231} ctx */\n"]]);
makeGroup("permisos-lectura",[["async function efemeridesPanelData(","/** @param {{db:GLDFarmPanelDb231,permisos:(advertiserId:string)=>Promise<GLDEfemerideScope228>,advertiserId:string,canSee:(row:GLDRecord228,p:GLDEfemerideScope228)=>boolean}} options */\n"]]);
makeGroup("paneles-comerciales",[["/** @typedef {{db:GLDFarmPanelDb231,advertiserId:string,featureAllowed:","/** @typedef {GLDFarmPanelDb231 & {commerceMasterRead209?:(advertiserId:unknown)=>Promise<GLDRecord228|null>}} GLDPanelMasterDb231 */\n/** @typedef {{db:GLDPanelMasterDb231,cache:GLDCachePort228,advertiserId:string}} GLDPanelRead231 */\n"],["async function promosPanelDataV2(","/** @param {GLDPanelRead231 & {cupoFromAdmin:(admin:GLDRecord228)=>unknown}} options */\n"],["async function actividadesPanelData(","/** @param {GLDPanelRead231 & {featureAllowed:(admin:GLDRecord228)=>boolean,cupoMax:(admin:GLDRecord228)=>number}} options */\n"],["async function eventsPanelDataV2(","/** @param {GLDPanelRead231 & {featureEnabled:(admin:GLDRecord228,name:string)=>boolean,cupo:(admin:GLDRecord228,name:string)=>number}} options */\n"]]);
makeGroup("validacion-ubicaciones",[["async function validateSchedule(","/** @param {GLDSyncPorts231 & {advertiserId:string,h:GLDRecord228}} options */\n"],["async function validateHorario(","/** @param {GLDSyncPorts231 & {advertiserId:string,h:GLDRecord228}} options */\n"],["async function validateLocation(","/** @param {GLDSyncPorts231 & {advertiserId:string,row:GLDRecord228,fallbackCity?:string,allowVirtualLinkless?:boolean}} options */\n"]]);
makeGroup("territorio-administrativo",[["async function saveCountry(","/** @param {GLDSyncPorts231 & {env:GLDRecord228,request:Request,idFromPath?:string}} options */\n"],["async function saveProvince(","/** @param {GLDSyncPorts231 & {env:GLDRecord228,request:Request,idFromPath?:string}} options */\n"],["async function saveCity(","/** @param {GLDSyncPorts231 & {env:GLDRecord228,request:Request,idFromPath?:string}} options */\n"],["async function territoryAdmin(","/** @param {{env:GLDRecord228,request:Request,cache:GLDCachePort228}} options */\n"],["async function rebuildTerritoryRaw138(","/** @param {GLDSyncPorts231 & {env:GLDRecord228,request:Request}} options */\n"]]);
makeGroup("promociones-baja",[["async function promoDeleteV2(","/** @param {GLDDeleteSede231 & {cache:GLDCachePort228,body:GLDRecord228 & {payload?:GLDRecord228}}} options */\n"]]);
makeGroup("publicacion-autoridad",[["function publicationAuthority(row)","/** @param {GLDRecord228 & {administracion_publicacion?:{estado?:string}}|null|undefined} row */\n"],["function checkPublicationWrite(entry, current)","/** @param {{options?:GLDWriteOptions228 & Partial<Record<typeof PUBLICATION_AUTHORITY_WRITE,boolean>>,patch?:GLDRecord228,remove?:boolean}} entry @param {GLDRecord228 & {administracion_publicacion?:{estado?:string}}|null|undefined} current */\n"]]);
const proposals=groups.flat();
console.log('BATCH_CANDIDATES '+JSON.stringify({count:proposals.length,groups:groups.map(g=>({name:g[0].group,count:g.length}))}));
const apply=(s,ps,key)=>[...ps].sort((a,b)=>b[key]-a[key]).reduce((v,e)=>v.slice(0,e[key])+e.text+v.slice(e[key]),s);
const printer=ts.createPrinter({removeComments:true});
const syntax=s=>printer.printFile(ts.createSourceFile('worker.mjs',s,ts.ScriptTarget.ES2022,true,ts.ScriptKind.JS));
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
 }else rejected.push({label:batch[0].label,group:batch[0].group,errors:bad.slice(0,20).map(d=>({code:d.code,line:d.file&&d.start!==undefined?d.file.getLineAndCharacterOfPosition(d.start).line+1:null,msg:ts.flattenDiagnosticMessageText(d.messageText,' ')}))});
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
