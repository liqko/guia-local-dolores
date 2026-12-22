// Agrega registros existentes sin llamar a Firestore, Cloudflare ni proveedores.
// Entrada: JSONL de observación del Worker/emisor, tarifas explícitas por unidad.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const timezone='America/Argentina/Buenos_Aires';
const dayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'});
const get=(obj,path)=>path.split('.').reduce((v,k)=>v?.[k],obj);
const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const add=(obj,k,n)=>{obj[k]=(obj[k]||0)+n;};
const workerMetrics=['firestore.read_calls','firestore.documents_returned','firestore.write_calls','firestore.delete_calls','firestore.billed_reads','firestore.billed_writes','firestore.billed_deletes','cloudflare.worker_requests','cloudflare.kv.get_calls','cloudflare.kv.put_calls','cloudflare.kv.delete_calls','cloudflare.kv.list_calls','cloudflare.cpu_ms','cloudflare.do_duration_gbs','cloudflare.storage_bytes'];
for(const store of ['public_store','admin_store','auth_store','commerce_store','gh_detail_store','private_favorites_store','action_store'])for(const name of ['calls','rows_read','rows_written'])workerMetrics.push('cloudflare.'+store+'.'+name);
const emitterMetrics=['measured.function_invocations','measured.wall_ms','measured.bytes_sent','billed.eventarc_events','billed.function_cpu_seconds','billed.function_gib_seconds','billed.network_bytes'];
const counters={worker:workerMetrics,emitter:emitterMetrics};
const nonAdditive=new Set(['cloudflare.storage_bytes']); // stock instantáneo, no sumar bytes de almacenamiento como flujo.
function empty(){return {attempts:0,measured:{},unknown:{},snapshots:{},estimated_units:{},estimated_cost:{},missing_cost:{},partial_subtotal:0,coverage:[],complete:false};}
function normalizeDay(stamp){const parts=Object.fromEntries(dayFormat.formatToParts(new Date(stamp)).map(p=>[p.type,p.value]));return parts.year+'-'+parts.month+'-'+parts.day;}
function summarize(row,domain,tariffs){
 const source=domain==='worker'?row.consumption:row,group=empty();
 group.attempts=1;
 for(const metric of counters[domain]){
  const value=get(source,metric);
  if(!valid(value)){group.unknown[metric]=1;continue;}
  if(nonAdditive.has(metric))group.snapshots[metric]={value,at:row.started_at};
  else group.measured[metric]=value;
 }
 for(const [metric,tariff] of Object.entries(tariffs)){
  if(tariff.domain!==domain)continue;
  let value=get(source,metric),basis=metric;
  if(!valid(value)&&tariff.proxy){basis=tariff.proxy;value=get(source,basis);}
  if(!valid(value)){group.missing_cost[metric]=1;continue;}
  // Incluso cuando la unidad proviene del contador exacto, precio x cantidad
  // no es factura: no contempla franquicias, descuentos ni impuestos.
  group.estimated_units[metric]=value;
  group.estimated_cost[metric]=value*tariff.rate;
  group.partial_subtotal+=group.estimated_cost[metric];
  if(basis!==metric)group.coverage.push('estimación '+metric+' mediante '+basis);
 }
 if(domain==='worker')group.coverage.push(...(source.coverage?.missing||[]));
 else group.coverage.push('emisor: facturación Eventarc, CPU, memoria y red no acreditada por ejecución');
 return group;
}
function merge(target,source){
 target.attempts+=source.attempts;
 for(const field of ['measured','unknown','estimated_units','estimated_cost','missing_cost'])for(const [metric,n] of Object.entries(source[field]))add(target[field],metric,n);
 for(const [metric,point] of Object.entries(source.snapshots))if(!target.snapshots[metric]||point.at>target.snapshots[metric].at)target.snapshots[metric]=point;
 target.partial_subtotal+=source.partial_subtotal;
 target.coverage=[...new Set([...target.coverage,...source.coverage])];
}
export function aggregateConsumption276(records,configuration={}){
 const {currency=null,tariffs={}}=configuration;
 if(Object.keys(tariffs).length&&!currency)throw Error('Indicá moneda de las tarifas');
 for(const [metric,t] of Object.entries(tariffs)){
  if(!counters[t.domain]?.includes(metric)||nonAdditive.has(metric)||!valid(t.rate)||t.proxy&&(!counters[t.domain].includes(t.proxy)||nonAdditive.has(t.proxy)))throw Error('Tarifa o proxy inválido: '+metric);
 }
 const result={timezone,currency,operation:{},day:{},month:{},ignored:0,duplicates:0,coverage:'parcial: sólo registros aportados; no es una factura'};
 const seen=new Map();
 for(const row of records){
  const domain=row.event==='gld_notice_emitter276'?'emitter':row.consumption?.schema===136?'worker':null;
  if(!domain){result.ignored++;continue;}
  const id=domain==='emitter'?row.attempt_id:row.request_id||row.consumption.request_id;
  if(typeof id!=='string'||!id||!Number.isFinite(Date.parse(row.started_at)))throw Error('Registro sin identidad o fecha');
  const key=domain+':'+id,encoded=JSON.stringify(row);
  if(seen.has(key)){if(seen.get(key)!==encoded)throw Error('Registro duplicado con contenido incompatible: '+key);result.duplicates++;continue;}
  seen.set(key,encoded);
  const day=normalizeDay(row.started_at),month=day.slice(0,7);
  const operation=domain==='emitter'?'emisor:'+row.operation:[row.method,row.path,row.action].filter(Boolean).join(' ')||row.event;
  const metric=summarize(row,domain,tariffs);
  for(const [map,name] of [[result.operation,operation],[result.day,day],[result.month,month]])merge(map[name]??=empty(),metric);
 }
 return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [file,rateFile]=process.argv.slice(2);
 if(!file)throw Error('Uso: node scripts/consumos276.mjs registros.jsonl [tarifas.json]');
 const records=readFileSync(file,'utf8').split(/\r?\n/).filter(line=>line.trim()).map(line=>JSON.parse(line));
 const configuration=rateFile?JSON.parse(readFileSync(rateFile,'utf8')):{};
 console.log(JSON.stringify(aggregateConsumption276(records,configuration),null,2));
}
