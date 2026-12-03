'use strict';
// Navigate through native disclosure controls without bypassing UI permissions.
async function reveal(page, target, timeout=30000) {
  const end=Date.now()+timeout;
  while(Date.now()<end){
    if(await target.isVisible())return;
    if(await target.count()===1){
      const ancestors=await target.evaluate(el=>{
        const ids=[];
        for(let p=el.parentElement;p;p=p.parentElement)
          if(p.tagName==='DETAILS'&&!p.open&&p.id)ids.unshift(p.id);
        return ids;
      });
      for(const id of ancestors){
        const summary=page.locator('details[id='+JSON.stringify(id)+']:not([open]) > summary');
        if(await summary.isVisible())await summary.click({timeout:Math.max(1,end-Date.now())});
      }
    }
    if(await target.isVisible())return;
    await page.waitForTimeout(50);
  }
  await target.waitFor({state:'visible',timeout:1});
}
async function openAdvertiser(page,{tab,timeout=30000}={}){
  const dashboard=page.locator('#panel-dashboard.active');
  const chooser=page.locator('#panel-seleccionar-anunciante.active #anunciantes-autorizados-lista button').first();
  await dashboard.or(chooser).first().waitFor({state:'attached',timeout});
  if(!await dashboard.isVisible()){
    await reveal(page,chooser,timeout);
    // Existing fixture selects the sole or first authorized advertiser via its actual UI.
    await chooser.click({timeout});
  }
  await dashboard.waitFor({state:'visible',timeout});
  if(tab){
    const target=dashboard.locator(tab);
    await reveal(page,target,timeout);
    await target.click({timeout});
  }
}
module.exports={reveal,openAdvertiser};
