/* Formato territorial único; no modifica identificadores ni permisos. */
(function(root){
'use strict';
const empty={ciudades:[],provincias:[],paises:[]};
let catalog=null;
const str=v=>String(v??'').trim();
const id=(v,k)=>str(v?.[k+'_id']||v?.id);
function set(data){if(data&&Array.isArray(data.ciudades))catalog=data;}
function current(){
 if(!catalog){const data=root.GLD_CATALOGO_TERRITORIAL?.snapshot?.();if(data)set(data);}
 return catalog||empty;
}
function label(row,source){
 if(typeof row==='string')row={ciudad_id:row};
 row=row||{};
 const base=source||current(),fallback=current();
 const key=id(row,'ciudad');
 if(key==='VIRTUAL')return 'VIRTUAL · SIN CIUDAD FÍSICA';
 const find=(list,other,k,value)=>value?((list||[]).find(x=>id(x,k)===value)||(other||[]).find(x=>id(x,k)===value)):undefined;
 const found=find(base.ciudades,fallback.ciudades,'ciudad',key);
 const c=found||row;
 const p=find(base.provincias,fallback.provincias,'provincia',str(c.provincia_id||row.provincia_id))||{};
 const n=find(base.paises,fallback.paises,'pais',str(c.pais_id||p.pais_id||row.pais_id))||{};
 return [
  c.ciudad_visible||c.ciudad||c.nombre||row.ciudad_visible||row.ciudad||key||'CIUDAD SIN INFORMAR',
  p.provincia_visible||p.provincia||p.nombre||c.provincia_visible||c.provincia||row.provincia_visible||row.provincia||'PROVINCIA SIN INFORMAR',
  n.pais_visible||n.pais||n.nombre||c.pais_visible||c.pais||row.pais_visible||row.pais||'PAÍS SIN INFORMAR'
 ].map(x=>str(x).toLocaleUpperCase('es')).join(' - ');
}
root.GLD_CIUDAD_ETIQUETA={label,set};
})(typeof window!=='undefined'?window:globalThis);
