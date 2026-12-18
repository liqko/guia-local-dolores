(function(root){
 'use strict';
 const normalize=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
 function section(row){
  const code=normalize([row.modulo,row.ubicacion_id,row.nombre_visible,row.nombre].filter(Boolean).join(' '));
  if(/PROMO/.test(code))return '';
  if(/GUIA|ANUNCIANTE|COMERCIO/.test(code))return 'Guía';
  if(/ACTIVIDAD/.test(code))return 'Actividades';
  if(/EVENTO/.test(code))return 'Eventos';
  return '';
 }
 function date(value){try{return /^\d{4}-\d{2}-\d{2}$/.test(value||'')&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;}catch{return false;}}
 function validate(c){
  if(c.reglas_version!==147)return;
  if(c.modalidad!=='CAMPANIA'&&c.formatos_publicidad!==undefined){
   const f=c.formatos_publicidad;
   if(!f||typeof f!=='object'||Array.isArray(f)||Object.keys(f).some(k=>!['publicidad_imagen','publicidad_carrusel','publicidad_short'].includes(k))||
     Object.values(f).some(v=>!Number.isSafeInteger(v)||v<0)||!Object.values(f).some(v=>v>0)||!Number.isSafeInteger(Object.values(f).reduce((n,v)=>n+v,0)))throw Error('Indicá unidades enteras por formato.');
  }else{
  if(c.modalidad==='CAMPANIA'?c.posiciones!==0:typeof c.posiciones!=='number'||!Number.isSafeInteger(c.posiciones)||c.posiciones<1)throw Error(c.modalidad==='CAMPANIA'?'La campaña no ocupa posiciones comerciales.':'Indicá al menos una posición publicitaria.');
  if(typeof c.activas_max!=='number'||!Number.isSafeInteger(c.activas_max)||c.activas_max<(c.modalidad==='CAMPANIA'?1:0))throw Error('Indicá un máximo válido de piezas activas.');
  }
  if(c.modalidad==='CAMPANIA'&&(typeof c.permite_carrusel!=='boolean'||typeof c.permite_imagen!=='boolean'||typeof c.permite_short!=='boolean'||(!c.permite_imagen&&!c.permite_carrusel&&!c.permite_short)))throw Error('Autorizá al menos un formato: imagen independiente, carrusel propio o Short.');
  if(c.modalidad!=='TRIMESTRAL'&&c.modalidad!=='DIARIA'&&c.modalidad!=='CAMPANIA')throw Error('Elegí una modalidad publicitaria válida.');
  if(!date(c.vigente_desde)||!date(c.vigente_hasta)||c.vigente_hasta<c.vigente_desde)throw Error('Completá las fechas de inicio y fin de la contratación.');
  if((c.modalidad==='DIARIA'||c.modalidad==='CAMPANIA')&&(typeof c.excepcion_motivo!=='string'||!c.excepcion_motivo.trim()))throw Error('Indicá el motivo de la autorización excepcional.');
  if(String(c.excepcion_motivo||'').length>500)throw Error('El motivo admite hasta 500 caracteres.');
  if(c.cobertura_tipo!=='CIUDADES'&&c.cobertura_tipo!=='TODAS')throw Error('Elegí la cobertura geográfica.');
  if(!Array.isArray(c.ciudades_ids)||(c.cobertura_tipo==='CIUDADES'&&!c.ciudades_ids.length))throw Error('Seleccioná al menos una ciudad contratada.');
  if(!Array.isArray(c.ubicaciones_ids)||!c.ubicaciones_ids.length)throw Error('Seleccioná al menos una sección (funcionalidad).');
 }
 function days(c){return date(c.vigente_desde)&&date(c.vigente_hasta)?Math.floor((Date.parse(c.vigente_hasta)-Date.parse(c.vigente_desde))/86400000)+1:0;}
 function countryPicker({host,cities,selection,apply}){
  if(!host)return;const groups=new Map();
  for(const city of cities||[]){const country=String(city.pais_id||city.pais||'');if(!country)continue;if(!groups.has(country))groups.set(country,{name:city.pais_visible||city.pais||country,ids:[]});groups.get(country).ids.push(String(city.ciudad_id||city.id));}
  if(!groups.size)return;
  const label=document.createElement('label');label.textContent='Elegir ciudades por país';const select=document.createElement('select');select.add(new Option('Seleccioná un país',''));for(const [id,group]of groups)select.add(new Option(group.name,id));label.append(select);host.append(label);
  const button=document.createElement('button');button.type='button';button.className='secondary';button.textContent='Agregar ciudades de este país';button.onclick=()=>{const group=groups.get(select.value);if(group)apply([...new Set([...selection(),...group.ids])]);};host.append(button);
 }
// Selección combinada local sobre el catálogo territorial ya cargado. No geocodifica ni amplía autorizaciones.
 const cityId262=c=>String(c.ciudad_id||c.id||'');
 function cityCoord262(c){
  const lat=c?.latitud,lon=c?.longitud;
  return typeof lat==='number'&&Number.isFinite(lat)&&lat>=-90&&lat<=90&&typeof lon==='number'&&Number.isFinite(lon)&&lon>=-180&&lon<=180?[lat,lon]:null;
 }
 function radiusCities262(cities,reference,km){
  if(![100,200,300,500].includes(km))throw Error('Elegí un radio de 100, 200, 300 o 500 km.');
  const rows=(cities||[]).filter(c=>cityId262(c)&&cityId262(c)!=='VIRTUAL'&&c.activo!==false&&c.activa!==false);
  const center=cityCoord262(rows.find(c=>cityId262(c)===String(reference)));
  if(!center)throw Error('La ciudad de referencia no tiene coordenadas disponibles.');
  const ids=[],missing=[],rad=Math.PI/180;
  for(const c of rows){
   const xy=cityCoord262(c),id=cityId262(c);
   if(!xy){missing.push(id);continue;}
   const h=Math.sin((xy[0]-center[0])*rad/2)**2+Math.cos(center[0]*rad)*Math.cos(xy[0]*rad)*Math.sin((xy[1]-center[1])*rad/2)**2;
   if(6371.0088*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))))<=km)ids.push(id);
  }
  return {ids:[...new Set(ids)],missing:[...new Set(missing)]};
 }
 function radiusPicker262({host,cities,selection,apply,label=cityId262}){
  if(!host)return;
  const rows=(cities||[]).filter(c=>cityId262(c)&&cityId262(c)!=='VIRTUAL'&&c.activo!==false&&c.activa!==false);
  const box=document.createElement('details');box.dataset.pubRadius262='1';
  const summary=document.createElement('summary');summary.textContent='Zona por radio (km)';box.append(summary);
  const ref=document.createElement('select');ref.dataset.pubRadiusRef262='1';ref.add(new Option('Ciudad de referencia',''));
  for(const c of rows){const opt=new Option(label(c)+(cityCoord262(c)?'':' · sin coordenadas'),cityId262(c));opt.disabled=!cityCoord262(c);ref.add(opt);}
  const range=document.createElement('select');range.dataset.pubRadiusKm262='1';for(const km of [100,200,300,500])range.add(new Option(km+' km',String(km)));
  for(const [name,field] of [['Ciudad de referencia',ref],['Radio',range]]){const el=document.createElement('label');el.textContent=name;el.append(field);box.append(el);}
  const status=document.createElement('p');status.setAttribute('role','status');status.dataset.pubRadiusStatus262='1';
  for(const [add,title]of [[true,'Agregar ciudades de la zona'],[false,'Quitar ciudades de la zona']]){
   const btn=document.createElement('button');btn.type='button';btn.textContent=title;btn.dataset.pubRadiusAction262=add?'add':'remove';
   btn.onclick=()=>{try{const zone=radiusCities262(rows,ref.value,Number(range.value)),next=new Set(selection().map(String));for(const id of zone.ids)add?next.add(id):next.delete(id);if(apply([...next])===false){status.textContent='La selección excede la cobertura autorizada. No se modificó.';return;}status.textContent=zone.ids.length+' ciudades comprendidas'+(zone.missing.length?' · '+zone.missing.length+' sin coordenadas, no evaluadas':'')+'. Selección combinada: '+next.size+' ciudades.';}catch(e){status.textContent=e.message;}};
   box.append(btn);
  }
  box.append(status);host.append(box);
 }
 root.GLD_AD_RULES147={section,validate,days,countryPicker,radiusCities262,radiusPicker262};
})(typeof window!=='undefined'?window:globalThis);
