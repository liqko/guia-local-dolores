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
    await target.click();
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
   assert.equal(await dyn.locator('[role=option]').count(),1);
   await i.press('ArrowDown');await i.press('Enter');
   assert.equal(await n.evaluate(s=>s.checkValidity()),true);
   await dyn.locator('.gld-search-select-chip button').click();
   assert.equal(await n.evaluate(s=>s.value),'');
   assert.equal(await n.evaluate(s=>s.checkValidity()),false);
   assert.deepEqual(requests,[],'No network from shared selector interactions');
   console.log(viewport.width+'px: '+consumers.length+' native selector consumers checked, including exclusion, dynamic catalogues, labels, position, keyboard, selection and disabled state; zero requests in isolated component.');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
