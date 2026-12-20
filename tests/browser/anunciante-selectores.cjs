'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {chromium}=require('playwright');
const source=readFileSync('plataforma/login.html','utf8');
const start=source.indexOf('function gldNormalizeSelectSearch_(');
const end=source.indexOf('function toggleExternalPartnerFields(',start);
assert(start>=0&&end>start);
const component=source.slice(start,end);
const css=source.split('\n').filter(line=>/^\.gld-search-select-/.test(line.trim())).join('\n');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GLD_CHROME,headless:true,args:['--no-sandbox']});
 try{
  for(const viewport of [{width:1280,height:800},{width:390,height:740}]){
   const page=await browser.newPage({viewport});
   const requests=[];page.on('request',r=>requests.push(r.url()));
   await page.setContent('<style>body{margin:0;padding:20px}section{margin:0 0 70px;padding:10px;width:min(100%,600px);box-sizing:border-box}label{display:block}input{box-sizing:border-box;height:38px}'+css+'</style><main></main>');
   const consumers=await page.evaluate(html=>{
    const template=document.createElement('template');template.innerHTML=html;const original=template.content;
    const main=document.querySelector('main'),items=[];
    for(const native of original.querySelectorAll('select')){
     const section=document.createElement('section');
     const clone=native.cloneNode(true);
     clone.id=clone.id||'fixture-select-'+items.length;
     clone.removeAttribute('style');
     for(const attr of Array.from(clone.attributes))if(attr.name.startsWith('on'))clone.removeAttribute(attr.name);
     const label=native.labels?.[0]||((native.previousElementSibling?.tagName==='LABEL')?native.previousElementSibling:null);
     if(label){
      const copy=document.createElement('label');copy.textContent=label.textContent.trim()||clone.id;
      if(label.control===native||label.htmlFor)copy.htmlFor=clone.id;
      section.append(copy);
     }
     section.append(clone);main.append(section);
     const excluded=clone.dataset.noSearchable==='true'||(!clone.multiple&&(clone.hasAttribute('data-adult-selector')||clone.hasAttribute('data-event-selector')));
     items.push({id:clone.id,excluded,initiallyDisabled:clone.disabled,initiallyEligible:!excluded&&(clone.multiple||clone.options.length>5||clone.hasAttribute('data-search-placeholder'))});
    }
    // Exercise native implicit label and dynamic controls without pre-existing IDs.
    const section=document.createElement('section');
    section.innerHTML='<label>Etiqueta implícita<select id="implicit" data-search-placeholder="Buscar"><option value="">Elegir</option><option value="a">Alfa</option></select></label>';
    main.append(section);items.push({id:'implicit',excluded:false,initiallyDisabled:false,initiallyEligible:true});
    return items;
   },source);
   await page.addScriptTag({content:"function htmlEscape(v){return String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\"/g,'&quot;').replace(/'/g,'&#39;');}\n"+component+'\ninstallGlobalSelectTypeSearch_();'});
   assert(consumers.length>20);
   for(const item of consumers){
    const native=page.locator('select[id='+JSON.stringify(item.id)+']');
    assert.equal(await native.evaluate(s=>Boolean(s.__gldSearchWrap)),item.initiallyEligible,item.id+' initial eligibility');
    if(item.excluded)continue;
    // Native short catalogues may become searchable when populated later.
    await native.evaluate(s=>{
     s.disabled=false;
     for(let i=0;i<7;i++)s.add(new Option('Prueba '+i,'__fixture_'+i));
    });
    await page.waitForFunction(id=>Boolean(document.getElementById(id).__gldSearchWrap),item.id);
    const info=await native.evaluate(s=>({input:s.__gldSearchWrap.querySelector('input').id,label:s.__gldSearchWrap.querySelector('input').labels?.length>0}));
    const input=page.locator('input[id='+JSON.stringify(info.input)+']');
    assert.equal(await native.evaluate(s=>getComputedStyle(s).display),'none',item.id);
    assert.equal(await native.evaluate(s=>s.tabIndex),-1,item.id);
    const target=info.label?page.locator('label[for='+JSON.stringify(info.input)+']').first():input;
    await target.scrollIntoViewIfNeeded();
    const y=await page.evaluate(()=>scrollY);
    await target.click(info.label?{position:{x:8,y:8}}:{});
    assert.equal(await input.getAttribute('aria-expanded'),'true',item.id+' open');
    assert.equal(await input.evaluate(el=>document.activeElement===el),true,item.id+' focus');
    assert.equal(await page.evaluate(()=>scrollY),y,item.id+' scroll');
    const geometry=await input.evaluate(el=>{const w=el.closest('.gld-search-select-wrap'),a=w.getBoundingClientRect(),b=w.querySelector('.gld-search-select-list').getBoundingClientRect();return {a:a.left,b:b.left,bottom:a.bottom,top:b.top};});
    assert(Math.abs(geometry.a-geometry.b)<2&&Math.abs(geometry.top-geometry.bottom-3)<2,item.id+' anchor');
    await input.fill('Prueba 3');
    await input.press('ArrowDown');
    await input.press('Enter');
    assert(await native.evaluate(s=>Array.from(s.selectedOptions).some(o=>o.value==='__fixture_3')),item.id+' selected');
    await input.press('Escape');
    assert.equal(await input.getAttribute('aria-expanded'),'false',item.id+' closed');
    await native.evaluate(s=>s.disabled=true);
    await input.waitFor({state:'visible'});
    await page.waitForFunction(id=>document.getElementById(id).__gldSearchWrap.querySelector('input').disabled,item.id);
   }
   // Real Publicidad territory renderer and radius control, not reconstructed select markup.
   const adRules=readFileSync('plataforma/publicidad-reglas147.js','utf8');
   const pubStart=source.indexOf('function pubUiCiudades_('),pubEnd=source.indexOf('function pubUiCruces_(',pubStart);
   assert(pubStart>=0&&pubEnd>pubStart);
   await page.addScriptTag({content:adRules});
   await page.addScriptTag({content:source.slice(pubStart,pubEnd)+`
    let pubOriginalScope=null;
    const GLD_CIUDAD_ETIQUETA={label:c=>c.ciudad_visible};
    const GLD_CUPOS={runtime:n=>n<0?Infinity:n};
    const pubUiConfig261=()=>({ciudades_sin_limite:true});
    const pubUiCruces_=()=>{};
    const setMsg=()=>{throw Error('Unexpected coverage error');};
    const publicidadState={config:{},ciudades:[
      {ciudad_id:'D',ciudad_visible:'Dolores',pais_id:'AR',pais_visible:'Argentina',provincia_id:'BA',provincia_visible:'Buenos Aires',latitud:-36.31,longitud:-57.68},
      {ciudad_id:'C',ciudad_visible:'Castelli',pais_id:'AR',pais_visible:'Argentina',provincia_id:'BA',provincia_visible:'Buenos Aires',latitud:-36,longitud:-57.8},
      ...Array.from({length:6},(_,i)=>({ciudad_id:'X'+i,ciudad_visible:'Ciudad '+i,pais_id:'P'+i,pais_visible:'País '+i,provincia_id:'R'+i,provincia_visible:'Provincia '+i,latitud:0,longitud:i}))
    ]};
    const pub=document.createElement('section');pub.id='publicidad-panel';
    pub.innerHTML='<div id="pub-provincias"></div><div id="pub-ciudades"></div>';document.querySelector('main').append(pub);
    pubUiCiudades_(['D']);
   `});
   const pub=page.locator('#publicidad-panel'),search=pub.locator('input[type=search]');
   const country=pub.locator('#pub-ciudades > details').filter({hasText:'Argentina'}).first();
   for(const term of ['Argentina','Buenos Aires','Dolores','']){
    await search.fill(term);
    assert.deepEqual(await pub.locator('#pub-ciudades').evaluate(el=>[...el.selectedCities]),['D']);
   }
   const expand=async details=>{if(!await details.evaluate(el=>el.open))await details.locator('summary').first().click();};
   await expand(country);
   const province=country.locator('details').filter({hasText:'Buenos Aires'}).first();
   await expand(province);
   await province.getByRole('checkbox',{name:'Buenos Aires',exact:true}).check();
   assert.deepEqual((await pub.locator('#pub-ciudades').evaluate(el=>[...el.selectedCities])).sort(),['C','D']);
   await expand(country);await expand(province);
   await province.getByRole('checkbox',{name:'Buenos Aires',exact:true}).uncheck();
   await expand(country);
   await country.getByRole('checkbox',{name:'Argentina',exact:true}).check();
   assert.deepEqual((await pub.locator('#pub-ciudades').evaluate(el=>[...el.selectedCities])).sort(),['C','D']);
   await expand(country);await expand(province);
   await province.locator('input[value="C"]').check();
   assert.deepEqual((await pub.locator('#pub-ciudades').evaluate(el=>[...el.selectedCities])).sort(),['C','D']);
   await expand(country);await expand(province);
   await province.locator('input[value="C"]').uncheck();
   const radius=pub.locator('[data-pub-radius262]');
   await radius.locator('summary').click();
   const ref=radius.locator('[data-pub-radius-ref262]');
   await page.waitForFunction(()=>Boolean(document.querySelector('[data-pub-radius-ref262]').__gldSearchWrap));
   const refInput=radius.getByRole('combobox',{name:'Ciudad de referencia'});
   const label=radius.locator('label').filter({hasText:'Ciudad de referencia'});
   await label.scrollIntoViewIfNeeded();
   const scroll=await page.evaluate(()=>scrollY);
   await label.click({position:{x:8,y:8}});
   assert.equal(await page.evaluate(()=>scrollY),scroll);
   assert.equal(await refInput.getAttribute('aria-expanded'),'true');
   const geometry=await refInput.evaluate(el=>{const w=el.closest('.gld-search-select-wrap'),a=w.getBoundingClientRect(),b=w.querySelector('.gld-search-select-list').getBoundingClientRect();return {left:Math.abs(a.left-b.left),gap:Math.abs(b.top-a.bottom-3)};});
   assert(geometry.left<2&&geometry.gap<2);
   await refInput.fill('Dolores');await radius.getByRole('option',{name:'Dolores',exact:true}).click();
   assert.equal(await ref.inputValue(),'D');assert.equal(await refInput.getAttribute('aria-expanded'),'false');
   await radius.locator('[data-pub-radius-km262]').selectOption('100');
   await radius.locator('[data-pub-radius-action262="add"]').click();
   assert.deepEqual((await pub.locator('#pub-ciudades').evaluate(el=>[...el.selectedCities])).sort(),['C','D']);
   await radius.locator('[data-pub-radius-action262="remove"]').click();
   assert.deepEqual(await pub.locator('#pub-ciudades').evaluate(el=>[...el.selectedCities]),[]);
   await pub.evaluate(el=>el.remove());
   // Actual commerce markup, including required city and duplicated/empty sede cards.
   const commerce=readFileSync('plataforma/commerce-form.js','utf8');
   await page.addScriptTag({content:commerce});
   const cloneStart=source.indexOf('function addEmptySedeCard('),cloneEnd=source.indexOf('async function deleteSedeCard(',cloneStart);
   assert(cloneStart>=0&&cloneEnd>cloneStart);
   await page.addScriptTag({content:source.slice(cloneStart,cloneEnd)+`
     const gldComprobarCupoSedes198_=()=>true;
     const gldCommerceUpdateAllCounters_=()=>{};
     const gldCopiaEditable=(row,key)=>{const copy={...row};delete copy[key];return copy;};
     const catalogs={segmentos:Array.from({length:7},(_,i)=>({segmento_id:'S'+i,nombre:'Segmento '+i})),categorias:[],ciudades:publicidadState.ciudades,niveles_anunciante:[{nivel_id:'CONFIG_GENERAL_ANUNCIANTES'}],prestaciones:[],acciones:[],nodos:[],actividades:[]};
     window.GLD_CIUDAD_ETIQUETA=GLD_CIUDAD_ETIQUETA;
     const {buildCommerceFieldsMarkup}=GLD_COMMERCE_FORM.create({htmlEscape,gldEditEqual_:()=>true,current:()=>({catalogs,session:{id:'A'},sharedNetworks:true})});
     const form=document.createElement('form');form.id='form-datos-comercio';
     form.innerHTML=buildCommerceFieldsMarkup({segmento_id:'S2'},{},[{sede_id:'OLD',ciudad_id:'D',contacto_publico_elegido:'telefono'}]);document.querySelector('main').append(form);
   `});
   const commerceForm=page.locator('#form-datos-comercio');
   const cards=commerceForm.locator('.commerce-sede-card');
   await page.waitForFunction(()=>Boolean(document.querySelector('#form-datos-comercio select[name=ciudad_id]').__gldSearchWrap));
   await cards.first().evaluate(card=>duplicateSedeCard(card));
   await commerceForm.evaluate(()=>addEmptySedeCard());
   await page.waitForFunction(()=>[...document.querySelectorAll('#form-datos-comercio select[name=ciudad_id]')].every(s=>s.__gldSearchWrap));
   assert.equal(await cards.count(),3);
   const presentation=await commerceForm.evaluate(form=>{
    const all=[...form.querySelectorAll('.gld-search-select-input')];
    const selects=[...form.querySelectorAll('select')].filter(s=>s.__gldSearchWrap);
    return {count:all.length,unique:new Set(all.map(x=>x.id)).size,selects:selects.length,labels:selects.every(s=>s.__gldSearchWrap.querySelector('input').labels?.length),cities:[...form.querySelectorAll('select[name=ciudad_id]')].map(s=>s.value)};
   });
   assert.equal(presentation.count,presentation.selects);assert.equal(presentation.unique,presentation.count);assert(presentation.labels);
   assert.deepEqual(presentation.cities,['D','D','']);
   const emptyCity=cards.last().locator('select[name=ciudad_id]');
   assert.equal(await emptyCity.evaluate(s=>s.checkValidity()),false);
   const emptyInput=cards.last().getByRole('combobox',{name:'CIUDAD'});
   await emptyInput.scrollIntoViewIfNeeded();await emptyInput.click();await emptyInput.fill('Castelli');
   await cards.last().getByRole('option',{name:'Castelli',exact:true}).click();
   assert.equal(await emptyCity.inputValue(),'C');assert.equal(await emptyCity.evaluate(s=>s.checkValidity()),true);
   assert.deepEqual(await commerceForm.locator('select[name=ciudad_id]').evaluateAll(ss=>ss.map(s=>s.value)),['D','D','C']);
   await commerceForm.evaluate(el=>el.remove());
   // Dynamic templates used by Activities and Events: actual functions, supplied local catalogues.
   const cut=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+1);assert(i>=0&&j>i);return source.slice(i,j);};
   await page.addScriptTag({content:cut('function actividadesCrearHorarioCard_(','function actividadesAgregarHorario_(')+cut('function eventProgramacionCard_(','function renderEventProgramacion_(')+`
    const localOptions=(selected='')=>['<option value="">Elegir</option>',...publicidadState.ciudades.map(c=>'<option value="'+c.ciudad_id+'"'+(selected===c.ciudad_id?' selected':'')+'>'+c.ciudad_visible+'</option>')].join('');
    const actividadesState={ciudades:publicidadState.ciudades};
    const actividadesOptionEscape_=htmlEscape,actividadesCiudadOptions_=localOptions,actividadesLugarOptions_=(tipo,city,selected)=>localOptions(selected),actividadesDiaOptions_=()=>Array.from({length:7},(_,i)=>'<option value="'+i+'">Día '+i+'</option>').join('');
    const eventProgramacionNormalize_=row=>row,eventProgramacionKeyFromRow_=()=>'',eventProgramacionCiudadOptions_=localOptions,eventProgramacionLugarOptions_=(city,selected)=>localOptions(selected),eventProgramacionLugarByKey_=()=>null;
    const EVENT_VIRTUAL_CITY='VIRTUAL',EVENT_VIRTUAL_PLACE='VIRTUAL';
    const eventScopeRender145=()=>{};
    const activity=document.createElement('section');activity.id='dynamic-activity';activity.append(actividadesCrearHorarioCard_({modalidad:'PRESENCIAL',tipo_lugar:'LUGAR',ciudad_id:'D'}));document.querySelector('main').append(activity);
    const event=document.createElement('section');event.id='dynamic-event';event.append(eventProgramacionCard_({ciudad_id:'D',fecha:'',actividad:'',hora_desde:'',hora_hasta:'',url_virtual:'',direccion:'',detalle:'',observaciones:''},0));document.querySelector('main').append(event);
   `});
   for(const selector of ['#dynamic-activity .act-h-ciudad','#dynamic-activity .act-h-lugar','#dynamic-activity .act-h-dia','#dynamic-event .evp-ciudad','#dynamic-event .evp-lugar']){
    const native=page.locator(selector);
    await page.waitForFunction(q=>Boolean(document.querySelector(q)?.__gldSearchWrap),selector);
    const owner=await native.evaluate(s=>s.__gldSearchWrap.querySelector('input').id);
    const input=page.locator('input[id='+JSON.stringify(owner)+']'),label=page.locator('label[for='+JSON.stringify(owner)+']');
    await label.scrollIntoViewIfNeeded();const y=await page.evaluate(()=>scrollY);
    await label.click({position:{x:8,y:8}});
    assert.equal(await input.getAttribute('aria-expanded'),'true',selector);
    assert.equal(await page.evaluate(()=>scrollY),y,selector);
    const term=selector.endsWith('dia')?'Día 3':'Castelli';
    await input.fill(term);await input.press('ArrowDown');await input.press('Enter');
    assert.equal(await native.inputValue(),selector.endsWith('dia')?'3':'C',selector);
   }
   await page.evaluate(()=>{document.getElementById('dynamic-activity').remove();document.getElementById('dynamic-event').remove();});
   // Recheck required validity, disabled options, keyboard, and dynamically inserted labels.
   await page.evaluate(()=>{
    const section=document.createElement('section');
    section.innerHTML='<label>Dinámico</label><select required multiple><option value="x" disabled>Excluida</option><option value="y">Válida</option></select>';
    document.querySelector('main').append(section);
   });
   const dyn=page.locator('main section').last(),n=dyn.locator('select'),i=dyn.locator('input');
   await i.waitFor();
   assert.equal(await n.evaluate(s=>s.checkValidity()),false);
   await dyn.locator('label').click();
   assert.equal(await i.getAttribute('aria-required'),'true');
   assert.equal(await i.getAttribute('aria-invalid'),'true');
   assert(await dyn.locator('[role=alert]').isVisible());
   assert.equal(await dyn.locator('[role=option]').count(),1);
   await i.press('ArrowDown');await i.press('Enter');
   assert.equal(await n.evaluate(s=>s.checkValidity()),true);
   assert.equal(await i.getAttribute('aria-invalid'),null);
   await dyn.locator('.gld-search-select-chip button').click();
   assert.equal(await n.evaluate(s=>s.value),'');
   assert.equal(await n.evaluate(s=>s.checkValidity()),false);
   assert.deepEqual(requests,[],'No network from shared selector interactions');
   console.log(viewport.width+'px: '+consumers.length+' native selector consumers checked, including exclusion, dynamic catalogues, labels, position, keyboard, selection and disabled state; zero requests in isolated component.');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
