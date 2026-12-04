#!/usr/bin/env node
'use strict';
// Control automático seguro: sólo archivos del repositorio y datos simulados.
// No hay credenciales, despliegues ni llamadas a la plataforma real.
const {spawnSync} = require('node:child_process');
const {existsSync,mkdirSync,writeFileSync,readFileSync,readdirSync} = require('node:fs');
const {join,basename,posix} = require('node:path');
const groups = {
  usuario: [
    ['Integridad de pantallas','node',['tests/publication-integrity.mjs']],
    ['Guía pública y catálogo','node',['--test','tests/public-territory.test.mjs','tests/paquete-ciudad.test.mjs','tests/eventos-paquete.test.cjs']],
  ],
  anunciante: [
    ['Formularios, permisos y guardados','node',['--test','tests/anunciante-formularios/contratos-compartidos.test.mjs']],
    ['Lecturas del panel de Actividades autorizadas por copia maestra','node',['--test','tests/observabilidad/actividades-panel-consumo.test.cjs']],
    ['Copia privada y operaciones','node',['tests/guia/copia-persistente209.mjs']],
    ['Acceso por roles y niveles','node',['tests/guia/verify-panel-roles.mjs']],
  ],
  administrador: [
    ['Detalle GH sin caducidad de 120 segundos', 'node',['--test','tests/observabilidad/gh-detalle-sin-ttl.test.cjs']],
    ['Invalidación real al guardar datos, eventos y propietarios', 'node',['--test','tests/observabilidad/gh-mutaciones-invalida.test.cjs']],
    ['Controles de acceso y revocaciones','node',['--test','tests/observabilidad/acceso-unificado201.test.mjs']],
    ['Revisión de la copia privada con cambios concurrentes','node',['--test','tests/observabilidad/panel-cache-revision.test.cjs']],
    ['Reglas de publicación','node',['--test','tests/publicacion-reglas206.test.cjs']],
    ['Circuitos de Paso 4','node',['--test','tests/paso4-circuitos.test.cjs']],
  ],
  navegador: [
    ['Controles territoriales de Gran Hermano','node',['tests/browser/territorio-altas.cjs']],
    ['Imágenes fallidas en tarjetas de Usuario','node',['tests/browser/tarjetas-imagenes-fallidas.cjs']],
    ['Tarjetas y acciones de Eventos VIP','node',['tests/browser/eventos-vip-tarjetas.cjs']],
    ['Ingreso y reclamo desde Anunciante en navegador aislado','node',['tests/browser/reclamo-directo.cjs']],
    ['Carga, recarga y actualización de Guía en navegador aislado','node',['tests/browser/paquete-ciudad.cjs']],
    ['Creación, edición, baja y recuperación de Promociones en navegador aislado','node',['tests/browser/promociones-mutaciones.cjs']],
    ['Alta y edición de prestaciones y cupos de Gran Hermano','node',['tests/browser/catalogos-auditoria.cjs']],
    ['Carga diferida de galerías de Usuario','node',['tests/browser/guia-galeria-consumo.cjs']],
    ['Caché segura de Guía, versión y datos privados','node',['--test','tests/browser/descubrir-sin-descarga-repetida.cjs']],
    ['Descargas iniciales, navegación y modo sin conexión','node',['--test','tests/browser/sw-descargas-cache.cjs']],
  ],
  compartido: [
    ['Sesiones, accesos administrativos y reintentos en fetch', 'node',['--test','tests/observabilidad/interceptores-sesion-combinados.test.cjs']],
    ['Integridad de los paquetes','node',['--test','tests/publicacion-generica.test.mjs','tests/recursos-publicos.test.mjs']],
    ['Integridad del publicador selectivo','node',['--test','tests/publicacion-selectiva.test.mjs']],
    ['Cache de navegador pública','node',['tests/guia/public-cache.cjs']],
  ],
};
// Resolve reverse dependencies from the actual repository and test consumers.
// Unknown or dynamic reachability conservatively retains the integral gate.
function selectGroups(paths){
 const all=Object.keys(groups);
 if(!Array.isArray(paths)||!paths.length)return all;
 const list=(dir)=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?list(join(dir,e.name)):[join(dir,e.name).replaceAll('\\','/')]);
 try{
  const sources=list('plataforma').filter(p=>/\.(html|js|mjs|css|txt|png|jpg|webp|svg)$/.test(p));
  const known=new Set(sources);
  const byName=new Map();
  for(const p of sources){const name=basename(p);if(!byName.has(name))byName.set(name,[]);byName.get(name).push(p);}
  const logical=p=>{
   if(!p.startsWith('/plataforma/'))return null;
   const normalized=p.slice(1);
   if(known.has(normalized))return normalized;
   const match=normalized.match(/^plataforma\/assets\/app\/[a-f0-9]{20}-(.+)$/);
   const options=match?byName.get(match[1]):null;
   return options?.length===1?options[0]:null;
  };
  const changed=paths.map(logical);
  if(changed.some(p=>!p))return all;
  const reverse=new Map();
  const readRefs=(file)=>{
   const source=readFileSync(file,'utf8'),refs=new Set();
   for(const m of source.matchAll(/(?:^|[^a-zA-Z0-9_.-])([a-zA-Z0-9_.-]+\.(?:html|js|mjs|css|txt|png|jpg|webp|svg))(?=$|[^a-zA-Z0-9_.-])/g)){
    for(const p of byName.get(m[1])||[])refs.add(p);
   }
   return refs;
  };
  for(const file of sources.filter(p=>/\.(html|js|mjs|css|txt)$/.test(p))){
   for(const dep of readRefs(file)){if(!reverse.has(dep))reverse.set(dep,new Set());reverse.get(dep).add(file);}
  }
  const affected=new Set(changed),queue=[...changed];
  while(queue.length){for(const consumer of reverse.get(queue.shift())||[]){if(!affected.has(consumer)){affected.add(consumer);queue.push(consumer);}}}
  const selected=new Set(['compartido','navegador']);
  const covered=new Set();
  for(const [group,checks] of Object.entries(groups)){
   for(const [, ,args] of checks){
    for(const file of args.filter(p=>p.startsWith('tests/')&&!p.endsWith('publicacion-selectiva.test.mjs'))){
     if(!existsSync(file))return all;
     for(const dep of readRefs(file))if(affected.has(dep)){selected.add(group);covered.add(dep);}
    }
   }
  }
  // A dependency not tied to any concrete test or consumer cannot narrow the gate.
  if(changed.some(p=>!covered.has(p)&&![...(reverse.get(p)||[])].some(c=>covered.has(c))))return all;
  // Security and shared state are mandatory across interfaces, even on a narrow run.
  selected.add('usuario');
  return all.filter(g=>selected.has(g));
 }catch{return all;}
}
// Las pruebas arquitectónicas son obligatorias para el artefacto candidato.
// La selección de interfaces no altera este control.

// Selección basada en diferencias reales; los cambios desconocidos amplían el control.
function changesBetween(base,head='HEAD'){
 const p=spawnSync('git',['diff','--name-only','-z',base,head,'--'],{encoding:'utf8'});
 if(p.status!==0||p.error)throw Error('No se pudo comprobar el alcance');
 return p.stdout.split('\0').filter(Boolean);
}
function readRevision(ref,path){
 const p=spawnSync('git',['show',ref+':'+path],{encoding:'utf8',maxBuffer:20*1024*1024});
 if(p.status!==0||p.error)throw Error('No se pudo contrastar '+path);
 return p.stdout;
}

// CSS and HTML are parsed; do not classify source code with textual substitutions.
// Only literal, presentation-only declarations may vary. Visibility, state,
// network URLs, selector changes and dynamic expressions remain functional.
const appearance=/^(?:color|background(?:-color)?|border(?:-(?:top|right|bottom|left))?-color|outline-color|text-decoration-color|font-family|font-weight)$/;
const layout=/^(?:font-size|line-height|letter-spacing|margin(?:-(?:top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?|padding(?:-(?:top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?|gap|row-gap|column-gap|border-radius|order|text-align|justify-content|align-items|align-self)$/;
function literalPresentation(prop,value,includeLayout){
 const v=value.trim().toLowerCase();
 if(appearance.test(prop)){
  if(prop==='font-family')return /^[a-z0-9 ,'"-]+$/i.test(v);
  if(prop==='font-weight')return /^(?:normal|bold|bolder|lighter|[1-9]00)$/.test(v);
  return /^(?:#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([\d.,%+\-\s]+\)|transparent|black|white|red|green|blue|gray|grey|yellow|orange|purple)$/.test(v);
 }
 if(!includeLayout||!layout.test(prop))return false;
 if(prop==='order')return /^-?\d{1,3}$/.test(v);
 if(prop==='text-align')return /^(?:left|right|center|start|end|justify)$/.test(v);
 if(/^(?:justify-content|align-items|align-self)$/.test(prop))return /^(?:start|end|flex-start|flex-end|center|stretch|space-between|space-around|space-evenly|baseline|auto|normal)$/.test(v);
 if(prop==='font-size')return /^(?:[1-9]\d?(?:\.\d+)?(?:px|pt)|[1-9](?:\.\d+)?(?:rem|em))$/.test(v);
 if(prop==='line-height')return /^(?:normal|[1-9](?:\.\d+)?|[1-9]\d?(?:\.\d+)?(?:px|pt)|[1-9](?:\.\d+)?(?:em|rem))$/.test(v);
 if(prop==='letter-spacing')return /^(?:normal|0|-?[0-9](?:\.\d+)?(?:px|em|rem))$/.test(v);
 return /^(?:(?:0|auto|\d{1,2}(?:\.\d+)?(?:px|pt|rem|em|%))(?:\s+|$)){1,4}$/.test(v);
}
function cssShape(source,includeLayout){
 const {parse}=require('postcss');
 function shape(node,insideRule=false){
  switch(node.type){
   case 'root':return ['root',node.nodes.map(n=>shape(n)).filter(Boolean)];
   case 'comment':return ['comment',node.text];
   case 'rule':return ['rule',node.selector,node.nodes.map(n=>shape(n,true)).filter(Boolean)];
   case 'atrule':return ['atrule',node.name,node.params,node.nodes?.map(n=>shape(n,false)).filter(Boolean)??null];
   case 'decl':return insideRule&&literalPresentation(node.prop.toLowerCase(),node.value,includeLayout)?null:['decl',node.prop,node.value,!!node.important];
   default:throw Error('CSS no reconocido');
  }
 }
 return JSON.stringify(shape(parse(source)));
}
function htmlShape(source,includeLayout){
 const {parse}=require('parse5'),doc=parse(source),seen=new Set();
 const allowedParents=new Set(['div','section','main','form','fieldset','article','nav','aside']);
 const movable=new Set(['div','section','article','button','label','input','select','textarea','fieldset','span']);
 const idOf=node=>node.attrs?.find(a=>a.name==='id')?.value;
 function shape(node){
  if(node.nodeName==='#text')return ['text',node.value];
  if(node.nodeName==='#comment')return ['comment',node.data];
  const id=idOf(node);if(id){if(seen.has(id))throw Error('ID duplicado');seen.add(id);}
  const attrs=(node.attrs||[]).map(a=>[a.namespace||'',a.prefix||'',a.name,a.value]);
  const children=node.childNodes||[];
  if(node.tagName==='style')return ['style',attrs,cssShape(children.map(c=>c.value||'').join(''),includeLayout)];
  let normalized=children.map(child=>({child,shape:shape(child)}));
  // Only reorder consecutive identified siblings under the same parent.
  // The subtree, attributes, handlers, form association and text stay intact.
  if(includeLayout&&allowedParents.has(node.tagName)){
   normalized=normalized.filter(x=>!(x.child.nodeName==='#text'&&/^\s*$/.test(x.child.value)));
   for(let i=0;i<normalized.length;){
    const eligible=x=>movable.has(x.child.tagName)&&idOf(x.child)&&!x.child.attrs?.some(a=>a.name==='hidden'||a.name==='inert'||a.name==='autofocus');
    if(!eligible(normalized[i])){i++;continue;}
    let j=i+1;while(j<normalized.length&&eligible(normalized[j]))j++;
    normalized.splice(i,j-i,...normalized.slice(i,j).sort((a,b)=>idOf(a.child).localeCompare(idOf(b.child))));
    i=j;
   }
  }
  return [node.nodeName,node.namespaceURI||'',node.name||'',node.publicId||'',node.systemId||'',attrs,normalized.map(x=>x.shape),node.content?shape(node.content):null];
 }
 return JSON.stringify(shape(doc));
}
function presentationKind(before,after,path){
 if(before===after)return 'appearance';
 const shape=path.endsWith('.css')?cssShape:path.endsWith('.html')?htmlShape:null;
 if(!shape)return null;
 try{
  if(shape(before,false)===shape(after,false))return 'appearance';
  if(shape(before,true)===shape(after,true))return 'layout';
 }catch(error){if(error.code==='MODULE_NOT_FOUND')throw error;return null;}
 return null;
}
function visualConsumers(paths){
 const affected=new Set(paths);
 const list=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?list(join(dir,e.name)):[join(dir,e.name).replaceAll('\\','/')]);
 const sources=list('plataforma').filter(p=>/\.(html|js|mjs|css)$/.test(p));
 let changed=true;while(changed){changed=false;for(const p of sources){if(affected.has(p))continue;const source=readFileSync(p,'utf8');if([...affected].some(q=>source.includes(basename(q)))){affected.add(p);changed=true;}}}
 const pages=[...affected].filter(p=>p.endsWith('.html'));
 const checks=groups.navegador.filter(([, ,args])=>args.some(p=>p.startsWith('tests/')&&existsSync(p)&&[...affected].some(q=>readFileSync(p,'utf8').includes(basename(q)))));
 return {pages,checks:checks.map(([title])=>title)};
}
function scopeBetween(base,head='HEAD'){
 const paths=changesBetween(base,head);
 const kinds=paths.map(path=>{
  if(!/^plataforma\/.+\.(?:css|html)$/.test(path)||path.startsWith('plataforma/assets/app/'))return null;
  let before,after;try{before=readRevision(base,path);after=readRevision(head,path);}catch{return null;}
  return presentationKind(before,after,path);
 });
 let presentation=paths.length>0&&kinds.every(Boolean);
 const kind=presentation?(kinds.includes('layout')?'layout':'appearance'):null;
 const {pages,checks}=presentation?visualConsumers(paths):{pages:[],checks:[]};
 // Layout can change focus order or DOM traversal, so run existing affected
 // browser circuits. If none covers the modified page, do not call it visual.
 if(!pages.length||kind==='layout'&&!checks.length)presentation=false;
 return {paths,presentation,kind:presentation?kind:null,pages,checks:presentation&&kind==='layout'?checks:[],groups:presentation?[]:selectGroups(paths.map(p=>'/'+p))};
}
if(process.argv[2]==='--scope'){
 try{console.log(JSON.stringify(scopeBetween(process.argv[3],process.argv[4]||'HEAD')));}
 catch(error){console.error(error.message);process.exitCode=1;}
 process.exit(process.exitCode||0);
}
if(process.argv[2]==='--visual'){
 const scope=scopeBetween(process.argv[3],process.argv[4]||'HEAD');
 if(!scope.presentation){console.error('Cambio no exclusivamente de presentación');process.exit(1);}
 const p=spawnSync(process.execPath,['tests/publication-integrity.mjs',...scope.pages],{stdio:'inherit',env:process.env});
 if(p.status!==0||p.error)process.exit(1);
 for(const [title,executable,args] of groups.navegador.filter(([title])=>scope.checks.includes(title))){
  const result=spawnSync(executable,args,{stdio:'inherit',env:process.env,timeout:180000});
  if(result.status!==0||result.error)process.exit(1);
 }
 process.exit(0);
}
// Transitional compiler still replaces the historical source marker 222.
// Resolve the current supported candidate from its single compiler, not a branch name.
function candidateVersion(){
 const source=readFileSync('worker/worker.txt','utf8'),m=source.match(/\bWORKER_VERSION\s*=\s*['"](\d+)['"]/);
 if(!m)throw Error('Worker sin versión verificable');
 if(m[1]!=='222')return m[1];
 const compiler=readFileSync('scripts/compilar-worker.mjs','utf8');
 const targets=compiler.match(/if\(!\[((?:'\d+'[,]?)+)\]\.includes\(target\)\)/)?.[1];
 if(!targets)throw Error('El compilador no declara sus versiones admitidas');
 return String(Math.max(...Array.from(targets.matchAll(/'(\d+)'/g),x=>Number(x[1]))));
}
if(process.argv[2]==='--candidate-version'){
 console.log(candidateVersion());process.exit(0);
}
if(process.argv[2]==='--architecture'){
 const target=candidateVersion();
 let artifact=process.env.GLD_CUT_WORKER;
 if(!artifact){
  const build=spawnSync(process.execPath,['scripts/compilar-worker.mjs',target],{stdio:'inherit',env:process.env,timeout:180000});
  if(build.status!==0||build.error)process.exit(1);
  artifact=join('entregas','worker'+target+'.mjs');
 }
 if(!existsSync(artifact)){console.error('Falta el Worker compilado para controlar la arquitectura');process.exit(2);}
 const actual=readFileSync(artifact,'utf8').match(/\bWORKER_VERSION\s*=\s*['"](\d+)['"]/)?.[1];
 if(actual!==target){console.error('La versión de la entrega no corresponde al candidato: '+actual+' / '+target);process.exit(1);}
 const p=spawnSync(process.execPath,['--test','--test-reporter=spec','tests/publicacion-workerd230.test.mjs'],{stdio:'inherit',env:{...process.env,GLD_CUT_WORKER:artifact},timeout:180000});
 process.exit(p.status===0&&!p.error?0:1);
}
if(process.argv[2]==='--groups'){
 const raw=process.argv[3]||'';
 console.log(selectGroups(raw?raw.split(','):[]).join(' '));
 process.exit(0);
}
const group = process.argv[2];
if (!groups[group]) {console.error('Grupo inválido. Usar: '+Object.keys(groups).join(', '));process.exit(2);}
const results=[];
for(const [title,executable,args] of groups[group]){
  if(args.some(s=>s.startsWith('tests/')&&!existsSync(s))) {
    results.push({title,status:'ERROR',error:'Archivo de prueba ausente'});continue;
  }
  const began=Date.now();
  const p=spawnSync(executable,args,{encoding:'utf8',timeout:180000,maxBuffer:8*1024*1024,env:{...process.env,GLD_WORKER_SOURCE:join(process.cwd(),'worker/worker.txt')}});
  const ok=p.status===0&&!p.error;
  results.push({title,status:ok?'OK':'ERROR',duration_ms:Date.now()-began,exit_code:p.status,error:p.error?.message||null,output:(p.stdout||'').slice(-3500),stderr:(p.stderr||'').slice(-2500)});
  console.log((ok?'OK: ':'FALLÓ: ')+title);
}
mkdirSync('test-results',{recursive:true});
const report={group,passed:results.filter(r=>r.status==='OK').length,total:results.length,results};
writeFileSync('test-results/control-'+group+'.json',JSON.stringify(report,null,2)+'\n');
console.log('RESULTADO '+group+': '+report.passed+'/'+report.total);
if(report.passed!==report.total) {
  for (const r of results.filter(r=>r.status!=='OK')) console.error(r.title+'\n'+(r.error||'')+'\n'+r.output+'\n'+r.stderr);
  process.exitCode=1;
}
