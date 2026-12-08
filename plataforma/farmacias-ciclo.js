/* Prepared cycle: rotation is computed locally, never per date. */
(function(root){
 'use strict';
 const OFFSET=3*60*60*1000;
 const stamp=(date,time)=>Date.parse(String(date)+'T'+String(time||'00:00')+':00-03:00');
 function dateTime(ms){const d=new Date(ms-OFFSET);return {fecha:d.toISOString().slice(0,10),hora:d.toISOString().slice(11,16)};}
 // A single rotation calculation for the current shift and the calendar.
 function rotation(cycle){
  if(cycle.activo===false)return null;
  const parts=[...(cycle.participantes||[])].filter(p=>p&&p.activo!==false&&p.sede_id).sort((a,b)=>Number(a.orden||999999)-Number(b.orden||999999));
  const start=stamp(cycle.fecha_inicio,cycle.hora_inicio),duration=Number(cycle.duracion_horas||24)*3600000,n=parts.length;
  if(!n||!Number.isFinite(start)||!Number.isFinite(duration)||duration<3600000)return null;
  const simultaneous=Math.max(1,Math.min(n,Math.floor(Number(cycle.farmacias_por_turno)||1))),sedes=new Map((cycle.sedes||[]).map(s=>[String(s.sede_id||s.id),s]));
  const add=(index,out,now)=>{const from=start+index*duration,to=from+duration,a=dateTime(from),b=dateTime(to);for(let j=0;j<simultaneous;j++){const part=parts[(index*simultaneous+j)%n],sede=sedes.get(String(part.sede_id));if(sede)out.push({...sede,ciclo_id:cycle.ciclo_id||cycle.id,sede_id:part.sede_id,fecha_desde:a.fecha,hora_desde:a.hora,fecha_hasta:b.fecha,hora_hasta:b.hora,observaciones:cycle.observaciones||'',en_turno_ahora:now>=from&&now<to});}};
  return {start,duration,add};
 }
 function turns(packet,now=Date.now()){
  const current=[],next=[];let boundary=Infinity;
  for(const cycle of packet.ciclos||[]){
   const r=rotation(cycle);if(!r)continue;
   const {start,duration,add}=r,slot=Math.floor((now-start)/duration);
   if(slot>=0){add(slot,current,now);add(slot+1,next,now);boundary=Math.min(boundary,start+(slot+1)*duration);}else{add(0,next,now);boundary=Math.min(boundary,start);}
  }
  return {current,next,boundary};
 }
 function turnsForDate(packet,fecha,now=Date.now()){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha))throw Error('Fecha inválida');
  const day=stamp(fecha,'00:00'),end=day+86400000,rows=[];
  if(!Number.isFinite(day))throw Error('Fecha inválida');
  for(const cycle of packet.ciclos||[]){
   const r=rotation(cycle);if(!r)continue;
   const {start,duration,add}=r;
   for(let i=Math.max(0,Math.floor((day-start)/duration));start+i*duration<end;i++){
    if(start+(i+1)*duration>day)add(i,rows,now);
   }
  }
  const key=row=>row.fecha_desde+' '+row.hora_desde+' '+String(row.nombre_sede||'');
  return rows.sort((a,b)=>key(a).localeCompare(key(b),'es',{sensitivity:'base'}));
 }
 function client({fetchPacket}){
  // Un paquete por ciudad y apertura de pantalla. Nunca refrescar por tiempo.
  // Una nueva visita carga nuevamente el dato vigente; un cambio de turno se calcula localmente.
  const memory=new Map(),pending=new Map();
  return {
   async get(city,{refresh=false}={}){
    if(!city)throw Error('No hay ciudad seleccionada');
    if(!refresh&&memory.has(city))return memory.get(city);
    if(pending.has(city))return pending.get(city);
    const work=(async()=>{
     const data=await fetchPacket(city);
     if(!data||data.success!==true||data.ciudad_id!==city||!Array.isArray(data.ciclos))throw Error('No se pudo actualizar el ciclo de farmacias');
     memory.set(city,data);
     return data;
    })();
    pending.set(city,work);
    try{return await work;}finally{if(pending.get(city)===work)pending.delete(city);}
   },
   invalidate(city){if(city)memory.delete(city);else memory.clear();}
  };
 }
 root.GLDFarmCycle={turns,turnsForDate,client};
})(globalThis);
