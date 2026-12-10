(function(){
'use strict';
const requests=new Map();
const el=id=>document.getElementById(id);
const localDay=()=>new Date(Date.now()-3*3600000).toISOString().slice(0,10);
const dateLabel=raw=>raw.split('-').reverse().join('/');
async function get(path,force=false){
 const key=localDay()+':'+path;if(force)requests.delete(key);
 if(!requests.has(key))requests.set(key,(async()=>{const r=await fetch(TERRITORY_API_ORIGIN+path,{headers:{Authorization:'Bearer '+TOKEN}});const j=await r.json();if(!r.ok||!j.success)throw new Error(j.message||'No se pudo consultar.');return j;})().catch(e=>{requests.delete(key);throw e;}));
 return requests.get(key);
}
function birthdays(data){
 const box=el('ghBirthdayContent');if(!box)return;
 if(data?.periodo_dias!==7){el('ghBirthdayPrepare').hidden=true;box.textContent='Falta activar la versión del listado general diario. La versión anterior devuelve otro resumen.';return;}
 el('ghBirthdayPrepare').hidden=true;
 if(!data?.preparado){box.textContent='El listado general diario todavía no está preparado. No se consultan cuentas al abrir esta pantalla.';return;}
 box.replaceChildren();
 const range=document.createElement('p');range.textContent=dateLabel(data.desde)+' al '+dateLabel(data.hasta);box.appendChild(range);
 if(!data.results?.length){const empty=document.createElement('p');empty.textContent='No hay cumpleaños en estos siete días dentro de la copia diaria.';box.appendChild(empty);}
 for(const person of data.results||[]){const row=document.createElement('div');row.className='item';row.textContent=dateLabel(person.fecha)+' · '+(person.nombre||person.suscriptor_id);box.appendChild(row);}
 if(data.preparado_en){const updated=document.createElement('p');updated.className='muted';updated.textContent='Listado general preparado: '+new Date(data.preparado_en).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires'});box.appendChild(updated);}
 window.informarAltura?.();
}
window.ghCalendarDashboardV83=function(data){el('ghBirthdaySummary').hidden=GH_ADMIN_ACCESS.rol==='ADMIN_LOCAL';birthdays(data);};
window.ghBirthdayRefreshV83=async function(){try{birthdays(await get('/superadmin/birthdays',true));}catch(e){el('ghBirthdayContent').textContent=e.message;}};
// Kept for existing callers: a button can only read the published daily list.
window.ghBirthdayPrepareV83=window.ghBirthdayRefreshV83;
// The approved edition is read once on entry. All presentation filters are local.
let edition=null,period=String(Number(localDay().slice(5,7))),loading=null,connected=false;
const normalize=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();
const id=(row,field)=>String(row?.[field]||row?.id||'');
const days=(start,n)=>Array.from({length:n},(_,i)=>new Date(Date.parse(start+'T00:00:00Z')+i*86400000).toISOString().slice(0,10));
const weekdays=['DOMINGO','LUNES','MARTES','MIERCOLES','JUEVES','VIERNES','SABADO'];
function matches(row,day){
 const d=new Date(day+'T00:00:00Z'),m=d.getUTCMonth()+1,n=d.getUTCDate();
 if(Number(row.mes)!==m)return false;
 if(normalize(row.tipo_fecha)==='FIJA')return Number(row.dia)===n;
 if(normalize(row.tipo_fecha)!=='MOVIL')return false;
 const weekday=normalize(row.dia_semana),week=normalize(row.semana_mes);
 if((weekdays.includes(weekday)?weekdays.indexOf(weekday):weekday===''?-1:Number(weekday))!==d.getUTCDay())return false;
 return week==='ULTIMA'?new Date(d.getTime()+7*86400000).getUTCMonth()!==d.getUTCMonth():Number(week)===Math.floor((n-1)/7)+1;
}
function selectRows(select,rows,field,name,empty){
 const prior=select.value;select.replaceChildren(new Option(empty,''));
 for(const row of rows){const value=id(row,field);if(value)select.add(new Option(String(row[name+'_visible']||row[name]||row.nombre||value),value));}
 if(Array.from(select.options).some(o=>o.value===prior))select.value=prior;
}
function territory(){
 const t=edition.territorio, country=el('ghEphemeridesCountry'),province=el('ghEphemeridesProvince'),city=el('ghEphemeridesCity');
 selectRows(country,t.paises,'pais_id','pais','Todos');
 selectRows(province,t.provincias.filter(p=>!country.value||String(p.pais_id)===country.value),'provincia_id','provincia','Todas');
 const provinceIds=new Set(t.provincias.filter(p=>!country.value||String(p.pais_id)===country.value).map(p=>id(p,'provincia_id')));
 selectRows(city,t.ciudades.filter(c=>(!country.value||String(c.pais_id)===country.value||provinceIds.has(String(c.provincia_id)))&&(!province.value||String(c.provincia_id)===province.value)),'ciudad_id','ciudad','Todas');
}
function render(){
 if(!edition)return;
 const t=edition.territorio, country=el('ghEphemeridesCountry').value,province=el('ghEphemeridesProvince').value,city=el('ghEphemeridesCity').value,scope=el('ghEphemeridesScope').value,search=normalize(el('ghEphemeridesSearch').value);
 const cityMap=new Map(t.ciudades.map(c=>[id(c,'ciudad_id'),c])),provinceMap=new Map(t.provincias.map(p=>[id(p,'provincia_id'),p]));
 const selectedCity=cityMap.get(city),selectedProvince=province||String(selectedCity?.provincia_id||'');
 const today=localDay(),year=today.slice(0,4),annual=days(year+'-01-01',Math.round((Date.UTC(Number(year)+1,0,1)-Date.UTC(Number(year),0,1))/86400000)),range=period==='upcoming'?days(today,30):period==='year'?annual:annual.filter(d=>Number(d.slice(5,7))===Number(period));
 const result=[];
 for(const row of edition.efemerides){
  const tipo=normalize(row.tipo),rcity=cityMap.get(String(row.ciudad_id||'')),rp=String(row.provincia_id||rcity?.provincia_id||''),rpa=String(rcity?.pais_id||provinceMap.get(rp)?.pais_id||'');
  if(scope&&tipo!==scope||search&&!normalize([row.nombre,row.descripcion,Array.isArray(row.palabras_clave)?row.palabras_clave.join(' '):row.palabras_clave].join(' ')).includes(search))continue;
  if(tipo!=='GENERAL'&&(country&&rpa!==country||selectedProvince&&rp!==selectedProvince||tipo==='LOCAL'&&city&&String(row.ciudad_id)!==city))continue;
  for(const day of range)if(matches(row,day))result.push({day,row,place:tipo==='LOCAL'?rcity:tipo==='PROVINCIAL'?provinceMap.get(rp):null});
 }
 result.sort((a,b)=>a.day.localeCompare(b.day)||String(a.row.nombre||'').localeCompare(String(b.row.nombre||''),'es'));
 for(const b of el('ghEphemeridesPeriods').querySelectorAll('[data-period]')){const active=b.dataset.period===period;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));}
 const box=el('ghEphemeridesList');box.replaceChildren();
 const p=document.createElement('p');p.textContent=dateLabel(range[0])+' al '+dateLabel(range.at(-1))+' · '+result.length+' efemérides';box.append(p);
 for(const {day,row,place} of result){
  const item=document.createElement('div');item.className='item';
  const title=document.createElement('strong');title.textContent=dateLabel(day)+' · '+String(row.nombre||'');
  const label=document.createElement('div');label.className='muted';label.textContent=String(row.tipo||'')+(place?' · '+String(place.ciudad_visible||place.provincia_visible||place.ciudad||place.provincia||place.nombre||''):'');
  const desc=document.createElement('p');desc.textContent=String(row.descripcion||'');item.append(title,label,desc);box.append(item);
 }
 if(!result.length){const p=document.createElement('p');p.textContent='No hay efemérides para los filtros seleccionados.';box.append(p);}
 window.informarAltura?.();
}
window.ghCalendarOpenV83=async function(){
 const box=el('ghEphemeridesList');
 if(loading)return loading;
 if(!connected){
  connected=true;
  el('ghEphemeridesPeriods').addEventListener('click',e=>{const b=e.target.closest('[data-period]');if(b){period=b.dataset.period;render();}});
  for(const key of ['Country','Province','City','Scope'])el('ghEphemerides'+key).addEventListener('change',()=>{if(edition){territory();render();}});
  el('ghEphemeridesSearch').addEventListener('input',render);
 }
 edition=null;period=String(Number(localDay().slice(5,7)));box.textContent='Consultando efemérides…';
 loading=(async()=>{try{
  const data=await get('/superadmin/ephemerides/upcoming',true);
  if(!Array.isArray(data.efemerides)||!['paises','provincias','ciudades'].every(k=>Array.isArray(data.territorio?.[k])))throw new Error('El catálogo anual confirmado todavía no está disponible.');
  edition=data;territory();render();
 }catch(e){box.textContent=e.message;}finally{loading=null;window.informarAltura?.();}})();
 return loading;
};
})();
