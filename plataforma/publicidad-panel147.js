'use strict';
let pubContenidoActual147=null;
const pubContenidoCargas147=new Map();
let pubContenidoRevision147=0;
let pubAperturaEnCurso147=null;
async function pubTagsPerfil147(){
 const notice=document.getElementById('pub-tags-perfil-notice'),button=document.getElementById('pub-tags-perfil');
 button.disabled=true;
 try{
  // The profile is loaded only on request, through its existing panel route.
  let input=document.querySelector('#form-datos-comercio [name="tags"]');
  if(!input){if(typeof window.gldLoadCommerceProfileForTags147!=='function'||!await window.gldLoadCommerceProfileForTags147())throw Error('No se pudo consultar el perfil.');input=document.querySelector('#form-datos-comercio [name="tags"]');}
  const tags=pubTags107(input?.value||'');
  if(!tags.length){notice.textContent='Completá los tags de tu perfil: están incluidos en tu plan, sin costo adicional. También podés cargar tags específicos para esta campaña.';return;}
  document.getElementById('pub-tags').value=tags.join(', ');pubUiTags107();
  notice.textContent='Se tomaron los tags del perfil. Podés ajustarlos para esta campaña; el perfil no se modifica.';
 }catch(e){notice.textContent=e.message;}finally{button.disabled=false;}
}
function pubContenidoRows147(type){return type==='EVENTO'?(window.__lastEvents||[]):(actividadesState.actividades||[]);}
function pubContenidoId147(type,row){return String((type==='EVENTO'?row.evento_id:row.actividad_id)||row.id||'');}
async function pubContenidoCargar147(type){
 const notice=document.getElementById('pub-contenido-notice');
 const revision=++pubContenidoRevision147, cuenta=sesion, token=gldSubscriberToken, draft=pubDraftRequestKey;
 const actual=()=>revision===pubContenidoRevision147&&sesion===cuenta&&gldSubscriberToken===token&&
  pubDraftRequestKey===draft&&document.getElementById('pub-cta-tipo').value===type;
 try{
  const available=type==='EVENTO'?pubContenidoRows147(type).length>0:actividadesState.loaded;
  if(!available){
   let task=pubContenidoCargas147.get(type);
   if(!task){
    task=window.loadDashboardModule147(type==='EVENTO'?'eventos':'actividades').then(ok=>{
     if(!ok)throw Error('No se pudo cargar el contenido.');
    });
    pubContenidoCargas147.set(type,task);
   }
   try{await task;}
   catch(e){
    if(pubContenidoCargas147.get(type)===task)pubContenidoCargas147.delete(type);
    throw e;
   }
  }
  if(!actual())return false;
  pubContenidoFiltrar147();
  notice.textContent='Elegí un contenido propio. La publicidad lo abrirá directamente; la pieza visual se carga por separado.';
  return true;
 }catch(e){
  if(actual())notice.textContent=e.message;
  return false;
 }
}
function pubContenidoFiltrar147(){
 const type=document.getElementById('pub-cta-tipo').value,select=document.getElementById('pub-contenido'),query=document.getElementById('pub-contenido-buscar').value.toLocaleLowerCase('es');
 const previous=select.value||((pubContenidoActual147?.tipo===type)?pubContenidoActual147.id:'');
 select.replaceChildren(new Option('Seleccioná el contenido',''));
 for(const row of pubContenidoRows147(type)){
  const id=pubContenidoId147(type,row),name=String(row.nombre_evento||row.nombre||row.actividad||id);
  if(!id)continue;
  if(query&&!name.toLocaleLowerCase('es').includes(query)&&id!==previous)continue;
  const option=new Option(name,id);select.add(option);
 }
 select.value=previous;pubContenidoSeleccionar147();
}
function pubContenidoSeleccionar147(){
 const type=document.getElementById('pub-cta-tipo').value,id=document.getElementById('pub-contenido').value;
 if(id)pubContenidoActual147={tipo:type,id};
}
async function pubDesdeContenido147(type,id){
 if(!['EVENTO','ACTIVIDAD'].includes(type))return;
 const contenidoId=String(id??'').trim();
 if(!contenidoId){alert('Guardá primero el evento o la actividad para poder vincular su publicidad.');return;}
 const tab=document.getElementById('tab-publicidad');
 if(!tab||tab.disabled||tab.hidden||tab.style.display==='none'){
  alert('Publicidad no está habilitada para este anunciante.');
  return;
 }
 if(tab.getAttribute('aria-disabled')==='true')return;
 const cuenta=sesion,token=gldSubscriberToken;
 if(!cuenta?.id||pubAperturaEnCurso147?.cuenta===cuenta)return;
 const request={cuenta};
 pubAperturaEnCurso147=request;
 try{
  const source=pubContenidoRows147(type).find(row=>pubContenidoId147(type,row)===contenidoId);
  if(!source){alert('Actualizá la lista y elegí un evento o actividad guardados.');return;}
  tab.click();
  // Reutilizar la carga del panel y comprobar su resultado antes de tocar el formulario.
  const loaded=await window.loadDashboardModule147('publicidad');
  if(!loaded||!publicidadState.loaded||sesion!==cuenta||gldSubscriberToken!==token)return;

  const cupo=publicidadState.cupo;
  if(!(Number(cupo?.activas_max)>0)){
   setMsg('publicidad-msg','err','No tenés cupo de Publicidad asignado. Consultá por una contratación.');
   return;
  }
  if(Number(cupo.guardadas)>=Number(cupo.guardadas_max)){
   setMsg('publicidad-msg','err','Alcanzaste el cupo de piezas guardadas de Publicidad.');
   return;
  }
  pubUiReset_();
  pubContenidoActual147={tipo:type,id:contenidoId};
  document.getElementById('pub-cta-tipo').value=type;
  const draft=pubDraftRequestKey;
  const selected=await pubUiDestination_();
  if(!selected||pubDraftRequestKey!==draft||sesion!==cuenta||gldSubscriberToken!==token||pubContenidoActual147?.id!==contenidoId||
    pubContenidoActual147.tipo!==type||document.getElementById('pub-contenido').value!==contenidoId)return;
  document.getElementById('pub-titulo').value=String(source.nombre_evento||source.nombre||source.actividad||'').slice(0,100);
  document.getElementById('pub-cta-texto').value=type==='EVENTO'?'Ver evento':'Ver actividad';
  document.getElementById('publicidad-form-card').scrollIntoView({block:'start'});
 }finally{
  if(pubAperturaEnCurso147===request)pubAperturaEnCurso147=null;
 }
}
