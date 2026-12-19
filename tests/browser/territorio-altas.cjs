const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { chromium } = require('playwright');

async function run() {
  const html = readFileSync('plataforma/administracion.html', 'utf8');
  const start = html.indexOf('function ghTerrId_(');
  const end = html.indexOf('async function buscarSus(', start);
  const controls = html.slice(html.indexOf('<div class="cfgpane active" data-cfgpane="territorio">'),html.indexOf('<div class="cfgpane',html.indexOf('<div class="cfgpane active" data-cfgpane="territorio">')+1));
  assert(start >= 0 && end > start && controls);
  const ref=process.env.GLD_TERRITORY_WORKER_REF;
  let source;
  if(ref){
    const {execFileSync}=require('node:child_process');
    const candidates=execFileSync('git',['ls-tree','-r','--name-only',ref,'--','worker/'],{encoding:'utf8'}).split('\n').filter(p=>/^worker\/worker[^/]*\.txt$/.test(p));
    assert.equal(candidates.length,1,'La revisión histórica debe identificar un único Worker');
    source=execFileSync('git',['show',ref+':'+candidates[0]],{encoding:'utf8',maxBuffer:5_000_000});
  }else ({source}=await import('../observabilidad/worker-source.mjs'));
  const worker = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  const { fixture, session } = await import('../efemerides140/fixture.mjs');
  const backend = fixture(worker.GldPublicCache119);
  const originalFetch = globalThis.fetch;
  let geographicCalls=0;
  globalThis.fetch = async (input,options)=>{
    const url=new URL(typeof input==='string'?input:input.url||String(input));
    if(url.hostname==='query.wikidata.org'){
      geographicCalls++;
      assert.equal(options.method,'POST');
      const q=options.body.get('query');
      assert.match(q,/Ciudad de ensayo/);assert.match(q,/Provincia de ensayo/);assert.match(q,/País de ensayo/);
      return Response.json({results:{bindings:[{city:{value:'https://www.wikidata.org/entity/Q999'},coord:{value:'Point(-57.6 -36.3)'}}]}});
    }
    return backend.network(input,options);
  };
  const styles=html.match(/<style>([\s\S]*?)<\/style>/)?.[1];
  assert(styles);
  const browser = await chromium.launch({ executablePath:process.env.GLD_CHROME, args:['--no-sandbox'] });
  try {
    const context = await browser.newContext({ viewport:{ width:390, height:844 }, serviceWorkers:'block' });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const posts = [];
    await page.route('**/*', async route => {
      const request = route.request();
      if (new URL(request.url()).pathname === '/') return route.fulfill({ contentType:'text/html; charset=utf-8', body:'<style>'+styles+'</style>'+controls });
      const path = new URL(request.url()).pathname;
      const { item } = request.postDataJSON();
      posts.push({path,item,method:request.method()});
      const response = await worker.default.fetch(new Request(request.url(), {
        method:request.method(), headers:request.headers(), body:request.postData()
      }), backend.env);
      const raw=response.headers.get('X-GLD-Consumption');
      if(raw)posts.at(-1).consumption=JSON.parse(decodeURIComponent(raw));
      return route.fulfill({ status:response.status, json:await response.json() });
    });
    await page.goto('https://fixture.invalid');
    // Load the real shared helper, as the production HTML does.
    await page.addScriptTag({content:readFileSync('plataforma/ciudad-etiqueta.js','utf8')});
    assert.equal(await page.evaluate(()=>typeof window.GLD_CIUDAD_ETIQUETA?.label),'function');
    await page.addScriptTag({ content:`
      let GH_COUNTRIES=[{pais_id:'AR',pais:'Argentina'},{pais_id:'UY',nombre:'Uruguay'}];
      let GH_PROVINCES=[{provincia_id:'BA',pais_id:'AR',provincia:'Buenos Aires'},{provincia_id:'MO',pais_id:'UY',nombre:'Montevideo'}];
      let GH_CITIES=[];
      const esc=String, TOKEN=${JSON.stringify(session())}, TERRITORY_API_ORIGIN=location.origin;
      const ghInvalidarCatalogoPublicoCiudades=()=>{}, informarAltura=()=>{};
      const GH_CITY_EDIT_PENDING=new Set();
      let GH_TERRITORY_PENDING195=null;
      ${html.slice(html.indexOf('function ghNorm('),html.indexOf('\n',html.indexOf('function ghNorm(')))}
      const GH_ADMIN_ACCESS={rol:'SUPERADMIN_PRINCIPAL'};
      ${html.slice(html.indexOf('function ghTerrIdOf('),html.indexOf('function ghRenderTodo(',html.indexOf('async function ghCambiarEstadoCiudad(')))}
      ${html.slice(start,end)}
      ${html.slice(html.indexOf("document.getElementById('ciuQ').addEventListener"),html.indexOf("document.getElementById('detalle').addEventListener",html.indexOf("document.getElementById('ciuQ').addEventListener")))}
    ` });
    await page.evaluate(()=>{
      GH_CITIES.push({ciudad_id:'DOL',nombre:'Dolores',pais_id:'AR',provincia_id:'BA'});
      GH_CITIES.push({ciudad_id:'DOL-UY',nombre:'Dolores',provincia_id:'MO',activa:false});
      GH_CITIES.push({ciudad_id:'LEGACY',ciudad:'Colón',provincia:'Histórica',pais:'Argentina'});
      for(let i=0;i<11;i++)GH_CITIES.push({ciudad_id:'TEST-'+i,nombre:'Zeta '+i,pais_id:'AR',provincia_id:'BA'});
      ghRenderCiudades();
    });
    const countrySelect=page.locator('#ghTerrPais'), provinceSelect=page.locator('#ghTerrProv'), citySelect=page.locator('#ciuSelect');
    const type=page.locator('#ghTerrTipo'), mode=page.locator('#ghTerrModo'), form=page.locator('#territorioAlta');
    const search=page.locator('#ciuQ'), results=page.locator('#ciuResultados');
    assert.equal(await results.locator('button').count(),10);
    await page.locator('#ghTerrNext').click();
    assert.equal(await results.locator('button').count(),4);
    await page.locator('#ghTerrPrev').click();
    const name=form.locator('#ghTerrNombreInput'),saveButton=form.getByRole('button',{name:'Guardar'});
    const cancelButton=form.getByRole('button',{name:'Cancelar'});
    for(const width of [390,1024]){
      await page.setViewportSize({width,height:844});
      const order=await page.evaluate(()=>['ghTerrModo','ghTerrTipo','ghTerrPais','ghTerrProv','ghTerrNombreInput'].map(id=>document.getElementById(id).getBoundingClientRect().top));
      assert(order.every((top,i)=>i===0||top>order[i-1]),'Operación, tipo y campos en orden vertical');
      assert(await name.isVisible());assert(await name.isDisabled());
      assert(await saveButton.isVisible());assert(await saveButton.isDisabled());assert(await cancelButton.isVisible());
      assert((await saveButton.boundingBox()).y>(await name.boundingBox()).y,'Guardar debajo del nombre');
    }
    await page.setViewportSize({width:390,height:844});
    assert(await provinceSelect.isDisabled());
    await countrySelect.selectOption('AR');
    assert(await name.isDisabled());assert(await saveButton.isDisabled());
    assert.equal(await provinceSelect.locator('option[value=BA]').textContent(),'BUENOS AIRES - ARGENTINA');
    assert.equal(await provinceSelect.locator('option[value=MO]').count(),0);
    await provinceSelect.selectOption('BA');
    assert(await name.isEnabled());assert(await saveButton.isDisabled());
    await name.fill('   ');assert(await saveButton.isDisabled());
    await form.locator('#ghTerrNombreInput').fill('Borrador independiente');
    assert(await saveButton.isEnabled());
    await search.fill('dólo');
    assert.equal(await results.locator('button').count(),2);
    await results.getByRole('button',{name:/DOLORES - MONTEVIDEO - URUGUAY.*Desactivada/}).click();
    assert.match(await page.locator('#ciudadDetalle').textContent(),/DOL-UY/);
    assert.equal(await countrySelect.inputValue(),'AR');
    assert.equal(await provinceSelect.inputValue(),'BA');
    assert.equal(await form.locator('#ghTerrNombreInput').inputValue(),'Borrador independiente');
    await search.fill('uruguay');
    assert.match(await results.textContent(),/No hay ciudades/);
    await search.fill('colon');
    await results.getByRole('button',{name:/COLÓN - HISTÓRICA/}).click();
    assert.match(await page.locator('#ciudadDetalle').textContent(),/LEGACY/);
    await search.clear();
    assert.equal(posts.length,0,'Seleccionar, buscar y paginar no hacen solicitudes');
    for(const width of [390,1024]){
      await page.setViewportSize({width,height:844});
      const refresh=page.locator('#btnCiudadesRefresh');
      assert(!(await refresh.isVisible()));
      await page.evaluate(()=>{document.getElementById('ghTerrRecovery').hidden=false;});
      assert(await refresh.isVisible());
      assert.equal(await refresh.textContent(),'Actualizar catálogo');
      assert.equal(await refresh.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(46, 125, 50)');
      await page.evaluate(()=>{document.getElementById('ghTerrRecovery').hidden=true;});
      const remove=page.getByRole('button',{name:'Eliminar ciudad'});
      assert(await remove.isVisible());
      assert.equal(await remove.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(198, 40, 40)');
    }
    await page.setViewportSize({width:390,height:844});
    async function save() {
      const button=form.getByRole('button',{name:'Guardar'});
      assert.match(await button.getAttribute('onclick'),/^ghGuardarTerritorio\(/);
      const id=await button.getAttribute('data-terr-guardar');
      await form.getByRole('button',{name:'Guardar'}).click();
      await form.locator('[data-terr-guardar="'+id+'"]').waitFor({state:'detached'});
    }
    await type.selectOption('pais');
    assert(!(await countrySelect.isVisible()));
    assert(await name.isEnabled());assert(await saveButton.isDisabled());
    await form.locator('#ghTerrNombreInput').fill('País de ensayo');
    await form.getByRole('button',{name:'Cancelar'}).click();
    assert.equal(await form.locator('#ghTerrNombreInput').inputValue(),'');
    assert.equal(posts.length,0);
    await form.locator('#ghTerrNombreInput').fill('País de ensayo');
    await save();
    const country=posts[0].item.pais_id;
    await type.selectOption('provincia');
    assert(await name.isVisible());assert(await name.isDisabled());assert(await saveButton.isDisabled());
    await countrySelect.selectOption(country);
    await form.locator('#ghTerrNombreInput').fill('Provincia de ensayo');
    await save();
    const region=posts[1].item.provincia_id;
    await type.selectOption('ciudad');
    assert(await provinceSelect.isDisabled());
    await countrySelect.selectOption(country);
    assert.deepEqual(await provinceSelect.locator('option').evaluateAll(options=>options.map(option=>option.value)), ['',region]);
    assert(await name.isVisible());assert(await name.isDisabled());assert(await saveButton.isDisabled());
    await provinceSelect.selectOption(region);
    await form.locator('#ghTerrNombreInput').fill('Ciudad de ensayo');
    await save();
    assert.deepEqual(posts.map(post=>post.path), ['/superadmin/countries/create','/superadmin/provinces/create','/superadmin/cities/create']);
    assert.equal(posts[2].item.pais_id,country);
    if(!ref){
      const row=backend.docs.get('ciudades/'+posts[2].item.ciudad_id);
      assert.equal(geographicCalls,1,'Una sola consulta geográfica por alta');
      assert.equal(row.fields.latitud.doubleValue,-36.3);assert.equal(row.fields.longitud.doubleValue,-57.6);
      assert(!Object.hasOwn(row.fields,'coordenadas_auto'));
      for(const scope of ['admin','public']){const city=backend.packet(scope).ciudades.find(x=>x.ciudad_id===posts[2].item.ciudad_id);assert.equal(city.latitud,-36.3);assert.equal(city.longitud,-57.6);}
    }
    const markers=posts.map(post=>post.consumption.cloudflare.action_store.shared_marker_calls||0);
    assert.deepEqual(markers,[1,1,1]);
    for(const [collection,id] of [['paises',country],['provincias',region],['ciudades',posts[2].item.ciudad_id]]) {
      assert(backend.docs.has(collection+'/'+id));
      for(const scope of ['admin','public']) assert(backend.packet(scope)[collection].some(row=>Object.values(row).includes(id)));
    }
    console.log('Altas GH, Worker real con servicios simulados:',JSON.stringify(backend.counts));
    if(process.env.GLD_TERRITORY_TRACE==='1')console.log('Traza territorial:',JSON.stringify(backend.all));
    assert.equal(backend.counts['firestore.PATCH'],3);
    assert.equal(backend.counts['kv.put'],6);
    assert.equal(backend.counts['do.calls'],9);
    backend.reset();
    const replay=await backend.call(worker.default,posts[0].path,{method:'POST',body:{item:posts[0].item},headers:{'Idempotency-Key':'territory-create-'+country}});
    assert.equal(replay.result.operation_replayed,true);
    assert.equal(backend.counts['do.calls'],2);
    assert.equal(backend.counts['kv.get']||0,0);
    assert.equal(backend.counts['kv.put']||0,0);
    assert.equal(backend.counts['firestore.PATCH']||0,0);
    // Prepare the real private authority outside the ordinary request.
    // Historical Workers retain their original contract.
    if(source.includes("kind:'prepare-authorization'")){
      const actor=backend.env.GLD_PUBLIC_CACHE.get(backend.env.GLD_PUBLIC_CACHE.idFromName('internal-role-directory-v192'));
      const prepared=await actor.fetch(new Request('https://private-roles.internal/',{method:'POST',body:JSON.stringify({op:'private-roles192',kind:'prepare-authorization'})}));
      const result=await prepared.json();
      assert.equal(prepared.status,200,JSON.stringify(result));
      assert.equal(result.value?.ready,true);
    }
    backend.reset();
    for(const post of posts.slice(0,2)){
      for(const options of [{auth:false},{role:'ADMIN_LOCAL',...(source.includes('ROLE_CANONICAL155')?{headers:{Authorization:'Bearer '+session('ADMIN_LOCAL',{perfil:'ADMINISTRADOR',role_revision:'',permisos:{acciones:[]}})}}:{})}]){
        const denied=await backend.call(worker.default,post.path,{method:'POST',body:{item:post.item},...options});
        assert.equal(denied.status,options.auth===false?401:403);
      }
    }
    assert(!backend.all.some(call=>call.service==='do'&&call.detail==='territory-actions-v138'));
    assert.equal(backend.counts['firestore.PATCH']||0,0);
    assert.equal(backend.counts['firestore.GET']||0,0,'Una denegación no consulta Firestore');
    const invalid=await backend.call(worker.default,posts[1].path,{method:'POST',body:{item:{...posts[1].item,provincia_id:'NUEVA-INVALIDA',pais_id:'INEXISTENTE'}},role:'SUPERADMIN_PRINCIPAL'});
    assert.equal(invalid.status,400);
    assert.equal(backend.counts['firestore.PATCH']||0,0);
    const admin=await backend.call(worker.default,'/superadmin/territory',{role:'SUPERADMIN_PRINCIPAL'});
    assert.equal(admin.status,200);
    assert(admin.result.paises.some(row=>row.pais_id===country));
    assert(admin.result.provincias.some(row=>row.provincia_id===region));
    backend.reset();
    const noop=await backend.call(worker.default,'/superadmin/countries/'+country,{method:'PATCH',body:{item:posts[0].item}});
    assert.equal(noop.result.updated,false);
    assert.equal(backend.counts['firestore.PATCH']||0,0);
    assert.equal(backend.counts['kv.put']||0,0);
    backend.reset();
    const draft=await backend.call(worker.default,'/superadmin/countries/create',{method:'POST',body:{item:{pais_id:'DRAFT',nombre:'Borrador',activo:false}}});
    assert.equal(draft.status,200);
    assert.equal(backend.counts['firestore.PATCH'],1);
    assert.deepEqual(backend.all.filter(call=>call.service==='kv'&&call.operation==='put').map(call=>call.detail),['territorio:admin:v1']);
    assert(backend.packet('admin').paises.some(row=>row.pais_id==='DRAFT'));
    assert(!backend.packet('public').paises.some(row=>row.pais_id==='DRAFT'));
    backend.reset();
    backend.fail.publicPut=1;
    const path='/superadmin/countries/create';
    const recovery={method:'POST',body:{item:{pais_id:'RECOVERY',nombre:'Recuperación'}},headers:{'Idempotency-Key':'recovery-test'}};
    const pending=await backend.call(worker.default,path,recovery);
    assert.equal(pending.status,503);
    assert(backend.docs.has('paises/RECOVERY'));
    backend.evict();
    assert(await backend.alarm());
    const confirmed=await backend.call(worker.default,path,recovery);
    assert.equal(confirmed.result.operation_replayed,true);
    assert.equal(backend.counts['firestore.PATCH'],1);
    assert.equal(backend.all.filter(e=>e.service==='kv'&&e.operation==='put'&&e.detail==='territorio:admin:v1').length,1);
    assert(backend.packet('public').paises.some(row=>row.pais_id==='RECOVERY'));
    console.log('Recuperación territorial:',JSON.stringify(backend.counts));
    if(!ref){
      backend.reset();
      const edit=await backend.call(worker.default,'/superadmin/countries/DRAFT',{method:'PATCH',body:{item:{nombre:'Borrador editado'}}});
      assert.equal(edit.status,200);
      assert.equal(edit.result.pais.activo,false);
      assert(!backend.packet('public').paises.some(row=>row.pais_id==='DRAFT'));
      const missing=await backend.call(worker.default,'/superadmin/countries/FALTANTE',{method:'PATCH',body:{item:{nombre:'Alta accidental'}}});
      assert.equal(missing.status,404);
      const move=await backend.call(worker.default,'/superadmin/provinces/'+region,{method:'PATCH',body:{item:{pais_id:'AR'}}});
      assert.equal(move.status,409);
      const rename=await backend.call(worker.default,'/superadmin/provinces/'+region,{method:'PATCH',body:{item:{nombre:'Provincia renombrada'}}});
      assert.equal(rename.status,200);
      assert.equal(rename.result.provincia.pais_id,country);
      assert.equal(backend.counts['firestore.PATCH'],2);
    }
    if(!ref){
      // Segunda pestaña real del mismo origen, con controles ya renderizados.
      const peer=await context.newPage();
      let extraRequests=0;
      await peer.route('**/*',route=>{
        if(new URL(route.request().url()).pathname==='/territory-peer')return route.fulfill({contentType:'text/html',body:'<div id="city"></div><select><option id="option" value="selected">Ciudad</option></select>'});
        extraRequests++;return route.abort();
      });
      await peer.goto('https://fixture.invalid/territory-peer');
      await peer.addScriptTag({content:readFileSync('plataforma/ciudad-etiqueta.js','utf8')});
      await peer.evaluate(({catalog,id})=>{
        const api=window.GLD_CIUDAD_ETIQUETA;
        api.set(catalog);
        api.bind(document.getElementById('city'),{ciudad_id:id});
        api.bind(document.getElementById('option'),{ciudad_id:id});
      },{catalog:backend.packet('admin'),id:posts[2].item.ciudad_id});
      const requestsBefore=extraRequests;
      const before=posts.length;
      await mode.selectOption('editar');
      await type.selectOption('pais');
      assert(await name.isDisabled());assert(await saveButton.isDisabled());
      await countrySelect.selectOption(country);
      await save();
      assert.equal(posts.length,before);
      for(const [kind,id,title,collection,field] of [
        ['pais',country,'País actualizado','paises','pais_id'],
        ['provincia',region,'Provincia actualizada','provincias','provincia_id'],
        ['ciudad',posts[2].item.ciudad_id,'Ciudad actualizada','ciudades','ciudad_id']
      ]){
        if(await type.inputValue()!==kind)await type.selectOption(kind);
        await countrySelect.selectOption(country);
        if(kind!=='pais'){
          assert(await name.isDisabled());
          await provinceSelect.selectOption(region);
        }
        if(kind==='ciudad'){
          assert(await name.isDisabled());
          await citySelect.selectOption(id);
        }
        await form.locator('#ghTerrNombreInput').fill(title);
        await save();
        assert.equal(posts.at(-1).method,'PATCH');
        assert.equal(posts.at(-1).item[field],id);
        if(kind!=='pais')assert.equal(posts.at(-1).item.pais_id,country);
        if(kind==='ciudad')assert.equal(posts.at(-1).item.provincia_id,region);
        assert.equal(backend.packet('admin')[collection].find(row=>row[field]===id).nombre,title);
        assert.equal(backend.packet('public')[collection].find(row=>row[field]===id)[collection==='ciudades'?'ciudad_visible':'nombre'],title);
      }
      assert.equal(posts.length,before+3);
      await peer.waitForFunction(()=>document.getElementById('city').textContent==='CIUDAD ACTUALIZADA - PROVINCIA ACTUALIZADA - PAÍS ACTUALIZADO');
      assert.equal(await peer.locator('#option').textContent(),'CIUDAD ACTUALIZADA - PROVINCIA ACTUALIZADA - PAÍS ACTUALIZADO');
      assert.equal(await peer.locator('select').inputValue(),'selected');
      assert.equal(extraRequests,requestsBefore,'La sincronización no consulta ni recarga la segunda pestaña');
      await peer.close();
      console.log('Sincronización territorial: dos pestañas reales, nombres visibles, selección conservada, cero solicitudes adicionales.');
      assert.equal(await type.inputValue(),'ciudad');
      assert.equal(await mode.inputValue(),'editar');
      assert.equal(await countrySelect.inputValue(),country);
      assert.equal(await provinceSelect.inputValue(),region);
      assert.equal(await citySelect.inputValue(),posts[2].item.ciudad_id);
      await save();
      assert.equal(posts.length,before+3,'Guardar ciudad sin cambios no hace solicitudes');
      const id=posts[2].item.ciudad_id;
      const lat=form.locator('#ghTerrLat259'),lon=form.locator('#ghTerrLon259');
      assert.equal(await lat.inputValue(),'-36.3');assert.equal(await lon.inputValue(),'-57.6');
      await lat.fill('91');assert(await saveButton.isDisabled());
      await lat.fill('0');await lon.fill('');assert(await saveButton.isDisabled());
      await lon.fill('0');assert(await saveButton.isEnabled());await save();
      assert.equal(backend.docs.get('ciudades/'+id).fields.latitud.integerValue,'0');assert.equal(backend.docs.get('ciudades/'+id).fields.longitud.integerValue,'0');
      assert.equal(geographicCalls,1,'Corrección manual y cambios ordinarios no consultan el proveedor');
      const again=await backend.call(worker.default,'/superadmin/cities/'+id,{method:'PATCH',body:{item:{coordenadas_auto:true}}});
      assert.equal(again.status,200);assert.equal(again.result.updated,false);assert.equal(geographicCalls,1);
    }
    if(!ref){
      const before=posts.length;
      await mode.selectOption('eliminar');
      for(const width of [390,1024]){
        await page.setViewportSize({width,height:844});
        for(const [kind,label] of [['pais','país'],['provincia','provincia / región'],['ciudad','ciudad']]){
          await type.selectOption(kind);
          const remove=form.getByRole('button',{name:'Eliminar '+label,exact:true});
          assert(await remove.isVisible());
          assert(await remove.isDisabled());
          await countrySelect.selectOption(country);
          if(kind!=='pais')await provinceSelect.selectOption(region);
          if(kind==='ciudad')await citySelect.selectOption(posts[2].item.ciudad_id);
          assert(await remove.isEnabled());
          assert.equal(await form.locator('input').count(),0);
          assert.equal(await remove.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(198, 40, 40)');
          page.once('dialog',dialog=>dialog.dismiss());
          await remove.click();
          assert.equal(posts.length,before,'Cancelar eliminación no envía solicitudes');
          await form.getByRole('button',{name:'Cancelar'}).click();
          assert(await remove.isDisabled());
        }
      }
      await page.evaluate(()=>{GH_ADMIN_ACCESS.rol='ADMIN_LOCAL';ghTerrFormulario();});
      assert.equal(await form.locator('button').count(),0);
      await page.evaluate(()=>{GH_ADMIN_ACCESS.rol='SUPERADMIN_PRINCIPAL';ghTerrFormulario();});
      assert.equal(posts.length,before,'La disponibilidad de las tres bajas no modifica datos');
      // El Worker real del fixture debe rechazar la baja de los dos padres vinculados.
      const writes=backend.counts['firestore.PATCH']||0;
      for(const [kind,id,label,name,path] of [
        ['pais',country,'país','País actualizado','countries'],
        ['provincia',region,'provincia / región','Provincia actualizada','provinces']
      ]){
        await type.selectOption(kind);
        await countrySelect.selectOption(country);
        if(kind==='provincia')await provinceSelect.selectOption(region);
        let refusal='';
        const handle=async dialog=>{
          if(dialog.type()==='prompt')await dialog.accept(name);
          else{refusal=dialog.message();await dialog.accept();}
        };
        page.on('dialog',handle);
        const count=posts.length;
        try{
          await form.getByRole('button',{name:'Eliminar '+label,exact:true}).click();
          await page.waitForFunction(()=>!document.getElementById('ghTerrEliminar').disabled);
          assert.equal(posts.length,count+1);
          assert.equal(posts.at(-1).method,'DELETE');
          assert.equal(posts.at(-1).path,'/superadmin/'+path+'/'+id);
          assert.match(refusal,/Vinculaciones pendientes/);
        }finally{page.off('dialog',handle);}
      }
      assert.equal(backend.counts['firestore.PATCH']||0,writes);
      assert(backend.docs.has('paises/'+country));
      assert(backend.docs.has('provincias/'+region));

    }
    const now=Math.floor((Date.now()-4*3600000)/86400000);
    const actor=backend.env.GLD_PUBLIC_CACHE.get(backend.env.GLD_PUBLIC_CACHE.idFromName('city-book-shared-v1'));
    async function changes(from,to){
      return (await actor.fetch(new Request('https://local.invalid/',{method:'POST',body:JSON.stringify({op:'city-book-shared-changes',from,to})}))).json();
    }
    assert.equal((await changes(now-1,now)).later,true);
    assert.deepEqual((await changes(now,now+1)).kinds,['territory']);
  } finally { globalThis.fetch=originalFetch; await browser.close(); }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
