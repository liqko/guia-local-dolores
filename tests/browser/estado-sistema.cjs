const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const html=require('node:fs').readFileSync('plataforma/administracion.html','utf8');
function block(start,end){
 const a=html.indexOf(start),b=html.indexOf(end,a);
 assert(a>=0&&b>a);
 return html.slice(a,b);
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GLD_CHROME});
 try{
  for(const width of [390,1280]){
   const page=await browser.newPage({viewport:{width,height:850}});
   await page.route('**/*',route=>route.abort());
   await page.setContent(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi,''));
   await page.addScriptTag({content:`
   const GH_ADMIN_ACCESS={rol:'SUPERADMIN_PRINCIPAL'},TOKEN='fixture',TERRITORY_API_ORIGIN='https://fixture.invalid';
   const calls=[];
   window.fetch=async(url,params)=>{
    calls.push(params.method);
    await new Promise(resolve=>setTimeout(resolve,30));
    return Response.json({success:true,roles:{ready:true,accounts:false,backup:{pending:1}},noticesConfigured:false,copies:{active:Date.now(),backup:2,privateReady:false,pending:3,advertisers:4},lastConfirmed:{cutoff:1,confirmedAt:2},state:{public:{phase:'done'},private:{phase:'pending'}},notices:{unavailable:params.method==='POST',pending:params.method==='POST'?{attempts:1}:null,incidents:[{part:'distribution',at:3},{part:'public',at:4,resolved_at:5,cause:'Hosting todavía no confirma el índice del corte'},{part:'private',at:2,status:'superseded'}]}});
   };
   function informarAltura(){}
   function ghNavWrite(){}
   ${block('const GH_VIEW_GRUPOS=','function ghTerrId_')}
   ${block('function ghMostrarVigenciaInicio195','const GH_SELECTION153=')}
   document.querySelector('#app').style.display='block';
   const tab=document.querySelector('[data-view="sistema"]');
   tab.hidden=false;
   tab.onclick=()=>ghElegirGrupo('sistema');
   ghMostrarVigenciaInicio195({publicaciones_corte:1},true);
   ghRecuperacion229Preparar({version:276});
   ghGoView('inicio');
   `});
   const panel=page.locator('#view-sistema');
   assert(!await panel.isVisible());
   await page.locator('[data-view="sistema"]').click({timeout:2000});
   assert(await panel.isVisible());
   assert(await panel.locator('#ghVigenciaSistema').isVisible());
   assert.equal(await panel.locator('#ghUrgencia235').count(),1);
   assert.deepEqual(await page.evaluate(()=>calls),[]);
   await page.evaluate(()=>{ghConsultarEstado.click();ghConsultarEstado.click()});
   await page.waitForFunction(()=>!ghConsultarEstado.disabled,null,{timeout:2000});
   assert.match(await panel.innerText(),/4 fichas en el directorio/);
   assert.match(await panel.innerText(),/pendientes: 3/);
   assert.match(await panel.innerText(),/Distribución.*pendiente de resolución/);
   const estado=panel.locator('#ghRecuperacion229Estado');
   assert.deepEqual(await estado.locator('h3').allTextContents(),['Gran Hermano','Anunciante','Usuario','Respaldos']);
   assert.match(await estado.innerText(),/canal no configurado/);
   assert.match(await estado.innerText(),/Cuentas: requiere revisión/);
   assert.match(await estado.innerText(),/registros privados: pendiente de respaldo/);
   assert.doesNotMatch(await estado.innerText(),/Hosting todavía/);
   await estado.locator('summary').click();
   assert.match(await estado.innerText(),/Hosting todavía.*resuelta el/);
   assert.match(await estado.innerText(),/corte privado retirado/);
   assert(await estado.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   assert.deepEqual(await page.evaluate(()=>calls),['GET']);
   await page.locator('#ghRecuperacion229Btn').click();
   await page.waitForFunction(()=>!ghConsultarEstado.disabled);
   assert.deepEqual(await page.evaluate(()=>calls),['GET','POST']);
   assert.match(await estado.innerText(),/canal temporalmente no disponible.*hay avisos pendientes/);
   assert.doesNotMatch(await estado.innerText(),/canal no configurado/);
   await page.evaluate(()=>{ghGoView('inicio');GH_ADMIN_ACCESS.rol='ADMIN_LOCAL';ghGoView('sistema')});
   assert(!await panel.isVisible());
   await page.close();
   console.log('PASS Estado del sistema',width);
  }
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
