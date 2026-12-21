const assert=require('node:assert/strict');
const {readFileSync,mkdirSync}=require('node:fs');
const {chromium}=require('playwright');
const read=p=>readFileSync(p,'utf8');
const gh=read('plataforma/administracion.html'),anu=read('plataforma/login.html');
const calendar=read('plataforma/efemerides-calendario.js'),labels=read('plataforma/ciudad-etiqueta.js');
function slice(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j);}
const styles=s=>[...s.matchAll(/<style\b[^>]*>[\s\S]*?<\/style>/gi)].map(x=>x[0]).join('\n');
const territory={paises:[{pais_id:'AR',nombre:'Argentina'},{pais_id:'CL1',nombre:'Chile'},{pais_id:'CL2',nombre:'Chile'}],provincias:[{provincia_id:'BA',nombre:'Buenos Aires',pais_id:'AR'}],ciudades:[{ciudad_id:'DOL',nombre:'Dolores',provincia_id:'BA',pais_id:'AR'},{ciudad_id:'CAS',nombre:'Castelli',provincia_id:'BA',pais_id:'AR'}]};
const rows=[
 {efemeride_id:'internal-1',tipo:'LOCAL',ciudad_id:'DOL',nombre:'Fecha local',tipo_fecha:'FIJA',mes:12,dia:21,activo:true},
 {efemeride_id:'internal-2',tipo:'GENERAL',nombre:'Fecha móvil',tipo_fecha:'MÓVIL',mes:12,semana_mes:'ÚLTIMA',dia_semana:'LUNES',activo:false},
 {efemeride_id:'internal-3',tipo:'PROVINCIAL',provincia_id:'BA',nombre:'Fecha provincial',tipo_fecha:'FIJA',fecha:'20/12',activo:true},
 {efemeride_id:'internal-4',tipo:'NACIONAL',pais_id:'AR',nombre:'Fecha nacional',tipo_fecha:'FIJA',mes:1,dia:2,activo:true}
];
const escape="const htmlEscape=v=>String(v??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c])); const esc=htmlEscape;";
async function mount(page,markup,source,dark){
 await page.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">'+styles(source)+(dark?'<style>:root{--gld-theme-surface:#20262d;--gld-theme-bg:#303943;--gld-theme-text:#f1f5f9;--gld-theme-border:#56616e;--gld-theme-link:#87bfff}</style>':'')+markup);
 await page.addScriptTag({content:calendar});await page.addScriptTag({content:labels});
 await page.evaluate(t=>{GLD_CIUDAD_ETIQUETA.set(t);Date.now=()=>Date.parse('2026-12-15T15:00:00Z');},territory);
}
async function ghCheck(page,tag,dark){
 await mount(page,'<div class="wrap"><main id="gh-fixture" class="card"><input type="checkbox" checked data-anu-fun="EFEMERIDES"><div id="fields"></div></main></div>',gh,dark);
 await page.addScriptTag({content:escape+'\nconst GH_COUNTRIES='+JSON.stringify(territory.paises)+',GH_PROVINCES='+JSON.stringify(territory.provincias)+',GH_CITIES='+JSON.stringify(territory.ciudades)+';\n'+slice(gh,'function ghTerrIdOf(','function ghTerrSelected(')+'\nfunction ghCiudadEtiqueta(row){return GLD_CIUDAD_ETIQUETA.label(row,{paises:GH_COUNTRIES,provincias:GH_PROVINCES,ciudades:GH_CITIES});}\n'+slice(gh,'const GH_EFEM_AMBITOS=','function ghEfemAlias(')+'\n'+slice(gh,'function ghEfemFields(','function ghFunctionEnabled_(')});
 await page.evaluate(()=>{document.getElementById('fields').innerHTML=ghEfemFields({ambitos:['GENERAL','PROVINCIAL'],todas_provincias:true});});
 const fields=page.locator('.gh-efem-scope');assert.equal(await fields.count(),4);
 const positions=await fields.evaluateAll(fs=>fs.map(f=>({x:f.getBoundingClientRect().left,y:f.getBoundingClientRect().top,bottom:f.getBoundingClientRect().bottom})));
 for(let i=1;i<positions.length;i++){assert.ok(positions[i].y>=positions[i-1].bottom);assert.ok(Math.abs(positions[i].x-positions[0].x)<2);}
 assert.equal(await page.locator('[data-gh-efem-picker="NACIONAL"]').isVisible(),false);
 await page.locator('[data-gh-efem-mode="NACIONAL"]').selectOption('some');
 assert.equal(await page.locator('[data-gh-efem-picker="NACIONAL"]').isVisible(),true);
 assert.deepEqual((await page.locator('[data-gh-efem-picker="NACIONAL"] label').allTextContents()).map(x=>x.trim()),['Argentina','Chile (registro 1 de 2)','Chile (registro 2 de 2)']);
 await page.locator('[data-gh-efem-territory="paises"][value="CL1"]').check();
 await page.locator('[data-gh-efem-territory="paises"][value="CL2"]').check();
 await page.locator('[data-gh-efem-mode="LOCAL"]').selectOption('some');
 let out=await page.evaluate(()=>{const errors=[];return {cfg:ghEfemReadFields({},s=>errors.push(s)),errors};});
 assert.deepEqual(out.cfg.paises,['CL1','CL2']);assert.equal(out.cfg.todos_paises,false);assert.equal(out.cfg.todas_provincias,true);assert.equal(out.errors.length,1);
 await page.locator('[data-gh-efem-territory="ciudades"][value="DOL"]').check();
 await page.locator('[data-gh-efem-mode="NACIONAL"]').selectOption('all');
 assert.equal(await page.locator('[data-gh-efem-picker="NACIONAL"]').isVisible(),false);
 out=await page.evaluate(()=>{const errors=[];return {cfg:ghEfemReadFields({},s=>errors.push(s)),errors};});
 assert.deepEqual(out.cfg.ambitos,['GENERAL','NACIONAL','PROVINCIAL','LOCAL']);assert.equal(out.cfg.todos_paises,true);assert.deepEqual(out.cfg.ciudades,['DOL']);assert.deepEqual(out.errors,[]);
 await page.locator('[data-gh-efem-mode="NACIONAL"]').selectOption('off');
 out=await page.evaluate(()=>ghEfemReadFields({},()=>{}));assert.ok(!out.ambitos.includes('NACIONAL'));assert.equal(out.todos_paises,false);
 await page.locator('[data-gh-efem-mode="NACIONAL"]').selectOption('some');
 const colors=await fields.evaluateAll(fs=>fs.map(f=>getComputedStyle(f).borderInlineStartColor));
 assert.deepEqual(colors,['rgb(50, 121, 191)','rgb(38, 128, 74)','rgb(184, 123, 25)','rgb(139, 99, 181)']);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Desbordamiento GH');
 await page.screenshot({path:'test-results/efemerides-gh-'+tag+'.png',fullPage:true});
}
async function anuCheck(page,tag,dark){
 const markup=slice(anu,'<div id="efemerides-panel"','<!-- Actividades -->').replace('class="hidden-panel"','');
 await mount(page,'<div class="container">'+markup+'</div>',anu,dark);
 const script=escape+'\nlet efemState='+JSON.stringify({...territory,permisos:{efemerides_grl:true,efemerides_provincial:true,efemerides_local:true,efemerides_nacional:true},efemerides:rows})+';\nlet efemPeriod="12",editingEfemActive=null;const gldEditEnd_=()=>{},gldEditBegin_=()=>{},setMsg=()=>{},buildEfemeridesPayloadFromForm_=()=>({}),efemGuardar=()=>{throw Error("Mutación no autorizada en prueba")};\n'+slice(anu,'function efemTruthy(','async function loadEfemeridesUI(')+'\n'+slice(anu,"  document.getElementById('efem-buscar')?.addEventListener","  document.getElementById('efem-refresh')?.addEventListener")+'\nefemInitFixedDays();efemRenderTipoFechaOptions("FIJA");efemRenderTipoOptions();efemRenderPaises();efemRenderProvincias();efemRenderCiudades();document.getElementById("efem-new").disabled=false;efemRenderList();';
 // The production listener now persists the period before rendering. Mount its actual
 // navigation functions with a local session-storage fixture (no additional requests).
 const navigation="const NAV_KEY='gld_anunciante_navegacion_v1',sesionSuscriptor={suscriptor_id:'S'},restoringNavigation=false;const navStorage=new Map();const sessionStorage={getItem:k=>navStorage.get(k)??null,setItem:(k,v)=>navStorage.set(k,v)};\n"+slice(anu,'function navRead(','function navClear(');
 await page.addScriptTag({content:navigation+'\n'+script});
 assert.equal(await page.locator('#efemerides-form-card').isVisible(),false);
 assert.deepEqual(await page.locator('.efem-row time').allTextContents(),['20/12/2026','21/12/2026','28/12/2026']);
 const all=await page.locator('#efem-list').innerText();assert.match(all,/Fecha móvil/);assert.match(all,/Pausada/);assert.match(all,/Dolores/i);assert.doesNotMatch(all,/internal-|ID:/);
 await page.locator('#efem-periods [data-period="upcoming"]').click();
 assert.equal(await page.evaluate(()=>navRead().period),'upcoming');
 assert.deepEqual(await page.locator('.efem-row time').allTextContents(),['20/12/2026','21/12/2026','28/12/2026','02/01/2027']);
 await page.locator('#efem-periods [data-period="year"]').click();
 assert.equal(await page.evaluate(()=>navRead().period),'year');
 assert.deepEqual(await page.locator('.efem-row time').allTextContents(),['02/01/2026','20/12/2026','21/12/2026','28/12/2026']);
 await page.locator('#efem-filtro-ambito').selectOption('LOCAL');assert.equal(await page.locator('.efem-row').count(),1);
 await page.locator('#efem-filtro-territorio').selectOption('LOCAL:DOL');
 await page.locator('#efem-filtro-estado').selectOption('PAUSADAS');assert.equal(await page.locator('.efem-row').count(),0);
 await page.locator('#efem-filtro-estado').selectOption('TODAS');await page.locator('#efem-filtro-ambito').selectOption('');await page.locator('#efem-filtro-territorio').selectOption('');
 await page.locator('#efem-buscar').fill('móvil');assert.equal(await page.locator('.efem-row').count(),1);await page.locator('#efem-buscar').fill('');
 await page.locator('#efem-new').click();assert.ok(await page.locator('#efemerides-form-card').isVisible());assert.equal(await page.locator('#efem-form-title').innerText(),'Nueva efeméride');await page.locator('#efem-cancel').click();assert.equal(await page.locator('#efemerides-form-card').isVisible(),false);
 await page.locator('.efem-row').filter({hasText:'Fecha local'}).getByRole('button',{name:'Editar',exact:true}).click();assert.ok(await page.locator('#efemerides-form-card').isVisible());assert.equal(await page.locator('#efem-nombre').inputValue(),'Fecha local');assert.equal(await page.locator('#efem-form-title').innerText(),'Editar efeméride');await page.locator('#efem-cancel').click();
 await page.evaluate(()=>{efemState.permisos.efemerides_nacional=false;efemState.efemerides=efemState.efemerides.filter(r=>r.tipo!=='NACIONAL');efemRenderTipoOptions();efemRenderList();});
 assert.equal(await page.locator('#efem-tipo option[value="NACIONAL"]').count(),0);assert.equal(await page.locator('#efem-filtro-ambito option[value="NACIONAL"]').count(),0);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Desbordamiento Anunciante');
 await page.screenshot({path:'test-results/efemerides-anu-'+tag+'.png',fullPage:true});
}
(async()=>{
 mkdirSync('test-results',{recursive:true});
 const browser=await chromium.launch({headless:true,executablePath:process.env.GLD_CHROME||process.env.CHROME_PATH||undefined,args:['--no-sandbox']});
 try{
  for(const [width,height,dark] of [[1280,900,false],[1280,900,true],[390,844,false],[390,844,true]]){
   const tag=width+(dark?'-oscuro':'-claro');
   for(const check of [ghCheck,anuCheck]){
    const page=await browser.newPage({viewport:{width,height},colorScheme:dark?'dark':'light'});
    const failures=[],network=[];page.on('pageerror',e=>failures.push(e.message));await page.route('**/*',route=>{if(['fetch','xhr'].includes(route.request().resourceType()))network.push(route.request().url());return route.abort();});
    await check(page,tag,dark);assert.deepEqual(failures,[]);assert.deepEqual(network,[],'No deben realizarse consultas durante filtros, períodos y edición local');
    await page.close();
   }
   console.log('PASS GH y Anunciante '+tag+': ámbitos, fechas, filtros, editor, identidades territoriales y cero consultas.');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
