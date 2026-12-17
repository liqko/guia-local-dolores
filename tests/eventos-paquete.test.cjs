const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const source=readFileSync('plataforma/eventos.html','utf8');
const start=source.indexOf('          (async()=>{',source.indexOf('async function iniciarModuloEventos'));
const end=source.indexOf('})(),',start)+4;
assert(start>=0&&end>start);
const expression=source.slice(start,end);
for(const granted of [false,true])test('Eventos: '+(granted?'la autorización +18 mantiene lectura protegida':'la copia pública evita consultar Eventos'),async()=>{
 let bookReads=0,network=0;
 const publicResponse={success:true,events:[]},protectedResponse={success:true,events:[]};
 const c=vm.createContext({window:{GLD_ADULT:{hasGrant:()=>granted},GLD_PAQUETE_CIUDAD:{get:async()=>{bookReads++;return {modules:{events:publicResponse}};}}},ciudadContexto:{ciudad_id:'DOL (BUE - ARG)'},eventsEndpointCiudad:'https://login.liqkoargentina.workers.dev/events-new',fetchJsonConTimeout:async()=>{network++;return protectedResponse;}});
 assert.equal(await vm.runInContext(expression,c),granted?protectedResponse:publicResponse);
 assert.equal(network,Number(granted));assert.equal(bookReads,Number(!granted));
});

const revealStart=source.indexOf('    let protectedEvents=null;');
const revealEnd=source.indexOf('    window.GLD_ADULT.onReveal(revealAdultEvent);',revealStart);
assert(revealStart>=0&&revealEnd>revealStart);
const revealSource=source.slice(revealStart,revealEnd);
test('Eventos +18 sustituye únicamente la tarjeta solicitada, conserva página y reutiliza la concesión',async()=>{
 const rows=[{evento_id:'A',ciudad_id:'D'},{evento_id:'B',ciudad_id:'D'},{evento_id:'C',ciudad_id:'D',bloqueado18:true}];
 const base=[{evento_id:'X'},...rows.map(r=>({...r,bloqueado18:true}))];
 let reads=0,refresh=0,valid=true;
 const c=vm.createContext({eventosData:base.slice(),eventosFiltrados:base.slice(),currentPage:3,
  eventsEndpointCiudad:'/events-new',ciudadContexto:{ciudad_id:'D'},fetchJsonConTimeout:async()=>{reads++;return {success:true,events:rows};},
  eventMatchesCity:(e,city)=>e.ciudad_id===city,isPastDate:()=>false,getFechaDesdeRaw:()=>'',getFechaHastaRaw:()=>'',buildEventCardElement:(row,index)=>({row,index,parentElement:{}}),GLD_CARD_IMAGES:{refresh:()=>refresh++}});
 vm.runInContext(revealSource,c);
 const card=id=>({dataset:{gldAdultEvent:id,gldAdultIndex:'2'},isConnected:true,replaced:null,replaceWith(n){this.replaced=n;this.isConnected=false;}});
 const guard=()=>valid;
 const first=card('A'),second=card('B');
 await c.revealAdultEvent(first,guard);await c.revealAdultEvent(second,guard);
 assert.equal(first.replaced.row.evento_id,'A');assert.equal(first.replaced.index,2);assert.equal(second.replaced.row.evento_id,'B');
 assert.equal(reads,1);assert.equal(refresh,2);assert.equal(c.currentPage,3);assert.deepEqual(Array.from(c.eventosFiltrados,e=>e.evento_id),['X','A','B','C']);
 const denied=card('C');await assert.rejects(c.revealAdultEvent(denied,guard));assert.equal(denied.replaced,null);
 valid=false;await assert.rejects(c.revealAdultEvent(card('A'),guard));
 const removed=card('A');removed.isConnected=false;valid=true;await assert.rejects(c.revealAdultEvent(removed,guard));
 assert.equal(refresh,2);
});
test('Eventos +18 descarta respuesta tardía si se pierde la autorización durante la lectura',async()=>{
 let valid=true,refresh=0;
 const locked={evento_id:'A',bloqueado18:true};
 const c=vm.createContext({eventosData:[locked],eventosFiltrados:[locked],eventsEndpointCiudad:'/events-new',ciudadContexto:{ciudad_id:'D'},fetchJsonConTimeout:async()=>{valid=false;return {success:true,events:[{evento_id:'A',ciudad_id:'D'}]};},GLD_CARD_IMAGES:{refresh:()=>refresh++}});
 vm.runInContext(revealSource,c);
 const card={dataset:{gldAdultEvent:'A'},isConnected:true,replaceWith(){throw Error('No debe sustituir');}};
 await assert.rejects(c.revealAdultEvent(card,()=>valid),/no vigente/);
 assert.equal(c.eventosData[0],locked);assert.equal(refresh,0);
});
