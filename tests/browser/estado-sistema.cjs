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
   const calls=[],details280=[];
   window.fetch=async(url,params)=>{
    if(url.includes('?detalle=')){
      const query=new URL(url).searchParams;
      const group=query.get('detalle'),offset=Number(query.get('desde'));
      details280.push([params.method,group,offset]);
      if(group==='config')return Response.json({success:true,items:[{id:'fixed',status:offset?'Sin sello válido':'ok',primary:true,secondary:false}],next:offset?null:8,reads:1,rows:4});
      if(group==='fixed'&&details280.length===1)return Response.json({success:false},{status:503});
      return Response.json({success:true,items:[{type:group,id:'A'+offset,name:'Ficha <img src=x>',since:Date.UTC(2026,11,30,4),cities:['Dolores']}],next:offset===0?40:null});
    }
    calls.push(params.method);
    await new Promise(resolve=>setTimeout(resolve,30));
    return Response.json({success:true,roles:{ready:true,accounts:false,backup:{pending:1}},noticeRecovery:{pending:0},copies:{indexes:[{kind:'directory',pending:2}],parts:{pending:0},active:Date.now(),backup:2,privateReady:false,pending:3,advertisers:4},lastConfirmed:{cutoff:1,confirmedAt:2},state:{public:{phase:'done'},private:{phase:'pending'}},notices:{incidents:[{part:'distribution',at:3},{part:'public',at:4,resolved_at:5,cause:'Hosting todavía no confirma el índice del corte'},{part:'private',at:2,status:'superseded'}]}});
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
   assert.doesNotMatch(await panel.innerText(),/4 fichas|Cantidad de fichas|[0-9]+ cuentas/i);
   assert.match(await panel.innerText(),/pendientes: 3/);
   assert.match(await panel.innerText(),/Distribución.*pendiente de resolución/);
   const estado=panel.locator('#ghRecuperacion229Estado');
   assert.deepEqual(await estado.locator('h3').allTextContents(),['Gran Hermano','Anunciante','Usuario','Respaldos']);
   assert.doesNotMatch(await estado.innerText(),/canal|preparación inicial|revisión [0-9]|diario/i);
   assert.match(await estado.innerText(),/Cuentas: requiere revisión/);
   assert.match(await estado.innerText(),/Anunciante · Pendiente/);
   assert.match(await estado.innerText(),/Registros pendientes: 1/);
   assert.doesNotMatch(await estado.innerText(),/Hosting todavía/);
   await estado.getByText(/Antecedentes resueltos/).click();
   assert.match(await estado.innerText(),/Hosting todavía.*resuelta el/);
   assert.match(await estado.innerText(),/corte privado retirado/);
   assert(await estado.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   assert.deepEqual(await page.evaluate(()=>calls),['GET']);
   assert.deepEqual(await page.evaluate(()=>details280),[]);
   const expand=estado.getByText('Cambios pendientes: 3',{exact:true});
   await expand.click();
   await estado.getByRole('button',{name:'Reintentar'}).click({timeout:3000});
   await estado.getByText(/Ficha <img src=x>.*A0/).waitFor({timeout:3000});
   assert.equal(await estado.locator('img').count(),0);
   await expand.click();await expand.click();
   await estado.getByRole('button',{name:'Ver más'}).click({timeout:3000});
   await estado.getByText(/Ficha <img src=x>.*A40/).waitFor({timeout:3000});
   assert.match(await estado.innerText(),/El detalle ya no coincide/);
   assert.deepEqual(await page.evaluate(()=>details280),[['GET','fixed',0],['GET','fixed',0],['GET','fixed',40]]);
   assert(await estado.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await page.locator('#ghRecuperacion229Btn').click();
   await page.waitForFunction(()=>!ghConsultarEstado.disabled);
   assert.deepEqual(await page.evaluate(()=>calls),['GET','POST']);
   assert.match(await estado.innerText(),/Próximo corte: .* (01|13):00:00/);
   assert.match(await estado.innerText(),/Directorio: 2/);
   await page.evaluate(()=>ghRecuperacion229Mostrar({}));
   assert.doesNotMatch(await estado.innerText(),/Operativo|disponible|01\/01\/70/);
   await page.evaluate(()=>{
    const cutoff=ghCorteEsperado278();
    ghRecuperacion229Mostrar({copies:{active:cutoff,privateReady:true,advertisers:4,pending:0,times:{advertisers:cutoff},parts:{pending:0,fixedSeal:1},indexes:[],backup:cutoff-43200000,backupStructure:{state:'estructura_presente',missing:0,cities:2}},
      lastConfirmed:{cutoff,confirmedAt:cutoff},state:{public:{phase:'done'}},
      roles:{ready:true,accounts:true,pending:0,backup:{pending:0}},noticeRecovery:{pending:0}});
   });
   assert.match(await estado.innerText(),/Último corte registrado: .*confirmada/);
   assert.match(await estado.innerText(),/Configuración principal con sello/);
   assert.match(await estado.innerText(),/Sin constancia de escritura/);
   assert.match(await estado.innerText(),/todos los fragmentos previstos/);
   assert.doesNotMatch(await estado.innerText(),/4 fichas|2 ciudades|0 pendientes/);
   assert.equal(await estado.getByText('Operativo',{exact:true}).count(),3);
   assert.doesNotMatch(await estado.innerText(),/Última actualización efectiva: sin verificar/);
   assert.match(await estado.innerText(),/Ensayo de recuperación en memoria/);
   const proof=estado.locator('details').filter({hasText:'Gran Hermano · configuración'}).first();
   const before=await page.evaluate(()=>details280.length);
   await proof.locator('summary').first().click();
   assert.equal(await page.evaluate(()=>details280.length),before);
   const run=proof.getByRole('button',{name:/hasta 8 lecturas KV/});
   await run.click({timeout:2000});
   await proof.getByText(/Origen y respaldo idénticos/).waitFor({timeout:2000});
   await run.click({timeout:2000});
   await proof.getByText(/Sin sello válido/).waitFor({timeout:2000});
   assert.equal(await page.evaluate(()=>details280.length),before+2);
   assert(await estado.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await page.evaluate(()=>ghRecuperacion229Mostrar({noticeRecovery:{maxAttempts:1,pending:1,failedAt:Date.UTC(2026,11,31,4)}}));
   assert.match(await estado.innerText(),/sin confirmar desde 31\/12\/26, 01:00:00/);
   await page.evaluate(()=>{ghGoView('inicio');GH_ADMIN_ACCESS.rol='ADMIN_LOCAL';ghGoView('sistema')});
   assert(!await panel.isVisible());
   await page.close();
   console.log('PASS Estado del sistema',width);
  }
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
