/* Simulador de lista público. Reutiliza exclusivamente el paquete de Planes y servicios; no consulta otro endpoint. */
(function(){
'use strict';
const root=document.getElementById('simulador-publico');
if(!root)return;
const select=document.getElementById('simNivel');
const additional=document.getElementById('simAdicionales');
const detail=document.getElementById('simDetalle');
const send=document.getElementById('simEnviar');
const reset=document.getElementById('simLimpiar');
const labels=[['eventos_vip','Eventos VIP'],['actividades','Actividades'],['promociones','Promociones']];
const publicityFormats=[['publicidad_imagen','Imagen individual','En carrusel compartido, hasta 3 piezas y una por anunciante'],['publicidad_carrusel','Carrusel propio','De 3 a 5 imágenes del mismo anunciante'],['publicidad_short','Short','Una pieza audiovisual en YouTube Shorts']];
const ars=v=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:0}).format(v);
let packet=null;
const functionalityIds={eventos_vip:'EVENTOS',actividades:'ACTIVIDADES',promociones:'PROMOS',publicidad_imagen:'PUBLICIDAD',publicidad_carrusel:'PUBLICIDAD',publicidad_short:'PUBLICIDAD'};
function allowedLevels(id){
 const cfg=packet?.funcionalidades_parametros?.[id]||{};
 if(cfg.activo===false)return [];
 return Array.isArray(cfg.niveles_habilitados)?cfg.niveles_habilitados.map(Number).filter(n=>Number.isInteger(n)&&n>=1&&n<=6):(id==='EVENTOS_FREE'?[1,2,3,4,5,6]:[5,6]);
}
function availabilityText(id){const levels=allowedLevels(id);return levels.length?'Habilitado para niveles '+levels.join(', '):'No habilitado';}
function updateAvailability(){
 const n=Number(select.value||0);
 additional.querySelectorAll('[data-sim-key]').forEach(input=>{
  const id=functionalityIds[input.dataset.simKey];
  const permitted=!!n&&allowedLevels(id).includes(n);
  input.disabled=!permitted;
  if(!permitted)input.value='0';
  const note=input.closest('label')?.querySelector('[data-sim-availability]');
  if(note)note.textContent=availabilityText(id)+(n&&!permitted?' · No disponible para el nivel elegido':'');
 });
 const pubAllowed=!!n&&allowedLevels('PUBLICIDAD').includes(n);
 const hasAds=pubAllowed&&publicityFormats.some(([key])=>Number(additional.querySelector('[data-sim-key="'+key+'"]')?.value||0)>0);
 const extraCatalog=packet?.precios_detalle?.adicionales||{};
 additional.querySelectorAll('[data-sim-cobertura]').forEach(input=>{const item=extraCatalog[input.dataset.simCobertura];const permitted=hasAds&&(!Array.isArray(item?.niveles_habilitados)||item.niveles_habilitados.includes(n));input.disabled=!permitted;if(!permitted)input.checked=false;});
 additional.querySelectorAll('[data-sim-extra]').forEach(input=>{
  const item=extraCatalog[input.dataset.simExtra],rotation=input.type==='checkbox';
  const associated=item?.asociacion_tipo==='nivel'?String(n)===item.asociacion_id:item?.asociacion_id==='publicidad'?hasAds:Number(additional.querySelector('[data-sim-key="'+item?.asociacion_id+'"]')?.value||0)>0;
  const eligible=!!n&&associated&&(!Array.isArray(item?.niveles_habilitados)||item.niveles_habilitados.includes(n))&&(!rotation||n===6&&['publicidad_imagen','publicidad_carrusel'].some(k=>Number(additional.querySelector('[data-sim-key="'+k+'"]')?.value||0)>0));
  input.disabled=!eligible;if(!eligible){if(rotation)input.checked=false;else input.value='0';}
 });
 const area=additional.querySelector('[data-sim-territory]'),mode=additional.querySelector('[data-sim-geo-mode]'),city=additional.querySelector('[data-sim-city]'),radius=additional.querySelector('[data-sim-radius]');
 if(area&&mode&&city&&radius){
  area.hidden=!hasAds;area.disabled=!hasAds;mode.disabled=n!==6;mode.parentNode.hidden=n!==6;
  if(n!==6)mode.value='CIUDADES';
  const dynamic=n===6&&mode.value!=='CIUDADES';
  city.multiple=n===6&&!dynamic;radius.parentNode.hidden=!dynamic||mode.value!=='RADIO';radius.disabled=radius.parentNode.hidden;
  for(const op of city.options){op.disabled=dynamic&&op.value==='VIRTUAL';if(op.disabled)op.selected=false;}
 }
}
const selectable=(p)=>p&&Number.isSafeInteger(p.importe)&&p.importe>=0;
function cost(p){
 if(!selectable(p))return null;
 const d=Number.isInteger(p.descuento_porcentaje)&&p.descuento_porcentaje>=0&&p.descuento_porcentaje<=100?p.descuento_porcentaje:0;
 return Math.round(p.importe*(100-d)/100);
}
function quote(){
 const n=select.value;
 const lines=[],details=[];
 let total=0,missing=false,units=0;
 if(n){
  const item=packet?.precios_detalle?.niveles?.[n],value=cost(item);
  lines.push('Nivel '+n);
  details.push('Nivel '+n+': '+(value===null?'consultar precio':ars(value)));
  if(value===null)missing=true;else total+=value;
  units++;
 }
 const addOns=packet?.precios_detalle?.adicionales||{};
 const selectedExtras=[];
 for(const [id,item] of Object.entries(addOns)){
  const field=additional.querySelector('[data-sim-extra="'+id+'"]');
  if(!field)continue;
  const qty=field.type==='checkbox'?(field.checked&&!field.disabled?1:0):Number(field.value||0);
  if(!Number.isSafeInteger(qty)||qty<0||qty>100){missing=true;continue;}
  if(['funcionalidad_destino','ciudad_destino'].includes(item.modalidad_cobro))continue;
  if(qty>0)selectedExtras.push([id,item,qty]);
 }
 for(const [key,label] of [...labels,...publicityFormats.map(([id,title])=>[id,'Publicidad · '+title])]){
  const el=additional.querySelector('[data-sim-key="'+key+'"]');
  const qty=Number(el?.value||0);
  if(!Number.isSafeInteger(qty)||qty<0||(functionalityIds[key]!=='PUBLICIDAD'&&qty>100)){missing=true;continue;}
  if(!qty)continue;
  if(!n||!allowedLevels(functionalityIds[key]).includes(Number(n))){missing=true;continue;}
  const item=packet?.precios_detalle?.funcionalidades?.[key],value=cost(item);
  lines.push(label+' x '+qty);
  details.push(label+' × '+qty+': '+(value===null?'consultar precio':ars(value*qty)));
  if(value===null)missing=true;else total+=value*qty;
  units+=qty;
 }
 for(const [id,item] of Object.entries(addOns)){
  if(item.modalidad_cobro!=='funcionalidad_destino')continue;
  const selected=allowedLevels('PUBLICIDAD').includes(Number(n))?[...additional.querySelectorAll('[data-sim-cobertura="'+id+'"]:checked')].map(el=>el.value):[];
  if(!selected.length)continue;
  const destinations=packet?.cobertura_publicidad_destinos||[];
  const textDest=selected.map(x=>destinations.find(d=>d.id===x)?.nombre||x).join(' y ');
  const value=cost(item);
  lines.push('Cobertura publicitaria · '+textDest);
  const coverageTotal=value===null?null:Math.round(item.importe*selected.length*(100-(item.descuento_porcentaje||0))/100);
  details.push('Cobertura · '+textDest+': '+(coverageTotal===null?'consultar precio':ars(coverageTotal))+(item.descuento_porcentaje>0?' ('+(item.descuento_texto||item.descuento_porcentaje+'% de descuento')+')':''));
  if(value===null)missing=true;else{
   const pct=Number.isInteger(item.descuento_porcentaje)?item.descuento_porcentaje:0;
   total+=Math.round(item.importe*selected.length*(100-pct)/100);
  }
  const hasPublicity=publicityFormats.some(([format])=>Number(additional.querySelector('[data-sim-key="'+format+'"]')?.value||0)>0);
  if(!hasPublicity){missing=true;details.push('La cobertura adicional requiere contratar al menos un formato publicitario.');}
  units+=selected.length;
 }
 const territory=additional.querySelector('[data-sim-territory]');
 if(territory&&!territory.hidden){
  const mode=territory.querySelector('[data-sim-geo-mode]').value,city=territory.querySelector('[data-sim-city]');
  const selected=[...city.selectedOptions].filter(o=>o.value&&!o.disabled);
  const geo=Object.values(addOns).find(item=>item.modalidad_cobro==='ciudad_destino');
  if(!selected.length){missing=true;details.push('Elegí la ciudad de exhibición.');}
  else if(mode==='CIUDADES'){
   const names=selected.map(o=>o.textContent).join(', ');lines.push('Ciudades de exhibición: '+names);details.push('Ciudades: '+names);
   if(selected.length>1){
    const value=cost(geo),count=selected.length-1;
    if(value===null||selected.some(o=>o.value==='VIRTUAL')){missing=true;details.push('Cobertura geográfica: requiere cotización.');}
    else{const amount=Math.round(geo.importe*count*(100-(geo.descuento_porcentaje||0))/100);total+=amount;details.push('Cobertura geográfica · '+count+' ciudades adicionales: '+ars(amount));}
   }
  }else{
   const labels={RADIO:'Zona de '+territory.querySelector('[data-sim-radius]').value+' km',PROVINCIA:'Provincia completa',PAIS:'País completo'};
   const description=labels[mode]+' · referencia '+selected[0].textContent;
   lines.push('Cobertura geográfica: '+description);details.push(description);
   if(cost(geo)!==null)details.push('Valor de lista por ciudad adicional: '+ars(cost(geo)));
   // El Worker determina ciudades vigentes y cupos; no se emite un importe territorial paralelo.
   missing=true;details.push('La cantidad de ciudades y el importe de la zona se confirman en la cotización comercial.');
  }
 }
 for(const [id,item,qty] of selectedExtras){
  const value=cost(item);
  const label='Adicional · '+item.nombre;
  lines.push(label+' x '+qty);
  details.push(label+' × '+qty+': '+(value===null?'consultar precio':ars(value*qty))+(item.descuento_porcentaje>0?' ('+(item.descuento_texto||item.descuento_porcentaje+'% de descuento')+')':''));
  if(value===null)missing=true;else total+=value*qty;
  units+=qty;
 }
 detail.replaceChildren();
 const p=document.createElement('p');
 const b=document.createElement('strong');
 b.textContent=units?(missing?'Estimación incompleta · algunos precios requieren consulta':'Suma matemática orientativa de precios de lista: '+ars(total)):'Elegí un nivel o servicios para comenzar.';
 p.append(b);
 detail.append(p);
 for(const line of details){const lineEl=document.createElement('div');lineEl.textContent=line;detail.append(lineEl);}
 const note=document.createElement('p');note.style.marginBottom='0';note.textContent='La combinación de opciones puede mejorar estas condiciones. Consultá por WhatsApp para obtener una propuesta personalizada; este total no es el precio final.';detail.append(note);
 const text='Hola, quisiera consultar una propuesta de Guía Local.\n'+
  (lines.length?lines.map(x=>'- '+x).join('\n'):'Quiero conocer los planes disponibles.')+
  (units&&!missing?'\nReferencia de lista: '+ars(total):'')+
  '\nSolicito una propuesta personalizada con un vendedor.';
 send.href='https://wa.me/5491150972086?text='+encodeURIComponent(text);
}
function render(data){
 packet=data&&typeof data==='object'?data:null;
 labels.splice(3);
 for(const s of packet?.servicios_comerciales||[])if(s.id!=='PUBLICIDAD'&&!labels.some(([key])=>key===s.key)){
  labels.push([s.key,s.nombre]);functionalityIds[s.key]=s.id;
 }
 const current=select.value;
 select.replaceChildren();
 const blank=document.createElement('option');blank.value='';blank.textContent='Seleccioná un nivel';select.append(blank);
 for(let n=1;n<=6;n++){
  const row=(packet?.niveles_anunciante||[]).find(x=>Number(x.numero??x.nivel_id??x.id)===n&&x.eliminado!==true);
  if(!row||row.activo===false)continue;
  const op=document.createElement('option');op.value=String(n);op.textContent='Nivel '+n+(row.titulo||row.nombre?' · '+String(row.titulo||row.nombre):'');
  select.append(op);
 }
 if([...select.options].some(x=>x.value===current))select.value=current;
 additional.replaceChildren();
 function addQuantity(key,label,parent,description=''){
  const holder=document.createElement('label');holder.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:14px;margin:8px 0;';
  const info=document.createElement('span');
  const title=document.createElement('strong');title.textContent=label;info.append(title);
  if(description){const note=document.createElement('small');note.className='muted';note.style.display='block';note.textContent=description;info.append(note);}
  const availability=document.createElement('small');availability.className='muted';availability.dataset.simAvailability='';availability.style.display='block';availability.textContent=availabilityText(functionalityIds[key]);info.append(availability);
  const input=document.createElement('input');input.type='number';input.min='0';if(functionalityIds[key]!=='PUBLICIDAD')input.max='100';input.step='1';input.value='0';input.dataset.simKey=key;
  input.setAttribute('aria-label','Cantidad de '+label);input.style.cssText='width:85px;padding:9px;border:1px solid #dae3e7;border-radius:8px;flex-shrink:0;';
  holder.append(info,input);parent.append(holder);
 }
 for(const [key,label] of labels){
  if(packet?.funcionalidades_parametros?.[functionalityIds[key]]?.activo===false||packet?.precios_detalle?.funcionalidades?.[key]?.importe===0)continue;
  addQuantity(key,label,additional);
 }
 if(packet?.funcionalidades_parametros?.PUBLICIDAD?.activo!==false){
  const group=document.createElement('fieldset');group.style.cssText='border:1px solid #dae3e7;border-radius:10px;margin:12px 0;padding:12px;min-width:0;';
  const legend=document.createElement('legend');legend.textContent='Publicidad · elegí el formato';legend.style.fontWeight='800';group.append(legend);
  for(const [key,label,description] of publicityFormats)addQuantity(key,label,group,description);
  additional.append(group);
 }
 const extras=Object.entries(packet?.precios_detalle?.adicionales||{});
 if(packet?.funcionalidades_parametros?.PUBLICIDAD?.activo!==false){
  const area=document.createElement('fieldset');area.dataset.simTerritory='';area.hidden=true;area.disabled=true;
  const legend=document.createElement('legend');legend.textContent='Cobertura territorial';area.append(legend);
  const modeLabel=document.createElement('label');modeLabel.textContent='Tipo de cobertura ';
  const mode=document.createElement('select');mode.dataset.simGeoMode='';
  for(const [key,label] of [['CIUDADES','Una o varias ciudades'],['RADIO','Zona alrededor de una ciudad'],['PROVINCIA','Provincia completa'],['PAIS','País completo']])mode.add(new Option(label,key));
  modeLabel.append(mode);area.append(modeLabel);
  const cityLabel=document.createElement('label');cityLabel.textContent='Ciudad o referencia ';
  const city=document.createElement('select');city.dataset.simCity='';city.add(new Option('Elegí ciudad',''));
  const territory=window.GLD_CATALOGO_TERRITORIAL?.snapshot();
  for(const row of territory?.ciudades||[]){if(row.activa===false)continue;const id=String(row.ciudad_id||row.id||'');if(!id)continue;const label=[row.ciudad_visible||row.nombre,row.provincia_visible,row.pais_visible].filter(Boolean).join(' · ');city.add(new Option(label||'Ciudad',id));}
  cityLabel.append(city);area.append(cityLabel);
  const radiusLabel=document.createElement('label');radiusLabel.textContent='Radio ';
  const radius=document.createElement('select');radius.dataset.simRadius='';
  for(const km of [100,200,300,500])radius.add(new Option(km+' km',String(km)));radiusLabel.append(radius);area.append(radiusLabel);
  const note=document.createElement('p');note.className='muted';note.textContent='Guía incluida. El nivel 6 permite elegir varias ciudades o una zona. Las zonas comprenden futuras ciudades incorporadas.';area.append(note);
  additional.append(area);
 }
 if(extras.length){
  const group=document.createElement('fieldset');group.style.cssText='border:1px solid #dae3e7;border-radius:10px;margin:12px 0;padding:12px;min-width:0;';
  const legend=document.createElement('legend');legend.textContent='Adicionales opcionales';legend.style.fontWeight='800';group.append(legend);
  for(const [key,item] of extras){
   if(item.modalidad_cobro==='ciudad_destino')continue;
   if(item.modalidad_cobro==='funcionalidad_destino'){
    const block=document.createElement('div');block.className='sim-cobertura-opciones';
    const title=document.createElement('strong');title.textContent=item.nombre;block.append(title);
    const description=document.createElement('p');description.className='muted';description.textContent='Elegí las funcionalidades adicionales donde querés que aparezca tu publicidad.';block.append(description);const included=document.createElement('label');const fixed=document.createElement('input');fixed.type='checkbox';fixed.checked=true;fixed.disabled=true;included.append(fixed,document.createTextNode(' Guía (incluida)'));block.append(included);
    const unit=document.createElement('small');unit.className='muted';unit.textContent=Number.isSafeInteger(item.importe)?'Precio por funcionalidad: '+ars(cost(item))+(item.descuento_porcentaje>0?' ('+(item.descuento_texto||item.descuento_porcentaje+'% de descuento')+')':''):'Precio a consultar';block.append(unit);
    const destinations=packet?.cobertura_publicidad_destinos||[];
    for(const dest of destinations.filter(d=>['EVENTOS','ACTIVIDADES'].includes(String(d.id).toUpperCase()))){
     const label=document.createElement('label');label.style.cssText='display:flex;align-items:center;gap:10px;margin:10px 0;padding:8px;border:1px solid #e1e8eb;border-radius:10px;';
     const check=document.createElement('input');check.type='checkbox';check.value=dest.id;check.dataset.simCobertura=key;check.setAttribute('aria-label','Cobertura publicitaria en '+dest.nombre);
     const span=document.createElement('span');span.textContent=dest.nombre;
     label.append(check,span);block.append(label);
    }
    if(!destinations.length){const alert=document.createElement('p');alert.className='muted';alert.textContent='Selección de destinos no disponible: requiere actualizar el servicio de catálogo.';block.append(alert);}
    group.append(block);continue;
   }
   const holder=document.createElement('label');holder.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:14px;margin:8px 0;';
   const info=document.createElement('span');
   const title=document.createElement('strong');title.textContent=item.nombre;info.append(title);
   const description=document.createElement('small');description.className='muted';description.style.display='block';description.textContent=item.descripcion||'';info.append(description);
   const price=document.createElement('small');price.style.display='block';price.textContent=Number.isSafeInteger(item.importe)?(item.descuento_porcentaje>0?ars(cost(item))+' por unidad · '+item.descuento_porcentaje+'% de descuento'+(item.descuento_texto?' · '+item.descuento_texto:''):ars(item.importe)+' por unidad'):'Precio a consultar';info.append(price);
   const input=document.createElement('input');const rotation=item.modalidad_cobro==='contratacion';input.type=rotation?'checkbox':'number';input.min='0';input.max='100';input.step='1';input.value=rotation?'1':'0';input.dataset.simExtra=key;
   if(rotation)price.textContent=Number.isSafeInteger(item.importe)?ars(cost(item))+' por contratación · cargo único':'Precio a consultar';
   input.setAttribute('aria-label',rotation?'Contratar rotación automática (Sí/No)':'Cantidad de '+item.nombre);input.style.cssText='width:85px;padding:9px;border:1px solid #dae3e7;border-radius:8px;flex-shrink:0;';
   holder.append(info,input);group.append(holder);
  }
  additional.append(group);
 }
 if(!packet?.precios_detalle){
  const alert=document.createElement('p');alert.className='muted';alert.textContent='Aún no están disponibles los importes públicos para estimar el costo completo.';additional.append(alert);
 }
 updateAvailability();
 quote();
}
select.addEventListener('change',()=>{updateAvailability();quote();});
additional.addEventListener('input',()=>{updateAvailability();quote();});
reset.addEventListener('click',()=>{select.value='';additional.querySelectorAll('[data-sim-key],[data-sim-extra]').forEach(el=>{if(el.type==='checkbox')el.checked=false;else el.value='0';});additional.querySelectorAll('[data-sim-cobertura]').forEach(el=>el.checked=false);updateAvailability();quote();});
window.GLD_SIMULADOR_PUBLICO={render};
if(window.GLD_PLANES_PUBLIC_PACKET)render(window.GLD_PLANES_PUBLIC_PACKET);
})();