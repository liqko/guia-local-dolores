/* Hosting conserva la instantánea para el publicador y SEO. La lectura usa el corte confirmado del Worker. */
(function(){
'use strict';
if(window.GLD_CATALOGO_TERRITORIAL)return;
const KEY='gld_territorio_publico_cache_v1';
const ENDPOINT='https://login.liqkoargentina.workers.dev/territory/public';
const published = /* GLD_TERRITORY_SNAPSHOT */ null;
const paquetes = /* GLD_CITY_BOOKS */ {};
let pending=null,confirmed=null;
function valid(data){return data?.success===true&&Array.isArray(data.ciudades)&&Array.isArray(data.paises)&&Array.isArray(data.provincias);}
function cached(){
 try{
  const box=JSON.parse(localStorage.getItem(KEY)||'null');
  return Number.isSafeInteger(box?.cutoff)&&box.cutoff>0&&valid(box.data)?box:null;
 }catch(_){return null;}
}
function store(box){
 try{localStorage.setItem(KEY,JSON.stringify(box));}catch(_){}
}
async function load(timeoutMs=20000){
 if(confirmed)return confirmed;
 if(pending)return pending;
 const hit=cached();
 pending=(async()=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   const response=await fetch(ENDPOINT,{signal:controller.signal,redirect:'error',cache:'no-store'});
   if(!response.ok)throw Error('HTTP '+response.status);
   const data=await response.json(),cutoff=Number(response.headers.get('X-GLD-Publication-Cutoff'));
   if(!Number.isSafeInteger(cutoff)||cutoff<=0||!valid(data))throw Error('Catálogo territorial sin confirmación.');
   if(hit&&hit.cutoff>cutoff)return hit.data;
   if(!hit||hit.cutoff!==cutoff||JSON.stringify(hit.data)!==JSON.stringify(data))store({cutoff,data});
   confirmed=data;
   return data;
  }catch(error){
   if(hit)return hit.data;
   throw error;
  }finally{clearTimeout(timer);}
 })();
 try{return await pending;}finally{pending=null;}
}
window.GLD_CATALOGO_TERRITORIAL={load,paqueteCiudad:()=>null};
})();
