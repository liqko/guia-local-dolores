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
// Mutations use the same Worker functions as Anunciante. No reload of the published catalog.
const endpoint='/superadmin/ephemerides/upcoming';
let editId='',saving=false;
const field=name=>el('ghEfem'+name);
const canManage=action=>(!action||!edition?.acciones||edition.acciones.includes(action))&&!!edition&&edition._token===TOKEN&&edition.puede_administrar!==false;
function applyScope(){
 const types=edition.tipos_administrables||['GENERAL','NACIONAL','PROVINCIAL','LOCAL'];
 field('Add').hidden=!canManage('crear');
 for(const option of field('Scope').options){option.hidden=!types.includes(option.value);option.disabled=option.hidden;}
 if(!types.includes(field('Scope').value))field('Scope').value=types[0]||'LOCAL';
 if(!canManage())field('Editor').hidden=true;
}
function editorTerritory(){
 const t=edition.territorio,scope=field('Scope').value;
 selectRows(field('Country'),t.paises,'pais_id','pais','Seleccioná');
 selectRows(field('Province'),t.provincias.filter(p=>String(p.pais_id)===field('Country').value),'provincia_id','provincia','Seleccioná');
 selectRows(field('City'),t.ciudades.filter(c=>String(c.provincia_id)===field('Province').value),'ciudad_id','ciudad','Seleccioná');
 field('Country').closest('label').hidden=scope==='GENERAL';
 field('Province').closest('label').hidden=!['PROVINCIAL','LOCAL'].includes(scope);
 field('City').closest('label').hidden=scope!=='LOCAL';
 field('Day').closest('label').hidden=field('DateType').value!=='FIJA';
 field('Week').closest('label').hidden=field('DateType').value!=='MOVIL';
 field('Weekday').closest('label').hidden=field('DateType').value!=='MOVIL';
}
function edit(row={}){
 if(!canManage())return;
 editId=id(row,'efemeride_id');const t=edition.territorio;
 field('Scope').value=row.tipo||edition.tipos_administrables?.[0]||'GENERAL';field('Name').value=row.nombre||'';field('Description').value=row.descripcion||'';field('Image').value=row.imagen||'';
 field('DateType').value=row.tipo_fecha||'FIJA';field('Month').value=String(row.mes||Number(localDay().slice(5,7)));field('Day').value=String(row.dia||1);field('Week').value=String(row.semana_mes||1);
 const weekday=normalize(row.dia_semana||'LUNES');field('Weekday').value=weekdays.includes(weekday)?weekday:weekdays[Number(weekday)]||'LUNES';
 const c=t.ciudades.find(c=>id(c,'ciudad_id')===String(row.ciudad_id||'')),province=String(c?.provincia_id||row.provincia_id||''),p=t.provincias.find(p=>id(p,'provincia_id')===province);
 editorTerritory();field('Country').value=String(row.tipo==='NACIONAL'?row.pais_id||'':c?.pais_id||p?.pais_id||'');editorTerritory();field('Province').value=province;editorTerritory();field('City').value=String(row.ciudad_id||'');editorTerritory();
 field('Editor').hidden=false;field('Name').focus();window.informarAltura?.();
}
async function mutate(action,payload){
 if(saving||!canManage(action==='guardar'?(editId?'editar':'crear'):action))return;
 saving=true;field('Notice').textContent='Guardando…';
 try{
  const response=await fetch(TERRITORY_API_ORIGIN+endpoint,{method:'POST',headers:{Authorization:'Bearer '+TOKEN,'Content-Type':'application/json'},body:JSON.stringify({action,...payload})});
  const result=await response.json();if(!response.ok||!result.success)throw new Error(result.message||'No se pudo guardar.');
  // Only the explicit mutation result is reflected locally. The public edition remains unchanged until its authorized publication.
  const changed=result.efemeride,removed=payload.efemeride_id||id(changed,'efemeride_id');
  edition={...edition,efemerides:edition.efemerides.filter(r=>id(r,'efemeride_id')!==removed)};
  if(changed)edition.efemerides.push(changed);
  field('Editor').hidden=true;field('Notice').textContent='Operación guardada. La publicación se actualiza según el corte autorizado.';
  render();
 }catch(error){field('Notice').textContent=error.message;}finally{saving=false;window.informarAltura?.();}
}
function save(){
 const tipo=field('Scope').value,tipo_fecha=field('DateType').value;
 const payload={...(editId?{efemeride_id:editId}:{}),tipo,tipo_fecha,nombre:field('Name').value.trim(),descripcion:field('Description').value,imagen:field('Image').value,pais_id:tipo==='NACIONAL'?field('Country').value:'',provincia_id:tipo==='PROVINCIAL'?field('Province').value:'',ciudad_id:tipo==='LOCAL'?field('City').value:'',mes:Number(field('Month').value)};
 if(tipo_fecha==='FIJA')payload.dia=Number(field('Day').value);else{payload.semana_mes=field('Week').value==='ULTIMA'?'ULTIMA':Number(field('Week').value);payload.dia_semana=field('Weekday').value;}
 if(!payload.nombre||tipo==='NACIONAL'&&!payload.pais_id||tipo==='PROVINCIAL'&&!payload.provincia_id||tipo==='LOCAL'&&!payload.ciudad_id){field('Notice').textContent='Completá el nombre y el ámbito territorial.';return;}
 return mutate('guardar',{payload});
}
function actionButton(label,fn){const b=document.createElement('button');b.type='button';b.className='sec';b.textContent=label;b.addEventListener('click',fn);return b;}
function render(){
 if(!edition||edition._token!==TOKEN)return;
 applyScope();
 const t=edition.territorio, country=el('ghEphemeridesCountry').value,province=el('ghEphemeridesProvince').value,city=el('ghEphemeridesCity').value,scope=el('ghEphemeridesScope').value,search=normalize(el('ghEphemeridesSearch').value);
 const cityMap=new Map(t.ciudades.map(c=>[id(c,'ciudad_id'),c])),provinceMap=new Map(t.provincias.map(p=>[id(p,'provincia_id'),p])),countryMap=new Map(t.paises.map(p=>[id(p,'pais_id'),p]));
 const selectedCity=cityMap.get(city),selectedProvince=province||String(selectedCity?.provincia_id||''),selectedCountry=country||String(selectedCity?.pais_id||provinceMap.get(selectedProvince)?.pais_id||'');
 const today=localDay(),year=today.slice(0,4),annual=days(year+'-01-01',Math.round((Date.UTC(Number(year)+1,0,1)-Date.UTC(Number(year),0,1))/86400000)),range=period==='upcoming'?days(today,30):period==='year'?annual:annual.filter(d=>Number(d.slice(5,7))===Number(period));
 const result=[];
 for(const row of edition.efemerides){
  const tipo=normalize(row.tipo),rcity=cityMap.get(String(row.ciudad_id||'')),rp=String(row.provincia_id||rcity?.provincia_id||''),rpa=String(tipo==='NACIONAL'?row.pais_id||'':rcity?.pais_id||provinceMap.get(rp)?.pais_id||'');
  if(scope&&tipo!==scope||search&&!normalize([row.nombre,row.descripcion,Array.isArray(row.palabras_clave)?row.palabras_clave.join(' '):row.palabras_clave].join(' ')).includes(search))continue;
  if(tipo!=='GENERAL'&&(selectedCountry&&rpa!==selectedCountry||['PROVINCIAL','LOCAL'].includes(tipo)&&selectedProvince&&rp!==selectedProvince||tipo==='LOCAL'&&city&&String(row.ciudad_id)!==city))continue;
  for(const day of range)if(matches(row,day))result.push({day,row,place:tipo==='LOCAL'?rcity:tipo==='PROVINCIAL'?provinceMap.get(rp):tipo==='NACIONAL'?countryMap.get(rpa):null});
 }
 result.sort((a,b)=>a.day.localeCompare(b.day)||String(a.row.nombre||'').localeCompare(String(b.row.nombre||''),'es'));
 for(const b of el('ghEphemeridesPeriods').querySelectorAll('[data-period]')){const active=b.dataset.period===period;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));}
 const box=el('ghEphemeridesList');box.replaceChildren();
 const p=document.createElement('p');p.textContent=dateLabel(range[0])+' al '+dateLabel(range.at(-1))+' · '+result.length+' efemérides';box.append(p);
 for(const {day,row,place} of result){
  const item=document.createElement('div');item.className='item';
  const title=document.createElement('strong');title.textContent=dateLabel(day)+' · '+String(row.nombre||'');
  const label=document.createElement('div');label.className='muted';label.textContent=String(row.tipo||'')+(place?' · '+String(place.ciudad_visible||place.provincia_visible||place.pais_visible||place.ciudad||place.provincia||place.pais||place.nombre||''):'');
  const desc=document.createElement('p');desc.textContent=String(row.descripcion||'');const controls=document.createElement('div');controls.className='toolbar';
  const rid=id(row,'efemeride_id');
  if(rid){
   if(canManage('editar'))controls.append(actionButton('Editar',()=>edit(row)));
   const toggle=row.activo===false?'activar':'desactivar';
   if(canManage(toggle))controls.append(actionButton(row.activo===false?'Activar':'Desactivar',()=>mutate(toggle,{efemeride_id:rid})));
   if(canManage('eliminar'))controls.append(actionButton('Eliminar',()=>{if(window.confirm('¿Eliminar esta efeméride?'))mutate('eliminar',{efemeride_id:rid});}));
  }
  item.append(title,label,desc,controls);box.append(item);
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
  field('Add').addEventListener('click',()=>{if(edition)edit();});
  field('Cancel').addEventListener('click',()=>{field('Editor').hidden=true;window.informarAltura?.();});
  field('Editor').addEventListener('submit',event=>{event.preventDefault();save();});
  for(const key of ['Scope','Country','Province','DateType'])field(key).addEventListener('change',editorTerritory);
 }
 if(edition&&edition._day===localDay()&&edition._token===TOKEN){render();return;}
 edition=null;field('Editor').hidden=true;field('Add').hidden=true;period=String(Number(localDay().slice(5,7)));box.textContent='Consultando efemérides…';
 const requestedToken=TOKEN;
 loading=(async()=>{try{
  const data=await get('/superadmin/ephemerides/upcoming',true);
  if(!Array.isArray(data.efemerides)||!['paises','provincias','ciudades'].every(k=>Array.isArray(data.territorio?.[k])))throw new Error('El catálogo anual confirmado todavía no está disponible.');
  if(TOKEN!==requestedToken)return;
  edition={...data,_day:localDay(),_token:requestedToken};territory();render();
 }catch(e){box.textContent=e.message;}finally{loading=null;window.informarAltura?.();}})();
 return loading;
};
})();
