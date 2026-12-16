/* Formato territorial único; sin red, cambios de identidad ni permisos.
 * Las pruebas del editor territorial cargan este mismo componente en su ventana simulada. */
(function(root){
'use strict';
const empty={ciudades:[],provincias:[],paises:[]};
let catalog=null;
const indexes=new WeakMap();
const str=v=>String(v??'').trim();
const id=(v,k)=>str(v?.[k+'_id']||v?.id);
const upper=v=>str(v).toLocaleUpperCase('es');
// Sólo cambios confirmados; nunca se transmite el catálogo administrativo ni permisos.
const changes=new Map();
let channel=null, authorityAt=0, serverAuthorityAt=0;
const listeners=new Set();
function subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);}
function notify(message){refreshVisible();for(const fn of listeners)fn(message);}
function applyChange(message){
 const kind=message?.kind,key=str(message?.id);
 if(!['ciudad','provincia','pais'].includes(kind)||!key)return;
 const row=message.row;
 if(row!==null&&(!row||id(row,kind)!==key))return;
 const stamp=Number(message.at),serverAt=Number(message.serverAt)||0;
 const previous=changes.get(kind+':'+key);
 if(!Number.isFinite(stamp)||(serverAt&&serverAuthorityAt?serverAt<=serverAuthorityAt:stamp<=authorityAt)||
  (previous&&(serverAt&&previous.serverAt?serverAt<previous.serverAt:stamp<previous.at)))return;
 changes.set(kind+':'+key,{kind,key,row,at:stamp,serverAt});
 notify({...message,kind,id:key});
}
function publish(kind,key,row){
 const fields=[kind+'_id',kind+'_visible',kind,'nombre','pais_id','provincia_id','pais_codigo','activa','activo',...(kind==='ciudad'?['latitud','longitud']:[])];
 const safe=row===null?null:Object.fromEntries(fields.filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]]));
 if(safe&&!safe[kind+'_id'])safe[kind+'_id']=key;
 const message={kind,id:key,row:safe,at:Math.max(Date.now(),authorityAt+1),serverAt:Date.parse?.(row?.actualizado_en)||0};
 applyChange(message);
 channel?.postMessage(message);
}
if(typeof root.BroadcastChannel==='function'){
 channel=new root.BroadcastChannel('gld-territorio-confirmado-v1');
 channel.onmessage=e=>applyChange({...e.data,remote:true});
}
function set(data,{local=false}={}){
 if(!data||!Array.isArray(data.ciudades))return false;
 if(!local&&data!==catalog){
  const serverAt=Date.parse?.(data.updated_at)||0;
  if(serverAt&&serverAt<serverAuthorityAt)return false;
  if(serverAt)serverAuthorityAt=serverAt;
  authorityAt=Math.max(authorityAt,Date.now());
  for(const [key,change] of changes)if(!serverAt||!change.serverAt||change.serverAt<=serverAt)changes.delete(key);
 }
 catalog=data;notify({catalog:true});return true;
}
function updated(row,kind,key){
 const change=changes.get(kind+':'+key);
 return change?change.row:row;
}
function current(){
 if(catalog)return catalog;
 // Reutiliza la misma edición que ya posee la Carcasa, sin solicitar otra copia.
 try{const parent=root.parent;if(parent&&parent!==root){const data=parent.GLD_CATALOGO_TERRITORIAL?.snapshot?.();if(data)return data;}}catch(_){}
 return root.GLD_CATALOGO_TERRITORIAL?.snapshot?.()||empty;
}
function find(rows,k,key){
 if(!key||!Array.isArray(rows))return undefined;
 let map=indexes.get(rows);
 if(!map){map=new Map(rows.map(r=>[id(r,k),r]));indexes.set(rows,map);}
 return map.get(key);
}
function name(row,k){const visible=str(row?.[k+'_visible']);if(visible)return visible;const v=str(row?.[k]||row?.nombre);return v&&v!==id(row,k)?v:'';}
function provinceParts(row,base,city=false){
 const pk=str(row.provincia_id||(!city&&row.id));
 const p=updated(find(base.provincias,'provincia',pk),'provincia',pk)||{};
 const nk=str(p.pais_id||row.pais_id);
 const n=updated(find(base.paises,'pais',nk),'pais',nk)||{};
 const province=name(p,'provincia')||str(row.provincia_visible)||name({provincia:row.provincia,nombre:city?'':row.nombre,provincia_id:row.provincia_id||(!city?row.id:'')},'provincia');
 const country=name(n,'pais')||str(p.pais_visible||row.pais_visible)||name({pais:p.pais||row.pais,pais_id:p.pais_id||row.pais_id},'pais');
 return [province||'PROVINCIA SIN INFORMAR',country||'PAÍS SIN INFORMAR'];
}
function parts(row,source){
 if(typeof row==='string')row={ciudad_id:row};
 row=row||{};
 const base=source||current(),key=id(row,'ciudad');
 if(key==='VIRTUAL')return ['VIRTUAL · SIN CIUDAD FÍSICA'];
 const found=updated(find(base.ciudades,'ciudad',key),'ciudad',key);
 if(found===null)return ['CIUDAD SIN INFORMAR','PROVINCIA SIN INFORMAR','PAÍS SIN INFORMAR'];
 const c=found||row;
 const city=name(c,'ciudad')||name({ciudad_id:key,ciudad_visible:row.ciudad_visible,ciudad:row.ciudad},'ciudad');
 return [city||'CIUDAD SIN INFORMAR',...provinceParts({...row,...c,ciudad_id:key},base,true)].map(upper);
}
function label(row,source){return parts(row,source).join(' - ');}
function provinceLabel(row,source){row=typeof row==='string'?{provincia_id:row}:row||{};return provinceParts(row,source||current(),!!(row.ciudad_id||row.ciudad_visible||row.ciudad)).map(upper).join(' - ');}
// Únicamente inicio.html: la bandera se presenta allí, fuera del texto.
function initialLabel(row,source){return parts(row,source).slice(0,2).join(' - ');}
// Etiquetas vinculadas por identidad; sólo se actualiza el texto, no los controles.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function fromRecord(row){return Object.fromEntries(['ciudad_id','ciudad','ciudad_visible','provincia_id','provincia','provincia_visible','pais_id','pais','pais_visible'].filter(k=>row&&Object.hasOwn(row,k)).map(k=>[k,row[k]]));}
function binding(row,mode='label',prefix='',suffix=''){
 return {row:typeof row==='string'?{[mode==='provinceLabel'?'provincia_id':'ciudad_id']:row}:Object.fromEntries(['ciudad_id','provincia_id','pais_id','id','ciudad','ciudad_visible','provincia','provincia_visible','pais','pais_visible','nombre'].filter(k=>row&&Object.hasOwn(row,k)).map(k=>[k,row[k]])),mode,prefix,suffix};
}
function display(b){
 const value=b.mode==='cityOnly'?parts(b.row)[0]:b.mode==='cityContext'?parts(b.row).slice(1).join(' - '):b.mode==='provinceLabel'?provinceLabel(b.row):b.mode==='initialLabel'?initialLabel(b.row):label(b.row);
 return b.prefix+value+b.suffix;
}
function attrs(row,mode='label',prefix='',suffix=''){return ' data-gld-territory="'+esc(JSON.stringify(binding(row,mode,prefix,suffix)))+'"';}
function bind(node,row,mode='label',prefix='',suffix=''){
 if(!node)return;
 const b=binding(row,mode,prefix,suffix);node.setAttribute('data-gld-territory',JSON.stringify(b));node.textContent=display(b);
}
function unbind(node){node?.removeAttribute?.('data-gld-territory');}
function markup(row,mode='label',prefix='',suffix=''){const b=binding(row,mode,prefix,suffix);return '<span'+attrs(row,mode,prefix,suffix)+'>'+esc(display(b))+'</span>';}
function refreshVisible(){
 const nodes=root.document?.querySelectorAll?.('[data-gld-territory]')||[];
 for(const node of nodes){try{const b=JSON.parse(node.getAttribute('data-gld-territory'));node.textContent=display(b);}catch(_){}}
}
root.GLD_CIUDAD_ETIQUETA={label,provinceLabel,initialLabel,set,publish,subscribe,attrs,bind,unbind,markup,fromRecord};
})(typeof window!=='undefined'?window:globalThis);
