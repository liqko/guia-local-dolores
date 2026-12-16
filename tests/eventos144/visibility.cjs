const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=__dirname+'/../..';
const html=fs.readFileSync(root+'/plataforma/eventos.html','utf8');
function fn(source,name){const start=source.indexOf('function '+name+'(');assert(start>=0,name);const body=source.indexOf('{',start);let depth=1,i=body+1;for(;depth;i++){if(source[i]==='{')depth++;if(source[i]==='}')depth--;}return source.slice(start,i);}
const now=new Date(2026,9,26,18);
class Clock extends Date{constructor(...args){super(...(args.length?args:[now.getTime()]));}static now(){return now.getTime();}}
const ctx=vm.createContext({Date:Clock});
vm.runInContext(['parseToDate','isPastDate','getFechaDesdeRaw','getFechaHastaRaw','eventMatchesCity'].map(n=>fn(html,n)).join('\n'),ctx);
const city='DOL (BUE - ARG)';
const visible=e=>!ctx.isPastDate(ctx.getFechaDesdeRaw(e),ctx.getFechaHastaRaw(e))&&ctx.eventMatchesCity(e,city);
assert(visible({ciudad_id:'VIRTUAL',fecha_desde:'2027-02-23'}));
assert(!visible({ciudad_id:city,fecha_desde:'2026-10-24',fecha_hasta:''}));
assert(!visible({ciudad_id:'VIRTUAL',fecha_desde:'2026-10-25'}));
assert(visible({ciudad_id:city,fecha_desde:'2026-10-26'}));
assert(visible({ciudad_id:city,fecha_desde:'2026-10-24',fecha_hasta:'2026-10-28'}));
assert(!visible({ciudad_id:'OTRA CIUDAD',fecha_desde:'2027-02-23'}));
assert.equal((html.match(/eventMatchesCity\(ev, /g)||[]).length,3); // declaration + both screen filters
for(const file of ['anunciantes.html','carcasa.html']){
 const source=fs.readFileSync(root+'/plataforma/'+file,'utf8');
 const c=vm.createContext({Date:Clock});
 vm.runInContext(fn(source,'parseEventDate')+'\n'+fn(source,'eventIsActive'),c);
 assert(!c.eventIsActive({fecha_desde:'2026-10-24',fecha_hasta:''}));
 assert(c.eventIsActive({fecha_desde:'2027-02-23',ciudad_id:'VIRTUAL'}));
}
for(const [,script]of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(script.trim())new vm.Script(script);
console.log('PASS: future virtual event visible; expired physical/virtual hidden; today and ongoing retained; other physical city excluded; both filters shared; advertiser cards agree; inline JavaScript parses.');

{

 // Instagram: ambas modalidades comparten iframe, sin navegación ni altura fija.
 const attrs={};
 const fakeFrame={style:{},setAttribute(k,v){attrs[k]=v;}};
 const otherFrame={style:{},contentWindow:{}};
 fakeFrame.contentWindow={};
 const ig=vm.createContext({document:{createElement(tag){assert.equal(tag,'iframe');return fakeFrame;},querySelectorAll(sel){assert.equal(sel,'iframe.ig-embed-frame');return [fakeFrame,otherFrame];}}});
 vm.runInContext(['createInstagramFrame','resizeInstagramFrame'].map(n=>fn(html,n)).join('\n'),ig);
 assert.equal(ig.createInstagramFrame(),fakeFrame);
 assert.equal(fakeFrame.loading,'lazy');
 assert.equal(fakeFrame.tabIndex,-1);
 assert.equal(attrs.sandbox,'allow-scripts allow-same-origin');
 assert.equal(attrs.title,'Publicación de Instagram');
 assert.match(fakeFrame.className,/ig-embed-frame/);
 const send=(origin,source,data)=>ig.resizeInstagramFrame({origin,source,data});
 const measure=height=>({type:'MEASURE',details:{height}});
 for(const [origin,source,data] of [
   ['https://example.org',fakeFrame.contentWindow,measure(900)],
   ['https://www.instagram.com',{},measure(900)],
   ['https://www.instagram.com',fakeFrame.contentWindow,'invalid'],
   ['https://www.instagram.com',fakeFrame.contentWindow,measure(999999)],
   ['https://www.instagram.com',fakeFrame.contentWindow,measure(-1)],
   ['https://www.instagram.com',fakeFrame.contentWindow,measure('900')],
   ['https://www.instagram.com',fakeFrame.contentWindow,{type:'OTHER',details:{height:900}}]
 ])send(origin,source,data);
 assert.equal(fakeFrame.style.height,undefined);
 send('https://www.instagram.com',fakeFrame.contentWindow,JSON.stringify(measure(841.2)));
 assert.equal(fakeFrame.style.height,'842px');
 assert.equal(otherFrame.style.height,undefined);
 send('https://www.instagram.com',fakeFrame.contentWindow,measure(540));
 assert.equal(fakeFrame.style.height,'540px');
 for(const name of ['mountInstagramEmbedNonClickable','mountFreeInstagramToggle'])assert.match(fn(html,name),/createInstagramFrame\(\)/);
 assert.match(html,/\.free-instagram-panel \.ig-embed-frame,\.ig-embed-box \.ig-embed-frame\s*\{\s*height:auto;aspect-ratio:9\/20;pointer-events:none;/);
 console.log('PASS: Instagram read-only shared frame, responsive fallback, validated height and frame isolation.');

}
