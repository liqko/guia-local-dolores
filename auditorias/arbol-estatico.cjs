#!/usr/bin/env node
'use strict';
// Árbol estático reproducible: interfaz → manejador → funciones → red/Worker → datos.
// Un enlace candidato no demuestra ejecución, persistencia ni éxito funcional.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto'),ts=require('typescript');
const {resolveExpression}=require('./resolver-expresiones.cjs');
const ROOT=process.env.GLD_GPS_ROOT?path.resolve(process.env.GLD_GPS_ROOT):path.resolve(__dirname,'..');
const OUT='auditorias/transversal/ARBOL_ACCIONES.json',MD='auditorias/transversal/ARBOL_ACCIONES.md';
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const literal=n=>n&&(ts.isStringLiteralLike(n)||ts.isNoSubstitutionTemplateLiteral(n))?n.text:null;
const files=()=>cp.execFileSync('git',['ls-files','-z','--','worker','plataforma'],{cwd:ROOT,encoding:'utf8'}).split('\0').filter(p=>/^(worker|plataforma)\/.*\.(?:js|cjs|mjs|html|txt)$/.test(p)&&fs.existsSync(path.join(ROOT,p))).sort();
const name=n=>n&&ts.isIdentifier(n)?n.text:n&&ts.isPropertyAccessExpression(n)?n.name.text:null;
const methodOf=n=>ts.isCallExpression(n)?name(n.expression):null;
function parts(file,raw){
 if(!file.endsWith('.html'))return [{src:raw,off:0}];
 const out=[],re=/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;let m;
 while((m=re.exec(raw)))if(!/\bsrc\s*=/.test(m[1]))out.push({src:m[2],off:raw.slice(0,m.index+m[0].indexOf('>')+1).split('\n').length-1});
 return out;
}
function scan(){
 const paths=files(),srcs=new Map(),allFns=[],allCalls=[],actions=[],endpoints=[],externalScripts=[],unresolved=[],terminals=[],dispatchRules=[],workerEntrypoints=[];
 const objectExports=[],callbackAliases=[],extraRootActions=[];
 const refs=new Map(),aliases=new Map(),routes=new Set(),symbolicRoutes=new Map(),actionRoutes=new Map(),scopeDefinitions=new Map(),exportAliases=[],regexRoutes=[],regexBindings=new Map(),iifeExports=new Map(),promiseResolverExports=[],promiseResolverBindings=[],urlAssignments=new Map();
 let astErrors=0;
 const point=(file,line)=>({file,line});
 for(const file of paths){
  const raw=fs.readFileSync(path.join(ROOT,file),'utf8');srcs.set(file,raw);
  if(file.endsWith('.html')){
   // Buttons and forms that declare handlers directly.
   const tags=/<(button|input|select|form|a|div|img)\b([^>]*?)>/gi;let t;
   while((t=tags.exec(raw))){
    const attr=t[2],event=/\bon(click|submit|change|input|error|load|keydown|keyup)\s*=\s*(['"])([\s\S]*?)\2/i.exec(attr);
    if(!event)continue;
    const id=/\bid\s*=\s*(['"])(.*?)\1/i.exec(attr);
    const label=/<button\b[^>]*>([\s\S]*?)<\/button>/i.exec(raw.slice(t.index));
    const line=raw.slice(0,t.index).split('\n').length;
    actions.push({id:sha(file+':'+line+':'+t.index+':'+event[3]).slice(0,16),file,line,kind:'html_handler',
      element:t[1],elementId:id?.[2]||null,label:t[1]==='button'?label?.[1].replace(/<[^>]+>/g,'').trim().slice(0,80)||null:null,
      handler:event[3].slice(0,240),entry:null});
   }
   // Dynamic UI: onclick strings inside JS-generated markup. These are candidates, not guaranteed visible.
   const on=/\bon(click|submit|change)\s*=\s*(?:\\?['"])([\w$]+)\s*\(/g;let m;
   while((m=on.exec(raw))){
    const line=raw.slice(0,m.index).split('\n').length;
    if(actions.some(a=>a.line===line&&a.handler.includes(m[2])))continue;
    actions.push({id:sha(file+':'+line+':dynamic:'+m[2]).slice(0,16),file,line,kind:'generated_markup',
      element:'unknown',elementId:null,label:null,handler:m[2]+'(...)',entry:null});
   }
   for(const m of raw.matchAll(/<script\b[^>]*\bsrc\s*=\s*(['"])(.*?)\1/gi)){
    const url=m[2];let target;
    if(url.startsWith('/'))target=url.split(/[?#]/)[0].slice(1);
    else target=path.posix.normalize(path.posix.join(path.posix.dirname(file),url.split(/[?#]/)[0]));
    const matched=paths.includes(target);
    const scriptTag=raw.slice(m.index,raw.indexOf('>',m.index)+1);
    externalScripts.push({file,target,matched,order:m.index,nonSequential:/\b(?:async|defer)\b|\btype\s*=\s*['\"]module['\"]/i.test(scriptTag)});
    if(!matched&&!/^https?:\/\//.test(url))unresolved.push({kind:'script_sin_fuente',file,line:raw.slice(0,m.index).split('\n').length,target});
   }
  }
  if(file.startsWith('plataforma/')&&/\.(?:js|mjs|cjs)$/.test(file)){
   const tags=/<(button|input|select|form|a|div|img)\b([^>]*?)>/gi;let t;
   while((t=tags.exec(raw))){
    const attr=t[2],event=/\bon(click|submit|change|input|error|load|keydown|keyup)\s*=\s*(['"])([\s\S]*?)\2/i.exec(attr);
    if(!event)continue;
    const at=raw.slice(0,t.index).split('\n').length;
    actions.push({id:sha(file+':'+at+':dynamic_markup:'+event[3]).slice(0,16),
     file,line:at,kind:'generated_markup',element:t[1],elementId:null,label:null,
     handler:event[3].slice(0,240),entry:null});
   }
  }
  for(const frag of parts(file,raw)){
   if(!frag.src.trim())continue;
   const sf=ts.createSourceFile(file,frag.src,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
   astErrors+=sf.parseDiagnostics.length;
   const line=n=>frag.off+sf.getLineAndCharacterOfPosition(n.getStart(sf)).line+1;
   const fnStack=[],guardStack=[];
   const sym=new Map();
   function functionName(n){
    if(n.name&&ts.isIdentifier(n.name))return n.name.text;
    const p=n.parent;
    if((ts.isVariableDeclaration(p)||ts.isPropertyAssignment(p)||ts.isPropertyDeclaration?.(p))&&ts.isIdentifier(p.name))return p.name.text;
    if(ts.isBinaryExpression(p))return p.left.getText(sf).slice(0,140);
    if(ts.isCallExpression(p))return 'callback@'+line(n);
    if(ts.isParenthesizedExpression(p)&&ts.isCallExpression(p.parent))return 'iife@'+line(n);
    return 'anonymous@'+line(n);
   }
   // Posición AST única: varias funciones pueden comenzar en la misma línea.
   const functionId=n=>file+':'+line(n)+':'+n.getStart(sf)+':'+functionName(n);
   function isFn(n){return ts.isFunctionDeclaration(n)||ts.isFunctionExpression(n)||ts.isArrowFunction(n)||ts.isMethodDeclaration(n)||ts.isConstructorDeclaration(n)||ts.isGetAccessor(n)||ts.isSetAccessor(n);}
   function staticValue(n){
    const l=literal(n);if(l!==null)return l;
    if(n&&ts.isIdentifier(n))return sym.get(n.text)||null;
    if(n&&ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.PlusToken){
      const a=staticValue(n.left),b=staticValue(n.right);return a!==null&&b!==null?a+b:null;
    }
    if(n&&ts.isTemplateExpression(n)){
      let text=n.head.text;
      for(const span of n.templateSpans){const v=staticValue(span.expression);if(v===null)return null;text+=v+span.literal.text;}
      return text;
    }
    return null;
   }
   function visit(n){
    if(ts.isIfStatement(n)){
      if(file.startsWith('worker/')){
        const cond=n.expression.getText(sf),scope=fnStack.at(-1)?.id||file+':<top-level>';
        for(const [key,routeLine] of regexBindings){
          if(!key.startsWith(scope+'|'))continue;
          const variable=key.slice(scope.length+1);
          const mentioned=new RegExp('\\b'+variable+'\\b').test(cond);
          const negated=new RegExp('!\\s*'+variable+'\\b').test(cond);
          if(!mentioned||negated)continue;
          const targets=regexRoutes.filter(x=>x.file===file&&x.line===routeLine);
          const calls=new Set();let returned=false;
          const inspect=x=>{
            if(ts.isCallExpression(x)&&ts.isIdentifier(x.expression))calls.add(x.expression.text);
            if(ts.isReturnStatement(x)||ts.isThrowStatement(x))returned=true;
            ts.forEachChild(x,inspect);
          };
          inspect(n.thenStatement);
          for(const target of targets){
            target.handlers=[...new Set([...(target.handlers||[]),...calls])];
            target.inlineTerminal ||=returned;
            target.guard=cond.slice(0,240);
          }
        }
        // Rejection on path !== '/route' is also a proven route gate for
        // the enclosing function. The null response is only for OTHER routes.
        if(ts.isBinaryExpression(n.expression)&&
           [ts.SyntaxKind.ExclamationEqualsToken,ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(n.expression.operatorToken.kind)&&
           n.expression.left.getText(sf)==='path'){
          const route=literal(n.expression.right),owner=fnStack.at(-1);
          const rejected=ts.isReturnStatement(n.thenStatement)&&n.thenStatement.expression?.kind===ts.SyntaxKind.NullKeyword||
            ts.isBlock(n.thenStatement)&&n.thenStatement.statements.some(x=>ts.isReturnStatement(x)&&x.expression?.kind===ts.SyntaxKind.NullKeyword);
          if(route?.startsWith('/')&&owner&&!owner.parent&&rejected)
            dispatchRules.push({path:route,verb:null,file,line:line(n),callNames:[owner.name],
              inlineResponse:false,guard:n.expression.getText(sf).slice(0,240),proof:'negative_equality_route_gate'});
        }
        // A dispatch function may gate its routes using ['a','b'].includes(path).
        // A negated guard returning null proves that the enclosing named function
        // owns those routes; the return-null branch is NOT the route response.
        const guardNode=ts.isPrefixUnaryExpression(n.expression)&&n.expression.operator===ts.SyntaxKind.ExclamationToken?n.expression.operand:n.expression;
        const isNegated=guardNode!==n.expression;
        if(ts.isCallExpression(guardNode)&&ts.isPropertyAccessExpression(guardNode.expression)&&
           guardNode.expression.name.text==='includes'&&ts.isArrayLiteralExpression(guardNode.expression.expression)&&
           guardNode.arguments.length===1&&guardNode.arguments[0].getText(sf)==='path'){
          const literals=guardNode.expression.expression.elements.map(literal).filter(x=>x&&x.startsWith('/'));
          const owner=fnStack.at(-1);
          const rejected=isNegated&&ts.isReturnStatement(n.thenStatement)&&n.thenStatement.expression?.kind===ts.SyntaxKind.NullKeyword ||
            isNegated&&ts.isBlock(n.thenStatement)&&n.thenStatement.statements.some(x=>ts.isReturnStatement(x)&&x.expression?.kind===ts.SyntaxKind.NullKeyword);
          if(owner&&!owner.parent&&rejected){
            for(const route of literals)dispatchRules.push({path:route,verb:null,file,line:line(n),callNames:[owner.name],
              inlineResponse:false,guard:n.expression.getText(sf).slice(0,240),proof:'negative_includes_route_gate'});
          }
        }
        const condition=n.expression.getText(sf);
        const routePattern=/(?:\bpath\b|\.pathname)\s*===?\s*['"]([^'"]+)['"]/g;
        const routeMatches=[...condition.matchAll(routePattern)].map(m=>m[1]).filter(x=>x.startsWith('/'));
        const verbMatch=/(?:request2|request)\.method\s*===?\s*['"](GET|POST|PATCH|DELETE|PUT)['"]/.exec(condition);
        if(routeMatches.length){
          const callees=new Set();let inlineResponse=false;
          const collect=x=>{
            if(ts.isCallExpression(x)&&ts.isIdentifier(x.expression))callees.add(x.expression.text);
            if(ts.isReturnStatement(x)||ts.isThrowStatement(x))inlineResponse=true;
            ts.forEachChild(x,collect);
          };
          collect(n.thenStatement);
          for(const route of routeMatches)dispatchRules.push({path:route,verb:verbMatch?.[1]||null,
            file,line:line(n),callNames:[...callees],inlineResponse,guard:condition.slice(0,240)});
        }
      }
      visit(n.expression);
      const guard=n.expression.getText(sf).slice(0,240);
      guardStack.push(guard);visit(n.thenStatement);guardStack.pop();
      if(n.elseStatement){guardStack.push('NOT ('+guard+')');visit(n.elseStatement);guardStack.pop();}
      return;
    }
    if(ts.isConditionalExpression(n)){
      visit(n.condition);
      const guard=n.condition.getText(sf).slice(0,240);
      guardStack.push(guard);visit(n.whenTrue);guardStack.pop();
      guardStack.push('NOT ('+guard+')');visit(n.whenFalse);guardStack.pop();
      return;
    }
    if(ts.isSwitchStatement(n)){
      visit(n.expression);
      const discriminant=n.expression.getText(sf).slice(0,160);
      for(const clause of n.caseBlock.clauses){
        const guard=ts.isCaseClause(clause)?discriminant+' === '+clause.expression.getText(sf):'default('+discriminant+')';
        guardStack.push(guard);for(const item of clause.statements)visit(item);guardStack.pop();
      }
      return;
    }
    if(ts.isReturnStatement(n)||ts.isThrowStatement(n)){
      terminals.push({from:fnStack.at(-1)?.id||file+':<top-level>',file,line:line(n),
        kind:ts.isReturnStatement(n)?'return':'throw',expression:n.expression?.getText(sf).slice(0,180)||'',
        guards:[...guardStack]});
    }
    let entered=false;
    if(isFn(n)){
     let objectOwner=null,ownerNode=n.parent;
     if(ts.isPropertyAssignment(ownerNode)||ts.isMethodDeclaration(ownerNode))ownerNode=ownerNode.parent;
     if(ts.isObjectLiteralExpression(ownerNode)){
       const declaration=ownerNode.parent;
       if(ts.isVariableDeclaration(declaration)&&ts.isIdentifier(declaration.name))objectOwner=declaration.name.text;
       else if(ts.isPropertyAssignment(declaration)&&ts.isIdentifier(declaration.name))objectOwner=declaration.name.text;
     }
     const classDecl=ts.isMethodDeclaration(n)&&
       (ts.isClassDeclaration(n.parent)||ts.isClassExpression(n.parent))?n.parent:null;
     const prototypeAssignment=isFn(n)&&ts.isBinaryExpression(n.parent)&&
       n.parent.operatorToken.kind===ts.SyntaxKind.EqualsToken?
       /^([A-Za-z_$][\w$]*)\.prototype\.[A-Za-z_$][\w$]*$/.exec(n.parent.left.getText(sf)):null;
     const classOwner=classDecl?.name?.text||prototypeAssignment?.[1]||null;
     const f={id:functionId(n),file,line:line(n),name:functionName(n),classOwner,objectOwner,
      bindingKind:ts.isPropertyAssignment(n.parent)?'object_property':ts.isVariableDeclaration(n.parent)?'variable':ts.isFunctionDeclaration(n)?'declaration':'other',
      promiseExecutor:ts.isNewExpression(n.parent)&&n.parent.expression.getText(sf)==='Promise',
      methodByBody:!!n.body&&/method\s*:\s*body\s*\?\s*['"]POST['"]\s*:\s*['"]GET['"]/.test(n.body.getText(sf)),
      parent:fnStack.at(-1)?.id||null,params:(n.parameters||[]).map(p=>{
        const destructured=ts.isObjectBindingPattern(p.name);
        return {name:destructured?null:p.name?.getText(sf)||null,
          members:destructured?p.name.elements.map(e=>({
            name:e.name.getText(sf),property:e.propertyName?.getText(sf)||e.name.getText(sf)
          })):[],
          defaultExpression:p.initializer?.getText(sf)||null,defaultCallbackId:p.initializer&&isFn(p.initializer)?functionId(p.initializer):null};
      }),bodyStart:line(n.body||n),bodyEnd:frag.off+sf.getLineAndCharacterOfPosition(n.getEnd()).line+1};
     allFns.push(f);fnStack.push(f);entered=true;
    }
    // Inventario de entradas de evento: abarca HTML y JS externos, tanto
    // callbacks anónimos como funciones referenciadas por nombre.
    if(file.startsWith('plataforma/')&&ts.isBinaryExpression(n)&&
       n.operatorToken.kind===ts.SyntaxKind.EqualsToken&&
       ts.isPropertyAccessExpression(n.left)&&/^on[a-z]+$/i.test(n.left.name.text)&&
       n.right.kind!==ts.SyntaxKind.NullKeyword){
      const at=line(n),event=n.left.name.text.toLowerCase(),receiver=n.left.expression.getText(sf).slice(0,130);
      let assigned=n.right;
      while(ts.isBinaryExpression(assigned)&&assigned.operatorToken.kind===ts.SyntaxKind.EqualsToken)assigned=assigned.right;
      const anonymous=isFn(assigned),handler=anonymous?'callback@'+line(assigned):assigned.getText(sf).slice(0,200);
      actions.push({id:sha(file+':'+at+':event_property:'+n.left.getText(sf)).slice(0,16),
        file,line:at,kind:'event_property',element:'dom_property',
        elementId:null,label:receiver,handler,entry:null,
        entryId:anonymous?functionId(assigned):null,
        event,receiver,context:fnStack.at(-1)?.id||null});
    }
    // Worker entry boundaries are not buttons. Keep a separate source-backed
    // entrypoint inventory, including DO fetch/alarm and prototype alarms.
    if(file==='worker/worker.txt'&&ts.isMethodDeclaration(n)&&
       ['fetch','alarm'].includes(n.name.getText(sf))){
      const owner=ts.isClassDeclaration(n.parent)?n.parent.name?.text:
        ts.isObjectLiteralExpression(n.parent)?'object':null;
      workerEntrypoints.push({file,line:line(n),owner,method:n.name.getText(sf)});
      const expression=n.name.getText(sf);
      extraRootActions.push({id:sha([file,line(n),'worker_entry',expression].join('|')).slice(0,16),file,line:line(n),kind:'worker_entry',handler:expression,entryId:functionId(n),method:expression,owner});
    }
    if(file==='worker/worker.txt'&&ts.isBinaryExpression(n)&&
       n.operatorToken.kind===ts.SyntaxKind.EqualsToken&&
       ts.isPropertyAccessExpression(n.left)&&['fetch','alarm'].includes(n.left.name.text)&&
       /\.prototype$/.test(n.left.expression.getText(sf))&&isFn(n.right)){
      workerEntrypoints.push({file,line:line(n),owner:n.left.expression.getText(sf).replace(/\.prototype$/,''),method:n.left.name.text});
      const expression=n.left.getText(sf);
      extraRootActions.push({id:sha([file,line(n),'worker_entry',expression].join('|')).slice(0,16),file,line:line(n),kind:'worker_entry',handler:expression,entryId:functionId(n.right),method:n.left.name.text});
    }
    if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.EqualsToken&&
       ts.isIdentifier(n.left)&&ts.isCallExpression(n.right)&&
       file.startsWith('worker/')&&n.right.expression.getText(sf)==='path.match'&&
       n.right.arguments?.length&&ts.isRegularExpressionLiteral(n.right.arguments[0])){
      const scope=fnStack.at(-1)?.id||file+':<top-level>';
      regexBindings.set(scope+'|'+n.left.text,line(n.right));
    }
    // Record explicit namespace exports, including Object.freeze({method}).
    if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.EqualsToken&&ts.isPropertyAccessExpression(n.left)){
      let object=n.right;
      if(ts.isCallExpression(object)&&object.expression.getText(sf)==='Object.freeze')object=object.arguments[0];
      if(object&&ts.isObjectLiteralExpression(object)){
        const root=n.left.expression.getText(sf),scope=fnStack.at(-1)?.id||null;
        for(const property of object.properties){
          const method=name(property.name)||literal(property.name);
          const value=ts.isPropertyAssignment(property)?property.initializer:ts.isShorthandPropertyAssignment(property)?property.name:property;
          if(method&&(isFn(value)||ts.isIdentifier(value)))objectExports.push({file,line:line(n),root,namespace:n.left.name.text,scope,method,
            target:isFn(value)?functionId(value):null,binding:ts.isIdentifier(value)?value.text:null});
        }
      }
    }
    // Promise executors may assign their resolve/reject arguments to a local
    // variable later called from another nested listener in the same scope.
    if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.EqualsToken&&ts.isIdentifier(n.left)){
      const scope=fnStack.at(-1)?.id;
      if(scope){const key=scope+'|'+n.left.text,items=urlAssignments.get(key)||[];
        items.push({expression:n.right.getText(sf),line:line(n),guards:[...guardStack]});urlAssignments.set(key,items);}
    }
    if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.EqualsToken&&
       ts.isIdentifier(n.left)&&ts.isIdentifier(n.right)){
      const executor=fnStack.at(-1);
      if(executor?.promiseExecutor&&executor.params.some(p=>p.name===n.right.text))
        promiseResolverBindings.push({file,alias:n.left.text,scope:executor.parent,source:{file,line:line(n)}});
    }
    if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.EqualsToken&&
      ts.isPropertyAccessExpression(n.left)&&n.left.expression.getText(sf)==='window'){
      const alias=n.left.name.text;
      let target=null;
      if(ts.isPropertyAccessExpression(n.right)&&n.right.expression.getText(sf)==='window')
        target=n.right.name.text;
      else if(ts.isIdentifier(n.right))target=n.right.text;
      if(target)exportAliases.push({file,alias,target,line:line(n),scope:fnStack.at(-1)?.id||null});
      const executing=fnStack.at(-1);
      if(target&&executing?.promiseExecutor&&executing.params.some(p=>p.name===target))
        promiseResolverExports.push({file,alias,target,line:line(n)});
    }
    if(ts.isPropertyAssignment(n)&&((ts.isIdentifier(n.name)&&n.name.text==='path')||literal(n.name)==='path')){
      const value=literal(n.initializer),owner=fnStack.at(-1)?.id;
      if(value&&owner){
        if(!symbolicRoutes.has(owner))symbolicRoutes.set(owner,new Set());
        symbolicRoutes.get(owner).add(value);
      }
    }
    if(ts.isVariableDeclaration(n)&&ts.isObjectBindingPattern(n.name)&&n.initializer){
      const initializer=n.initializer,callee=ts.isCallExpression(initializer)?
        (ts.isParenthesizedExpression(initializer.expression)?initializer.expression.expression:initializer.expression):null;
      if(callee&&isFn(callee)){
        for(const element of n.name.elements){
          const local=element.name.getText(sf),exportedName=element.propertyName?.getText(sf)||local;
          const matches=[];
          const find=x=>{
            if(ts.isFunctionDeclaration(x)&&x.name?.text===exportedName)matches.push(x);
            ts.forEachChild(x,find);
          };
          find(callee.body);
          if(matches.length===1)iifeExports.set(file+'|'+local,{
            to:functionId(matches[0]),file,line:line(element),exportedName});
        }
      }
    }
    if(ts.isVariableDeclaration(n)&&ts.isIdentifier(n.name)){
      const scope=fnStack.at(-1)?.id||file+':<top-level>';
      const init=n.initializer;
      // A named binding exported by a local IIFE is an accessible function,
      // not a missing handler. Require an explicit return of the exact name.
      if(init&&ts.isCallExpression(init)){
        const callee=ts.isParenthesizedExpression(init.expression)?
          init.expression.expression:init.expression;
        if(isFn(callee)&&callee.body&&ts.isBlock(callee.body)){
          const exportedName=n.name.text;
          const candidates=callee.body.statements.filter(x=>
            ts.isFunctionDeclaration(x)&&x.name?.text===exportedName);
          const returns=callee.body.statements.some(x=>
            ts.isReturnStatement(x)&&ts.isIdentifier(x.expression)&&
            x.expression.text===exportedName);
          if(candidates.length===1&&returns){
            iifeExports.set(file+'|'+exportedName,{to:functionId(candidates[0]),
              file,line:line(n),exportedName});
          }
        }
      }
      let callbackValue=init;
      if(init&&ts.isConditionalExpression(init)&&init.whenFalse.kind===ts.SyntaxKind.NullKeyword)callbackValue=init.whenTrue;
      if(callbackValue&&ts.isPropertyAccessExpression(callbackValue)&&ts.isIdentifier(callbackValue.expression))
        callbackAliases.push({scope,file,alias:n.name.text,property:callbackValue.expression.text+'.'+callbackValue.name.text,line:line(n)});

      if(file.startsWith('worker/')&&init&&ts.isCallExpression(init)&&
         init.expression.getText(sf)==='path.match'&&init.arguments?.length&&
         ts.isRegularExpressionLiteral(init.arguments[0]))
        regexBindings.set(scope+'|'+n.name.text,line(init));
      if(n.initializer){
        const arr=scopeDefinitions.get(scope)||[];
        arr.push({name:n.name.text,expression:n.initializer.getText(sf),line:line(n)});
        scopeDefinitions.set(scope,arr);
      }
      if(n.name.text==='routes'&&n.initializer&&ts.isObjectLiteralExpression(n.initializer)){
        const scope=fnStack.at(-1)?.id,table=new Map();
        for(const p of n.initializer.properties)if(ts.isPropertyAssignment(p)){
          const key=name(p.name)||literal(p.name);
          const value=staticValue(p.initializer);
          if(key&&value?.startsWith('/'))table.set(key,{path:value,partial:false});
          else if(key){
            const first=/['"`](\/[^'"`]*)['"`]/.exec(p.initializer.getText(sf));
            if(first)table.set(key,{path:first[1],partial:true});
          }
        }
        if(scope&&table.size)actionRoutes.set(scope,table);
      }
      const v=staticValue(n.initializer);if(v!==null)sym.set(n.name.text,v);
      if(v!==null){const k=file+':'+n.name.text,found=aliases.get(k)||[];found.push({value:v,line:line(n)});aliases.set(k,found);}
    }
    if(ts.isCallExpression(n)||ts.isNewExpression(n)){
     const target=n.expression,receiver=ts.isPropertyAccessExpression(target)?target.expression.getText(sf).slice(0,130):'';
     const method=name(target),args=n.arguments||[],arg0=args[0],first=staticValue(arg0),at=line(n);
     const expr=target.getText(sf).slice(0,180),owner=fnStack.at(-1)?.id||file+':<top-level>';
     if(file.startsWith('worker/')&&method==='match'&&receiver==='path'&&
        arg0&&ts.isRegularExpressionLiteral(arg0)){
       const code=arg0.getText(sf),end=code.lastIndexOf('/');
       if(end>0)regexRoutes.push({pattern:code.slice(1,end),flags:code.slice(end+1),file,line:at});
     }
     const isFetch=(ts.isIdentifier(target)&&target.text==='fetch')||['ghAdminRequest_','ghAdminRequestRaw143'].includes(method);
     // A local api(...) function is a regular function call: traverse its body
     // and the real fetch instead of inventing an HTTP request at the caller.
     const dataOp=/^(get|put|set|add|patch|delete|list|query|commit|queryEqual|listCollection|setItem|removeItem)$/.test(method||'')&&/^(db|cache|kv|reader|storage|localStorage|sessionStorage|firestore)\b/.test(receiver);
     const invoked=ts.isParenthesizedExpression(target)?target.expression:target;
     const immediateId=isFn(invoked)?functionId(invoked):null;
     const call={id:file+':'+at+':'+allCalls.length,file,line:at,from:owner,method,receiver,expr,direct:ts.isIdentifier(target),immediateId,
      arg:first,argExpr:arg0?.getText(sf).slice(0,2048)||'',guards:[...guardStack],
      args:args.slice(0,8).map(x=>({
        value:staticValue(x),expression:x.getText(sf).slice(0,200),callbackId:isFn(x)?functionId(x):null,
        globalObject:(function known(y){return ts.isIdentifier(y)&&['window','globalThis'].includes(y.text)||ts.isConditionalExpression(y)&&known(y.whenTrue)&&known(y.whenFalse)})(x),
        objectProps:ts.isObjectLiteralExpression(x)?x.properties.flatMap(p=>{
          if(!ts.isPropertyAssignment(p)&&!ts.isShorthandPropertyAssignment(p))return [];
          const property=name(p.name)||literal(p.name),value=ts.isPropertyAssignment(p)?p.initializer:p.name;
          return [{property,expression:value.getText(sf).slice(0,180),
            callbackId:(ts.isArrowFunction(value)||ts.isFunctionExpression(value))?
              functionId(value):null}];
        }):null
      })),
      kind:isFetch?'http':dataOp?'data':'call',to:null,resolution:'pending'};
     allCalls.push(call);
     if(file.endsWith('.html')&&owner===file+':<top-level>'&&ts.isCallExpression(n)&&
        (ts.isIdentifier(target)||ts.isPropertyAccessExpression(target))){
       const expression=n.getText(sf).slice(0,180);
       const column=sf.getLineAndCharacterOfPosition(n.getStart(sf)).character;
       extraRootActions.push({id:sha([file,at,'startup_call',expression,'column:'+column].join('|')).slice(0,16),file,line:at,column,kind:'startup_call',handler:expression,seedCallId:call.id});
     }
     if(method==='addEventListener'&&args.length>=2){
      const h=args[1],handler=ts.isIdentifier(h)?h.text:ts.isArrowFunction(h)||ts.isFunctionExpression(h)?'callback@'+line(h):h.getText(sf).slice(0,130);
      const isCallback=ts.isArrowFunction(h)||ts.isFunctionExpression(h);
      const entryId=isCallback?functionId(h):null;
      actions.push({id:sha(file+':'+at+':'+n.getStart(sf)+':listener').slice(0,16),file,line:at,kind:'listener',element:'dom',
        elementId:null,label:first||null,handler,entry:null,entryId,context:owner,event:first||arg0?.getText(sf)||null,receiver});
     }
     if(isFetch){
      // Original expression retained: dynamic URLs must not be declared resolved.
      let verb=null;
      const options=args[1];
      if(method==='fetch'){
        if(!options)verb='GET';
        else if(ts.isObjectLiteralExpression(options)){
          verb='GET';
          for(const prop of options.properties)if(ts.isPropertyAssignment(prop)&&name(prop.name)==='method')
            verb=staticValue(prop.initializer);
        }
      }else if(['ghAdminRequest_','ghAdminRequestRaw143','api'].includes(method)){
        verb=args.length<3?'GET':staticValue(args[2]);
        if(method==='api'&&options&&ts.isObjectLiteralExpression(options)){
          for(const prop of options.properties)if(ts.isPropertyAssignment(prop)&&name(prop.name)==='method')
            verb=staticValue(prop.initializer);
        }
      }
      endpoints.push({callId:call.id,file,line:at,target:first,expression:call.argExpr,owner,requestKind:method,apiBase:sym.get('API')||null,verb,
        payloadObject:!!options&&ts.isObjectLiteralExpression(options),
        status:first&&first.startsWith('/')?'static':'dynamic'});
     }
    }
    ts.forEachChild(n,visit);
    if(entered)fnStack.pop();
   }
   visit(sf);
  }
 }
 const byName=new Map(),byId=new Map(),byFile=new Map();
 for(const f of allFns){
  byId.set(f.id,f);const list=byName.get(f.name)||[];list.push(f);byName.set(f.name,list);
  const arr=byFile.get(f.file)||[];arr.push(f);byFile.set(f.file,arr);
 }
 const scriptDependencies=new Map(),scriptHosts=new Map();
 for(const s of externalScripts)if(s.matched){
   const a=scriptDependencies.get(s.file)||new Set();a.add(s.target);scriptDependencies.set(s.file,a);
   const b=scriptHosts.get(s.target)||new Set();b.add(s.file);scriptHosts.set(s.target,b);
 }
 const resolve=(name,file,seenAliases=new Set())=>{
  const iifeAlias=iifeExports.get(file+'|'+name);
  if(iifeAlias)return {to:iifeAlias.to,resolution:'destructured_iife_export',source:{file:iifeAlias.file,line:iifeAlias.line}};
  const candidates=[...(byName.get(name)||[]),...(byName.get('window.'+name)||[]),...(byName.get('globalThis.'+name)||[])];
  const local=candidates.filter(f=>f.file===file&&f.parent===null);
  if(local.length===1)return {to:local[0].id,resolution:'static_file'};
  if(local.length>1)return {to:null,resolution:'ambiguous_local',candidates:local.length};
  const imported=scriptDependencies.get(file)||new Set();
  const exported=candidates.filter(f=>(f.name==='window.'+name||f.name==='globalThis.'+name)&&
    (f.file===file||imported.has(f.file)));
  // Two scripts may assign the same explicit window handler. For classic, synchronous
  // script tags in the same HTML document, the last one replaces the earlier one.
  // Preserve the overwritten implementation in evidence instead of declaring it absent.
  if(exported.length>1 && exported.every(f=>f.name==='window.'+name||f.name==='globalThis.'+name)){
    const sources=externalScripts.filter(x=>x.file===file&&x.matched&&exported.some(f=>f.file===x.target));
    const lastBySource=new Map(sources.map(x=>[x.target,x]));
    if(exported.every(f=>lastBySource.has(f.file)&&!lastBySource.get(f.file).nonSequential)){
      const ordered=exported.slice().sort((a,b)=>lastBySource.get(a.file).order-lastBySource.get(b.file).order);
      const winner=ordered.at(-1),previous=ordered.at(-2);
      if(lastBySource.get(winner.file).order!==lastBySource.get(previous.file).order)
        return {to:winner.id,resolution:'last_sync_script_global_override',shadowed:ordered.slice(0,-1).map(x=>x.id)};
    }
  }

  const shared=candidates.filter(f=>imported.has(f.file)&&f.parent===null);
  if(shared.length===1)return {to:shared[0].id,resolution:'static_import'};
  if(exported.length===1)return {to:exported[0].id,resolution:'explicit_window_export'};
  // A function deliberately assigned to window is callable after its enclosing
  // initializer runs. Preserve this as a conditional edge, NOT a proven runtime call.
  const hostsForExport=scriptHosts.get(file)||new Set();
  const visibleExports=new Set([file,...imported]);
  for(const host of hostsForExport){visibleExports.add(host);for(const dep of scriptDependencies.get(host)||[])visibleExports.add(dep);}
  const assignedExports=candidates.filter(f=>(f.name==='window.'+name||f.name==='globalThis.'+name)&&visibleExports.has(f.file));
  if(assignedExports.length===1)return {to:assignedExports[0].id,resolution:'conditional_global_assignment'};
  if(shared.length>1)return {to:null,resolution:'ambiguous_import',candidates:shared.length};
  // Shared global names on a host HTML page are concrete script dependencies.
  const hosts=scriptHosts.get(file)||new Set();
  if(hosts.size){
    const pool=new Set();
    for(const host of hosts){pool.add(host);for(const dep of scriptDependencies.get(host)||[])pool.add(dep);}
    const hosted=candidates.filter(f=>pool.has(f.file)&&f.parent===null);
    if(hosted.length===1)return {to:hosted[0].id,resolution:'static_host_page'};
    if(hosted.length>1)return {to:null,resolution:'ambiguous_host_page',candidates:hosted.length};
  }
  const visible=new Set([file,...imported]);
  for(const h of hosts){visible.add(h);for(const src of scriptDependencies.get(h)||[])visible.add(src);}
  const matchingAliases=exportAliases.filter(a=>a.alias===name&&visible.has(a.file));
  if(matchingAliases.length===1&&!seenAliases.has(name)){
    const exportedAlias=matchingAliases[0];
    const direct=(byName.get(exportedAlias.target)||[]).filter(f=>
      f.file===exportedAlias.file&&f.parent===exportedAlias.scope);
    if(direct.length===1)return {to:direct[0].id,resolution:'exported_nested_window_function',
      source:{file:exportedAlias.file,line:exportedAlias.line}};
    const further=new Set(seenAliases);further.add(name);
    const next=resolve(matchingAliases[0].target,file,further);
    if(next.to)return {...next,resolution:'explicit_window_alias'};
  }
  return {to:null,resolution:candidates.length?'global_no_verificado':'unknown'};
 };
 const lexicalCandidates=(method,file,from)=>{
   const candidates=(byName.get(method)||[]).filter(f=>f.file===file&&f.bindingKind!=='object_property');
   let scope=from;const visited=new Set();
   while(scope&&!visited.has(scope)){
     visited.add(scope);const matches=candidates.filter(f=>f.parent===scope);
     if(matches.length)return matches;
     scope=byId.get(scope)?.parent||null;
   }
   return candidates.filter(f=>!f.parent);
 };
 const namespaceExports=objectExports.filter(e=>{
   if(['window','globalThis'].includes(e.root))return true;
   const owner=byId.get(e.scope),index=owner?.params.findIndex(p=>p.name===e.root)??-1;
   return index>=0&&allCalls.some(c=>c.immediateId===owner.id&&c.args[index]?.globalObject);
 }).map(e=>({...e,targets:e.target?[e.target]:lexicalCandidates(e.binding,e.file,e.scope).map(f=>f.id)}));
 const exportedTargets=call=>{
   const namespace=String(call.receiver||'').replace(/^(window|globalThis)\./,'');
   const visible=new Set([call.file,...(scriptDependencies.get(call.file)||[])]);
   for(const host of scriptHosts.get(call.file)||[]){visible.add(host);for(const dep of scriptDependencies.get(host)||[])visible.add(dep);}
   return [...new Set(namespaceExports.filter(e=>e.namespace===namespace&&e.method===call.method&&visible.has(e.file)).flatMap(e=>e.targets))];
 };
 const callbackTargets=new Map();
 for(const call of allCalls){
   if(!call.method)continue;
   let fns=call.direct?lexicalCandidates(call.method,call.file,call.from):exportedTargets(call).map(id=>byId.get(id));
   if(call.direct&&!fns.length){const resolved=resolve(call.method,call.file);if(resolved.to)fns=[byId.get(resolved.to)];}
   if(fns.length!==1)continue;
   const callee=fns[0];
   for(let p=0;p<(callee.params||[]).length;p++){
     const param=callee.params[p],argument=call.args?.[p],props=argument?.objectProps||[];
     if(param.name){
       let id=!argument||argument.expression==='undefined'?param.defaultCallbackId:argument.callbackId;
       if(!id&&argument&&/^[\w$]+$/.test(argument.expression)){
         const targets=lexicalCandidates(argument.expression,call.file,call.from);
         id=targets.length===1?targets[0].id:resolve(argument.expression,call.file).to;
       }
       if(id&&byId.has(id)){const key=callee.id+'|'+param.name,set=callbackTargets.get(key)||new Set();set.add(id);callbackTargets.set(key,set);}
     }
     if(param.name)for(const property of props){
       let id=property.callbackId;
       if(!id&&/^[\w$]+$/.test(property.expression)){
         const targets=lexicalCandidates(property.expression,call.file,call.from);
         id=targets.length===1?targets[0].id:resolve(property.expression,call.file).to;
       }
       if(id&&byId.has(id)){const key=callee.id+'|'+param.name+'.'+property.property,set=callbackTargets.get(key)||new Set();set.add(id);callbackTargets.set(key,set);}
     }
     for(const member of param.members||[]){
       const matches=props.filter(x=>x.property===member.property);
       for(const property of matches){
         let id=property.callbackId;
         if(!id&&/^[\w$]+$/.test(property.expression)){
           const matches=lexicalCandidates(property.expression,call.file,call.from);
           if(matches.length===1)id=matches[0].id;
           else if(!matches.length)id=resolve(property.expression,call.file).to;
         }
         if(!id||!byId.has(id))continue;
         const key=callee.id+'|'+member.name,a=callbackTargets.get(key)||new Set();
         a.add(id);callbackTargets.set(key,a);
       }
     }
   }
 }
 for(const c of allCalls){
  if(c.kind!=='call'){c.resolution=c.kind==='http'?'external_http':'external_data';continue;}
  // Browser-provided globals terminate at the JavaScript runtime, not at a project function.
  if(c.direct&&['escape','unescape'].includes(c.method)){c.resolution='browser_native';continue;}
  if(!c.method){
    if(c.immediateId&&byId.has(c.immediateId)){c.to=c.immediateId;c.resolution='immediate_callback_ast';continue;}
    const nested=(byFile.get(c.file)||[]).filter(f=>f.line===c.line&&(f.name.startsWith('callback@')||f.name.startsWith('iife@')));
    if(nested.length===1){c.to=nested[0].id;c.resolution='immediate_callback';continue;}
    c.resolution='computed';continue;
  }
  if(c.direct){
    let scope=c.from;const visited=new Set();let targets=[];
    while(scope&&!visited.has(scope)){
      visited.add(scope);
      const alias=callbackAliases.filter(a=>a.scope===scope&&a.alias===c.method&&a.line<=c.line);
      if(alias.length===1){targets=[...(callbackTargets.get(scope+'|'+alias[0].property)||[])];break;}
      scope=byId.get(scope)?.parent||null;
    }
    if(targets.length===1){c.to=targets[0];c.resolution='parameter_property_callback_alias';continue;}
    if(targets.length>1){c.alternatives=targets;c.resolution='parameter_property_callback_alternatives';continue;}
  }
  if(c.direct){
    // Callbacks may be captured by a nested event listener from an enclosing
    // mount({aplicar,seleccion,error}) or Promise executor, not its own parameters.
    let scope=c.from,parameterOwner=null,parameter=null;
    const examined=new Set();
    while(scope&&!examined.has(scope)){
      examined.add(scope);
      const ownerFn=byId.get(scope);
      for(const p of ownerFn?.params||[])if(p.name===c.method||(p.members||[]).some(m=>m.name===c.method)){
        parameterOwner=ownerFn;parameter=p;break;
      }
      if(parameterOwner)break;
      scope=ownerFn?.parent||null;
    }
    if(parameterOwner){
      if(parameterOwner.promiseExecutor&&parameterOwner.params.includes(parameter)){
        c.resolution='promise_resolver_parameter';c.promiseSource={file:parameterOwner.file,line:parameterOwner.line,settlement:parameterOwner.params.indexOf(parameter)===0?'resolve':'reject'};continue;
      }
      // Nested parameter names must NOT shadow global action handlers without
      // an actual supplied callback. Only follow mapped, concrete callers.
      const refs=[...(callbackTargets.get(parameterOwner.id+'|'+c.method)||[])];
      if(refs.length===1){c.to=refs[0];c.resolution='destructured_parameter_callback';continue;}
      if(refs.length>1){c.alternatives=refs;c.resolution='destructured_callback_alternatives';continue;}
    }
  }
  if(c.direct){
    const scopes=new Set();let scope=c.from;
    while(scope&&!scopes.has(scope)){scopes.add(scope);scope=byId.get(scope)?.parent||null;}
    const matches=promiseResolverBindings.filter(x=>x.file===c.file&&x.alias===c.method&&(!x.scope||scopes.has(x.scope)));
    if(matches.length===1){c.resolution='promise_resolver_binding';c.promiseSource=matches[0].source;continue;}
  }
  if(!c.direct&&['window','globalThis'].includes(c.receiver)){
    const hosts=scriptHosts.get(c.file)||new Set();
    const exportedResolvers=promiseResolverExports.filter(p=>p.alias===c.method&&
      (p.file===c.file||hosts.has(p.file)));
    if(exportedResolvers.length===1){c.resolution='promise_resolver_export';c.promiseSource=exportedResolvers[0];continue;}
    const native=new Set(['open','scrollTo','confirm','prompt','alert','addEventListener','removeEventListener',
      'matchMedia','dispatchEvent','requestAnimationFrame','cancelAnimationFrame','setTimeout','clearTimeout',
      'setInterval','clearInterval','postMessage','focus','print','fetch','getComputedStyle']);
    if(native.has(c.method)){c.resolution='browser_native';continue;}
    const lookup=resolve(c.method,c.file);
    if(lookup.to){Object.assign(c,lookup);continue;}
    c.resolution='window_function_not_in_sources';continue;
  }
  if(!c.direct&&['apply','call'].includes(c.method)&&/^[\w$]+$/.test(c.receiver)){
    const lookup=resolve(c.receiver,c.file);
    if(lookup.to){c.to=lookup.to;c.resolution='call_apply_function';continue;}
  }
  if(!c.direct){
    const exported=exportedTargets(c);
    if(exported.length===1){c.to=exported[0];c.resolution='explicit_namespace_export';continue;}
    if(exported.length>1){c.alternatives=exported;c.resolution='namespace_export_alternatives';continue;}
    // Object literal methods are resolvable from their receiver's declaration.
    const matched=(byName.get(c.method)||[]).filter(f=>f.file===c.file&&f.objectOwner===c.receiver);
    if(matched.length===1){c.to=matched[0].id;c.resolution='static_object_method';continue;}
    if(matched.length>1){c.resolution='ambiguous_object_method';c.candidates=matched.map(f=>f.id);continue;}
    if(c.receiver==='this'){
      let owner=byId.get(c.from),depth=0;
      while(owner&&!owner.classOwner&&depth++<50)owner=byId.get(owner.parent);
      if(owner?.classOwner){
        const scoped=[...(byName.get(c.method)||[]),...(byName.get(owner.classOwner+'.prototype.'+c.method)||[])]
          .filter(f=>f.file===c.file&&f.classOwner===owner.classOwner);
        if(scoped.length===1){c.to=scoped[0].id;c.resolution='this_metodo_misma_clase_comprobada';continue;}
        if(scoped.length>1){c.resolution='this_metodo_ambiguo_misma_clase';c.candidates=scoped.map(f=>f.id);continue;}
      }
    // PrivateRoles192 receives sourceFactory as a constructor parameter.
    // The caller supplies its behavior; an absent class method is not a missing handler.
    if(c.receiver==='this'&&c.method==='sourceFactory'&&
       owner?.classOwner==='PrivateRoles192'&&c.file==='worker/worker.txt'){
      c.resolution='constructor_injected_callback';
      c.sourceEvidence='PrivateRoles192.constructor(state,env,sourceFactory=null); this.sourceFactory=sourceFactory';
      continue;
    }
    }
    c.resolution=c.receiver==='this'?'this_sin_analisis_de_clase':'external_method';continue;
  }
  // Only direct calls or global window calls may bind to a standalone function.
  // Searching every property method by name caused false cross-module paths.
  const candidates=byName.get(c.method)||[];
  let scope=c.from,lexical=null;
  const visitedScopes=new Set();
  while(scope&&!lexical&&!visitedScopes.has(scope)){
    visitedScopes.add(scope);
    const matches=candidates.filter(f=>f.file===c.file&&f.parent===scope&&f.bindingKind!=='object_property');
    if(matches.length===1)lexical={to:matches[0].id,resolution:'lexical_child'};
    else if(matches.length>1){lexical={to:null,resolution:'ambiguous_lexical'};break;}
    scope=byId.get(scope)?.parent||null;
  }
  Object.assign(c,lexical||resolve(c.method,c.file));
  if(!c.to&&c.resolution==='global_no_verificado'){
    const hidden=candidates.filter(f=>f.file===c.file&&f.parent);
    if(hidden.length&&hidden.length===candidates.length){
      c.resolution='inaccessible_lexical_function';
      c.inaccessibleDefinitions=hidden.map(f=>({file:f.file,line:f.line,parent:f.parent,name:f.name}));
    }
  }
 }

 // Análisis interprocedimental acotado: reúne valores posibles de argumentos
 // y los propaga a parámetros sin ejecutar funciones ni elegir ramas.
 const possibleParams=new Map();
 for(const f of allFns){
   const slots=new Map();
   for(const p of f.params||[])if(p.name){
     const d=p.defaultExpression?resolveExpression(p.defaultExpression):null;
     slots.set(p.name,new Set(d?.values||[]));
   }
   possibleParams.set(f.id,slots);
 }
 const makeEnvironment=(ownerId,file,beforeLine)=>{
   const definitions={},ctx={};
   const global=scopeDefinitions.get(file+':<top-level>')||[];
   for(const def of global)if(def.line<=beforeLine)definitions[def.name]=def.expression;
   // Global variables declared by the HTML that imports this script are visible
   // to it at runtime. Include those declarations, but never guess a host.
   const hosts=scriptHosts.get(file)||new Set();
   if(hosts.size===1){
     const host=[...hosts][0];
     for(const def of scopeDefinitions.get(host+':<top-level>')||[])
       if(!(def.name in definitions))definitions[def.name]=def.expression;
   }
   // options.origin may be supplied by the only HTML host when mounting a
   // shared component. Prove the origin through the caller's literal property,
   // never by guessing a domain from a similarly named variable.
   if(file==='plataforma/soporte-cuenta.js'){
     const mounts=allCalls.filter(x=>x.method==='mount'&&/^(?:window\.)?GLD_SUPPORT$/.test(x.receiver||'')&&
       (scriptDependencies.get(x.file)||new Set()).has(file));
     const origins=[];
     for(const call of mounts){
       const prop=(call.args?.[1]?.objectProps||[]).find(x=>x.property==='origin');
       if(!prop)continue;
       const sourceDefs=Object.fromEntries((scopeDefinitions.get(call.file+':<top-level>')||[])
         .filter(x=>x.line<=call.line).map(x=>[x.name,x.expression]));
       const found=resolveExpression(prop.expression,{},sourceDefs);
       if(found.complete)origins.push(...found.values);
     }
     const distinct=[...new Set(origins)];
     if(mounts.length===1&&distinct.length===1)ctx['options.origin']={values:distinct,complete:true,unknown:[]};
   }
   for(const [key,route] of actionRoutes.get(ownerId)||[])if(route.path&&!route.partial)
     definitions['routes.'+key]=JSON.stringify(route.path);
   let cur=ownerId;const visited=new Set();
   while(cur&&!visited.has(cur)){
     visited.add(cur);
     const fn=byId.get(cur);
     for(const def of scopeDefinitions.get(cur)||[])if(def.line<=beforeLine&&!(def.name in definitions))
       definitions[def.name]=def.expression;
     const slots=possibleParams.get(cur);
     for(const [param,values] of slots||[])if(values.size&&!(param in ctx))
       ctx[param]={values:[...values],complete:values.size<64,unknown:[]};
     cur=fn?.parent||null;
   }
   return {ctx,definitions};
 };
 const candidateFunction=c=>{
   if(c.to)return byId.get(c.to)||null;
   if(!c.direct||!c.method)return null;
   const candidates=(byName.get(c.method)||[]).filter(f=>f.file===c.file&&!f.parent);
   return candidates.length===1?candidates[0]:null;
 };
 for(let iteration=0;iteration<7;iteration++){
   let changed=false;
   for(const c of allCalls){
     const callee=candidateFunction(c);if(!callee)continue;
     const {ctx,definitions}=makeEnvironment(c.from,c.file,c.line);
     const slots=possibleParams.get(callee.id);
     for(let k=0;k<Math.min(8,callee.params.length,c.args.length);k++){
       const p=callee.params[k];if(!p.name)continue;
       const arg=c.args[k],v=resolveExpression(arg.expression,ctx,definitions);
       const dest=slots.get(p.name)||new Set();
       for(const value of v.values)if(dest.size<64&&!dest.has(value)){dest.add(value);changed=true;}
       slots.set(p.name,dest);
     }
   }
   if(!changed)break;
 }
 // Discover backend route conditions without mistaking string references for dispatches.
 const workerFiles=paths.filter(p=>p.startsWith('worker/'));
 for(const rule of dispatchRules){
   const valid=rule.callNames.filter(n=>(byName.get(n)||[]).some(f=>f.file===rule.file&&!f.parent)||iifeExports.has(rule.file+'|'+n));
   rule.handlers=[...new Set(valid)];
   rule.inlineTerminal=rule.inlineResponse&&!valid.length;
   delete rule.callNames;
 }
 const literalRoutes=[];
 for(const file of workerFiles){
  const raw=srcs.get(file),lines=raw.split('\n');
  for(let i=0;i<lines.length;i++){
   const s=lines[i],match=/(?:\bpath\b|\.pathname)/.test(s)?[...s.matchAll(/['"](\/[^'"]*)['"]/g)]:[];
   const routeVerb=/(?:request2|request)\.method\s*===?\s*['"](GET|POST|PATCH|DELETE|PUT)['"]/.exec(s)?.[1]||null;
    const routeHandler=/\breturn\s+(?:await\s+)?([A-Za-z_$][\w$]*)\s*\(/.exec(s)?.[1]||null;
    for(const m of match)if(m[1].length<180)literalRoutes.push({path:m[1],file,line:i+1,verb:routeVerb,
      handler:/\bpath\s*===?\s*['"]/.test(s)?routeHandler:null});
   // Worker regular expressions are extracted from syntax nodes above.
  }
 }
 for(const ep of endpoints){
  // Infer method from the wrapper's actual source expression, not from its name.
  if(ep.requestKind==='api'){
    const helpers=allFns.filter(fn=>fn.file===ep.file&&fn.name==='api'&&fn.methodByBody);
    if(helpers.length===1)ep.verb=ep.payloadObject?'POST':'GET';
  }
  const values=new Set();
  const env=makeEnvironment(ep.owner,ep.file,ep.line);
  if(!ep.apiBase&&['ghAdminRequest_','ghAdminRequestRaw143'].includes(ep.requestKind)){
    const globalBase=resolveExpression('API',env.ctx,env.definitions);
    if(globalBase.complete&&globalBase.values.length===1)ep.apiBase=globalBase.values[0];
    // A script-level API origin can be outside the function's lexical environment.
    if(!ep.apiBase){
      const declaration=/\b(?:const|let|var)\s+API\s*=\s*(['"])(https?:\/\/[^'"\s]+)\1/.exec(srcs.get(ep.file)||'');
      if(declaration)ep.apiBase=declaration[2];
      if(!ep.apiBase&&!ep.file.endsWith('.html')){
        const basename=path.basename(ep.file),matches=[];
        for(const [host,html] of srcs)if(host.endsWith('.html')&&html.includes(basename)){
          const scripts=[...html.matchAll(/<script\b[^>]*\bsrc\s*=\s*['"]([^'"]+)['"]/gi)];
          if(!scripts.some(m=>m[1].split(/[?#]/)[0].split('/').pop()===basename))continue;
          const hostApi=/\b(?:const|let|var)\s+API\s*=\s*(['"])(https?:\/\/[^'"\s]+)\1/.exec(html);
          if(hostApi)matches.push({host,api:hostApi[2]});
        }
        const distinct=[...new Set(matches.map(m=>m.api))];
        if(distinct.length===1){ep.apiBase=distinct[0];ep.apiBaseEvidence=matches;}
      }
    }
  }
  const symbolic=resolveExpression(ep.expression,env.ctx,env.definitions);
  for(const value of symbolic.values){
    if(value.startsWith('/'))values.add(value);
    else if(/^https?:\/\//.test(value))try{values.add(new URL(value).pathname);}catch(_){}
  }
  // Local URL objects assigned in explicit branches and passed as u.toString().
  // Keep every candidate: never select a single branch without runtime inputs.
  const objectCall=/^([A-Za-z_$][\w$]*)\.toString\(\)$/.exec(ep.expression);
  if(objectCall){
    const assignments=(urlAssignments.get(ep.owner+'|'+objectCall[1])||[]).filter(x=>x.line<=ep.line);
    if(assignments.length){
      let complete=true;
      for(const assignment of assignments){
        const v=resolveExpression(assignment.expression,env.ctx,env.definitions);
        complete&&=v.complete&&v.values.length>0;
        for(const url of v.values){if(url.startsWith('/'))values.add(url);
          else if(/^https?:\/\//.test(url))try{values.add(new URL(url).pathname);}catch(_){complete=false;}}
      }
      ep.urlAssignments=assignments.map(x=>({line:x.line,guards:x.guards,expression:x.expression}));
      ep.provenAssignments=complete;
    }
  }
  ep.symbolic={complete:symbolic.complete,unknown:symbolic.unknown.slice(0,24)};
  if(!symbolic.complete)ep.partiallyUnknown=true;
  // Reconstruct alternatives of a common fetch wrapper using its real callers.
  const wrapper=byId.get(ep.owner);
  if(ep.requestKind==='fetch'&&wrapper?.params?.some(p=>p.name==='body')){
    const fnSource=srcs.get(ep.file)||'';
    const declaredBody=wrapper.params.findIndex(p=>p.name==='body');
    const scopeLines=fnSource.split('\n').slice(Math.max(0,wrapper.line-1),Math.min(wrapper.bodyEnd,wrapper.line+12)).join('\n');
    if(/\bmethod\s*:\s*body\s*\?\s*['"]POST['"]\s*:\s*['"]GET['"]/.test(scopeLines)){
      const callers=allCalls.filter(c=>c.file===ep.file&&c.method===wrapper.name&&
        c.from!==ep.owner&&c.direct);
      const modes=callers.map(c=>{
        const argument=c.args?.[declaredBody];
        if(!argument||argument.expression==='undefined'||argument.expression==='null')return 'GET';
        if(argument.objectProps!==null||argument.expression?.startsWith('{'))return 'POST';
        return null;
      });
      if(callers.length&&modes.every(Boolean)&&new Set(modes).size===1){
        ep.verb=modes[0];
        ep.verbEvidence={bodyParameter:'body',callers:callers.map(c=>c.file+':'+c.line),mode:ep.verb};
      }else if(callers.length)ep.verbVariants=['GET','POST'];
    }
  }
  let callersComplete=false;
  if(ep.requestKind==='fetch'&&wrapper?.params?.some(p=>p.name==='path')&&
      /\bpath\b/.test(ep.expression)&&wrapper.name!=='<anon>'){
    const callers=allCalls.filter(c=>c.file===ep.file&&c.method===wrapper.name&&
      c.from!==ep.owner&&c.direct);
    if(callers.length){
      callersComplete=true;
      const argIndex=wrapper.params.findIndex(p=>p.name==='path');
      for(const caller of callers){
        const argument=caller.args?.[argIndex];
        const ctx=makeEnvironment(caller.from,caller.file,caller.line);
        const passed=argument?.expression?
          resolveExpression(argument.expression,ctx.ctx,ctx.definitions):
          {values:[],complete:false};
        if(!passed.complete||!passed.values.length)callersComplete=false;
        for(const pathValue of passed.values){
          const parsed=resolveExpression(ep.expression,{...env.ctx,path:pathValue},env.definitions);
          if(!parsed.complete||!parsed.values.length)callersComplete=false;
          for(const v of parsed.values){
            if(v.startsWith('/'))values.add(v);
            else if(/^https?:\/\//.test(v))try{values.add(new URL(v).pathname);}catch(_){}
          }
        }
      }
      ep.callerEvidence={wrapper:wrapper.name,count:callers.length,
        complete:callersComplete,resolvedValues:values.size};
    }
  }
  if(ep.requestKind==='api'&&ep.target&&!ep.target.startsWith('/')){
    const f=allFns.find(x=>x.file===ep.file&&x.name==='api'&&!x.parent);
    const selected=f&&actionRoutes.get(f.id)?.get(ep.target);
    if(selected){
      const base=ep.apiBase;
      let prefix='/superadmin';
      if(base)try{prefix=new URL(base).pathname.replace(/\/$/,'');}catch(_){}
      values.add(prefix+selected.path);
      ep.actionResolution=selected.partial?'action_table_prefix':'action_table_literal';
      ep.actionPartial=selected.partial;
    }
  }
  if(ep.target?.startsWith('/'))values.add(ep.target);
  else if(typeof ep.target==='string'&&/^https?:\/\//.test(ep.target)){
    try{values.add(new URL(ep.target).pathname);}catch(_){}
  }
  // Wrapper calls are appended to the API base declared in the same source.
  if(ep.target?.startsWith('/')&&['ghAdminRequest_','ghAdminRequestRaw143'].includes(ep.requestKind)&&ep.apiBase){
    try{const u=new URL(ep.apiBase);values.clear();values.add(u.pathname.replace(/\/$/,'')+ep.target);}catch(_){}
  }
  // Resolve bounded alternatives of a selected configuration record, not a
  // made-up single outcome: e.g. spec.path selects country/province/city.
  if(/\.path\b/.test(ep.expression)){
    const prefix=ep.expression.match(/['"]([^'"]*\/(?:superadmin|api)\/?)['"]/);
    const choices=symbolicRoutes.get(ep.owner);
    if(prefix&&choices)for(const c of choices){
      if(c.startsWith('/')||c.includes('..'))continue;
      values.add(prefix[1]+c);
    }
  }
  // Recognize constant API paths inside concatenated expressions; only treat
  // the exact known segment as a candidate, never invent variable suffixes.
  if(!values.size&&ep.expression){
    // A query parameter changes the query string but not the Worker endpoint.
    const knownQuery=/^['"]((?:\/[^'"]+)\?[^'"]*)['"]\s*\+/.exec(ep.expression);
    if(knownQuery&&knownQuery[1].includes('?')){
      // The exact request path is the literal prefix before '?'.
      // Query contents remain unknown at runtime and are recorded separately.
      values.add(knownQuery[1]);
      ep.dynamicQueryOnly=true;
      ep.queryEvidence=ep.expression;
      ep.unknownQueryParameters=true;
    }
    const pathSegments=[...ep.expression.matchAll(/['"`](\/(?:superadmin|advertisers|api|public|events|activities|login|territory|countries|cities|provinces)[^'"`]*)['"`]/g)];
    for(const m of pathSegments){
      const v=m[1];if(v.length<180)values.add(v);
    }
  }
  // Administrative helpers receive paths relative to the explicit /superadmin
  // API origin. Apply that base to EVERY derived alternative, not just literals.
  if(['ghAdminRequest_','ghAdminRequestRaw143'].includes(ep.requestKind)&&ep.apiBase){
    try{
      const basePath=new URL(ep.apiBase).pathname.replace(/\/$/,'');
      if(basePath&&basePath!=='/'){
        const prefixed=[...values].map(v=>v.startsWith(basePath+'/')?v:v.startsWith('/')?basePath+v:v);
        values.clear();for(const v of prefixed)values.add(v);
        ep.wrapperBaseEvidence={base:ep.apiBase,pathPrefix:basePath};
      }
    }catch(_){}
  }
  // Query strings and fragments do not participate in matching the Worker path.
  const matchPaths=new Set([...values].map(v=>v.startsWith('/')?v.split(/[?#]/)[0]:v));
  ep.candidates=[...matchPaths].sort();
  ep.queryTemplates=[...values].filter(v=>v.includes('?')).slice(0,16);
  // A template whose known route is followed by '?' and variable query fields
  // does not have a dynamic PATH suffix. Prove that the first substitution
  // after the route marker is inside the query string, not a path segment.
  const urlDefinition=env.definitions[ep.expression]||'';
  if(!ep.dynamicQueryOnly&&matchPaths.size===1&&/^\s*\x60\$\{WORKER_ORIGIN\}\/[^?\x60]+\?[^\x60]*\$\{/.test(urlDefinition)&&
     (env.definitions.WORKER_ORIGIN||'').includes('WORKER_URL')){
    ep.dynamicQueryOnly=true;ep.queryEvidence=urlDefinition;ep.unknownQueryParameters=true;
  }
  // A literal '?' closes the pathname before a dynamic URLSearchParams value.
  // Only the query is dynamic; never discard uncertainty in the path itself.
  if(!ep.dynamicQueryOnly&&ep.candidates?.length===1&&
     ep.queryTemplates?.some(q=>q===ep.candidates[0]+'?')&&
     /['"\x60]\/[^?'"\x60]+\?['"\x60]\s*\+/.test(ep.expression)){
    ep.dynamicQueryOnly=true;ep.queryEvidence=ep.expression;ep.unknownQueryParameters=true;
  }
  ep.pathnameComplete=symbolic.pathnameComplete===true;
  if(ep.pathnameComplete)ep.runtimeOriginUnverified=true;
  ep.partial=((ep.target===null&&values.size>0&&!symbolic.complete&&!callersComplete&&!ep.provenAssignments)||ep.actionPartial===true)&&!ep.dynamicQueryOnly&&!ep.pathnameComplete;
  ep.requireDynamicRemainder=!ep.dynamicQueryOnly && (ep.actionPartial===true||ep.partial&&!(/['"`]([^'"`]+)['"`]\s*$/.test(ep.expression)));
  // External services: cite the source function or the environment key.
  if(ep.file.startsWith('worker/')&&/\bbase\s*\(\s*env\s*\)/.test(ep.expression)){
    const code=srcs.get(ep.file)||'';
    const defined=/function\s+base\s*\(\s*env\s*\)\s*\{[\s\S]{0,260}?return\s+[\x60'"](https?:\/\/[^\x60'"]+)/.exec(code);
    if(defined){
      ep.status='external_service_http';
      ep.externalHosts=[new URL(defined[1]).host];
      ep.externalUrlTemplate=defined[1];
      ep.runtimeFields=['env.FIREBASE_PROJECT_ID'];
      ep.externalEvidence='worker_base_function';
      continue;
    }
  }
  if(ep.file.startsWith('worker/')&&ep.expression.trim()==='url'){
    const fields=(scopeDefinitions.get(ep.owner)||[])
      .filter(d=>d.name==='url'&&d.line<=ep.line)
      .map(d=>/\benv\.([A-Z][A-Z0-9_]*_URL)\b/.exec(d.expression)?.[1])
      .filter(Boolean);
    if(fields.length===1){
      ep.status='external_configured_service';
      ep.externalConfiguration='env.'+fields[0];
      ep.externalEvidence='worker_scope_variable';
      ep.runtimeHostUnverified=true;
      continue;
    }
  }
  if(ep.file.startsWith('worker/')&&[ep.target,...symbolic.values].some(v=>typeof v==='string'&&/^https?:\/\//.test(v))){
    ep.status='external_service_http';
    ep.externalHosts=[...new Set([ep.target,...symbolic.values].filter(v=>typeof v==='string'&&/^https?:\/\//.test(v)).map(v=>{
      try{return new URL(v).host;}catch(_){return 'dynamic_host';}
    }))];
    continue;
  }
  if(!values.size&&/\b(?:sw|descubrir-sw)\.js$/.test(ep.file)&&ep.expression==='request'){
    ep.status='browser_forwarded_request';continue;
  }
  if(!values.size){ep.status='dynamic_unresolved';continue;}
  ep.worker=[];
  for(const v of matchPaths){
    const direct=literalRoutes.filter(r=>r.path===v);
    const prefix=literalRoutes.filter(r=>v.startsWith(r.path+'/'));
    const analyzed=dispatchRules.filter(r=>r.path===v&&(!ep.verb||!r.verb||ep.verb===r.verb));
    // A dynamic route has a known dispatch pattern even when the ID is unknown.
    // Substitute a sentinel ONLY for matching; never claim the ID was resolved.
    const candidateForRegex=v.replace(/:[A-Za-z_][\w$]*(?=\/|$)/g,'__AUDIT_UNKNOWN_ID__');
    // A trailing slash can be the known prefix of a dynamic final segment.
    // This validates a possible Worker dispatch, not the unknown ID.
    const candidateTest=ep.partial&&v.endsWith('/')?
      candidateForRegex+'__AUDIT_UNKNOWN_ID__':candidateForRegex;
    const regex=regexRoutes.filter(r=>{
      try{return new RegExp('^'+r.pattern+String.fromCharCode(36)).test(candidateTest);}catch(_){return false;}
    });
    if(candidateTest!==v)ep.partial=true;
    for(const hit of [...analyzed,...direct,...regex,...prefix]){
      if(ep.verb&&hit.verb&&ep.verb!==hit.verb)continue;
      ep.worker.push({...hit,target:v});
    }
  }
  // Preserve dispatch evidence for every candidate path; no arbitrary cap.
  ep.worker=[...new Map(ep.worker.map(w=>[JSON.stringify(w),w])).values()];
  ep.status=ep.worker.length?(ep.partial?'partial_backend_candidate':matchPaths.size>1?'multi_backend_candidate':'backend_candidate'):'no_backend_match';
  // A complete, known Worker request whose route is absent in this exact Worker
  // is a mapped FAILURE, not an unknown destination. Preserve every missing URL.
  if(ep.status==='no_backend_match'&&ep.symbolic?.complete&& !ep.partial&&ep.candidates?.length&&
     (/workers\.dev/.test(ep.apiBase||'')||/WORKER_ORIGIN|GLD_WORKER_ORIGIN|WORKER_URL/.test(ep.expression+' '+JSON.stringify(env.definitions)))){
    ep.status='missing_worker_dispatch';ep.missingWorkerPaths=[...ep.candidates];
    ep.evidence='no_dispatch_in_analyzed_worker_source';
  }
  // Fetch of a navigation document from a service worker is not an API route.
  // Require source evidence: SAME-ORIGIN check, navigate mode, and PAGE literal.
  if(ep.status==='no_backend_match'&&ep.file.endsWith('-sw.js')&&matchPaths.size===1){
    const code=srcs.get(ep.file)||'',page=[...matchPaths][0];
    const declared=/\bconst\s+PAGE\s*=\s*(['"])(\/[^'"]+)\1/.exec(code);
    if(declared?.[2]===page&&
       /request\.mode\s*!==?\s*['"]navigate['"]/.test(code)&&
       /url\.origin\s*!==?\s*self\.location\.origin/.test(code)){
      ep.status='browser_document_candidate';
      ep.documentEvidence={page,source:ep.file,sameOriginGuard:true,navigationGuard:true};
    }
  }
 }
 const outCalls=new Map(),outTerminals=new Map();
 for(const c of allCalls){const a=outCalls.get(c.from)||[];a.push(c);outCalls.set(c.from,a);}
 for(const t of terminals){const a=outTerminals.get(t.from)||[];a.push(t);outTerminals.set(t.from,a);}
 const httpById=new Map(endpoints.map(e=>[e.callId,e]));
 // Keep 701 UI actions in their original order; append source-backed startup/Worker roots.
 actions.push(...extraRootActions);
 const trees=[];
 for(const action of actions){
  if(action.seedCallId){
    const original=allCalls.find(c=>c.id===action.seedCallId);
    if(!original)throw Error('Arranque sin llamada fuente: '+action.file+':'+action.line);
    const synthetic='startup-root:'+action.seedCallId;
    byId.set(synthetic,{id:synthetic,name:'arranque@'+action.line,file:action.file,line:action.line,parent:null});
    outCalls.set(synthetic,[original]);outTerminals.set(synthetic,[]);action.entryId=synthetic;
  }
  const match=/^\s*(?:return\s+)?(?:await\s+)?([\w$]+)/.exec(action.handler||'');
  const entry=match?.[1]||null;
  let resolved=action.entryId?{to:action.entryId,resolution:'callback_directo'}:
    entry?resolve(entry,action.file):{to:null,resolution:'handler_dinamico'};
  if(!resolved.to&&action.kind==='listener'&&entry&&action.context){
    // Resolve nested callback variable where the event listener is declared.
    let scope=action.context;const visited=new Set();
    while(scope&&!visited.has(scope)){
      visited.add(scope);
      const found=(byName.get(entry)||[]).filter(f=>f.file===action.file&&f.parent===scope);
      if(found.length===1){resolved={to:found[0].id,resolution:'callback_lexico'};break;}
      scope=byId.get(scope)?.parent||null;
    }
  }
  action.entry=resolved.to;action.resolution=resolved.resolution;
  const treeNodes=[],seen=new Set(),expanded=new Set();
  // Each function body is represented once; all callers keep their edges.
  // Explicit generator frames preserve DFS order without a JS recursion cap.
  function* expand(id,depth){
    if(seen.has(id)){treeNodes.push({type:'cycle',from:id,to:id,depth});return;}
    if(expanded.has(id)){treeNodes.push({type:'reference',from:id,to:id,depth,reason:'cuerpo_compartido_ya_representado'});return;}
    seen.add(id);
    expanded.add(id);
    const fn=byId.get(id);if(!fn){treeNodes.push({type:'unresolved',from:id,reason:'missing_function'});return;}
    treeNodes.push({type:'function',id:fn.id,name:fn.name,file:fn.file,line:fn.line,depth});
    const calls=outCalls.get(id)||[],ends=outTerminals.get(id)||[];
    for(const t of ends)treeNodes.push({type:t.kind,from:id,file:t.file,line:t.line,
      expression:t.expression,guards:t.guards,depth:depth+1});
    if(!calls.length&&!ends.length)treeNodes.push({type:'terminal',from:id,reason:'sin_llamadas_ni_retorno_explicito',depth:depth+1});
    for(const c of calls){
      treeNodes.push({type:'guarded_call',callId:c.id,from:id,file:c.file,line:c.line,guards:c.guards,
        method:c.method,kind:c.kind,depth:depth+1});
      if(c.kind==='http'){
        const e=httpById.get(c.id);
        treeNodes.push({type:'http',callId:c.id,from:id,file:c.file,line:c.line,target:e?.target||null,verb:e?.verb||null,candidates:e?.candidates||[],routeStatus:e?.status||'unknown',worker:e?.worker||[],depth:depth+1});
        const matched=e?.worker||[],handlers=[...new Set(matched.flatMap(x=>[...(x.handlers||[]),...(x.handler?[x.handler]:[])]))];
        for(const handler of handlers){
          const builtins=new Set(['decodeURIComponent','encodeURIComponent','parseInt','parseFloat',
            'isFinite','isNaN','String','Number','Boolean','BigInt','Array','Object','Date',
            'Error','TypeError','RangeError','Map','Set','WeakMap','WeakSet']);
          const topLevel=(byName.get(handler)||[]).filter(f=>f.file.startsWith('worker/')&&!f.parent);
          const aliasIds=[...new Set(matched.map(x=>iifeExports.get(x.file+'|'+handler)?.to).filter(Boolean))];
          const aliased=aliasIds.length===1?byId.get(aliasIds[0]):null;
          const found=topLevel.length?topLevel:aliased?[aliased]:[];
          if(!found.length&&builtins.has(handler)){treeNodes.push({type:'builtin_call',from:c.id,handler,depth:depth+2});continue;}
          if(found.length!==1){treeNodes.push({type:'unresolved',from:c.id,reason:'backend_handler_ambiguo',handler});continue;}
          treeNodes.push({type:'backend_candidate',from:c.id,handler,at:found[0].file+':'+found[0].line,depth:depth+2});
          yield [found[0].id,depth+3];
        }
        if(e&&['external_service_http','external_configured_service','browser_forwarded_request','browser_document_candidate'].includes(e.status)){
          treeNodes.push({type:'external_http',from:c.id,reason:e.status,hosts:e.externalHosts||[],depth:depth+2});
        }else if(!matched.length&&['missing_worker_dispatch','no_backend_match'].includes(e?.status)&&
          e.symbolic?.complete&&e.candidates?.length&&!e.partial){
          treeNodes.push({type:e.status==='missing_worker_dispatch'?'missing_worker_route_in_source':'possible_missing_worker_route',from:c.id,file:c.file,line:c.line,
            candidates:e.candidates,reason:'sin_despacho_en_fuente_worker_analizada',depth:depth+2});
        }else if(!e||!matched.length)treeNodes.push({type:'unresolved',from:c.id,reason:'http_destino_no_demostrado'});
        else if(!handlers.length){
          if(matched.some(x=>x.inlineTerminal))treeNodes.push({type:'backend_inline_return',from:c.id,
            reason:'el_despachador_retorna_respuesta_sin_funcion_auxiliar'});
          else treeNodes.push({type:'unresolved',from:c.id,reason:'backend_dispatch_sin_funcion_identificada',evidence:matched.map(x=>({path:x.path,pattern:x.pattern,file:x.file,line:x.line,guard:x.guard,handlers:x.handlers,inlineTerminal:x.inlineTerminal,inlineResponse:x.inlineResponse}))});
        }
        if(e?.requireDynamicRemainder){
          const covered=e.candidates?.length&&e.candidates.every(v=>
            matched.some(w=>w.target===v&&w.pattern));
          if(covered)treeNodes.push({type:'route_parameter',from:c.id,
            unknownValue:true,matchedPatterns:matched.filter(w=>w.pattern).map(w=>({file:w.file,line:w.line,pattern:w.pattern})),
            reason:'ruta_parametrizada_con_despacho_identificado'});
          else treeNodes.push({type:'unresolved',from:c.id,reason:'sufijo_de_ruta_dinamico'});
        }
      }else if(c.kind==='data'){
        treeNodes.push({type:'data',callId:c.id,from:id,file:c.file,line:c.line,operation:c.method,key:c.arg||c.argExpr,depth:depth+1});
      }else if(c.resolution==='constructor_injected_callback'){
        treeNodes.push({type:'external_callback',from:id,file:c.file,line:c.line,method:c.method,
          sourceEvidence:c.sourceEvidence,
          note:'Dependencia inyectada por constructor; destino depende de instancia real',depth:depth+1});
      }else if(c.resolution==='promise_resolver_binding'){
        treeNodes.push({type:'promise_resolved',from:id,file:c.file,line:c.line,exportedFrom:c.promiseSource,depth:depth+1});
      }else if(c.resolution==='promise_resolver_parameter'){
        treeNodes.push({type:'promise_resolved',from:id,file:c.file,line:c.line,exportedFrom:c.promiseSource,depth:depth+1});
      }else if(c.resolution==='promise_resolver_export'){
        treeNodes.push({type:'promise_resolved',from:id,file:c.file,line:c.line,
          exportedFrom:c.promiseSource,depth:depth+1});
      }else if(c.to){
        treeNodes.push({type:'edge',from:id,to:c.to,at:c.file+':'+c.line,resolution:c.resolution,depth:depth+1});
        yield [c.to,depth+2];
      }else if(c.alternatives?.length){
        for(const to of c.alternatives){
          treeNodes.push({type:'edge',from:id,to,at:c.file+':'+c.line,
            resolution:'callback_alternativa_segun_llamador',depth:depth+1});
          yield [to,depth+2];
        }
      }else if(c.resolution==='inaccessible_lexical_function'){
        treeNodes.push({type:'missing_handler',from:id,file:c.file,line:c.line,method:c.method,
          reason:'funcion_declarada_en_ambito_inaccesible',definitions:c.inaccessibleDefinitions,depth:depth+1});
      }else if(['unknown','external_method','browser_native'].includes(c.resolution)){
        // External standard DOM calls are expected; mark distinction from internal ambiguity.
        treeNodes.push({type:'external',from:id,method:c.method,at:c.file+':'+c.line,depth:depth+1});
      }else{
        treeNodes.push({type:'unresolved',from:id,reason:c.resolution,method:c.method,at:c.file+':'+c.line,depth:depth+1});
      }
    }
    seen.delete(id);
  }
  const walk=(id,depth)=>{
    const stack=[expand(id,depth)];
    while(stack.length){
      const next=stack.at(-1).next();
      if(next.done)stack.pop();
      else stack.push(expand(...next.value));
    }
  };
  const scanInline=()=>{
    let raw=String(action.handler||'').replace(/\\'/g,"'");
    // Recover the complete HTML handler using the exact template AST.
    if(action.kind==='html_handler'&&raw.includes('$'+'{')){
      const sourceLine=(srcs.get(action.file)||'').split('\n')[action.line-1]||'';
      const markupCode=sourceLine.replace(/<\/?script\b[^>]*>/gi,'');
      const markupSf=ts.createSourceFile('markup.js',markupCode,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
      const recovered=[];
      const seek=n=>{
        if(ts.isTemplateExpression(n)){
          let markup=n.head.text;
          for(const span of n.templateSpans)markup+='__GLD_DYNAMIC_VALUE__'+span.literal.text;
          const event=/\bon(?:click|submit|change|input)\s*=\s*"([^"]*)"/.exec(markup);
          if(event)recovered.push(event[1]);
        }
        ts.forEachChild(n,seek);
      };
      seek(markupSf);
      if(recovered.length===1){
        raw=recovered[0];
        treeNodes.push({type:'dynamic_markup_parameter',from:action.id,
          file:action.file,line:action.line,
          reason:'argumentos_renderizados_separados_del_manejador',
          unknownRuntimeValues:true,depth:0});
      }
    }
    const sf=ts.createSourceFile('handler.js','function __handler(event){'+raw+'}',ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
    if(sf.parseDiagnostics.length){
      treeNodes.push({type:'unresolved',reason:'handler_dinamico_no_analizable',handler:raw.slice(0,180)});
      return;
    }
    let found=0;
    const walkInline=n=>{
      if(ts.isCallExpression(n)){
        const target=n.expression;
        if(ts.isIdentifier(target)){
          found++;
          const resolved=resolve(target.text,action.file);
          const browserBuiltins=new Set(['alert','confirm','prompt','setTimeout','clearTimeout','setInterval','clearInterval','encodeURIComponent','decodeURIComponent','String','Number','Boolean','parseInt','parseFloat','isNaN','fetch']);
          if(resolved.to){
            treeNodes.push({type:'edge',from:action.id,to:resolved.to,resolution:'handler_inline',depth:0});
            walk(resolved.to,1);
          }else if(browserBuiltins.has(target.text)){
            treeNodes.push({type:'external',from:action.id,method:target.text,depth:0});
          }else{
            treeNodes.push({type:'missing_handler',from:action.id,method:target.text,
              file:action.file,line:action.line,reason:'sin_definicion_en_fuentes_rastreadas',depth:0,
              diagnostic:{definitions:[...(byName.get(target.text)||[]),...(byName.get('window.'+target.text)||[])].map(x=>({name:x.name,file:x.file,parent:!!x.parent})),imports:[...(scriptDependencies.get(action.file)||[])]}});
          }
        }else if(ts.isPropertyAccessExpression(target)){
          found++;
          const method=target.name.text,receiver=target.expression.getText(sf);
          const builtins=['window','document','history','location','event','this','console','navigator','localStorage','sessionStorage','JSON','Date','Math','CSS','crypto','performance'];
          const options=(byName.get(method)||[]).filter(f=>f.objectOwner===receiver&&
            (f.file===action.file||[...(scriptDependencies.get(action.file)||[])].includes(f.file)));
          if(options.length===1){
            treeNodes.push({type:'edge',from:action.id,to:options[0].id,resolution:'handler_method_object',depth:0});
            walk(options[0].id,1);
          }else if(builtins.includes(receiver)||receiver.startsWith('document.')||receiver.startsWith('this.')||receiver.startsWith('event.')){
            treeNodes.push({type:'external',from:action.id,method:receiver+'.'+method,depth:0});
          }else{
            treeNodes.push({type:'external_object',from:action.id,method:receiver+'.'+method,
              note:'referencia_objeto_debe_comprobarse_en_runtime',depth:0});
          }
        }
      }
      ts.forEachChild(n,walkInline);
    };
    walkInline(sf);
    if(!found)treeNodes.push({type:'terminal',from:action.id,reason:'handler_sin_llamadas',depth:0});
  };
  if(resolved.to)walk(resolved.to,0);
  else scanInline();
  const counts={functions:treeNodes.filter(x=>x.type==='function').length,
    http:treeNodes.filter(x=>x.type==='http').length,data:treeNodes.filter(x=>x.type==='data').length,
    unresolved:treeNodes.filter(x=>x.type==='unresolved').length,
    missingHandlers:treeNodes.filter(x=>x.type==='missing_handler').length,
    possibleMissingRoutes:treeNodes.filter(x=>['missing_worker_route_in_source','possible_missing_worker_route'].includes(x.type)).length,
    externalObjects:treeNodes.filter(x=>x.type==='external_object').length,
    cycles:treeNodes.filter(x=>x.type==='cycle').length,
    references:treeNodes.filter(x=>x.type==='reference').length,
    limits:treeNodes.filter(x=>x.type==='limit').length};
  trees.push({action,counts,nodes:treeNodes,status:counts.unresolved?'incompleto':counts.missingHandlers?'posible_manejador_ausente':'ramas_estaticas_identificadas_sin_prueba_funcional'});
 }
 // Every concrete front-end request without a dispatch is a DEAD END,
 // even if the initiating function is not currently reachable from a button.
 // Do not silently count it as a fully connected tree or pretend the route works.
 const deadEnds=endpoints.filter(e=>['missing_worker_dispatch','no_backend_match'].includes(e.status)&&e.candidates?.length)
  .flatMap(e=>(e.missingWorkerPaths||e.candidates||[]).map(route=>{
   const pageLinks=[];
   for(const [source,raw] of srcs){
    if(!source.endsWith('.html')||source===e.file)continue;
    const target='/'+e.file;
    for(const m of raw.matchAll(/<a\\b[^>]*\\bhref\\s*=\\s*(['\"])(.*?)\\1[^>]*>/gi)){
     if(m[2].split(/[?#]/)[0]===target)pageLinks.push({source,line:raw.slice(0,m.index).split('\\n').length,href:m[2]});
    }
   }
   const directCallers=allCalls.filter(c=>c.to===e.owner).map(c=>({file:c.file,line:c.line}));
   const actionsReferencingOwner=trees.filter(t=>t.nodes.some(n=>n.type==='function'&&n.id===e.owner))
    .map(t=>({file:t.action.file,line:t.action.line,handler:t.action.handler}));
   const reachableEvidence=pageLinks.length||directCallers.length||actionsReferencingOwner.length;
   return {route,source:e.file,line:e.line,owner:e.owner,callId:e.callId,
    terminal:true,classification:e.status==='missing_worker_dispatch'?'sin_despacho_en_worker_analizado':'posible_salida_sin_despacho',
    reachability:reachableEvidence?'entrada_identificada':'invocacion_no_identificada',
    linksToPage:pageLinks,directCallers:directCallers.slice(0,20),actions:actionsReferencingOwner.slice(0,20),
    warning:'Ruta sin salida comprobada en fuente; invocacion y respuesta en produccion no comprobadas'};
  }));
 // Transversal analysis: deduplicate a call site across 546 trees and
 // distinguish a reused request from two distinct requests in one action.
 // Neither means two billable reads without an execution trace.
 const routeByCall=new Map();
 for(const ep of endpoints){
   const names=(ep.candidates||[]).filter(x=>x.startsWith('/'));
   routeByCall.set(ep.file+':'+ep.line,{ep,names});
 }
 const operationIndex=new Map(),sameActionRequests=[];
 for(const tree of trees){
   const actionId=tree.action.id;
   const actionHttp=tree.nodes.filter(n=>n.type==='http'&&n.file&&!n.file.startsWith('worker/'));
   const within=new Map();
   for(const node of actionHttp){
     const site=node.file+':'+node.line,entry=routeByCall.get(site);
     if(!entry)continue;
     const paths=entry.names.length?entry.names:['?'+site];
     for(const route of paths){
       const key=route+'|'+(node.verb||entry.ep.verb||'UNKNOWN'),record=operationIndex.get(key)||{
         route,verb:node.verb||entry.ep.verb||'UNKNOWN',sites:new Map(),actions:new Map(),interfaces:new Set()};
       record.sites.set(site,{file:node.file,line:node.line,owner:entry.ep.owner,status:entry.ep.status});
       record.actions.set(actionId,{file:tree.action.file,line:tree.action.line,handler:tree.action.handler});
       record.interfaces.add(tree.action.file);
       operationIndex.set(key,record);
       const local=within.get(key)||new Set();local.add(site);within.set(key,local);
     }
   }
   for(const [key,sites]of within)if(sites.size>1){
     const record=operationIndex.get(key);
     sameActionRequests.push({action:{file:tree.action.file,line:tree.action.line,handler:tree.action.handler},
       route:record.route,verb:record.verb,sites:[...sites],
       classification:'posible_repeticion_en_una_accion_sin_prueba_de_ejecucion'});
   }
 }
 const sharedRoutes=[...operationIndex.values()].filter(r=>r.sites.size>1||r.interfaces.size>1)
  .map(r=>({route:r.route,verb:r.verb,distinctSites:r.sites.size,actions:r.actions.size,
    interfaces:[...r.interfaces].sort(),sites:[...r.sites.values()].sort((a,b)=>a.file.localeCompare(b.file)||a.line-b.line),
    classification:'reutilizacion_transversal_no_equivale_a_duplicacion_facturada'}))
  .sort((a,b)=>b.distinctSites-a.distinctSites||b.actions-a.actions||a.route.localeCompare(b.route));
 const transversal={routeGroups:operationIndex.size,sharedRoutes,
   sameActionRequests:sameActionRequests.sort((a,b)=>a.route.localeCompare(b.route)||a.action.file.localeCompare(b.action.file)||a.action.line-b.action.line),
   disclaimer:'Candidatos de consumo transversal, sin multiplicar lecturas por cantidad de árboles. Verificar condiciones, caché, llamadas y métricas efectivas.'};
 const totals={files:paths.length,functions:allFns.length,calls:allCalls.length,buttons:actions.length,
  trees:trees.length,treesWithLimits:trees.filter(t=>t.counts.limits).length,treesWithOpenBranches:trees.filter(t=>t.counts.unresolved).length,
  treesWithData:trees.filter(t=>t.counts.data).length,treesWithHttp:trees.filter(t=>t.counts.http).length,
  treesWithMissingHandlers:trees.filter(t=>t.counts.missingHandlers).length,
  treesWithPossibleMissingRoutes:trees.filter(t=>t.counts.possibleMissingRoutes).length,
  endpoints:endpoints.length,
  transversalSharedRoutes:transversal.sharedRoutes.length,
  transversalSameActionCandidates:transversal.sameActionRequests.length,
  endpointsExternal:endpoints.filter(e=>e.status==='external_service_http').length,
  endpointsConfiguredExternal:endpoints.filter(e=>e.status==='external_configured_service').length,
  endpointsMissingWorker:endpoints.filter(e=>e.status==='missing_worker_dispatch').length,
  deadEndRoutes:deadEnds.length,deadEndConfirmed:deadEnds.filter(x=>x.classification==='sin_despacho_en_worker_analizado').length,deadEndReachableEntries:deadEnds.filter(x=>x.reachability==='entrada_identificada').length,
  missingWorkerPaths:[...new Set(endpoints.filter(e=>e.status==='missing_worker_dispatch').flatMap(e=>e.missingWorkerPaths||[]))].sort(),
  endpointsBrowserForwarded:endpoints.filter(e=>e.status==='browser_forwarded_request').length,
  endpointsUnresolved:endpoints.filter(e=>!['backend_candidate','multi_backend_candidate',
    'partial_backend_candidate','external_service_http','external_configured_service','missing_worker_dispatch','browser_forwarded_request','browser_document_candidate'].includes(e.status)).length,
  astErrors};
 return {schema:1,sourceHashes:Object.fromEntries([...srcs.entries()].map(([p,s])=>[p,sha(s)])),totals,
  disclaimer:'Árbol estático: candidatos, no prueba de que el botón aparezca, se pulse, complete su función ni consume determinados recursos. Ramas pendientes explícitas.',
  trees,endpoints,deadEnds,transversal,unresolved,workerEntrypoints,
   callbackBindings:[...callbackTargets].map(([binding,targets])=>({binding,targets:[...targets]})),
   namespaceExports,
   functionGraph:[...allFns,...extraRootActions.filter(a=>a.seedCallId).map(a=>byId.get('startup-root:'+a.seedCallId))]
     .map(f=>({id:f.id,name:f.name,file:f.file,line:f.line,parent:f.parent,params:f.params||[],synthetic:String(f.id).startsWith('startup-root:'),
     calls:(outCalls.get(f.id)||[]).map(c=>({id:c.id,file:c.file,line:c.line,method:c.method,kind:c.kind,to:c.to||null,alternatives:c.alternatives||[],guards:c.guards,resolution:c.resolution})),
     terminals:(outTerminals.get(f.id)||[]).map(t=>({kind:t.kind,file:t.file,line:t.line,expression:t.expression,guards:t.guards}))})),
   startupCalls:allCalls.filter(c=>c.file.startsWith('plataforma/')&&c.from===c.file+':<top-level>').map(c=>({file:c.file,line:c.line,expression:c.expr})),
   workerRouteInventory:{regexRoutes:regexRoutes.map(x=>({file:x.file,line:x.line,pattern:x.pattern,flags:x.flags})),
     literalDispatchRules:dispatchRules.map(x=>({file:x.file,line:x.line,path:x.path,verb:x.verb}))}};
}
function md(r){
 const t=r.totals,lines=['# Árbol automático de acciones','','**Resultado estático, NO prueba funcional.**','',
  'Archivos: '+t.files+'; botones/eventos detectados: '+t.buttons+'; árboles con ramas pendientes: '+t.treesWithOpenBranches+'.',
  'Funciones: '+t.functions+'; llamadas: '+t.calls+'; conexiones de red: '+t.endpoints+'; destinos de red pendientes: '+t.endpointsUnresolved+'.',
  '','## Árboles por acción','','| Interfaz y línea | Acción | Funciones | Datos | Red | Ramas pendientes |','|---|---|---:|---:|---:|---:|'];
 for(const a of r.trees){
  const e=a.action,c=a.counts;
  lines.push('| '+e.file+':'+e.line+' | '+(e.label||e.handler||'').replace(/[|\r\n]/g,' ').slice(0,65)+' | '+c.functions+' | '+c.data+' | '+c.http+' | '+c.unresolved+' |');
 }
 lines.push('','## Rutas sin despacho identificado en el Worker (posibles fallas)','','| Archivo y línea | Destino solicitado |','|---|---|');
 const failures=new Map();
 for(const tree of r.trees)for(const node of tree.nodes)if(['missing_worker_route_in_source','possible_missing_worker_route'].includes(node.type)){
   const k=node.file+':'+node.line;
   if(!failures.has(k))failures.set(k,node);
 }
 for(const n of failures.values())lines.push('| '+n.file+':'+n.line+' | '+n.candidates.join(', ').replace(/\\|/g,'/')+' |');
 lines.push('','## Consumos transversales: destinos compartidos','','Reutilizar un destino desde varias acciones NO acredita duplicación facturada.','',
  '| Ruta | Método | Sitios HTTP distintos | Árboles que la alcanzan | Interfaces |','|---|---|---:|---:|---|');
 for(const g of r.transversal.sharedRoutes.slice(0,120))lines.push('| '+g.route+' | '+g.verb+' | '+g.distinctSites+' | '+g.actions+' | '+g.interfaces.join(', ').replace(/\\|/g,'/')+' |');
 lines.push('','## Candidatos de doble petición dentro de una acción','','Dos sitios de red para la misma ruta pueden depender de ramas alternativas; probar antes de corregir.','',
 '| Acción | Ruta | Sitios de llamada |','|---|---|---|');
 for(const v of r.transversal.sameActionRequests.slice(0,120))lines.push('| '+v.action.file+':'+v.action.line+' '+v.action.handler.replace(/\\|/g,'/')+' | '+v.route+' | '+v.sites.join(' ; ')+' |');
 lines.push('','## Caminos sin salida: solicitudes cuyo Worker no despacha','','| Inicio de red | Ruta | Alcanzabilidad identificada | Estado |','|---|---|---|---|');
 for(const deadEnd of r.deadEnds)lines.push('| '+deadEnd.source+':'+deadEnd.line+' | '+deadEnd.route+' | '+(deadEnd.linksToPage.map(x=>x.source+':'+x.line).join(', ')||deadEnd.reachability)+' | SIN DESPACHO |');
 lines.push('','## Destinos conocidos sin despacho en el Worker analizado (fallas de origen)','','| Archivo y línea | Ruta inexistente |','|---|---|');
 for(const ep of r.endpoints.filter(e=>e.status==='missing_worker_dispatch'))
   for(const route of ep.missingWorkerPaths||[])lines.push('| '+ep.file+':'+ep.line+' | '+route+' |');
 lines.push('','## Botones con función ausente en las fuentes rastreadas','','| Archivo y línea | Función |','|---|---|');
 const missing=new Map();
 for(const tree of r.trees)for(const node of tree.nodes)if(node.type==='missing_handler'){
   const k=node.file+':'+node.line+':'+node.method;
   if(!missing.has(k))missing.set(k,node);
 }
 for(const n of missing.values())lines.push('| '+n.file+':'+n.line+' | '+n.method+' |');
 lines.push('','## Árbol de muestra: creación de territorio','','Se muestran solo ramas detectadas, no resultados de un test de navegador.','');
 const selected=r.trees.find(x=>/ghGuardarTerritorio/.test(x.action.handler||''))||r.trees.find(x=>/ciudad/i.test(x.action.handler||''));
 if(selected){
  lines.push('Acción: '+selected.action.file+':'+selected.action.line+' — '+selected.action.handler,'');
  for(const n of selected.nodes.slice(0,130)){
   const indent='  '.repeat(Math.min(n.depth||0,10));
   lines.push(indent+'- '+(n.type==='function'?n.name+' ('+n.file+':'+n.line+')':n.type==='data'?'DATOS '+n.operation+' '+n.key:n.type==='http'?'RED '+(n.target||'?')+' ['+n.routeStatus+']':n.type==='unresolved'?'PENDIENTE '+n.reason:n.type==='edge'?'↳ '+n.to:n.type+' '+(n.reason||'')));
  }
 }else lines.push('El generador no encontró un manejador de creación territorial; queda pendiente.');
 return lines.join('\n')+'\n';
}
// El árbol puede superar el máximo de cadenas V8 con sangría; el JSON compacto conserva todos los nodos y el contrato de lectura/check.
function render(r){return [[OUT,JSON.stringify(r)+'\n'],[MD,md(r)]];}
function main(){
 const mode=process.argv[2]||'--write',r=scan();
 if(mode==='--write'){for(const [p,s] of render(r)){fs.mkdirSync(path.dirname(path.join(ROOT,p)),{recursive:true});fs.writeFileSync(path.join(ROOT,p),s);}}
 else if(mode==='--check'){for(const [p,s] of render(r))if(!fs.existsSync(path.join(ROOT,p))||fs.readFileSync(path.join(ROOT,p),'utf8')!==s)throw Error('Árbol ausente u obsoleto: '+p);}
 else if(mode!=='--test')throw Error('Modo inválido');
 if(!r.totals.files||!r.totals.functions||!r.totals.calls)throw Error('Sin cobertura del código');
 console.log('ARBOL '+mode.toUpperCase()+' PASS '+JSON.stringify(r.totals));
}
if(require.main===module)try{main();}catch(e){console.error('ARBOL ERROR '+e.stack);process.exitCode=1;}
module.exports={scan,md};
