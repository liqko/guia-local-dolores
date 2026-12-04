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
function normalizeColors(css){
 // Sólo colores literales; no eliminar selectores ni operaciones.
 return css.replace(/(^|[;{])(\s*(?:color|background-color|border(?:-(?:top|right|bottom|left))?-color|outline-color|text-decoration-color)\s*:\s*)(#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([\d.,%+\-\s]+\)|(?:transparent|black|white|red|green|blue|gray|grey|yellow|orange|purple))(?=\s*(?:!important\s*)?[;}])/gi,'$1$2<color>');
}
function visualOnly(before,after,path){
 if(before===after)return true;
 if(path.endsWith('.css'))return normalizeColors(before)===normalizeColors(after);
 if(!path.endsWith('.html'))return false;
 // No aceptar bloques estilo dentro de scripts o contenido ambiguo.
 const normalize=html=>html.replace(/<script\b[^>]*>[\s\S]*?<\/script>|(<style(?:\s[^>]*)?>)([\s\S]*?)(<\/style>)/gi,(full,open,css,close)=>open?open+normalizeColors(css)+close:full);
 return normalize(before)===normalize(after);
}
function scopeBetween(base,head='HEAD'){
 const paths=changesBetween(base,head);
 const presentation=paths.length>0&&paths.every(path=>{
  if(!/^plataforma\/.+\.(?:css|html)$/.test(path))return false;
  try{return visualOnly(readRevision(base,path),readRevision(head,path),path);}catch{return false;}
 });
 return {paths,presentation,groups:presentation?[]:selectGroups(paths.map(p=>'/'+p))};
}
if(process.argv[2]==='--scope'){
 try{console.log(JSON.stringify(scopeBetween(process.argv[3],process.argv[4]||'HEAD')));}
 catch(error){console.error(error.message);process.exitCode=1;}
 process.exit(process.exitCode||0);
}
if(process.argv[2]==='--visual'){
 const scope=scopeBetween(process.argv[3],process.argv[4]||'HEAD');
 if(!scope.presentation){console.error('Cambio no exclusivamente cromático');process.exit(1);}
 const p=spawnSync(process.execPath,['tests/publication-integrity.mjs'],{stdio:'inherit',env:process.env});
 process.exit(p.status===0&&!p.error?0:1);
}
if(process.argv[2]==='--architecture'){
 const artifact=process.env.GLD_CUT_WORKER;
 if(!artifact||!existsSync(artifact)){console.error('Falta el Worker compilado para controlar la arquitectura');process.exit(2);}
 const p=spawnSync(process.execPath,['--test','--test-reporter=spec','tests/publicacion-workerd230.test.mjs'],{stdio:'inherit',env:process.env,timeout:180000});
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
