/* Formato territorial único; no modifica identificadores ni permisos. */
(function(root){
'use strict';
let catalog={ciudades:[],provincias:[],paises:[]};
const str=v=>String(v??'').trim();
const id=(v,k)=>str(v?.[k+'_id']||v?.id);
function set(data){if(data&&Array.isArray(data.ciudades))catalog=data;}
function label(row,source=catalog){
 if(typeof row==='string')row={ciudad_id:row};
 row=row||{};
 const key=id(row,'ciudad');
 const found=(source.ciudades||[]).find(c=>id(c,'ciudad')===key)||(catalog.ciudades||[]).find(c=>id(c,'ciudad')===key)||{};
 const c={...found,...Object.fromEntries(Object.entries(row).filter(([,v])=>str(v)))};
 const p=(source.provincias||[]).find(x=>id(x,'provincia')===str(c.provincia_id))||(catalog.provincias||[]).find(x=>id(x,'provincia')===str(c.provincia_id))||{};
 const n=(source.paises||[]).find(x=>id(x,'pais')===str(c.pais_id||p.pais_id))||(catalog.paises||[]).find(x=>id(x,'pais')===str(c.pais_id||p.pais_id))||{};
 return [c.ciudad_visible||c.ciudad||c.nombre||key||'CIUDAD SIN INFORMAR',c.provincia_visible||c.provincia||p.provincia_visible||p.provincia||p.nombre||'PROVINCIA SIN INFORMAR',c.pais_visible||c.pais||n.pais_visible||n.pais||n.nombre||'PAÍS SIN INFORMAR'].map(x=>str(x).toLocaleUpperCase('es')).join(' - ');
}
root.GLD_CIUDAD_ETIQUETA={label,set};
if(root.GLD_CATALOGO_TERRITORIAL)root.GLD_CATALOGO_TERRITORIAL.load().then(set).catch(()=>{});
})(typeof window!=='undefined'?window:globalThis);
