/* Contacto institucional: sin API ni registros de soporte nuevos. */
(function(root){
 'use strict';
 const number='5491150972086',display='+54 9 11 5097-2086';
 const fallbackByLink=new WeakMap();
 function url(message){return 'https://wa.me/'+number+'?text='+encodeURIComponent(String(message||''));}
 function bind(link,message){
  if(!link)return;
  const text=String(message||'');
  link.href=url(text);link.target='_blank';link.rel='noopener noreferrer';
  let entry=fallbackByLink.get(link);
  if(!entry){
   const doc=link.ownerDocument,detail=doc.createElement('details'),summary=doc.createElement('summary'),p=doc.createElement('p'),field=doc.createElement('textarea'),button=doc.createElement('button'),status=doc.createElement('p');
   summary.textContent='¿No tenés WhatsApp disponible en este dispositivo?';
   p.textContent='Contactanos desde otro dispositivo al '+display+'. Copiá el mensaje y envialo desde WhatsApp.';
   field.readOnly=true;field.rows=3;field.setAttribute('aria-label','Mensaje preparado para copiar');
   button.type='button';button.textContent='Copiar mensaje';status.setAttribute('role','status');
   button.addEventListener('click',async()=>{
    try{await root.navigator.clipboard.writeText(field.value);status.textContent='Mensaje copiado.';}
    catch{field.focus();field.select();status.textContent='Seleccioná y copiá el mensaje manualmente.';}
   });
   detail.append(summary,p,field,button,status);link.after(detail);
   entry={field,status};fallbackByLink.set(link,entry);
  }
  entry.field.value=text;entry.status.textContent='';
 }
 root.GLD_CONTACTO=Object.freeze({number,display,url,bind});
})(window);
