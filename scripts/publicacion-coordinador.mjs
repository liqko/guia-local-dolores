// Estado persistente y exclusión de publicaciones en el Durable Object compartido existente.
// La activación remota no entra en la cola que sirve GH ni las mutaciones de datos.
const DAY=86400000,LEASE_MS=20*60000,MAX_ATTEMPTS=6;
const validCut=cutoff=>Number.isSafeInteger(cutoff)&&cutoff>0&&(cutoff-4*3600000)%DAY===0;
const validOwner=value=>typeof value==='string'&&/^[a-zA-Z0-9:_-]{1,140}$/.test(value);
const initial=cutoff=>({cutoff,private:{phase:'pending',attempts:0,nextAt:0},public:{phase:'pending',attempts:0,nextAt:0}});
export const cutDue=(part,now)=>part.phase!=='done'&&part.attempts<MAX_ATTEMPTS&&part.nextAt<=now;
const errorText=e=>String(e?.message??e).slice(0,350);
const retry=(part,now,error)=>({...part,attempts:part.attempts+1,nextAt:now+Math.min(3600000,60000*2**part.attempts),error:errorText(error)});
export class HostingCoordinator223 {
 constructor(storage,{now=Date.now,uuid=()=>crypto.randomUUID(),releaseVersion}){
  this.storage=storage;this.sql=storage.sql;this.now=now;this.uuid=uuid;this.releaseVersion=releaseVersion;
  this.sql.exec('CREATE TABLE IF NOT EXISTS hosting_cut223 (cutoff INTEGER PRIMARY KEY,value TEXT NOT NULL)');
  this.sql.exec('CREATE TABLE IF NOT EXISTS hosting_cut_files223 (cutoff INTEGER NOT NULL,path TEXT NOT NULL,part INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(cutoff,path,part))');
  this.sql.exec('CREATE TABLE IF NOT EXISTS hosting_lease223 (slot INTEGER PRIMARY KEY,value TEXT NOT NULL)');
 }
 async dispatch(input){
  const metrics={rows_read:0,rows_written:0};
  const q=(statement,...args)=>{const c=this.sql.exec(statement,...args),rows=[...c];metrics.rows_read+=c.rowsRead??rows.length;metrics.rows_written+=c.rowsWritten??0;return rows;};
  const lease=()=>{const row=q('SELECT value FROM hosting_lease223 WHERE slot=1')[0];return row?JSON.parse(row.value):null;};
  const putLease=value=>q('INSERT INTO hosting_lease223(slot,value) VALUES(1,?) ON CONFLICT(slot) DO UPDATE SET value=excluded.value',JSON.stringify(value));
  const requireLease=()=>{const value=lease();if(!value||value.token!==input.token||value.expires<=this.now())throw Error('Conflicto: coordinación de Hosting vencida o ajena');return value;};
  const cutoff=input.cutoff,now=this.now();
  const state=()=>{if(!validCut(cutoff))throw Error('Corte inválido');const row=q('SELECT value FROM hosting_cut223 WHERE cutoff=?',cutoff)[0];return row?JSON.parse(row.value):initial(cutoff);};
  const save=value=>q('INSERT INTO hosting_cut223(cutoff,value) VALUES(?,?) ON CONFLICT(cutoff) DO UPDATE SET value=excluded.value',cutoff,JSON.stringify(value));
  const done=value=>({...value,metrics});
  if(input.action==='status')return done({state:state()});
  if(input.action==='acquire'){
   if(!validOwner(input.owner))throw Error('Responsable inválido');
   const old=lease();
   if(old&&(old.expires>now||old.intent&&old.owner!==input.owner)||this.activating)return done({busy:true});
   const value={owner:input.owner,token:this.uuid(),expires:now+LEASE_MS,...(old?.intent?{intent:old.intent}:{})};
   putLease(value);return done({token:value.token,expires:value.expires,...(value.intent?{resume:value.intent}:{})});
  }
  if(input.action==='renew'){
   const value=requireLease();value.expires=now+LEASE_MS;putLease(value);return done({ok:true});
  }
  if(input.action==='release'){
   const value=requireLease();if(value.intent||this.activating)return done({held:true});
   q('DELETE FROM hosting_lease223 WHERE slot=1');return done({ok:true});
  }
  if(input.action==='activate'){
   let value=requireLease();
   const {expected,version}=input;
   if(![expected,version].every(v=>typeof v==='string'&&/^sites\/anunciantes-guialocal\/versions\/[A-Za-z0-9_-]+$/.test(v)))throw Error('Versión inválida');
   if(this.activating||value.intent&&(value.intent.expected!==expected||value.intent.version!==version))throw Error('Conflicto: activación pendiente');
   this.activating=true;
   try{
    const result=await this.releaseVersion({expected,version,beforeSubmit:async()=>{
     value=requireLease();
     // Si se perdió una respuesta no reenviar un POST potencialmente aplicado.
     if(value.intent)throw Error('Activación sin confirmación; se conserva la intención y se comprueba la versión activa.');
     putLease({...value,intent:{expected,version,at:this.now()},expires:this.now()+LEASE_MS});
    }});
    value=requireLease();delete value.intent;putLease(value);return done({result});
   }catch(error){
    // Una respuesta HTTP 4xx explícita prueba rechazo de esa petición.
    if(error?.releaseRejected===true&&Number.isInteger(error?.status)&&error.status>=400&&error.status<500){value=requireLease();delete value.intent;putLease(value);}
    throw error;
   }finally{this.activating=false;}
  }
  if(input.action==='private-claim'){
   const s=state();if(!cutDue(s.private,now)||s.private.claim&&s.private.claim.expires>now)return done({busy:true});
   const claim={token:this.uuid(),expires:now+LEASE_MS};
   s.private={...s.private,claim,startedAt:now};save(s);return done({token:claim.token});
  }
  if(['private-done','private-fail'].includes(input.action)){
   const s=state();if(s.private.claim?.token!==input.token)throw Error('Conflicto: preparación privada ajena');
   s.private=input.action==='private-done'?{phase:'done',attempts:s.private.attempts,nextAt:0,confirmedAt:now}:{...retry(s.private,now,input.error),claim:null};
   save(s);return done({ok:true,state:s});
  }
  const current=requireLease();
  if(current.owner!=='daily:'+cutoff)throw Error('Coordinación de corte ajena');
  const s=state();
  if(input.action==='read-stage'){
   const files=new Map();
   for(const row of q('SELECT path,body FROM hosting_cut_files223 WHERE cutoff=? ORDER BY path,part',cutoff))files.set(row.path,(files.get(row.path)||'')+row.body);
   return done({files:[...files]});
  }
  if(input.action==='save-stage'){
   if(s.public.phase!=='pending'||!['data','watermark','none'].includes(input.mode)||!Array.isArray(input.files))throw Error('Etapa de corte incompatible');
   const paths=new Set();let total=0;
   for(const [path,body] of input.files){
    if(typeof path!=='string'||!/^\/(?:stage\/plataforma\/(?:territorio-cache\.js|paquetes-ciudad\/[A-Za-z0-9_\/.-]+\.json)|plan\.json|summary\.json)$/.test(path)||path.includes('..')||paths.has(path)||typeof body!=='string')throw Error('Archivo de corte inválido');
    paths.add(path);total+=new TextEncoder().encode(body).length;
   }
   if(total>24*1024*1024||!paths.has('/summary.json')||!paths.has('/plan.json'))throw Error('Preparación de corte inválida o demasiado grande');
   this.storage.transactionSync(()=>{
    q('DELETE FROM hosting_cut_files223 WHERE cutoff=?',cutoff);
    for(const [path,body] of input.files)for(let offset=0,part=0;offset<body.length||part===0;offset+=65536,part++)q('INSERT INTO hosting_cut_files223(cutoff,path,part,body) VALUES(?,?,?,?)',cutoff,path,part,body.slice(offset,offset+65536));
    s.public={...s.public,phase:'prepared',mode:input.mode,verify:input.verify===true,preparedAt:now,bytes:total};save(s);
   });
   return done({ok:true,state:s});
  }
  if(input.action==='checkpoint'){
   const c=input.checkpoint;
   if(!['prepared','draft','finalized'].includes(s.public.phase)||!c||!['draft','finalized'].includes(c.phase)||typeof c.base!=='string'||typeof c.version!=='string')throw Error('Checkpoint de Hosting inválido');
   if(s.public.checkpoint&&(s.public.checkpoint.version!==c.version||s.public.checkpoint.base!==c.base))throw Error('Conflicto: versión candidata distinta');
   s.public={...s.public,phase:c.phase,checkpoint:c};save(s);return done({state:s});
  }
  if(input.action==='published'){
   if(!['prepared','draft','finalized','released'].includes(s.public.phase)||current.intent)throw Error('Publicación no confirmada');
   s.public={...s.public,phase:'released',releasedAt:now,version:input.version??null};save(s);return done({state:s});
  }
  if(input.action==='public-done'){
   if(s.public.phase!=='released')throw Error('Falta publicar los datos');
   this.storage.transactionSync(()=>{
    s.public={...s.public,phase:'done',confirmedAt:now,nextAt:0,error:null};save(s);
    q('DELETE FROM hosting_cut_files223 WHERE cutoff=?',cutoff);
    q('DELETE FROM hosting_cut223 WHERE cutoff<?',cutoff-14*DAY);
   });return done({state:s});
  }
  if(input.action==='public-fail'){
   if(input.rebase===true&&!current.intent&&s.public.phase!=='released'){
    this.storage.transactionSync(()=>{q('DELETE FROM hosting_cut_files223 WHERE cutoff=?',cutoff);s.public=retry({phase:'pending',attempts:s.public.attempts,nextAt:0},now,input.error);save(s);});
   }else{s.public=retry(s.public,now,input.error);save(s);}
   return done({state:s,held:!!current.intent});
  }
  throw Error('Operación de coordinación inválida');
 }
}
