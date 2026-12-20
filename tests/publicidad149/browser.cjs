const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES+'/playwright':'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const path=require('node:path');const server=require('node:http').createServer((req,res)=>{const file=path.resolve('.','.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(process.cwd()+'/')){res.writeHead(403).end();return;}try{res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}});await new Promise(r=>server.listen(8147,'127.0.0.1',r));
 const lambdaChrome=process.env.GLD_CHROME?null:(await import(process.env.GLD_CHROMIUM_MODULE||'/workspace/scratch/5ce421d9d8f2/publicidad-browser-runtime/node_modules/@sparticuz/chromium/build/index.js')).default;
 const browser=await chromium.launch({headless:true,executablePath:process.env.GLD_CHROME||await lambdaChrome.executablePath(),args:lambdaChrome?.args||['--no-sandbox']});const results=[];const context=await browser.newContext();
 for(const width of [390,1280]){
  const page=await context.newPage();await page.setViewportSize({width,height:900});const requests=[];page.setDefaultTimeout(5000);
  await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
  await page.goto('http://127.0.0.1:8147/plataforma/administracion.html',{waitUntil:'domcontentloaded',timeout:20000});
  await page.evaluate(()=>{
   GH_CITIES=[{ciudad_id:'D',ciudad_visible:'Dolores',latitud:-36.31,longitud:-57.68,provincia_id:'BA',provincia_visible:'Buenos Aires',pais_id:'AR',pais_visible:'Argentina'},{ciudad_id:'C',ciudad_visible:'Castelli',latitud:-36,longitud:-57.8,provincia_id:'BA',provincia_visible:'Buenos Aires',pais_id:'AR',pais_visible:'Argentina'}];GH_PROVINCES=[];
   GH_CATALOG_CACHE.publicidad_ubicaciones=[{ubicacion_id:'U',modulo:'GUIA',nombre_visible:'Guía'},{ubicacion_id:'E',modulo:'EVENTOS',nombre_visible:'Eventos'},{ubicacion_id:'AC',modulo:'ACTIVIDADES',nombre_visible:'Actividades'},{ubicacion_id:'P',modulo:'PROMOCIONES',nombre_visible:'Promociones'}];
   document.querySelectorAll('.view').forEach(x=>x.style.display='none');document.getElementById('view-anunciantes').style.display='block';document.getElementById('anuListado').style.display='none';document.getElementById('anuFicha').classList.remove('hidden');
   document.getElementById('detalle').innerHTML=ghFunctionEditor_({nivel:5,funcionalidades:'PUBLICIDAD',funcionalidades_config:{PUBLICIDAD:{reglas_version:147,cobertura_tipo:'CIUDADES',activas_max:5,posiciones:3,modalidad:'DIARIA',excepcion_motivo:'Circo',vigente_desde:'2026-11-01',vigente_hasta:'2026-11-14',ciudades_ids:['D'],ubicaciones_ids:['U','E']}}},[],{});
   ghMountProvincePickers_();
  });
  if(process.argv.includes('--contrato265')){
   const wk=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('worker/worker.txt','utf8')+'\nexport {gldPreciosNormalizar162,gldRutaPreciosAdmin162};\nexport function actor265(){verifyAdmin=async()=>({ok:true,rol:"SUPERADMIN_PRINCIPAL"})}').toString('base64'));
   wk.actor265();
   const seed=JSON.parse(fs.readFileSync('worker/worker.txt','utf8').match(/const commercialSeed254=(.*);/)[1]);
   const unusual={titulo:'Anexo de prueba',contenido:'Línea 1\r\n\r\n# Encabezado interno\r\n\\ texto literal'};
   const original=wk.gldPreciosNormalizar162({niveles:{5:{importe:400,publico:true}},funcionalidades:{actividades:{importe:80,publico:true},publicidad_imagen:{importe:100,publico:true}},texto_comercial:[...seed,unusual]});
   let stored={revision:12,precios:structuredClone(original)},reads=0,writes=0,puts=0,deletes=0,posts=[];
   const stamp=revision=>new Date(Date.UTC(2026,11,18,0,0,revision)).toISOString(),report={operations:{},source_versions119:{}};
   let cached={...structuredClone(stored),source_update_time:stamp(stored.revision)};
   const db={getVersioned:async()=>{reads++;throw Error('Lectura ordinaria prohibida')},patch:async(c,id,packet,opt)=>{assert.equal(opt.updateTime,stamp(stored.revision));stored=structuredClone(packet);writes++;report.source_versions119[c+'/'+id]=stamp(stored.revision);}};
   const cache={get:async()=>structuredClone(cached),put:async(key,value)=>{cached=structuredClone(value);puts++},del:async()=>{deletes++}};
   await page.exposeFunction('commercialEditor265',async(method,body)=>{
    if(method==='POST')posts.push(structuredClone(body));
    const response=await wk.gldRutaPreciosAdmin162({path:'/superadmin/catalogs/prices',request:new Request('https://test.invalid/superadmin/catalogs/prices'+(method==='GET'?'?editor=publicidad':''),{method,...(method==='POST'?{body:JSON.stringify(body)}:{})}),env:{},db,cache,report});
    return {status:response.status,json:await response.json()};
   });
   const setup=async()=>page.evaluate(async()=>{
    GH_ADMIN_ACCESS={rol:'SUPERADMIN_PRINCIPAL'};
    GH_PRECIOS_ESTADO162={revision:4,precios:{texto_comercial:[{titulo:'Copia antigua',contenido:'No utilizar'}]}};
    ghAdminRequest_=async(path,body,method='GET')=>{
     if(path!=='/catalogs/prices'||method==='GET'&&body.editor!=='publicidad')throw Error('Solicitud inesperada '+path);
     const result=await window.commercialEditor265(method,body);
     if(result.status!==200)throw Object.assign(Error(result.json.message),{status:result.status});
     return result.json;
    };
    const panel=document.getElementById('ghPublicidadAdicionalesCfg176');panel.open=true;
    await ghAdConfigAbrir176();
   });
   await setup();
   const result=await page.evaluate(async({original})=>{
    const field=()=>document.getElementById('ghTextoComercialDocumento265');
    const price=()=>document.querySelector('[data-func-precio="publicidad_imagen"]');
    const initial=GH_PUBLICIDAD_EDICION265.revision===12&&GH_PRECIOS_ESTADO162.revision===4&&JSON.stringify(ghTextoComercialLeer150())===JSON.stringify(original.texto_comercial)&&price().value==='100';
    const single=document.querySelectorAll('#ghTextoComercialDocumento265').length===1&&!document.querySelector('[data-gh-texto-apartado150]');
    await ghGuardarTodosPrecios162('publicidad');
    const noChange=document.getElementById('ghPublicidadStatus162').textContent.includes('No hay modificaciones');
    field().value=field().value.replace('La publicidad de Guía Local permite','La publicidad de Guía Local sigue permitiendo');
    price().value='115';
    const parsed=ghTextoComercialLeer150(),preserved=JSON.stringify(parsed.slice(1))===JSON.stringify(original.texto_comercial.slice(1));
    await ghGuardarTodosPrecios162('publicidad');
    const saved=GH_PUBLICIDAD_EDICION265.revision===13&&GH_PRECIOS_ESTADO162.revision===4&&price().value==='115'&&field().value.includes('sigue permitiendo');
    await ghGuardarTodosPrecios162('publicidad');
    return {initial,single,noChange,preserved,saved};
   },{original});
   for(const [key,value] of Object.entries(result))assert(value,key+' width '+width);
   assert.equal(posts.length,1);assert.equal(posts[0].revision,12);assert.deepEqual(Object.keys(posts[0]).sort(),['cambios_publicidad','revision']);
   assert.deepEqual(posts[0].cambios_publicidad.funcionalidades,{publicidad_imagen:{importe:115}});
   assert.deepEqual(posts[0].cambios_publicidad.texto_comercial.slice(1),original.texto_comercial.slice(1));
   assert.deepEqual(stored.precios.niveles,original.niveles);assert.deepEqual(stored.precios.funcionalidades.actividades,original.funcionalidades.actividades);
   assert.deepEqual([reads,writes,puts,deletes],[0,1,2,1]);
   await page.reload({waitUntil:'domcontentloaded'});await setup();
   assert(await page.evaluate(()=>GH_PUBLICIDAD_EDICION265.revision===13&&document.getElementById('ghTextoComercialDocumento265').value.includes('sigue permitiendo')&&document.querySelector('[data-func-precio="publicidad_imagen"]').value==='115'));
   stored.revision=14;stored.precios.niveles['5'].importe=900;cached={...structuredClone(stored),source_update_time:stamp(stored.revision)}; // Otra sesión confirmada.
   const conflict=await page.evaluate(async()=>{
    const editor=document.getElementById('ghTextoComercialDocumento265');
    editor.value=editor.value.replace('sigue permitiendo','permite nuevamente');
    const draft=editor.value;
    await ghGuardarTodosPrecios162('publicidad');
    return editor.value===draft&&GH_PUBLICIDAD_EDICION265.revision===13&&document.getElementById('ghPublicidadStatus162').textContent.includes('otra sesión');
   });
   assert(conflict);assert.equal(stored.precios.niveles['5'].importe,900);assert.deepEqual([reads,writes,puts,deletes],[0,1,2,1]);
   results.push({width,contrato265:'PASS',result,conflict,reads,writes,puts,deletes,posts:posts.length});await page.close();continue;
  }
  if(process.argv.includes('--estructura264')){
   const wk=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('worker/worker.txt','utf8')+'\nexport {gldFuncValidate166,adGeneralGrant262,adTypedRules262,functionalRulesView258};').toString('base64'));
   const sourceRule={nombre:'Publicidad',activo:true,contratable:true,admite_excepciones:true,niveles_habilitados:[5,6],suscriptores_habilitados:false,titulo_max:83,ediciones_dia_max:0,ediciones_semana_max:-1,carrusel_imagenes_min:3,carrusel_imagenes_max:5,tipos_publicidad:{COMERCIAL:{habilitada:true,niveles_habilitados:[5,6],formatos:['IMAGEN','CARRUSEL','SHORT']},INTERES_PUBLICO:{habilitada:true,niveles_habilitados:[1,6],formatos:['IMAGEN','CARRUSEL','SHORT'],parametros:{titulo_max:41}},INSTITUCIONAL_GUIA_LOCAL:{habilitada:false,niveles_habilitados:[6],formatos:['IMAGEN','CARRUSEL','SHORT']}}};
   let saved=null;await page.exposeFunction('saveStructure264',body=>{const reglas=wk.gldFuncValidate166(body.reglas);saved=reglas;return {success:true,updated:true,revision:2}});
   const result=await page.evaluate(async ({sourceRule,policy})=>{
    GH_ADMIN_ACCESS={rol:'SUPERADMIN_PRINCIPAL'};GH_FUNC_SAVE_READY170=true;GH_FUNC_GLOBAL166={revision:1,contratacion:policy,reglas:{PUBLICIDAD:sourceRule}};GH_CATALOG_CACHE.funcionalidades=[];
    const host=document.getElementById('cfgFuncionalidades');ghRenderFuncionesUnificadas166(host,[]);
    const pub=()=>host.querySelector('[data-func-item="PUBLICIDAD"]'),type=k=>pub().querySelector('[data-gh-general-ad262="'+k+'"]'),input=(k,f)=>type(k).querySelector('[data-gh-general-ad-param262="'+f+'"]');
    const institutional=type('INSTITUCIONAL_GUIA_LOCAL');
    const structure=pub().querySelectorAll('[data-gh-general-ad262]').length===3&&!institutional.querySelector('[data-gh-general-ad-enabled262],[data-gh-general-ad-level262],[data-func-nivel]')&&institutional.querySelectorAll('[data-gh-general-ad-format262]').length===3&&!pub().querySelector('[data-func-key]');
    GH_FUNC_BACKUP_APPLY170=true;const noBackupOverwrite=ghFuncParametros166('PUBLICIDAD').titulo_max===83;GH_FUNC_BACKUP_APPLY170=false;
    const recovered=noBackupOverwrite&&input('COMERCIAL','titulo_max').value==='83'&&input('INTERES_PUBLICO','titulo_max').value==='41'&&input('INSTITUCIONAL_GUIA_LOCAL','ediciones_dia_max').value==='0'&&input('COMERCIAL','ediciones_semana_max').value==='-1';
    input('INTERES_PUBLICO','titulo_max').value='46';
    const prev=ghAdminRequest_;ghAdminRequest_=async(path,body,method)=>{if(path!=='/catalogs/functional-settings'||method!=='POST')throw Error('Solicitud inesperada '+path);return window.saveStructure264(body)};
    await ghGuardarFunciones166();ghAdminRequest_=prev;
    return {structure,recovered,saved:GH_FUNC_GLOBAL166.revision===2,localReopened:input('INTERES_PUBLICO','titulo_max').value==='46'};
   },{sourceRule,policy:wk.functionalRulesView258({}).contratacion});
   for(const [key,value] of Object.entries(result))assert(value,'Estructura 264 '+key+' width '+width);
   assert(saved);assert.equal(saved.PUBLICIDAD.titulo_max,83);assert(!saved.PUBLICIDAD.tipos_publicidad.COMERCIAL.parametros);assert.equal(saved.PUBLICIDAD.tipos_publicidad.INTERES_PUBLICO.parametros.titulo_max,46);assert.equal(saved.PUBLICIDAD.tipos_publicidad.INSTITUCIONAL_GUIA_LOCAL.anunciante_id,'ANU-63f1cfcf-dfe8-4038-9747-5ca321069417');
   const reopen=await page.evaluate(reglas=>{GH_FUNC_GLOBAL166={...GH_FUNC_GLOBAL166,reglas};const host=document.getElementById('cfgFuncionalidades');ghRenderFuncionesUnificadas166(host,[]);const row=host.querySelector('[data-gh-general-ad262="INSTITUCIONAL_GUIA_LOCAL"]');return !row.querySelector('[data-gh-general-ad-enabled262],[data-gh-general-ad-level262]')&&row.querySelector('[data-gh-general-ad-param262="titulo_max"]').value==='83'&&host.querySelector('[data-gh-general-ad262="INTERES_PUBLICO"] [data-gh-general-ad-param262="titulo_max"]').value==='46'},saved);assert(reopen,'Reapertura desde configuración persistida');
   results.push({width,estructura264:'PASS',result,reopen});await page.close();continue;
  }
  if(process.argv.includes('--262')){
   const resultGH=await page.evaluate(()=>{
    GH_AD_TYPES_SUPPORTED261=true;GH_AD_OWNER261=false;GH_ADMIN_ACCESS={rol:'SUPERADMIN_PRINCIPAL'};ANUNCIANTE_CIUDADES=['D'];
    GH_CITIES.push({ciudad_id:'X',ciudad_visible:'Sin coordenadas',provincia_id:'BA',pais_id:'AR',pais_visible:'Argentina'});
    const type=(formatos,parametros)=>({habilitada:true,niveles_habilitados:[5,6],formatos,parametros});
    GH_FUNC_GLOBAL166={reglas:{PUBLICIDAD:{admite_excepciones:true,titulo_max:60,tipos_publicidad:{COMERCIAL:type(['IMAGEN'],{}),INTERES_PUBLICO:type(['SHORT','CARRUSEL'],{titulo_max:40,carrusel_imagenes_min:4,carrusel_imagenes_max:4}),INSTITUCIONAL_GUIA_LOCAL:type(['IMAGEN'],{})}}}};
    const host=document.getElementById('detalle');
    const scope={reglas_version:147,cobertura_tipo:'CIUDADES',ciudades_ids:['D'],ubicaciones_ids:['U'],vigente_desde:'2026-11-01',vigente_hasta:'2026-11-14',excepcion_motivo:'Prueba'};
    const campaign={...scope,habilitada:true,modalidad:'CAMPANIA',posiciones:0,activas_max:2,permite_imagen:false,permite_carrusel:true,permite_short:true};
    const cfg={...scope,modalidad:'TRIMESTRAL',formatos_publicidad:{publicidad_imagen:1,publicidad_carrusel:0,publicidad_short:0},tipo_historico:'COMERCIAL',tipos_publicidad:{COMERCIAL:{habilitada:true},INTERES_PUBLICO:campaign}};
    const mount=c=>{host.innerHTML=ghFunctionEditor_({nivel:5,funcionalidades:'PUBLICIDAD',funcionalidades_config:{PUBLICIDAD:c}},[],{});ghMountProvincePickers_();};
    mount(cfg);
    const box=host.querySelector('[data-gh-ad-type261="COMERCIAL"]'),pub=host.querySelector('[data-gh-ad-type261="INTERES_PUBLICO"]');
    const picker=box.querySelector('[data-gh-picker="ciudades_ids"]'),radius=picker.querySelector('[data-pub-radius262]');
    const country=[...picker.querySelectorAll('select')].find(el=>el.parentElement.textContent.includes('Elegir ciudades por país'));
    const select=radius.querySelector('[data-pub-radius-ref262]'),km=radius.querySelector('[data-pub-radius-km262]');
    const add=radius.querySelector('[data-pub-radius-action262="add"]'),remove=radius.querySelector('[data-pub-radius-action262="remove"]');
    const ids=()=>[...picker.querySelectorAll('[data-gh-ad-choice="ciudades_ids"]:checked')].map(x=>x.value).sort();
    country.value='AR';[...picker.querySelectorAll('button')].find(b=>b.textContent==='Agregar ciudades de este país').click();
    const combined=ids().join(',')==='C,D,X';
    select.value='D';km.value='100';remove.click();const subtract=ids().join(',')==='X';add.click();add.click();const dedup=ids().join(',')==='C,D,X';
    const x=picker.querySelector('[data-gh-ad-choice="ciudades_ids"][value="X"]');x.checked=false;ghContractChanged_(x);
    const condition=pub.querySelector('[data-gh-ad-cond262="titulo_max"]');
    const conditions=condition.value==='40'&&pub.querySelector('[data-gh-ad-cond262="carrusel_imagenes_min"]').value==='4';
    condition.value='45';pub.dataset.dirty261='1';GH_AD_EDITED147=true;
    const reserved=host.querySelector('[data-gh-ad-type261="INSTITUCIONAL_GUIA_LOCAL"] [data-gh-ad-enabled261]').disabled;
    const formats=box.querySelector('[data-gh-unidades256="publicidad_short"]').disabled&&pub.querySelector('[data-gh-ad-flag="permite_imagen"]').disabled;
    const saved=ghFunctionPayload_().PUBLICIDAD;const persisted=saved.ciudades_ids.sort().join(',')==='C,D'&&saved.tipos_publicidad.INTERES_PUBLICO.titulo_max===45&&saved.tipos_publicidad.INTERES_PUBLICO.ciudades_ids.join(',')==='D';
    mount(saved);const reopened=[...host.querySelectorAll('[data-gh-ad-type261="COMERCIAL"] [data-gh-ad-choice="ciudades_ids"]:checked')].map(x=>x.value).sort().join(',')==='C,D'&&host.querySelector('[data-gh-ad-type261="INTERES_PUBLICO"] [data-gh-ad-cond262="titulo_max"]').value==='45';
    return {combined,subtract,dedup,conditions,reserved,formats,persisted,reopened};
   });
   for(const [k,v]of Object.entries(resultGH))assert(v,'GH 262 '+k+' width '+width);
   await page.goto('http://127.0.0.1:8147/plataforma/login.html',{waitUntil:'domcontentloaded',timeout:20000});
   const resultAnu=await page.evaluate(()=>{
    sesion={id:'A',nivel:5};
    const panel=document.getElementById('publicidad-panel');panel.classList.remove('hidden-panel');panel.style.display='block';
    document.body.replaceChildren(panel);
    const grant={habilitada:true,reglas_version:147,activas_max:2,ciudades_sin_limite:true,ciudades_ids:['D','C'],ubicaciones_ids:['U'],nivel:5};
    publicidadState={config:{habilitada:true,tipos_publicidad:{COMERCIAL:{...grant,permite_imagen:true,formatos_publicidad:{publicidad_imagen:1}},INTERES_PUBLICO:{...grant,ciudades_ids:['D'],campania_institucional:true,permite_carrusel:true,permite_short:true}}},cupos_por_tipo:{COMERCIAL:{activas:0,activas_max:2,guardadas:0},INTERES_PUBLICO:{activas:0,activas_max:2,guardadas:0}},condiciones_por_tipo:{COMERCIAL:{titulo_max:60},INTERES_PUBLICO:{titulo_max:40,carrusel_imagenes_min:4,carrusel_imagenes_max:4}},ciudades:[{ciudad_id:'D',ciudad_visible:'Dolores',pais_id:'AR',pais_visible:'Argentina',provincia_id:'BA',provincia_visible:'Buenos Aires',latitud:-36.31,longitud:-57.68},{ciudad_id:'C',ciudad_visible:'Castelli',pais_id:'AR',pais_visible:'Argentina',provincia_id:'BA',provincia_visible:'Buenos Aires',latitud:-36,longitud:-57.8},{ciudad_id:'X',ciudad_visible:'Ajena',pais_id:'AR',provincia_id:'BA',latitud:-36.3,longitud:-57.7}],ubicaciones:[{ubicacion_id:'U',modulo:'GUIA'},{ubicacion_id:'E',modulo:'EVENTOS'}],publicidades:[],loaded:true};
    pubUiReset_();initPublicidadUI_();
    const type=document.getElementById('pub-tipo261'),format=document.getElementById('pub-formato'),title=document.getElementById('pub-titulo');
    const change=(el,value)=>{el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));};
    const ids=()=>buildPublicidadPayloadFromForm_().ciudades.sort().join(',');
    const none=!document.querySelector('#pub-ciudades input[value="D"]')&&document.getElementById('pub-guardar').disabled;
    change(type,'COMERCIAL');
    const commercial=format.value==='IMAGEN'&&format.disabled&&title.maxLength===60&&!document.querySelector('#pub-ciudades input[value="X"]')&&!document.querySelector('#pub-ubicaciones input[value="E"]');
    document.querySelector('#pub-ciudades input[value="D"]').click();
    const radius=document.querySelector('#pub-provincias [data-pub-radius262]');
    radius.querySelector('[data-pub-radius-ref262]').value='D';radius.querySelector('[data-pub-radius-km262]').value='100';radius.querySelector('[data-pub-radius-action262="add"]').click();
    const combined=ids()==='C,D';
    document.querySelector('#pub-ubicaciones [data-pub-group-all]').click();document.querySelector('.pub-media-url').value='https://example.invalid/a.jpg';
    change(type,'INTERES_PUBLICO');change(format,'CARRUSEL');
    const campaign=ids()==='D'&&title.maxLength===40&&document.querySelectorAll('#pub-media-list .pub-media-row').length===4&&!Array.from(format.options).some(o=>o.value==='IMAGEN');
    change(type,'COMERCIAL');const restored=ids()==='C,D'&&document.querySelector('.pub-media-url').value==='https://example.invalid/a.jpg'&&buildPublicidadPayloadFromForm_().ubicaciones.join(',')==='U';
    pubUiEditar_({publicidad_id:'FUEGO-TEST',tipo_publicidad:'COMERCIAL',titulo:'Fuego Libre',formato:'IMAGEN',media:[{url:'https://example.invalid/legacy.jpg'}],segmentacion:[{ciudad_id:'D',ubicacion_id:'U',categoria_key:'U:ORIGINAL'}]});
    const p=buildPublicidadPayloadFromForm_(),identity=!type.disabled&&p.publicidad_id==='FUEGO-TEST'&&p.tipo_publicidad==='COMERCIAL'&&p.media[0].url==='https://example.invalid/legacy.jpg'&&p.ciudades.join(',')==='D'&&p.ubicaciones.join(',')==='U';
    const source={publicidad_id:'MATRIX',tipo_publicidad:'COMERCIAL',titulo:'Matriz',formato:'IMAGEN',media:p.media,segmentacion:[
     {ciudad_id:'D',ubicacion_id:'U',categoria_key:'U:ORIGINAL',activo:false},
     {ciudad_id:'C',ubicacion_id:'E',categoria_id:'OTRA',activo:true}
    ]};
    pubUiEditar_(source);
    const edit=buildPublicidadPayloadFromForm_();
    const preserved=edit.ciudades.join()==='D,C'&&edit.ubicaciones.join()==='U,E'&&!edit.matriz_copia;
    pubUiEditar_(source,true);
    const copy=buildPublicidadPayloadFromForm_();
    const exact=!copy.publicidad_id&&copy.matriz_copia.length===2&&copy.matriz_copia[0].categoria_id==='ORIGINAL'&&copy.matriz_copia[0].activo===false&&copy.matriz_copia[1].ubicacion_id==='E';
    document.querySelector('#pub-ciudades input[value="C"]').click();
    const changed=buildPublicidadPayloadFromForm_();
    const explicit=changed.ciudades.join()==='D'&&changed.ubicaciones.join()==='U,E'&&!changed.matriz_copia;
    return {none,commercial,combined,campaign,restored,identity,preserved,exact,explicit};
   });
   for(const [k,v]of Object.entries(resultAnu))assert(v,'Anunciante 262 '+k+' width '+width);
   results.push({width,GH262:'PASS',Anunciante262:'PASS',resultGH,resultAnu});await page.close();continue;
  }
  if(process.argv.includes('--gh150')){
   const policyWorker=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('worker/worker.txt','utf8')+'\nexport {functionalRulesView258};').toString('base64'));
   const policy=policyWorker.functionalRulesView258({}).contratacion;
   const result=await page.evaluate(async ({seed,policy})=>{
    GH_ADMIN_ACCESS={rol:'SUPERADMIN_PRINCIPAL'};
    GH_AD_TYPES_SUPPORTED261=false;GH_AD_OWNER261=false;
    ANUNCIANTE_CIUDADES=['D'];
    const host=document.getElementById('detalle'),out=[];
    for(const nivel of [1,2]){
     host.innerHTML=ghFunctionEditor_({nivel,funcionalidades:'',funcionalidades_config:{}},[],{});
     ghMountProvincePickers_();
     const card=host.querySelector('[data-anu-fun="PUBLICIDAD"]').closest('.function-card');
     const enabled=card.querySelector('[data-anu-fun="PUBLICIDAD"]');
     const before=!enabled.checked&&!ghFunctionPayload_(false).PUBLICIDAD;
     const campaign=card.querySelector('[data-gh-ad-type261="INTERES_PUBLICO"]'),commercial=card.querySelector('[data-gh-ad-type261="COMERCIAL"]'),institutional=card.querySelector('[data-gh-ad-type261="INSTITUCIONAL_GUIA_LOCAL"]');
     const formats=[...campaign.querySelectorAll('[data-gh-ad-flag]')].map(x=>x.dataset.ghAdFlag).sort();
     const commercialFormats=[...commercial.querySelectorAll('[data-gh-unidades256]')].map(x=>x.dataset.ghUnidades256).sort();
     const labels=campaign.textContent.includes('Imagen individual independiente')&&campaign.textContent.includes('Carrusel propio de 3 a 5 imágenes')&&commercial.textContent.includes('Carrusel compartido')&&!commercial.textContent.includes('Imagen individual independiente');
     const reserved=institutional.querySelector('[data-gh-ad-enabled261]').disabled&&!institutional.querySelector('[data-gh-ad-flag]');
     enabled.checked=true;campaign.querySelector('[data-gh-ad-enabled261]').checked=true;GH_AD_EDITED147=true;
     let blocked=false;try{ghFunctionPayload_()}catch(e){blocked=card.querySelector('[data-gh-function-error]').textContent.includes('debe instalarse el Worker')}
     out.push({nivel,before,formats,commercialFormats,labels,reserved,blocked,positions:campaign.querySelectorAll('[data-gh-field="posiciones"],[data-gh-unidades256]').length});
    }
    GH_AD_TYPES_SUPPORTED261=true;GH_AD_OWNER261=true;
    host.innerHTML=ghFunctionEditor_({nivel:6,funcionalidades:'PUBLICIDAD',funcionalidades_config:{}},[],{});
    ghMountProvincePickers_();
    const ownerInstitutional=host.querySelector('[data-gh-ad-type261="INSTITUCIONAL_GUIA_LOCAL"]');
    const ownerFormats=[...ownerInstitutional.querySelectorAll('[data-gh-ad-flag]')].map(x=>x.dataset.ghAdFlag).sort();
    const ownerInstitutionalAllowed=!ownerInstitutional.querySelector('[data-gh-ad-enabled261]').disabled&&ownerInstitutional.textContent.includes('Imagen individual independiente')&&ownerInstitutional.textContent.includes('Carrusel propio de 3 a 5 imágenes')&&!ownerInstitutional.querySelector('[data-gh-field="posiciones"],[data-gh-unidades256]');
    const catalogHost=document.getElementById('cfgFuncionalidades'),adPanel=document.getElementById('ghPublicidadAdicionalesCfg176');
    GH_FUNC_GLOBAL166={contratacion:policy,reglas:{PUBLICIDAD:{activo:true,activas_max:5,guardadas_max:9}}};
    ghRenderFuncionesUnificadas166(catalogHost,[]);
    ghRenderFuncionesUnificadas166(catalogHost,[]);
    const pub=catalogHost.querySelector('[data-func-item="PUBLICIDAD"]');
    const publicidadMontada=!!pub?.open&&pub.contains(adPanel)&&!adPanel.hidden&&document.querySelectorAll('#ghPublicidadAdicionalesCfg176').length===1;
    const guardadoEnSegmento=pub.contains(document.getElementById('ghGuardarPublicidad162'))&&document.getElementById('ghVentasValores').contains(document.getElementById('ghGuardarTodosPrecios162'));
    // Contrato 257: sin valores inventados; guardado por la ruta existente y recarga de edición confirmada.
    const coefRequests=[];const beforeCoef={revision:4,topes:{individual:null,cantidad:null,importe:null,total:null},progresivo:null,configured:false,tabla_cantidad:[]};
    let coefConfirmed=structuredClone(beforeCoef);
    GH_COEF_PACK173=null;GH_FIXED_PACKET169=null;
    const prevRequest=ghAdminRequest_,prevRecalc=ghCotizarRecalcular171,prevConfirm=window.confirm;
    ghCotizarRecalcular171=()=>{};window.confirm=()=>true;
    ghAdminRequest_=async(path,payload,method)=>{
     if(path!=='/sales/coefficients')throw Error('Solicitud ajena al control de topes');
     if(method==='POST'){coefRequests.push(structuredClone(payload));return {revision:5,updated:true};}
     return structuredClone(coefConfirmed);
    };
    await ghCoefCargar173(true);
    const capFields=['individual','cantidad','importe','total'].map(k=>document.getElementById(GH_TOPE_FIELDS257[k]));
    const capsBlank=capFields.every(el=>el.value===''&&el.required&&el.min==='0'&&el.max==='100')&&!document.getElementById('proTope255');
    await ghCoefGuardar173();const emptyBlocked=coefRequests.length===0;
    capFields.forEach((el,i)=>el.value=[10,20,25,30][i]);
    const quantityBlocked=!document.querySelector('#ghCoefMatriz173 input')&&!!pub.querySelector('[data-func-contractable]')&&!catalogHost.querySelector('[data-func-item="EVENTOS_FREE"] [data-func-contractable]').checked;
    document.getElementById('proActivo255').checked=true;
    ghTramo255({desde:0,tasa:26});await ghCoefGuardar173();const amountBlocked=coefRequests.length===0;
    document.querySelector('#tramos255 input[step="any"]').value='25';await ghCoefGuardar173();
    const expectedCaps={individual:10,cantidad:20,importe:25,total:30},saved=coefRequests[0];
    const capSaved=coefRequests.length===1&&saved.revision===4&&JSON.stringify(saved.topes)===JSON.stringify(expectedCaps)&&!('cantidad' in saved)&&saved.progresivo.tramos[0].tasa===25&&!('tope' in saved.progresivo);
    coefConfirmed={...saved,revision:5,configured:true,tabla_cantidad:[{nivel:6,disponibles:3,tasas:[0,10,20]}]};await ghCoefCargar173(true);
    const capReloaded=capFields.map(el=>el.value).join(',')==='10,20,25,30'&&document.querySelector('#ghCoefMatriz173 table').textContent.includes('3 → 20 %');await ghCoefGuardar173();
    const unchangedBlocked=coefRequests.length===1;
    document.getElementById('proActivo255').checked=false;await ghCoefGuardar173();
    const disabledStillCapped=coefRequests.length===2&&coefRequests[1].progresivo===null&&coefRequests[1].topes.total===30;
    ghAdminRequest_=prevRequest;ghCotizarRecalcular171=prevRecalc;window.confirm=prevConfirm;
    const caps257=capsBlank&&emptyBlocked&&quantityBlocked&&amountBlocked&&capSaved&&capReloaded&&unchangedBlocked&&disabledStillCapped;
    const historical={nombre:'Histórico',asociacion_tipo:'nivel',asociacion_id:'5',importe:100};
    GH_PUBLICIDAD_EDICION265={revision:1,precios:{texto_comercial:seed,niveles:{},funcionalidades:{},adicionales:{HIST:historical}}};
    document.body.innerHTML='<div id="ghPreciosPublicidad255"></div><div id="ghConfigAdicionales176"></div><div id="ghPreciosFuncionalidadesCampos"></div>';
    ghRenderPublicidadEdicion265();
    const confirmed=JSON.stringify(ghAdLeer176())===JSON.stringify({HIST:historical});
    // Rectificar el registro original mediante el editor, sin alta ni cambio monetario.
    const id='AD_E30E625EEAAF4AD2B911',original={nombre:'Rotación automática',descripcion:'Anterior',asociacion_tipo:'funcionalidad',asociacion_id:'publicidad',modalidad_cobro:'unidad',niveles_habilitados:[6],importe:75,descuento_porcentaje:10,descuento_texto:'Prueba',activo:true};
    GH_PUBLICIDAD_EDICION265.precios.adicionales[id]=original;
    ghAdRender176();
    const rotation=document.querySelector('[data-adicional-id176="'+id+'"]'),mode=rotation.querySelector('[data-ad-campo176="modalidad_cobro"]');
    const wasUnit=mode.value==='unidad';
    mode.value='contratacion';ghAdModo183(mode);
    const edited=ghAdLeer176(),changed=edited[id];
    const rotationSaved=wasUnit&&Object.keys(edited).length===2&&changed.modalidad_cobro==='contratacion'&&changed.importe===75&&changed.descuento_porcentaje===10&&changed.descuento_texto==='Prueba'&&changed.niveles_habilitados.join(',')==='6';
    const geo='AD_C9C054A269FB43F1857F';GH_PUBLICIDAD_EDICION265.precios.adicionales[geo]={...original,nombre:'Cobertura geográfica',importe:50};ghAdRender176();
    const geoMode=document.querySelector('[data-adicional-id176="'+geo+'"] [data-ad-campo176="modalidad_cobro"]');geoMode.value='ciudad_destino';ghAdModo183(geoMode);
    const geoEdited=ghAdLeer176()[geo];const geographicSaved=geoEdited.modalidad_cobro==='ciudad_destino'&&geoEdited.importe===50&&geoEdited.descuento_porcentaje===10&&geoEdited.niveles_habilitados.join(',')==='6';delete GH_PUBLICIDAD_EDICION265.precios.adicionales[geo];
    delete GH_PUBLICIDAD_EDICION265.precios.adicionales[id];ghAdRender176();
    ghAdicionalCrear176();document.querySelector('[data-adicional-id176] button').click();
    const cancelled=JSON.stringify(ghAdLeer176())===JSON.stringify({HIST:historical});
    const editor=document.getElementById('ghTextoComercialDocumento265'),count=ghTextoComercialLeer150().length;
    const originalText=editor.value;editor.value+='\n\n# Anexo de prueba\n\nContenido de prueba';
    const added=ghTextoComercialLeer150().length===count+1&&document.querySelectorAll('#ghTextoComercialDocumento265').length===1;
    ghTextoComercialRestaurar150();
    const restored=editor.value===originalText&&JSON.stringify(ghTextoComercialLeer150())===JSON.stringify(seed);
    GH_ADMIN_ACCESS={rol:'ADMIN_LOCAL',permisos:{acciones:['Comercial.consultar']}};
    ghRenderPublicidadEdicion265();ghAdicionalCrear176();
    const readOnly=!document.querySelector('[data-adicional-id176]')&&document.getElementById('ghTextoComercialDocumento265').readOnly&&ghTextoComercialLeer150().length===count;
    return {out,ownerFormats,ownerInstitutionalAllowed,confirmed,rotationSaved,geographicSaved,cancelled,count,added,restored,readOnly,publicidadMontada,guardadoEnSegmento,caps257,overflow:document.documentElement.scrollWidth>innerWidth+2};
   },{seed:JSON.parse(fs.readFileSync('worker/worker.txt','utf8').match(/const commercialSeed254=(.*);/)[1]),policy});
   for(const row of result.out){assert(row.before);assert.deepEqual(row.formats,['permite_carrusel','permite_imagen','permite_short']);assert.deepEqual(row.commercialFormats,['publicidad_carrusel','publicidad_imagen','publicidad_short']);assert(row.labels);assert(row.reserved);assert(row.blocked);assert.equal(row.positions,0);}
   assert.deepEqual(result.ownerFormats,['permite_carrusel','permite_imagen','permite_short']);assert(result.ownerInstitutionalAllowed,'titular institucional width '+width);
   for(const key of ['confirmed','rotationSaved','geographicSaved','cancelled','added','restored','readOnly','publicidadMontada','guardadoEnSegmento','caps257'])assert(result[key],key+' width '+width);
   assert.equal(result.count,9);assert(!result.overflow,'GH horizontal overflow '+width);
   // Evidencia del candidato real con configuración aislada de prueba; ninguna escritura productiva.
   await page.goto('http://127.0.0.1:8147/plataforma/administracion.html',{waitUntil:'domcontentloaded',timeout:20000});
   const savedRules=await page.evaluate(async policy=>{
    GH_ADMIN_ACCESS={rol:'SUPERADMIN_PRINCIPAL'};GH_FUNC_SAVE_READY170=true;
    GH_FUNC_GLOBAL166={revision:8,contratacion:policy,reglas:{EVENTOS:{nombre:'Eventos VIP',activo:true,contratable:true,niveles_habilitados:[5,6]},EMPLEO:{nombre:'Empleo',activo:true,contratable:false,niveles_habilitados:[5,6]}}};
    GH_CATALOG_CACHE.funcionalidades=['DESCUBRIR_CIUDAD','FARMACIAS','NUEVA'].map(id=>({funcionalidad_id:id,nombre:id,activo:true}));
    const host=document.getElementById('cfgFuncionalidades');
    ghRenderFuncionesUnificadas166(host,GH_CATALOG_CACHE.funcionalidades);
    const blocked=['DESCUBRIR_CIUDAD','FARMACIAS','EFEMERIDES','EMPLEO','EVENTOS_FREE'].every(id=>{const cb=host.querySelector('[data-func-item="'+id+'"] [data-func-contractable]');return cb?.disabled&&!cb.checked;});
    const future=host.querySelector('[data-func-item="NUEVA"] [data-func-contractable]');
    const futureEnabled=!future.disabled&&!future.checked;future.checked=true;
    const input={files:[{text:async()=>JSON.stringify([{id:'EVENTOS',activo:false,contratable:true,parametros:{}},{id:'DESCUBRIR_CIUDAD',contratable:true,parametros:{}}])}],value:'x'};
    await ghRestaurarFunciones170(input);
    const event=host.querySelector('[data-func-item="EVENTOS"]');
    const independent=!event.querySelector('[data-func-active]').checked&&event.querySelector('[data-func-contractable]').checked;
    let saved;ghAdminRequest_=async(path,payload,method)=>{if(path!=='/catalogs/functional-settings'||method!=='POST')throw Error('Ruta inesperada');saved=structuredClone(payload);return {success:true,updated:true,revision:9};};
    await ghGuardarFunciones166();
    const valid=blocked&&futureEnabled&&saved?.reglas.NUEVA.contratable===true&&saved?.reglas.DESCUBRIR_CIUDAD.contratable===false&&saved?.reglas.FARMACIAS.contratable===false&&GH_FUNC_GLOBAL166.contratacion===policy&&independent&&saved?.reglas.EVENTOS.contratable===true&&saved?.reglas.EVENTOS.activo===false&&saved?.reglas.EMPLEO.contratable===false&&saved?.reglas.EVENTOS.niveles_habilitados.join(',')==='5,6';
    const eventAfter=host.querySelector('[data-func-item="EVENTOS"]'),job=host.querySelector('[data-func-item="EMPLEO"]');
    const panel=document.createElement('section');panel.className='card';panel.innerHTML='<h2>Configuración de funcionalidades</h2>';panel.append(eventAfter,job);eventAfter.open=true;job.open=true;
    // Mantener el panel de descuentos en el DOM para su captura posterior.
    const discounts=document.getElementById('ghCoefPanel173');document.body.replaceChildren(panel,discounts);discounts.hidden=true;
    return valid;
   },policy);
   assert(savedRules,'Contratable independiente y guardado '+width);
   fs.mkdirSync('test-results',{recursive:true});
   await page.screenshot({path:'test-results/descuentos-funcionalidades-'+width+'.png',fullPage:true});
   await page.evaluate(async()=>{
    const panel=document.getElementById('ghCoefPanel173');
    document.body.replaceChildren(panel);panel.hidden=false;panel.open=true;
    GH_COEF_PACK173=null;GH_FIXED_PACKET169=null;
    ghAdminRequest_=async()=>({success:true,revision:10,configured:true,topes:{individual:10,cantidad:15,importe:20,total:30},progresivo:{tramos:[{desde:1000,tasa:5}]},tabla_cantidad:Array.from({length:6},(_,i)=>({nivel:i+1,disponibles:i<4?0:i===4?2:4,tasas:i<4?[]:i===4?[0,15]:[0,5,10,15]}))});
    await ghCoefCargar173(true);
   });
   assert.equal(await page.locator('#ghCoefMatriz173 tbody tr').count(),6);
   assert((await page.locator('#ghCoefMatriz173').textContent()).includes('4 → 15 %'));
   await page.screenshot({path:'test-results/descuentos-topes-'+width+'.png',fullPage:true});
   results.push({width,GH150:'PASS',contratableGuardado:savedRules,...result});await page.close();continue;
  }
  await page.evaluate(()=>{const card=document.querySelector('[data-anu-fun="PUBLICIDAD"]').closest('.function-card');document.body.replaceChildren(card);});
  const gh=await page.evaluate(()=>{const cfg=ghFunctionPayload_().PUBLICIDAD;GLD_AD_RULES147.validate(cfg);return cfg;});
  assert.equal(gh.posiciones,3);assert.equal(gh.activas_max,5);assert.deepEqual(gh.ubicaciones_ids.sort(),['E','U']);assert.equal(await page.locator('[data-gh-ad-choice="ubicaciones_ids"][value="P"]').count(),0);
  const territory=page.locator('[data-gh-ad-type261="COMERCIAL"] [data-gh-picker="ciudades_ids"]');
  await territory.evaluate(el=>{el.closest('details').open=true;el.parentElement.open=true;el.querySelector('[data-pub-radius262]').open=true;});
  await territory.locator('[data-pub-radius-ref262]').selectOption('D');await territory.locator('[data-pub-radius-km262]').selectOption('100');
  await territory.locator('[data-pub-radius-action262="add"]').click();
  assert.deepEqual(await territory.locator('[data-gh-ad-choice="ciudades_ids"]:checked').evaluateAll(els=>els.map(e=>e.value).sort()),['C','D']);
  await territory.locator('[data-pub-radius-action262="remove"]').click();
  await territory.locator('[data-gh-ad-choice="ciudades_ids"][value="D"]').check();
  await page.locator('[data-gh-unidades256="publicidad_imagen"]').fill('6');
  await page.evaluate(()=>{GH_AD_TYPES_SUPPORTED261=true;ghContractChanged_(document.querySelector('[data-gh-ad-type261="COMERCIAL"] [data-gh-ad-any="ciudades_ids"]'));});
  assert.deepEqual(await page.evaluate(()=>{const c=ghFunctionPayload_().PUBLICIDAD;GLD_AD_RULES147.validate(c);return c.formatos_publicidad}),{publicidad_imagen:6,publicidad_carrusel:0,publicidad_short:0});
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);assert(!overflow,'GH horizontal overflow '+width);
  await page.screenshot({path:'/tmp/publicidad147-gh-'+width+'.png',fullPage:true});
  const defaults=await page.evaluate(()=>{
   ANUNCIANTE_CIUDADES=['D'];
   document.body.innerHTML=ghFunctionEditor_({nivel:5,funcionalidades:'',funcionalidades_config:{}},[],{});
   ghMountProvincePickers_();
   const commercial=document.querySelector('[data-gh-ad-type261="COMERCIAL"]');
   const result={allCities:commercial.querySelector('[data-gh-ad-any="ciudades_ids"]').checked,cities:[...commercial.querySelectorAll('[data-gh-ad-choice="ciudades_ids"]:checked')].map(x=>x.value),locations:[...commercial.querySelectorAll('[data-gh-ad-choice="ubicaciones_ids"]:checked')].map(x=>x.value),legacyUntouched:!ghFunctionPayload_().PUBLICIDAD};
   document.querySelector('[data-anu-fun="PUBLICIDAD"]').checked=true;
   commercial.querySelector('[data-gh-ad-enabled261]').checked=true;
   commercial.querySelector('[data-gh-unidades256="publicidad_imagen"]').value='1';
   document.querySelector('[data-gh-ad-date="vigente_desde"]').value="2026-11-01";document.querySelector('[data-gh-ad-date="vigente_hasta"]').value="2026-11-14";
   ghContractChanged_(document.querySelector('[data-gh-ad-any="ciudades_ids"]'));
   result.version=ghFunctionPayload_().PUBLICIDAD.reglas_version;
   return result;
  });assert.equal(defaults.allCities,false);assert.deepEqual(defaults.cities,['D']);assert.deepEqual(defaults.locations,['U']);assert.equal(defaults.legacyUntouched,true);assert.equal(defaults.version,147);
  await page.goto('http://127.0.0.1:8147/plataforma/login.html',{waitUntil:'domcontentloaded',timeout:20000});
  await page.evaluate(()=>{
   sesion={id:'A',nivel:5};
   document.querySelectorAll('.panel').forEach(x=>x.style.display='none');document.getElementById('panel-dashboard').style.display='block';document.querySelectorAll('.hidden-panel').forEach(x=>x.style.display='none');const panel=document.getElementById('publicidad-panel');panel.classList.remove('hidden-panel');panel.style.display='block';
   publicidadState={config:{habilitada:true,reglas_version:147,posiciones:3,activas_max:5,ciudades_sin_limite:true,ubicaciones_ids:['U','E'],permite_imagen:true,permite_carrusel:true,permite_short:true,modalidad:'DIARIA',vigente_desde:'2026-11-01',vigente_hasta:'2026-11-14'},cupo:{activas:0,activas_max:5,guardadas:0},ciudades:[{ciudad_id:'D',ciudad_visible:'Dolores',pais_id:'AR',pais_visible:'Argentina',provincia_id:'BA',provincia_visible:'Buenos Aires',latitud:-36.31,longitud:-57.68},{ciudad_id:'C',ciudad_visible:'Castelli',pais_id:'AR',pais_visible:'Argentina',provincia_id:'BA',provincia_visible:'Buenos Aires',latitud:-36,longitud:-57.8}],ubicaciones:[{ubicacion_id:'U',modulo:'GUIA'},{ubicacion_id:'E',modulo:'EVENTOS'},{ubicacion_id:'P',modulo:'PROMOCIONES'}],categorias:[],publicidades:[],loaded:true};
   document.body.replaceChildren(panel);
   pubUiFormatos_();pubUiReset_();initPublicidadUI_();
  });
  assert.equal(await page.locator('#pub-ubicaciones input[value="P"]').count(),0);
  assert.equal(await page.locator('#pub-categorias-legacy').count(),0);
  await page.locator('#pub-formato').selectOption('IMAGEN');await page.locator('#pub-titulo').fill('Zungas');
  await page.evaluate(()=>document.querySelectorAll('#pub-alcance-tecnico details').forEach(x=>x.open=true));
  await page.evaluate(()=>{document.querySelectorAll('#pub-ciudades details').forEach(x=>x.open=true);document.querySelectorAll('#pub-provincias details').forEach(x=>x.open=true);});
  await page.locator('#pub-ciudades input[value="D"]').check();await page.locator('#pub-ubicaciones label').filter({hasText:'Guía'}).locator('[data-pub-group-all]').check();
  await page.locator('#pub-provincias [data-pub-radius-ref262]').selectOption('D');
  await page.locator('#pub-provincias [data-pub-radius-km262]').selectOption('100');
  await page.locator('#pub-provincias [data-pub-radius-action262="add"]').click();
  assert.deepEqual(await page.evaluate(()=>buildPublicidadPayloadFromForm_().ciudades.sort()),['C','D']);
  await page.locator('#pub-provincias [data-pub-radius-action262="remove"]').click();
  await page.evaluate(()=>document.querySelectorAll('#pub-ciudades details').forEach(x=>x.open=true));
  await page.locator('#pub-ciudades input[value="D"]').check();
  const before=await page.evaluate(()=>buildPublicidadPayloadFromForm_());assert.deepEqual(before.ubicaciones,['U']);assert.deepEqual(before.ciudades,['D']);
  await page.evaluate(()=>{const form=document.createElement('form');form.id='form-datos-comercio';form.hidden=true;document.body.append(form);const tags=document.createElement('textarea');tags.name='tags';tags.value='zunga, verano';form.append(tags);});
  const tagDetails=page.locator('details').filter({has:page.locator('#pub-tags')});await tagDetails.evaluate(x=>x.open=true);await page.locator('#pub-tags-perfil').click();assert.equal(await page.locator('#pub-tags').inputValue(),'zunga, verano');
  await page.evaluate(()=>{window.__lastEvents=[{evento_id:'EV1',nombre_evento:'Fiesta de prueba'}];});
  await page.evaluate(()=>document.getElementById('pub-cta-tipo').closest('details').open=true);
  await page.locator('#pub-cta-tipo').selectOption('EVENTO');await page.locator('#pub-contenido').selectOption('EV1');
  const linked=await page.evaluate(()=>buildPublicidadPayloadFromForm_());assert.equal(linked.contenido_id,'EV1');assert.equal(linked.cta_tipo,'EVENTO');
  await page.evaluate(async()=>{const tab=document.createElement('button');tab.id='tab-publicidad';document.body.append(tab);window.loadDashboardModule147=async()=>true;await pubDesdeContenido147('EVENTO','EV1');});
  assert.equal(await page.locator('#pub-contenido').inputValue(),'EV1');assert.equal(await page.locator('#pub-titulo').inputValue(),'Fiesta de prueba');
  const noop=await page.evaluate(async()=>{
   let sent=0;postJson=async()=>{sent++;throw Error('No debe enviarse');};
   const row={publicidad_id:'P147',nombre_interno:'',titulo:'Zungas',formato:'IMAGEN',tags:['zunga'],media:[{url:'https://example.invalid/ad.jpg'}],segmentacion:[{ciudad_id:'D',ubicacion_id:'U',categoria_key:'U:GENERAL'}],estado:'ACTIVA'};
   pubUiEditar_(row);document.getElementById('pub-guardar').click();await new Promise(r=>setTimeout(r,10));
   const message=document.getElementById('publicidad-msg').textContent;
   const original=buildPublicidadPayloadFromForm_();
   pubUiDuplicar_(row);
   return {sent,message,original,copy:buildPublicidadPayloadFromForm_(),id:row.publicidad_id};
  });
  assert.equal(noop.id,'P147');
  const {matriz_copia,...copy}=noop.copy;
  assert.equal(matriz_copia.length,1);
  assert.deepEqual(copy,{...noop.original,publicidad_id:''});
  assert.equal(noop.sent,0);assert(noop.message.includes('No hay cambios'));
  const legacy=await page.evaluate(()=>{
   publicidadState.config.reglas_version=101;
   publicidadState.ciudades[0].provincia_id='BA';publicidadState.ciudades[0].provincia_visible='Buenos Aires';
   pubUiEditar_({publicidad_id:'FUEGO-TEST',titulo:'Fuego Libre',formato:'IMAGEN',media:[{url:'https://example.invalid/legacy.jpg'}],segmentacion:[{ciudad_id:'D',ubicacion_id:'U',categoria_key:'U:ORIGINAL'}]});
   const search=document.querySelector('#pub-provincias input[type="search"]');
   for(const value of ['Buenos Aires','Argentina','Dolores','']){
    search.value=value;search.oninput();
    if(!document.querySelector('#pub-ciudades input[value="D"]:checked'))throw Error('Cobertura perdida al cambiar de filtro');
   }
   const ref=document.querySelector('#pub-provincias [data-pub-radius-ref262]'),range=document.querySelector('#pub-provincias [data-pub-radius-km262]');
   ref.value='D';for(const km of ['100','200','300','500']){range.value=km;if(!document.getElementById('pub-ciudades').selectedCities.has('D'))throw Error('Cobertura perdida al cambiar radio sin confirmar');}
   return buildPublicidadPayloadFromForm_();
  });
  assert.equal(legacy.publicidad_id,'FUEGO-TEST');assert.equal(legacy.media[0].url,'https://example.invalid/legacy.jpg');
  assert.deepEqual(legacy.ciudades,['D']);assert.deepEqual(legacy.ubicaciones,['U']);assert(!('categorias' in legacy));
  await page.screenshot({path:'/tmp/publicidad147-login-'+width+'.png',fullPage:true});
  const over=await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(x=>x.getBoundingClientRect().right>innerWidth+2).map(x=>({id:x.id,tag:x.tagName,cls:x.className,right:x.getBoundingClientRect().right})).slice(0,8));if(over.length)console.log('OVER',over);assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),'Login horizontal overflow '+width);
  results.push({width,GH:'PASS',login:'PASS',tags:'PASS',linked:'PASS',overflow:false});
 }
 await browser.close();server.close();if(!process.argv.includes('--gh150')&&!process.argv.includes('--262')&&!process.argv.includes('--estructura264')&&!process.argv.includes('--contrato265'))fs.writeFileSync('docs/evidencias/publicidad149-browser.json',JSON.stringify({environment:'LOCAL_BROWSER_FIXTURES',results},null,2));console.log(results);
})().catch(e=>{console.error(e);process.exit(1)});
