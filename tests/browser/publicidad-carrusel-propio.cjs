const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES+'/playwright':'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.GLD_CHROME||process.env.CHROME_PATH||undefined,args:['--no-sandbox']});
 try{
  for(const name of ['anunciantes','eventos','actividades'])for(const width of [390,1280]){
   const mobile=width===390,ctx=await browser.newContext({viewport:{width,height:900},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
   try{
    const page=await ctx.newPage(),source=fs.readFileSync('plataforma/'+name+'.html','utf8'),styles=[...source.matchAll(/<style\b[^>]*>[\s\S]*?<\/style>/gi)].map(m=>m[0]).join('');
    assert(styles.includes('.banner-media'),name);
    const calls=[];
    await page.route('**/*',route=>{
     const url=new URL(route.request().url());
     if(url.hostname==='fixture.invalid'&&url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">'+styles+'<main id="fixture"></main>'});
     if(url.hostname==='fixture.invalid'&&url.pathname.startsWith('/image/'))return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="240" height="400"><rect width="240" height="400" fill="salmon"/></svg>'});
     calls.push(url.href);return route.abort();
    });
    await page.goto('https://fixture.invalid/');
    await page.addScriptTag({path:'plataforma/publicidad-distribucion.js'});
    for(const count of [3,4,5]){
     await page.evaluate(count=>{
      const D=window.GLD_PUBLICIDAD,media=[1,2].flatMap(conjunto=>Array.from({length:count},(_,i)=>({conjunto,url:'https://fixture.invalid/image/'+conjunto+'-'+i+'.svg'})));
      const ad={publicidad_id:'A',anunciante_id:'A',nivel:6,formato:'CARRUSEL',rotacion_creatividades:true,media};
      const seq=D.sequence([ad],2);if(seq.some((row,i)=>row.media_items.length!==count||row.media_items.some(m=>m.conjunto!==i+1)))throw Error('Rotación de conjuntos');
      const shared=D.sequence(['B','C'].map(id=>({publicidad_id:id,anunciante_id:id,nivel:6,formato:'IMAGEN',media:[{url:media[0].url}]})),1)[0];
      if(shared.shared.length!==2||D.render(shared,0).includes('data-gld-own-carousel'))throw Error('Carrusel compartido alterado');
      document.getElementById('fixture').innerHTML=D.render(seq[0],0);D.init();D.init();
     },count);
     const track=page.locator('[data-gld-own-track]'),prev=page.locator('[data-gld-own-step="-1"]'),next=page.locator('[data-gld-own-step="1"]'),position=page.locator('[data-gld-own-position]');
     assert.equal(await track.locator('img').count(),count);
     // Comprobar geometría efectiva del área útil, no la serialización CSS del motor.
     const geometry=({i,count})=>{
      const t=document.querySelector('[data-gld-own-track]'),r=t.getBoundingClientRect(),w=t.clientWidth,left=r.left+t.clientLeft,top=r.top+t.clientTop,right=left+w,bottom=top+t.clientHeight,epsilon=2;
      const images=[...t.children],rects=images.map(img=>img.getBoundingClientRect()),a=rects[i],img=images[i];
      const near=(x,y)=>Math.abs(x-y)<epsilon;
      return w>0&&images.length===count&&img.complete&&img.naturalWidth>0&&img.naturalHeight>0&&
       getComputedStyle(img).objectFit==='contain'&&a.height>0&&near(a.left,left)&&near(a.right,right)&&
       a.top>=top-epsilon&&a.bottom<=bottom+epsilon&&near(t.scrollLeft,i*w)&&near(t.scrollWidth,count*w)&&
       rects.every((b,j)=>near(b.width,w)&&near(b.left,a.left+(j-i)*w)&&(j===i||b.right<=left+epsilon||b.left>=right-epsilon))&&
       document.querySelector('[data-gld-own-position]').textContent===(i+1)+' / '+count;
     };
     const verify=async i=>{
      try{await page.waitForFunction(geometry,{i,count},{timeout:6000});}
      catch(error){
       const state=await track.evaluate(t=>({scrollLeft:t.scrollLeft,clientWidth:t.clientWidth,scrollWidth:t.scrollWidth,rect:t.getBoundingClientRect().toJSON(),images:[...t.children].map(img=>({rect:img.getBoundingClientRect().toJSON(),loaded:img.complete,naturalWidth:img.naturalWidth})),position:t.parentElement.querySelector('[data-gld-own-position]').textContent}));
       throw new Error(name+' '+width+' '+count+' imágenes, posición '+(i+1)+': '+JSON.stringify(state),{cause:error});
      }
      assert.equal(await position.textContent(),(i+1)+' / '+count);
      assert.equal(await prev.isDisabled(),i===0);assert.equal(await next.isDisabled(),i===count-1);
     };
     await verify(0);
     // Reproducir el centrado anterior y exigir que la misma prueba lo rechace.
     await track.evaluate(t=>{t.style.justifyContent='center';t.scrollLeft=0;});
     assert.equal(await page.evaluate(geometry,{i:0,count}),false,'Debe detectar imágenes inaccesibles por centrado');
     await track.evaluate(t=>{t.style.justifyContent='flex-start';t.scrollLeft=0;});
     await verify(0);
     for(let i=1;i<count;i++){await next.click();await verify(i);}
     for(let i=count-2;i>=0;i--){await prev.click();await verify(i);}
     if(mobile){
      await track.scrollIntoViewIfNeeded();const rect=await track.boundingBox(),y=rect.y+Math.min(rect.height/2,150),cdp=await ctx.newCDPSession(page);
      const swipe=async direction=>{
       const start=rect.x+rect.width*(direction===1?.85:.15),end=rect.x+rect.width*(direction===1?.15:.85);
       await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:start,y}]});
       for(let step=1;step<=12;step++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start+(end-start)*step/12,y}]});await page.waitForTimeout(25);}
       // Soltar sin inercia que salte más de una imagen.
       await page.waitForTimeout(180);
       await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      };
      try{
       for(let i=1;i<count;i++){await swipe(1);await verify(i);}
       for(let i=count-2;i>=0;i--){await swipe(-1);await verify(i);}
      }finally{await cdp.detach();}
     }else{
      await track.focus();
      for(let i=1;i<count;i++){await track.press('ArrowRight');await verify(i);}
      for(let i=count-2;i>=0;i--){await track.press('ArrowLeft');await verify(i);}
     }
     console.log('PASS',name,width,count+' imágenes, ida y vuelta, geometría y controles');
    }
    assert.equal(calls.filter(url=>/firestore|workers\.dev|cloudflare|\/api\//i.test(url)).length,0);
    console.log('PASS carrusel propio',name,width,'3, 4, 5 imágenes; navegación, rotación y compartido');
   }finally{await ctx.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
