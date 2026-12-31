#!/usr/bin/env node
'use strict';
// Control automático seguro: sólo archivos del repositorio y datos simulados.
// No hay credenciales, despliegues ni llamadas a la plataforma real.
const {spawnSync} = require('node:child_process');
const {existsSync,mkdirSync,writeFileSync,readFileSync} = require('node:fs');
const {join} = require('node:path');
const groups = {
  usuario: [
    ['Dictado y catálogo de prestaciones accesibles','node',['--test','tests/voz-prestaciones.test.cjs']],
    ['Integridad de pantallas','node',['tests/publication-integrity.mjs']],
    ['Guía pública y catálogo','node',['--test','tests/public-territory.test.mjs','tests/paquete-ciudad.test.mjs','tests/eventos-paquete.test.cjs']],
  ],
  anunciante: [
    ['Formularios, permisos y guardados','node',['--test','tests/anunciante-formularios/contratos-compartidos.test.mjs']],
    ['Lecturas del panel de Actividades autorizadas por copia maestra','node',['--test','tests/observabilidad/actividades-panel-consumo.test.cjs'],{"inputs":["worker/"],"verified":{"tests/observabilidad/actividades-panel-consumo.test.cjs":"f72949b315e016f023f2df44c33ccbca66244aaf"}}],
    ['Copia privada y operaciones','node',['tests/guia/copia-persistente209.mjs']],
    ['Acceso por roles y niveles','node',['tests/guia/verify-panel-roles.mjs']],
  ],
  administrador: [
    ['Detalle GH sin caducidad de 120 segundos', 'node',['--test','tests/observabilidad/gh-detalle-sin-ttl.test.cjs'],{"inputs":["worker/"],"verified":{"tests/observabilidad/gh-detalle-sin-ttl.test.cjs":"91b8de9473658b5d6a908a1dbc4d070530cff4f1"}}],
    ['Invalidación real al guardar datos, eventos y propietarios', 'node',['--test','tests/observabilidad/gh-mutaciones-invalida.test.cjs'],{"inputs":["worker/"],"verified":{"tests/observabilidad/gh-mutaciones-invalida.test.cjs":"8696350705450bd76864d65df360cb6c9ab2afab"}}],
    ['Controles de acceso y revocaciones','node',['--test','tests/observabilidad/acceso-unificado201.test.mjs']],
    ['Revisión de la copia privada con cambios concurrentes','node',['--test','tests/observabilidad/panel-cache-revision.test.cjs'],{"inputs":["worker/"],"verified":{"tests/observabilidad/panel-cache-revision.test.cjs":"2c4e0782296766066e0c06198b90dac0f4aa4e54"}}],
    ['Reglas de publicación','node',['--test','tests/publicacion-reglas206.test.cjs']],
    ['Publicidad 261: contratos, cupos y cambio de tipo','node',['--test','tests/publicidad149/comercial255.test.mjs'],{"inputs":["worker/","plataforma/administracion.html","plataforma/publicidad-reglas147.js"],"verified":{"tests/publicidad149/comercial255.test.mjs":"f9cda062e9abce6c490c8910dcd5d5a7e8e80dc3","tests/observabilidad/worker-source.mjs":"dc1e8bd9aa4c91f7141f60318e4053c32014bbee"}}],
    ['Publicidad 263: recuperación de fichas administrativas e indicadores por tipo','node',['--test','tests/publicidad149/ficha263.test.mjs'],{"inputs":["worker/"],"verified":{"tests/publicidad149/ficha263.test.mjs":"1f7ce26309ac24c1182d7820d4429ab4187450a9","tests/observabilidad/worker-source.mjs":"dc1e8bd9aa4c91f7141f60318e4053c32014bbee"}}],
    ['Publicidad 261: distribución y formatos por tipo','node',['tests/publicidad149/logic.cjs']],
    ['Circuitos de Paso 4','node',['--test','tests/paso4-circuitos.test.cjs']],
    ['Persistencia y recuperación de catálogos y avisos','node',['tests/guia/verify-catalog-persistence275.mjs']],
    ['Estado del sistema y emisor autenticado','node',['--test','tests/guia/estado-sistema.test.mjs','scripts/firestore-notices/relay.test.mjs']],
  ],
  navegador: [
    ['Buscador: jerarquía, desplegables y selección en ambos temas','node',['tests/browser/buscador-jerarquia.cjs']],
    ['Actividades: cupos y apariencia de Anunciante en escritorio y móvil','node',['tests/browser/actividades-apariencia.cjs']],
    ['Cambio de ciudad y favoritas en móvil y escritorio','node',['tests/browser/ciudad-favorita.cjs'],{"inputs":["plataforma/carcasa.html"],"verified":{"tests/browser/ciudad-favorita.cjs":"0ff00510e5e8c200c8909a011f19d190d1e0ead1"}}],
    ['Publicidad: carrusel propio en Guía, Eventos y Actividades','node',['tests/browser/publicidad-carrusel-propio.cjs']],
    ['Publicidad #150: campañas, adicionales y edición comercial GH en escritorio y móvil','node',['tests/publicidad149/browser.cjs','--gh150']],
    ['Publicidad 262: condiciones, autorización y cobertura combinada en GH y Anunciante','node',['tests/publicidad149/browser.cjs','--262']],
    ['Publicidad 264: estructura, guardado y reapertura de configuración por tipo','node',['tests/publicidad149/browser.cjs','--estructura264']],
    ['Publicidad 265: editor contractual, guardado diferencial y concurrencia','node',['tests/publicidad149/browser.cjs','--contrato265']],
    ['Dictado: seis montajes reales, DOM, recuperación y solicitudes en navegador aislado','node',['tests/browser/voz-busqueda.cjs']],
    ['Controles territoriales de Gran Hermano','node',['tests/browser/territorio-altas.cjs'],{"inputs":["worker/","plataforma/administracion.html","plataforma/ciudad-etiqueta.js"],"verified":{"tests/browser/territorio-altas.cjs":"b6ceee2f87a25cc1249239c5bd31b32d4a6a1486","tests/efemerides140/fixture.mjs":"08b3a1fb694a4200309c5858f8cb2825e9d81a72","tests/observabilidad/worker-source.mjs":"dc1e8bd9aa4c91f7141f60318e4053c32014bbee"}}],
    ['Efemérides: configuración, calendario, filtros y editor adaptable','node',['tests/browser/efemerides-interfaces.cjs']],
    ['Imágenes fallidas en tarjetas de Usuario','node',['tests/browser/tarjetas-imagenes-fallidas.cjs']],
    ['Tarjetas y acciones de Eventos VIP','node',['tests/browser/eventos-vip-tarjetas.cjs']],
    ['Ingreso y reclamo desde Anunciante en navegador aislado','node',['tests/browser/reclamo-directo.cjs']],
    ['Carga, recarga y actualización de Guía en navegador aislado','node',['tests/browser/paquete-ciudad.cjs']],
    ['Creación, edición, baja y recuperación de Promociones en navegador aislado','node',['tests/browser/promociones-mutaciones.cjs']],
    ['Alta y edición de prestaciones y cupos de Gran Hermano','node',['tests/browser/catalogos-auditoria.cjs']],
    ['Estado del sistema: acceso, consulta y recuperación en ambos tamaños','node',['tests/browser/estado-sistema.cjs']],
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
    ["Gestión territorial: contratos del panel","node",["tests/ciudades-gestion/run.mjs"],{"inputs":["plataforma/administracion.html","plataforma/ciudad-etiqueta.js"],"verified":{"tests/ciudades-gestion/run.mjs":"38534e47fd546a1b6bedaea215b92130afff9f4e"}}],
    ["Corte de ciudades y edición confirmada","node",["--test","tests/observabilidad/corte-ciudad.test.mjs"],{"inputs":["worker/","scripts/","plataforma/paquete-ciudad.js","plataforma/paquetes-ciudad/","plataforma/administracion.html","plataforma/territorio-cache.js"],"verified":{"tests/observabilidad/corte-ciudad.test.mjs":"2fc612505045a7926fc773a0c17605f0af42b681","tests/observabilidad/access-fixture201.mjs":"ca017607e6792c564f05d8a56fd51d033dcd5ed8","tests/observabilidad/worker-source.mjs":"dc1e8bd9aa4c91f7141f60318e4053c32014bbee"}}],
    ["Empleo público local","node",["--test","tests/empleo-publico-local.test.cjs"],{"inputs":["plataforma/empleo.js"],"verified":{"tests/empleo-publico-local.test.cjs":"beb26797796de3510d931b17ed26ada41ae4a9d6"}}],
    ["Vencimientos de eventos al corte","node",["--test","tests/eventos/vencimiento-corte.test.cjs"],{"inputs":["worker/"],"verified":{"tests/eventos/vencimiento-corte.test.cjs":"8a8d74ee80f1075b062d8d516f9b37b8538c23f0"}}],
    ["Baja territorial","node",["--test","tests/ciudades-gestion/delete146.test.mjs"],{"inputs":["worker/"],"verified":{"tests/ciudades-gestion/delete146.test.mjs":"cdf85bcba0f12e393c1886b3e5b1f63e8df72d5c"}}],
    ["Autorización territorial de Farmacias","node",["--test","tests/farmacias/autorizacion-ciudades.test.cjs"],{"inputs":["worker/","plataforma/administracion.html"],"verified":{"tests/farmacias/autorizacion-ciudades.test.cjs":"77a90f4a49fd6945b5d962d63b9f05e4a2c17906"}}],
  ],
};
// Aplicabilidad por contrato de entradas verificadas. Un ensayo sin contrato,
// con fuentes de prueba modificadas o con alcance incierto es obligatorio.
// Las huellas impiden que una declaración de dependencias quede vigente si
// cambia el ensayo o alguno de sus auxiliares sin revisar su contrato.
// Worker 270: las cuatro huellas revisadas corresponden a los ensayos vigentes;
// un cambio de Worker o de sus entradas obliga a ejecutar el control, aunque el overlay sea selectivo.
async function hostingScope(env=process.env){
 const files=env.GLD_CONTROL_HOSTING_FILES,release=env.GLD_CONTROL_HOSTING_BASE,base=env.GLD_CONTROL_BASE;
 if(!files||!base||!(release==='active'||/^[a-f0-9]{16}$/.test(release||'')))return null;
 try{
  const {authorizedPaths}=await import('./preparar-publicacion-selectiva.mjs');
  const allowed=authorizedPaths(files);
  const versioned=env.GLD_CONTROL_VERSIONED?JSON.parse(readFileSync(env.GLD_CONTROL_VERSIONED,'utf8')).files:{};
  const logical=p=>{
   if(!p.startsWith('/plataforma/assets/app/'))return existsSync(p.slice(1))?p.slice(1):null;
   const origins=Object.entries(versioned||{}).filter(([,target])=>target===p).map(([origin])=>origin);
   if(origins.length!==1)return null;
   const origin=authorizedPaths(origins[0])[0].slice(1);
   return !origin.startsWith('plataforma/assets/app/')&&existsSync(origin)?origin:null;
  };
  const paths=allowed.map(logical);
  if(paths.some(p=>!p))return null;
  const diff=spawnSync('git',['diff','--name-only','--no-renames','-z',base,'HEAD','--'],{encoding:'utf8'});
  if(diff.status!==0||diff.error)return null;
  const changed=diff.stdout.split('\0').filter(Boolean);
  const own=new Set(['scripts/control-integral.cjs','tests/publicacion-selectiva.test.mjs','.github/workflows/firebase-hosting-merge.yml']);
  // Los cambios de Worker, dependencias, configuración o ensayos ajenos
  // requieren el control integral. Los cambios del propio selector tienen
  // su control obligatorio y no se confunden con cambios del publicador.
  if(changed.some(p=>!p.startsWith('plataforma/')&&!p.startsWith('docs/')&&!p.startsWith('auditorias/')&&p!=='AGENTS.md'&&!own.has(p)))return null;
  return new Set([...paths,...changed.filter(p=>!own.has(p))]);
 }catch{return null;}
}
function contractCurrent(contract){
 if(!contract)return false;
 try{
  const {createHash}=require('node:crypto');
  return Object.entries(contract.verified).every(([file,expected])=>{
   const bytes=readFileSync(file);
   return createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')===expected;
  });
 }catch{return false;}
}
function applies(check,scope){
 const [, ,args,contract]=check;
 if(!scope||!contractCurrent(contract))return true;
 const dependencies=[...contract.inputs,...Object.keys(contract.verified),...args.filter(p=>p.startsWith('tests/'))];
 return [...scope].some(p=>dependencies.some(dep=>dep.endsWith('/')?p.startsWith(dep):p===dep));
}
async function controlPlan(env=process.env){
 const scope=await hostingScope(env);
 const previous=env.GLD_CONTROL_PREVIOUS_HOSTING_FILES?await hostingScope({...env,GLD_CONTROL_HOSTING_FILES:env.GLD_CONTROL_PREVIOUS_HOSTING_FILES}):undefined;
 return Object.fromEntries(Object.entries(groups).map(([group,checks])=>[group,checks.map(check=>({test:check[2],required:applies(check,scope)&&(previous===undefined||!applies(check,previous))}))]));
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
async function main(){
if(process.argv[2]==='--cache-required'){
 console.log(cacheRequired(process.argv[3],process.argv[4]||'HEAD')?'true':'false');process.exit(0);
}
if(process.argv[2]==='--groups'||process.argv[2]==='--plan'){
 const plan=await controlPlan({...process.env,...(process.argv[3]?{GLD_CONTROL_HOSTING_FILES:process.argv[3]}:{})});
 console.log(process.argv[2]==='--plan'?JSON.stringify(plan):Object.keys(plan).filter(group=>plan[group].some(check=>check.required)).join(' '));
 process.exit(0);
}
const group = process.argv[2];
if (!groups[group]) {console.error('Grupo inválido. Usar: '+Object.keys(groups).join(', '));process.exit(2);}
const results=[];
const plan=(await controlPlan())[group];
for(const [index,[title,executable,args]] of groups[group].entries()){
 if(!plan[index].required){
  results.push({title,status:'NO_AFECTADA',reason:'Entradas verificadas fuera del alcance o control ya ejecutado en esta publicación'});
  console.log('NO AFECTADA: '+title);continue;
 }
  if(args.includes(cacheTest)&&!process.env.GLD_CONTROL_HOSTING_FILES&&!cacheRequired(process.env.GLD_CONTROL_BASE)){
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

}
main().catch(error=>{console.error(error);process.exitCode=1;});
