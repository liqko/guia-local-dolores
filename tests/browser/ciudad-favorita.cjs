const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const html = require('node:fs').readFileSync('plataforma/carcasa.html','utf8');
async function run(){
  const browser=await chromium.launch({executablePath:process.env.GLD_CHROME,args:['--no-sandbox']});
  try{
    const page=await browser.newPage();
    const start=html.indexOf('<div id="gldCityPrefOverlay"');
    await page.setContent(html.slice(start,html.indexOf('<script>',start)));
    const code=html.indexOf('async function gldShowCityPreferencePrompt');
    await page.addScriptTag({content:html.slice(code,html.indexOf("if(document.readyState",code))});
    for(const width of [390,1280]){
      await page.setViewportSize({width,height:800});
      for(const [known,stored,visible] of [[true,true,false],[false,false,true],[null,true,false],[null,false,true],[null,'error',false]]){
        const result=await page.evaluate(async({known,stored})=>{
          const pending={ts:1,suscriptor_id:'S',ciudad_anterior_id:'A'};
          if(known!==null)Object.assign(pending,{ciudad_destino_id:'B',es_favorita:known});
          Object.assign(window,{
            gldReadCityChangePending:()=>pending,gldGetSubscriberSession:()=>({suscriptor_id:'S'}),
            gldGetSubscriberToken:()=>'token',gldCityPrefWasSkipped:()=>false,
            GLD_SUSCRIPTORES_API:'https://local.invalid/suscriptores',gldClearCityChangePending:()=>{}
          });
          const calls=[];
          window.fetch=async(url,opts)=>{
            calls.push(opts.body?JSON.parse(opts.body).action:url.search);
            if(stored==='error')throw Error('offline');
            return Response.json({success:true,favoritos:[{tipo:'CIUDAD',referencia_id:stored?'B':'C'}]});
          };
          const prompt=gldShowCityPreferencePrompt('B','Dolores');
          const button=document.querySelector('#gldCityPrefFavorite');
          const initial=button.hidden;
          await prompt;
          const shown=!!button.getClientRects().length;
          button.click();
          return {initial,shown,calls};
        },{known,stored});
        assert.equal(result.initial,known!==false);
        assert.equal(result.shown,visible);
        assert.deepEqual(result.calls,[...(known===null?['?action=favoritos&tipo=CIUDAD']:[]),...(visible?['agregar_favorito']:[])]);
      }
      console.log('PASS',width,'px · 5 casos');
    }
  }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1});
