#!/usr/bin/env node
'use strict';
// Control automático seguro: sólo archivos del repositorio y datos simulados.
// No hay credenciales, despliegues ni llamadas a la plataforma real.
const {spawnSync} = require('node:child_process');
const {existsSync,mkdirSync,writeFileSync,readFileSync,readdirSync} = require('node:fs');
const {join,basename,posix} = require('node:path');
const groups = {
  usuario: [
    ['Dictado y catálogo de prestaciones accesibles','node',['--test','tests/voz-prestaciones.test.cjs']],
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
    ['Publicidad 261: contratos, cupos y rectificación versionada','node',['--test','tests/publicidad149/comercial255.test.mjs']],
    ['Publicidad 263: recuperación de fichas administrativas e indicadores por tipo','node',['--test','tests/publicidad149/ficha263.test.mjs']],
    ['Publicidad 261: distribución y formatos por tipo','node',['tests/publicidad149/logic.cjs']],
    ['Circuitos de Paso 4','node',['--test','tests/paso4-circuitos.test.cjs']],
  ],
  navegador: [
    ['Publicidad #150: campañas, adicionales y edición comercial GH en escritorio y móvil','node',['tests/publicidad149/browser.cjs','--gh150']],
    ['Publicidad 262: condiciones, autorización y cobertura combinada en GH y Anunciante','node',['tests/publicidad149/browser.cjs','--262']],
    ['Publicidad 264: estructura, guardado y reapertura de configuración por tipo','node',['tests/publicidad149/browser.cjs','--estructura264']],
    ['Publicidad 265: editor contractual, guardado diferencial y concurrencia','node',['tests/publicidad149/browser.cjs','--contrato265']],
    ['Dictado: seis montajes reales, DOM, recuperación y solicitudes en navegador aislado','node',['tests/browser/voz-busqueda.cjs']],
    ['Controles territoriales de Gran Hermano','node',['tests/browser/territorio-altas.cjs']],
    ['Efemérides: configuración, calendario, filtros y editor adaptable','node',['tests/browser/efemerides-interfaces.cjs']],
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
    ['Fuente oficial y vigencia de los instrumentos','node',['--test','tests/worker-unico.test.mjs']],
    ['Sesiones, accesos administrativos y reintentos en fetch', 'node',['--test','tests/observabilidad/interceptores-sesion-combinados.test.cjs']],
    ['Integridad de los paquetes','node',['--test','tests/publicacion-generica.test.mjs','tests/recursos-publicos.test.mjs']],
    ['Farmacias: sincronización de sedes en el corte y consumo de lectura','node',['--test','tests/farmacias/proyeccion-sede.test.cjs']],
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

// This isolated fixture serves its own synthetic HTML and reads exactly these
// three production scripts. It does not load any of the platform's UI pages.
// Changes to a dependency, fixture, or unknown functional code require the test.
const cacheTest='tests/browser/descubrir-sin-descarga-repetida.cjs';
function cacheRequired(base,head='HEAD'){
 if(!base)return true;
 const diff=spawnSync('git',['diff','--name-only','--no-renames','-z',base,head,'--'],{encoding:'utf8'});
 if(diff.status!==0||diff.error)return true;
 const paths=diff.stdout.split('\0').filter(Boolean);
 const deps=[cacheTest,'plataforma/descubrir-sw.js','plataforma/sw.js','plataforma/pwa-web.js','firebase.json'];
 if(paths.some(p=>deps.includes(p)))return true;
 const read=(ref,path)=>{
  const r=spawnSync('git',['show',ref+':'+path],{encoding:'utf8',maxBuffer:20*1024*1024});
  if(r.status!==0||r.error)throw Error('Dependencia no comprobable');
  return r.stdout;
 };
 const nonCode=new Set(['AGENTS.md','auditorias/ESTADO_ACTUAL.md','auditorias/validar-protocolo.cjs','scripts/control-integral.cjs','tests/publicacion-selectiva.test.mjs','.github/workflows/control-integral.yml','.github/workflows/firebase-hosting-merge.yml','.github/workflows/auditoria-cache.yml']);
 // For HTML, compare all bytes outside actual style blocks. A changed script,
 // markup, URL or unknown source makes the test applicable again.
 const stripStyle=s=>s.replace(/<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/gi,m=>/^<style\b/i.test(m)?'':m);
 let visual=false;
 try{
  for(const p of paths){
   if(nonCode.has(p))continue;
   if(!/^plataforma\/[\w./-]+\.(?:html|css)$/.test(p)||p.startsWith('plataforma/assets/app/'))return true;
   const old=read(base,p),next=read(head,p);
   if(p.endsWith('.html')&&stripStyle(old)!==stripStyle(next))return true;
   visual=true;
  }
 }catch{return true;}
 return !visual;
}
if(process.argv[2]==='--cache-required'){
 console.log(cacheRequired(process.argv[3],process.argv[4]||'HEAD')?'true':'false');process.exit(0);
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
  if(args.includes(cacheTest)&&!cacheRequired(process.env.GLD_CONTROL_BASE)){
    results.push({title,status:'NO_AFECTADA',reason:'Fixture y dependencias idénticos; cambio exclusivamente de estilos'});
    console.log('NO AFECTADA: '+title);continue;
  }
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
const report={group,passed:results.filter(r=>r.status==='OK').length,total:results.filter(r=>r.status!=='NO_AFECTADA').length,not_affected:results.filter(r=>r.status==='NO_AFECTADA').length,results};
writeFileSync('test-results/control-'+group+'.json',JSON.stringify(report,null,2)+'\n');
console.log('RESULTADO '+group+': '+report.passed+'/'+report.total);
if(report.passed!==report.total) {
  for (const r of results.filter(r=>r.status==='ERROR')) console.error(r.title+'\n'+(r.error||'')+'\n'+r.output+'\n'+r.stderr);
  process.exitCode=1;
}
