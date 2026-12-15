(function(root){
 'use strict';const TTL=24*60*60*1000;
 function scope(row){const tipo=String(row?.tipo||'GENERAL').trim().toUpperCase();return ['GENERAL','NACIONAL','PROVINCIAL','LOCAL'].includes(tipo)?tipo:'';}
 const norm=v=>String(v??'').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const scopeColors={GENERAL:'#3279bf',NACIONAL:'#26804a',PROVINCIAL:'#b87b19',LOCAL:'#8b63b5'};
 const scopeNames={GENERAL:'General',NACIONAL:'Nacional',PROVINCIAL:'Provincial',LOCAL:'Local'};
 const localDay=()=>new Date(Date.now()-3*3600000).toISOString().slice(0,10);
 const dateLabel=raw=>raw.split('-').reverse().join('/');
 const days=(start,n)=>Array.from({length:n},(_,i)=>new Date(Date.parse(start+'T00:00:00Z')+i*86400000).toISOString().slice(0,10));
 function range(period,today=localDay()){
  if(period==='upcoming')return days(today,30);
  const year=Number(today.slice(0,4));
  if(period==='year')return days(year+'-01-01',(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/86400000);
  const m=Number(period);if(!Number.isInteger(m)||m<1||m>12)return [];
  return days(year+'-'+String(m).padStart(2,'0')+'-01',new Date(Date.UTC(year,m,0)).getUTCDate());
 }
 function matchesParts(row,year,month,day,weekday,management=false){
  const type=norm(row.tipo_fecha),legacy=String(row.fecha||'').match(/^(\d{1,2})[/-](\d{1,2})(?:[/-]\d{2,4})?$/),iso=String(row.fecha||'').match(/^\d{4}-(\d{1,2})-(\d{1,2})/);
  const m=Number(row.mes||(management&&type==='FIJA'&&(legacy?.[2]||iso?.[1]))),d=Number(row.dia||(management&&type==='FIJA'&&(legacy?.[1]||iso?.[2])));
  if(m!==month)return false;
  if(type==='FIJA')return d===day;
  if(type!=='MOVIL')return false;
  const names={DOMINGO:0,LUNES:1,MARTES:2,MIERCOLES:3,JUEVES:4,VIERNES:5,SABADO:6},raw=norm(row.dia_semana),wanted=Object.hasOwn(names,raw)?names[raw]:raw===''&&management?-1:Number(raw);
  if(wanted!==weekday)return false;
  return norm(row.semana_mes)==='ULTIMA'?day+7>new Date(Date.UTC(year,month,0)).getUTCDate():Number(row.semana_mes)===Math.floor((day-1)/7)+1;
 }
 function matches(row,date){if(!scope(row)||scope(row)==='NACIONAL'&&!row.pais_id||row.activo===false)return false;return matchesParts(row,date.getFullYear(),date.getMonth()+1,date.getDate(),date.getDay());}
 function matchesDay(row,day){const d=new Date(day+'T00:00:00Z');return matchesParts(row,d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate(),d.getUTCDay(),true);}
 function occurrences(rows,period,today=localDay()){
  const result=[],byMonth=new Map();for(const row of rows){const fixed=String(row.fecha||'').match(/^(\d{1,2})[/-](\d{1,2})(?:[/-]\d{2,4})?$/),iso=String(row.fecha||'').match(/^\d{4}-(\d{1,2})-(\d{1,2})/),month=Number(row.mes||fixed?.[2]||iso?.[1]);if(!byMonth.has(month))byMonth.set(month,[]);byMonth.get(month).push(row);}
  for(const day of range(period,today))for(const row of byMonth.get(Number(day.slice(5,7)))||[])if(matchesDay(row,day))result.push({day,row});
  return result.sort((a,b)=>a.day.localeCompare(b.day)||String(a.row.nombre||'').localeCompare(String(b.row.nombre||''),'es'));
 }
 // Preserve distinct catalog identities, including homonymous records; only repeated IDs collapse.
 function territoryOptions(rows,idOf,labelOf,saved=[]){
  const options=new Map();for(const row of rows||[]){const id=String(idOf(row)||'');if(id&&!options.has(id))options.set(id,{id,label:String(labelOf(row)||'Territorio sin nombre'),active:row.activo!==false&&row.activa!==false});}
  for(const raw of saved){const id=String(raw);if(id&&!options.has(id))options.set(id,{id,label:'Territorio no disponible',active:false});}
  const list=[...options.values()].sort((a,b)=>a.label.localeCompare(b.label,'es',{sensitivity:'base'})||a.id.localeCompare(b.id));
  const counts=new Map(),seen=new Map();for(const o of list){const k=norm(o.label);counts.set(k,(counts.get(k)||0)+1);}
  return list.map(o=>{const k=norm(o.label),n=(seen.get(k)||0)+1;seen.set(k,n);return {...o,label:o.label+(counts.get(k)>1?' (registro '+n+' de '+counts.get(k)+')':'')+(!o.active?' · no activo':'')};});
 }
 function client({fetchCalendar,storage,clock=()=>Date.now()}){const memory=new Map(),pending=new Map(),key=city=>'gld_efem_calendar_v140:'+city;return{async get(city){
  let old=memory.get(city);if(!old)try{old=JSON.parse(storage.getItem(key(city))||'null');}catch{}
  if(old?.data?.ciudad_id!==city||!Array.isArray(old?.data?.efemerides)||typeof old?.data?.revision!=='string')old=null;
  if(old&&clock()>=old.ts&&clock()-old.ts<TTL){memory.set(city,old);return old.data;}
  if(pending.has(city))return pending.get(city);
  const work=(async()=>{const result=await fetchCalendar(city,old?.data?.revision||'');if(!result||result.success!==true||result.ciudad_id!==city||typeof result.revision!=='string')throw Error('No se pudo actualizar el calendario');const data=result.unchanged?old?.data:result;if(!data||result.unchanged&&data.revision!==result.revision||!Array.isArray(data.efemerides))throw Error('Calendario incompleto');const saved={ts:clock(),data};memory.set(city,saved);try{storage.setItem(key(city),JSON.stringify(saved));}catch{}return data;})();pending.set(city,work);try{return await work;}finally{if(pending.get(city)===work)pending.delete(city);}
 }};}
 root.GLDEphemeridesCalendar={TTL,scope,matches,client,localDay,dateLabel,range,matchesDay,occurrences,scopeColors,scopeNames,territoryOptions};
})(globalThis);
