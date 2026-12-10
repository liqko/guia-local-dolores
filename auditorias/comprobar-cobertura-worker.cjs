#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),ts=require('typescript');
const file='worker/worker.txt',source=fs.readFileSync(file,'utf8');
const gps=JSON.parse(fs.readFileSync('auditorias/transversal/MAPA_GPS_GENERADO.json','utf8'));
const sf=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
assert.equal(sf.parseDiagnostics.length,0,'El Worker no se pudo analizar.');
const lit=n=>n&&ts.isStringLiteralLike(n)?n.text:null;
const loc=n=>sf.getLineAndCharacterOfPosition(n.getStart(sf)).line+1;
const pathExpr=n=>n&&/^(?:path|ctx\.path|url\.pathname|ctx\.url\.pathname|pathname|requestPath|request2\.url\.pathname)$/.test(n.getText(sf));
// Un path de archivo del publicador no es una ruta de entrada HTTP.
// Clasificar por origen léxico, no por literal ni número de línea.
function isPublisherFilePath(n){
 if(!n||!ts.isIdentifier(n)||n.text!=='path')return false;
 for(let p=n.parent;p;p=p.parent){
  if(!ts.isFunctionLike(p))continue;
  if(!p.parameters.some(q=>q.name.getText(sf)==='path'||q.name.getText(sf)==='[path]'))continue;
  // proofPath238 valida exclusivamente nombres de archivos de la prueba de integridad, no solicitudes HTTP.
  if(ts.isFunctionDeclaration(p)&&p.name?.text==='proofPath238')return true;
  const v=p.parent;
  if(ts.isVariableDeclaration(v)&&['isPublishedData','isSeo'].includes(v.name.getText(sf))){
   for(let a=v.parent;a;a=a.parent)if(ts.isFunctionDeclaration(a)&&a.name?.text==='createHostingCore')return true;
  }
  if(ts.isCallExpression(v)&&ts.isPropertyAccessExpression(v.expression)&&v.expression.name.text==='filter'){
   const receiver=v.expression.expression;
   if(ts.isCallExpression(receiver)&&ts.isPropertyAccessExpression(receiver.expression)&&receiver.expression.name.text==='files'&&p.parameters[0]?.name.getText(sf)==='[path]')return true;
  }
  return false;
 }
 return false;
}
const gates=[],patterns=[],conditional=[],fileComparisons=[];
function visit(n){
 if(ts.isBinaryExpression(n)&&[ts.SyntaxKind.EqualsEqualsToken,ts.SyntaxKind.EqualsEqualsEqualsToken,ts.SyntaxKind.ExclamationEqualsToken,ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(n.operatorToken.kind)){
  const val=pathExpr(n.left)?lit(n.right):pathExpr(n.right)?lit(n.left):null;
  if(val?.startsWith('/')){
   const entry={path:val,line:loc(n),kind:'compare'};
   const operand=pathExpr(n.left)?n.left:n.right;
   (isPublisherFilePath(operand)?fileComparisons:gates).push(entry);
  }
 }
 if(ts.isCallExpression(n)&&ts.isPropertyAccessExpression(n.expression)){
  const x=n.expression;
  if(x.name.text==='includes'&&n.arguments.length===1&&pathExpr(n.arguments[0])&&ts.isArrayLiteralExpression(x.expression))
   for(const item of x.expression.elements){const v=lit(item);if(v?.startsWith('/'))gates.push({path:v,line:loc(item),kind:'includes'});}
  if(x.name.text==='match'&&pathExpr(x.expression))patterns.push({line:loc(n),expression:n.getText(sf).slice(0,130)});
 }
 ts.forEachChild(n,visit);
}
visit(sf);
const tree=JSON.parse(fs.readFileSync('auditorias/transversal/ARBOL_ACCIONES.json','utf8'));
const known=tree.workerRouteInventory?.regexRoutes||[];
const missingPatterns=patterns.filter(p=>!known.some(r=>r.file===file&&r.line===p.line));
const missing=gates.filter(g=>!gps.routeMap.some(route=>route.path===g.path&&route.worker.some(w=>w.at.startsWith(file+':'))));
const unique=[...new Set(gates.map(g=>g.path))];
const sourceHash=gps.hashes[file];
assert(sourceHash,'GPS no contiene el Worker');
console.log('COBERTURA_WORKER_RUTAS '+JSON.stringify({publisherFileComparisons:fileComparisons,literalGateSites:gates.length,uniqueLiteralRoutes:unique.length,regexRouteSites:patterns.length,missingLiteralRoutes:missing.slice(0,35),mappedRegexRoutes:known.length,missingRegexRoutes:missingPatterns}));
assert(gates.length>0,'No se identificaron rutas del Worker');
assert.equal(missing.length,0,'Rutas literales de Worker omitidas por el mapa');
assert.equal(missingPatterns.length,0,'Rutas dinámicas no inventariadas en Worker');
