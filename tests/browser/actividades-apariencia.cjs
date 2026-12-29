const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { chromium } = require('playwright');

const source=readFileSync('plataforma/login.html','utf8');
const read=p=>readFileSync('plataforma/'+p,'utf8');
function part(start,end){
  const i=source.indexOf(start),j=source.indexOf(end,i+start.length);
  assert(i>=0&&j>i,start);
  return source.slice(i,j);
}
const styles=Array.from(source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi),m=>m[1]).join('\n');
const activity=part('<div id="actividades-panel"','<!-- Publicidad -->');
const script=[
  part('function htmlEscape(s)','\n'),
  part('function gldRevisionEstado_(','function gldSolicitarRevision_('),
  part('function actividadesOptionEscape_(','function actividadesSelectedContactSede_('),
  part('function actividadesLugarLabel_(','// Sólo se eliminan claves propias.'),
  part('function actividadesRefreshLocal_(','function actividadesHorarioPayload_('),
  part('function publicacionPausada(','function promoGet('),
  part('function pubUiEsc_(','const pubDrafts262='),
  part('function pubUiTypeIndicators262(','function pubUiApplyAuthorizedScope_('),
  part('function promoRefreshLocal_(','function promoUpsertLocal_('),
  part('function eventRefreshLocal_(','function eventUpsertLocal_(')
].join('\n');

async function run(){
  const browser=await chromium.launch({executablePath:process.env.GLD_CHROME,args:['--no-sandbox']});
  try{
    for(const width of [1280,390,320]){
      const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
      const unexpected=[];
      try{
        await page.route('**/*',route=>{
          if(route.request().url()==='https://fixture.invalid/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+styles+'</style></head><body><main class="container" id="panel-dashboard">'+activity+'<div id="promos-status"></div><div id="eventos-status"></div><div id="pub-contratacion-resumen"></div></main></body></html>'});
          unexpected.push(route.request().url());return route.abort();
        });
        await page.goto('https://fixture.invalid/');
        await page.addScriptTag({content:read('apariencia.js')});
        await page.addScriptTag({content:read('cupos.js')});
        await page.addScriptTag({content:read('ciudad-etiqueta.js')});
        await page.addScriptTag({content:`
          let actividadesState={ciudades:[],sedes:[],lugares:[],actividades:[],cupo:{}};
          const publicidadState={config:{},cupo:{},publicidades:[]},promoState={},sesion={};
          function renderPromosList(){} function renderEventsList(){}
          ${script}
          document.getElementById('actividades-panel').classList.remove('hidden-panel');
          actividadesAgregarHorario_({actividad_horario_id:'h1',tipo_lugar:'OTRO',dia_semana:'LUNES',hora_desde:'10:00',lugar_texto:'Estudio',direccion:'Calle 1'});
          window.runQuotas=()=>{
            const st=document.getElementById('actividades-status'),out=[];
            const rows=[{actividad_id:'a',nombre:'Yoga',estado:'ACTIVA'},{actividad_id:'b',nombre:'Danza',estado:'PAUSADA',activo:false}];
            for(const [max,totalMax] of [[-1,-1],[-1,0],[-1,8],[Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER*2],[3,6],[0,0]]){
              actividadesState.actividades=rows;actividadesState.cupo={max,totalMax,activas:1,total:2};
              actividadesRenderLista_();const initial=st.textContent;
              actividadesRefreshLocal_(rows);out.push([initial,st.textContent]);
            }
            const promos=[],events=[];
            for(const max of [-1,Number.MAX_SAFE_INTEGER,3,0]){
              sesion.promos_cant=max;sesion.eventos_cant=max;
              promoRefreshLocal_([]);eventRefreshLocal_([]);
              promos.push(document.getElementById('promos-status').textContent);
              events.push(document.getElementById('eventos-status').textContent);
            }
            publicidadState.cupo={activas_max:-1,guardadas_max:-1,activas:2,guardadas:3};
            pubUiScopeSummary_();
            return {out,promos,events,pub:document.getElementById('pub-contratacion-resumen').textContent,
              limits:[-1,0,3,Number.MAX_SAFE_INTEGER].map(max=>{const q=calcularCupoPublicacion([],max);return [q.max,q.totalMax,q.puedeCrear,q.puedeActivar]})};
          };
        `});
        const q=await page.evaluate(()=>window.runQuotas());
        const expected=[
          'Cupo asignado: Ilimitado | Activas: 1 | Disponibles: Ilimitado | Pausadas: 1 | Cupo de guardado: Ilimitado | Guardadas: 2 | Disponibles para guardar: Ilimitado',
          'Cupo asignado: Ilimitado | Activas: 1 | Disponibles: Ilimitado | Pausadas: 1 | Cupo de guardado: 0 | Guardadas: 2 | Disponibles para guardar: 0',
          'Cupo asignado: Ilimitado | Activas: 1 | Disponibles: Ilimitado | Pausadas: 1 | Cupo de guardado: 8 | Guardadas: 2 | Disponibles para guardar: 6',
          'Cupo asignado: Ilimitado | Activas: 1 | Disponibles: Ilimitado | Pausadas: 1 | Cupo de guardado: Ilimitado | Guardadas: 2 | Disponibles para guardar: Ilimitado',
          'Cupo asignado: 3 | Activas: 1 | Disponibles: 2 | Pausadas: 1 | Cupo de guardado: 6 | Guardadas: 2 | Disponibles para guardar: 4',
          'Sin cupo configurado.'
        ];
        assert.deepEqual(q.out,expected.map(x=>[x,x]));
        assert.deepEqual(q.promos,q.events);
        assert.match(q.promos[0],/Cupo asignado: Ilimitado.*Disponibles: Ilimitado/);
        assert.match(q.promos[1],/Cupo de guardado: Ilimitado/);
        assert.match(q.promos[2],/Cupo asignado: 3.*Cupo de guardado: 6/);
        assert.match(q.promos[3],/Cupo asignado: 0/);
        assert.equal((q.pub.match(/Ilimitado/g)||[]).length,5);
        assert.deepEqual(q.limits,[[0,0,false,false],[0,0,false,false],[3,6,true,true],[Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER*2,true,true]]);
        for(const theme of ['light','dark']){
          const v=await page.evaluate(theme=>{
            GLDApariencia.set(theme);
            const card=document.querySelector('.act-horario-card'),label=card.querySelector('label'),title=card.querySelector('.act-horario-head strong'),field=card.querySelector('select'),banner=document.querySelector('#actividades-panel .info-banner');
            const style=e=>{const s=getComputedStyle(e);return {background:s.backgroundColor,border:s.borderTopColor,color:s.color}};
            return {card:style(card),title:style(title),label:style(label),field:style(field),banner:style(banner),
              overflow:card.scrollWidth>card.clientWidth+1||document.documentElement.scrollWidth>innerWidth+1};
          },theme);
          const dark=theme==='dark';
          assert.equal(v.card.background,dark?'rgb(32, 43, 53)':'rgb(250, 250, 250)');
          assert.equal(v.card.border,dark?'rgb(82, 103, 120)':'rgb(221, 221, 221)');
          assert.equal(v.title.color,dark?'rgb(230, 237, 243)':'rgb(38, 50, 56)');
          assert.equal(v.label.color,v.title.color);
          assert.equal(v.field.color,v.title.color);
          assert.equal(v.banner.color,v.title.color);
          assert.equal(v.overflow,false,JSON.stringify(v));
          console.log('Actividades / cupos compartidos: '+width+'px '+theme+' OK');
        }
        const card=page.locator('.act-horario-card');
        await card.locator('.act-h-modalidad').selectOption('VIRTUAL');
        assert.equal(await card.locator('.act-h-virtual-wrap').evaluate(e=>e.hidden),false);
        assert.equal(await card.locator('.act-h-lugar-wrap').evaluate(e=>e.hidden),true);
        await card.getByRole('button',{name:'Quitar'}).click();
        assert.equal(await card.count(),0);
        assert.deepEqual(unexpected,[]);
      }finally{await page.close();}
    }
  }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
