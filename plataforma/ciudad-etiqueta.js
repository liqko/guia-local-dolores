/* Formato territorial único; sin red, cambios de identidad ni permisos. */
(function(root){
'use strict';
const empty={ciudades:[],provincias:[],paises:[]};
let catalog=null;
const indexes=new WeakMap();
const str=v=>String(v??'').trim();
const id=(v,k)=>str(v?.[k+'_id']||v?.id);
const upper=v=>str(v).toLocaleUpperCase('es');
function set(data){if(data&&Array.isArray(data.ciudades))catalog=data;}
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
 const p=find(base.provincias,'provincia',str(row.provincia_id||(!city&&row.id)))||{};
 const n=find(base.paises,'pais',str(p.pais_id||row.pais_id))||{};
 const province=name(p,'provincia')||str(row.provincia_visible)||name({provincia:row.provincia,nombre:city?'':row.nombre,provincia_id:row.provincia_id||(!city?row.id:'')},'provincia');
 const country=name(n,'pais')||str(p.pais_visible||row.pais_visible)||name({pais:p.pais||row.pais,pais_id:p.pais_id||row.pais_id},'pais');
 return [province||'PROVINCIA SIN INFORMAR',country||'PAÍS SIN INFORMAR'];
}
function parts(row,source){
 if(typeof row==='string')row={ciudad_id:row};
 row=row||{};
 const base=source||current(),key=id(row,'ciudad');
 if(key==='VIRTUAL')return ['VIRTUAL · SIN CIUDAD FÍSICA'];
 const found=find(base.ciudades,'ciudad',key);
 const c=found||row;
 const city=name(c,'ciudad')||name({ciudad_id:key,ciudad_visible:row.ciudad_visible,ciudad:row.ciudad},'ciudad');
 return [city||'CIUDAD SIN INFORMAR',...provinceParts({...row,...c,ciudad_id:key},base,true)].map(upper);
}
function label(row,source){return parts(row,source).join(' - ');}
function provinceLabel(row,source){row=typeof row==='string'?{provincia_id:row}:row||{};return provinceParts(row,source||current(),!!(row.ciudad_id||row.ciudad_visible||row.ciudad)).map(upper).join(' - ');}
// Únicamente inicio.html: la bandera se presenta allí, fuera del texto.
function initialLabel(row,source){return parts(row,source).slice(0,2).join(' - ');}
root.GLD_CIUDAD_ETIQUETA={label,provinceLabel,initialLabel,set};
})(typeof window!=='undefined'?window:globalThis);
