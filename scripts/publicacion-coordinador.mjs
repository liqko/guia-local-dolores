// Estado persistente y exclusión de publicaciones en el Durable Object compartido existente.
// La activación remota no entra en la cola que sirve GH ni las mutaciones de datos.
const DAY=86400000,LEASE_MS=20*60000,MAX_ATTEMPTS=3;
/**
 * @preserve
 * @typedef {{phase:string,attempts:number,nextAt:number}} GLDHostingCutPart231
 * @typedef {{reconcileFailures?:number,exhaustedAt?:number,lastInspectionDay?:number,lastSubmittedAt?:number}} GLDHostingIntentTiming231
 * @typedef {{expires:number,intent?:GLDHostingIntentTiming231}} GLDHostingLeaseTiming231
 * @typedef {{cutoff:number,revisions:Record<string,number>,cities:Record<string,unknown>}} GLDHostingUrgentSummary231
 * @typedef {GLDHostingIntentTiming231 & {expected:string,version:string,at:number,reconcileAttempts?:number,manualAt?:number,urgentSummary?:GLDHostingUrgentSummary231,authorized?:boolean,pendingConfirmation?:boolean}} GLDHostingIntent231
 * @typedef {{city:string,module:string,ids:string[]}} GLDExceptionScope232
 * @typedef {{id:string,scope:string,reason:string,by:string,until:number,at:number}} GLDException232
 * @typedef {{owner:string,token:string,expires:number,exception?:string,cutoff?:number,exceptionCities?:string[],intent?:GLDHostingIntent231}} GLDHostingLease231
 * @typedef {{phase:'draft'|'finalized',version:string,base:string}} GLDHostingPersistedCheckpoint231
 * @typedef {GLDHostingCutPart231 & {claim?:{expires:number,token:string}|null,startedAt?:number,confirmedAt?:number,error?:string|null}} GLDHostingPrivateCut231
 * @typedef {GLDHostingCutPart231 & {checkpoint?:GLDHostingPersistedCheckpoint231,mode?:'data'|'watermark'|'none',verify?:boolean,preparedAt?:number,bytes?:number,version?:string|null,releasedAt?:number,confirmedAt?:number,stopped?:boolean,error?:string|null}} GLDHostingPublicCut231
 * @typedef {{action:string,cutoff?:number,owner?:string,token?:string,expected?:string,version?:string|null,urgentSummary?:GLDHostingUrgentSummary231,scope?:unknown,reason?:unknown,until?:unknown,exception?:string,requireException?:boolean,selection?:boolean,noticeId?:string,noticeReceipt?:string,territoryCode?:string,baseProofs?:[string,string][],candidateProofs?:[string,string][],historical?:boolean,mode?:'data'|'watermark'|'none',files?:[string,string][],verify?:boolean,checkpoint?:GLDHostingPersistedCheckpoint231,by?:unknown,ok?:boolean,message?:unknown,error?:unknown,rebase?:boolean,permanent?:boolean}} GLDHostingCommand231
 * @typedef {{cutoff:number,private:GLDHostingPrivateCut231,public:GLDHostingPublicCut231,manual?:{by?:string,at?:number,count?:number,result?:{at:number,ok:boolean,message:string}}}} GLDHostingPersistedCut231
 */
/**
 * @preserve
 * @param {unknown} input
 */
function exceptionScope232(input){
 if(!Array.isArray(input)||!input.length||input.length>20)throw Error('Alcance de excepción inválido.');
 /** @preserve @param {unknown} v @param {number} max */
 const valid=(v,max)=>typeof v==='string'&&v.length>0&&v.length<=max&&v===v.trim();
 const seen=new Set();
 const scopes=input.map((/** @type {GLDExceptionScope232} */ item)=>{
  if(!valid(item?.city,160)||!valid(item?.module,64)||!Array.isArray(item.ids)||!item.ids.length||item.ids.length>25)throw Error('Alcance de excepción inválido.');
  /** @preserve @type {unknown[]} */
  const ids=item.ids;
  if(!ids.every(id=>valid(id,180)))throw Error('Identificadores de excepción inválidos.');
  const key=JSON.stringify([item.city,item.module]);
  if(seen.has(key)||new Set(item.ids).size!==item.ids.length)throw Error('Alcance de excepción duplicado.');
  seen.add(key);
  return JSON.stringify([item.city,item.module,[...item.ids].sort()]);
 });
 return JSON.stringify(scopes.sort());
}
/**
 * @preserve
 * @param {number} attempts
 */
const backoff=attempts=>attempts<=1?60000:300000;
/**
 * @preserve
 * @param {unknown} cutoff
 * @returns {cutoff is number}
 */
const validCut=cutoff=>typeof cutoff==='number'&&Number.isSafeInteger(cutoff)&&cutoff>=1000000000000&&cutoff<=8640000000000000;
/**
 * @preserve
 * @param {number} now
 */
const cutDay=now=>Math.floor((now-4*3600000)/DAY);
/**
 * @preserve
 * @param {unknown} value
 * @returns {value is string}
 */
const validVersion=value=>typeof value==='string'&&/^sites\/anunciantes-guialocal\/versions\/[A-Za-z0-9_-]+$/.test(value);
/**
 * @preserve
 * @param {GLDHostingLeaseTiming231|null} held
 */
const exhausted=held=>(held?.intent?.reconcileFailures??0)>=MAX_ATTEMPTS;
/**
 * @preserve
 * @param {GLDHostingLeaseTiming231|null} held
 * @param {number} now
 */
const canInspectExhausted=(held,now)=>!!held?.intent&&exhausted(held)&&
 cutDay(now)>cutDay(held.intent.exhaustedAt??held.expires)&&
 held.intent.lastInspectionDay!==cutDay(now)&&
 now>=Math.max(held.expires,(held.intent.lastSubmittedAt??held.expires)+LEASE_MS);
/**
 * @preserve
 * @param {unknown} value
 * @returns {value is string}
 */
const validOwner=value=>typeof value==='string'&&/^[a-zA-Z0-9:_-]{1,140}$/.test(value);
/**
 * @preserve
 * @param {number} cutoff
 */
const initial=cutoff=>({cutoff,private:{phase:'pending',attempts:0,nextAt:0},public:{phase:'pending',attempts:0,nextAt:0}});
/**
 * @preserve
 * @param {GLDHostingCutPart231} part
 * @param {number} now
 */
export const cutDue=(part,now)=>!['done','superseded'].includes(part.phase)&&part.attempts<MAX_ATTEMPTS&&part.nextAt<=now;
/**
 * @preserve
 * @param {unknown} e
 */
const errorText=e=>String((e!==null&&(typeof e==='object'||typeof e==='function')&&'message' in e?e.message:undefined)??e).slice(0,350);
// El proveedor sólo confirma rechazos de activación con un código HTTP entero.
/**
 * @preserve
 * @param {unknown} error
 */
function isReleaseRejected(error){return error!==null&&(typeof error==='object'||typeof error==='function')&&'releaseRejected' in error&&error.releaseRejected===true&&'status' in error&&typeof error.status==='number'&&Number.isInteger(error.status)&&error.status>=400&&error.status<500;}
/**
 * @preserve
 * @template {GLDHostingCutPart231} T
 * @param {T} part
 * @param {number} now
 * @param {unknown} error
 */
const retry=(part,now,error)=>({...part,attempts:Math.max(1,part.attempts),nextAt:now+backoff(part.attempts),error:errorText(error)});
/**
 * @preserve
 * @typedef {{now?:()=>number,uuid?:()=>string,notices?:boolean,releaseVersion:Function,inspectVersion:Function,confirmIntent?:(intent:any)=>Promise<void>,authorizeRelease?:(input:GLDHostingCommand231,authorize:()=>void)=>Promise<void>,releaseConfirmed?:(version:string)=>Promise<boolean>,arm?:(at:number)=>Promise<void>,alert?:(part:string,error:unknown)=>void,observe?:(input:{action:string,cutoff?:number},metrics:{rows_read:number,rows_written:number},ok:boolean)=>void}} GLDHostingCoordinatorOptions230
 */
export class HostingCoordinator223 {
 /**
  * @preserve
  * @param {any} storage
  * @param {GLDHostingCoordinatorOptions230} options
  */
 constructor(storage,{now=Date.now,uuid=()=>crypto.randomUUID(),notices=false,releaseVersion,inspectVersion,confirmIntent=async(_intent)=>{},authorizeRelease,releaseConfirmed,arm=async(_at)=>{},alert=(_part,_error)=>{},observe=()=>{}}){
  this.storage=storage;this.sql=storage.sql;this.notices=notices;this.now=now;this.uuid=uuid;this.releaseVersion=releaseVersion;this.inspectVersion=inspectVersion;this.confirmIntent=confirmIntent;this.authorizeRelease=authorizeRelease;this.releaseConfirmed=releaseConfirmed;this.arm=arm;this.alert=alert;this.observe=observe;
  this.sql.exec('CREATE TABLE IF NOT EXISTS hosting_cut223 (cutoff INTEGER PRIMARY KEY,value TEXT NOT NULL)');
  this.sql.exec('CREATE TABLE IF NOT EXISTS hosting_cut_files223 (cutoff INTEGER NOT NULL,path TEXT NOT NULL,part INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(cutoff,path,part))');
  this.sql.exec('CREATE TABLE IF NOT EXISTS hosting_lease223 (slot INTEGER PRIMARY KEY,value TEXT NOT NULL)');
  if(notices){
   this.sql.exec('CREATE TABLE IF NOT EXISTS hosting_notice232 (seq INTEGER PRIMARY KEY,id TEXT UNIQUE NOT NULL,cutoff INTEGER NOT NULL,part TEXT NOT NULL,kind TEXT NOT NULL,at INTEGER NOT NULL,next INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,delivered INTEGER NOT NULL DEFAULT 0,receipt TEXT,confirmed_at INTEGER)');
   const columns=[...this.sql.exec('PRAGMA table_info(hosting_notice232)')];
   if(!columns.some(row=>row.name==='receipt'))this.sql.exec('ALTER TABLE hosting_notice232 ADD COLUMN receipt TEXT');
   if(!columns.some(row=>row.name==='confirmed_at'))this.sql.exec('ALTER TABLE hosting_notice232 ADD COLUMN confirmed_at INTEGER');
   this.sql.exec('CREATE INDEX IF NOT EXISTS hosting_notice_pending232 ON hosting_notice232(delivered,seq)');
  }
 }
 /**
 * @preserve
 * @overload
 * @param {{action:'latest-cut',cutoff:number}} input
 * @returns {Promise<{cutoff:number,firstFlexible:boolean,metrics:{rows_read:number,rows_written:number}}>}
 */
 /**
  * @preserve
  * @overload
  * @param {{action:'wake-plan',cutoff:number}} input
  * @returns {Promise<{state:GLDHostingPersistedCut231,pending:number[],nextAt:number|null,hasIntent:boolean,metrics:{rows_read:number,rows_written:number}}>}
  */
 /**
  * @preserve
  * @overload
  * @param {{action:'manual-open',cutoff:number,by?:unknown}} input
  * @returns {Promise<{state:GLDHostingPersistedCut231,done?:boolean,metrics:{rows_read:number,rows_written:number}}>}
  */
 /**
  * @preserve
  * @overload
  * @param {{action:'manual-status',cutoff:number}} input
  * @returns {Promise<{state:GLDHostingPersistedCut231,lastConfirmed:{cutoff:number,confirmedAt:number|null}|null,lastPrivate:{cutoff:number,confirmedAt:number|null}|null,notices:{pending:any,lastConfirmed:any,incidents:any[]}|null,busy:boolean,intent:{exhausted:boolean,until:number}|null,metrics:{rows_read:number,rows_written:number}}>}
  */
 /**
  * @preserve
  * @overload
  * @param {{action:'manual-result',cutoff:number,ok:boolean,message:string}} input
  * @returns {Promise<{state:GLDHostingPersistedCut231,metrics:{rows_read:number,rows_written:number}}>}
  */
 /**
  * @preserve
  * @overload
  * @param {GLDHostingCommand231} input
  * @returns {Promise<unknown>}
  */
 /** @preserve @param {GLDHostingCommand231} input */
 async dispatch(input){
  const metrics={rows_read:0,rows_written:0};
  /**
   * @preserve
   * @param {string} statement
   * @param {...(string|number|null|undefined)} args
   */
  const q=(statement,...args)=>{const c=this.sql.exec(statement,...args),rows=[...c];metrics.rows_read+=c.rowsRead??rows.length;metrics.rows_written+=c.rowsWritten??0;return rows;};
  let ok=false;
  try{
  /** @preserve @returns {GLDHostingLease231|null} */
  const lease=()=>{const row=q('SELECT value FROM hosting_lease223 WHERE slot=1')[0];return row?JSON.parse(row.value):null;};
  /** @preserve @param {GLDHostingLease231} value */
  const putLease=value=>q('INSERT INTO hosting_lease223(slot,value) VALUES(1,?) ON CONFLICT(slot) DO UPDATE SET value=excluded.value',JSON.stringify(value));
  const requireLease=()=>{const value=lease();if(!value||value.token!==input.token||(input.owner&&value.owner!==input.owner)||value.expires<=this.now())throw Error('Conflicto: coordinación de Hosting vencida o ajena');return value;};
  const cutoff=input.cutoff,now=this.now();
  /** @preserve @returns {GLDHostingPersistedCut231} */
  const state=()=>{if(!validCut(cutoff))throw Error('Corte inválido');const row=q('SELECT value FROM hosting_cut223 WHERE cutoff=?',cutoff)[0];return row?JSON.parse(row.value):initial(cutoff);};
  /** @preserve @param {GLDHostingPersistedCut231} value */
  const save=value=>q('INSERT INTO hosting_cut223(cutoff,value) VALUES(?,?) ON CONFLICT(cutoff) DO UPDATE SET value=excluded.value',cutoff,JSON.stringify(value));
  /**
   * @preserve
   * @template T
   * @param {T & object} value
   */
  const done=value=>{ok=true;return {...value,metrics};};
  /**
   * @preserve
   * @param {number} stamp
   * @returns {GLDHostingPersistedCut231}
   */
  const loadCut=stamp=>{const row=q('SELECT value FROM hosting_cut223 WHERE cutoff=?',stamp)[0];return row?JSON.parse(row.value):initial(stamp);};
  /** @preserve @param {GLDHostingPersistedCut231} storedCut */
  const storeCut=storedCut=>q('INSERT INTO hosting_cut223(cutoff,value) VALUES(?,?) ON CONFLICT(cutoff) DO UPDATE SET value=excluded.value',storedCut.cutoff,JSON.stringify(storedCut));
  /**
   * @preserve
   * @param {string} owner
   */
  const ownerCut=owner=>owner.startsWith('daily:')?Number(owner.slice(6)):null;
  const exceptionTable=()=>this.sql.exec('CREATE TABLE IF NOT EXISTS hosting_exception232 (seq INTEGER PRIMARY KEY,id TEXT NOT NULL,kind TEXT NOT NULL,at INTEGER NOT NULL,value TEXT NOT NULL)');
  /** @preserve @returns {GLDException232|null} */
  const currentException=()=>{
   exceptionTable();
   const row=q('SELECT id,kind,value FROM hosting_exception232 ORDER BY seq DESC LIMIT 1')[0];
   return row?.kind==='issued'?JSON.parse(row.value):null;
  };
  /** @preserve @param {string} id @param {string} kind @param {object} value */
  const auditException=(id,kind,value)=>q('INSERT INTO hosting_exception232(id,kind,at,value) VALUES(?,?,?,?)',id,kind,this.now(),JSON.stringify(value));
  /** @preserve @param {GLDHostingLease231} value */
  const requireException=value=>{
   const permission=currentException();
   if(!permission||permission.id!==value.exception||permission.until<=this.now())throw Error('No hay autorización de publicación anticipada vigente.');
   return permission;
  };
  /** @preserve @param {GLDHostingLease231|null} old */
  const reconcile=async old=>{
   if(!old?.intent||old.expires>this.now()||this.activating||this.reconciling||exhausted(old)&&!canInspectExhausted(old,this.now()))return false;
   this.reconciling=true;
   const intent=old.intent;
   const readOnly=exhausted(old);
   try{
    if(readOnly){
     // Reservar la única consulta del día antes de salir al proveedor, incluso si el objeto se reinicia.
     intent.lastInspectionDay=cutDay(this.now());
     putLease({...old,intent});
    }
    // Sólo la intención persistida puede recuperar su propia activación; no se publica una edición distinta.
    let active=this.inspectVersion?await this.inspectVersion():null;
    if(readOnly&&!validVersion(active))throw Error('Hosting no confirmó una versión activa válida.');
    if(intent.pendingConfirmation&&!intent.authorized){
     intent.authorized=await this.releaseConfirmed?.(intent.version)===true;
     if(!intent.authorized){
      if(active!==intent.expected)throw Error('Hosting cambió mientras la confirmación estaba pendiente.');
      q('DELETE FROM hosting_lease223 WHERE slot=1');
      return true;
     }
     putLease({...old,intent});
    }
    if(readOnly&&active!==intent.version&&!intent.authorized){
     const stamp=ownerCut(old.owner);
     this.storage.transactionSync(()=>{
      if(validCut(stamp)){
       const prior=loadCut(stamp);
       if(prior.public.phase!=='done'){
        prior.public={...prior.public,phase:'superseded',nextAt:0};
        storeCut(prior);
        q('DELETE FROM hosting_cut_files223 WHERE cutoff=?',stamp);
       }
      }
      q('DELETE FROM hosting_lease223 WHERE slot=1');
     });
     return true;
    }
    if(this.authorizeRelease&&!intent.authorized)throw Error('La intención anterior no tiene confirmación previa de distribución.');
    if(active!==intent.version){
     if(active&&active!==intent.expected)throw Object.assign(Error('Una versión ajena sustituyó la base de una activación incierta; no se revierte.'),{code:'HOSTING_FOREIGN_RELEASE'});
     if((intent.reconcileAttempts??0)>=MAX_ATTEMPTS&&!(readOnly&&intent.authorized))throw Error('Reconciliación agotada; se necesita evidencia del proveedor.');
     // Tras una inspección adelantada por la recuperación manual, no se reenvía antes de que venza la ventana de la petición previa.
     const protectUntil=(intent.lastSubmittedAt??intent.at??0)+LEASE_MS;
     if(intent.manualAt&&this.now()<protectUntil){const current=lease();if(current?.token===old.token){putLease({...current,expires:protectUntil});await this.arm(protectUntil);}return false;}
     // Después de expirar la exclusión de la petición original, sólo se puede reafirmar la MISMA versión.
     // Si ya quedó activa, releaseVersion no envía otro POST. No se inventa una garantía exactly-once del proveedor.
     await this.releaseVersion({expected:intent.expected,version:intent.version,urgent:Boolean(intent.urgentSummary),beforeSubmit:async()=>{const current=lease();if(current?.token!==old.token)throw Error('Intención sustituida');if(current.exception&&!intent.authorized)requireException(current);intent.reconcileAttempts=(intent.reconcileAttempts??0)+1;intent.lastSubmittedAt=this.now();putLease({...current,intent,expires:intent.lastSubmittedAt+LEASE_MS});await this.arm(intent.lastSubmittedAt+LEASE_MS);}});
     active=intent.version;
    }
    if(intent.urgentSummary&&!intent.authorized)await this.confirmIntent(intent);
    const stamp=ownerCut(old.owner);
    this.storage.transactionSync(()=>{
     if(validCut(stamp)){const prior=loadCut(stamp);if(prior.public.checkpoint?.version===intent.version&&prior.public.phase!=='done'){prior.public={...prior.public,phase:'released',attempts:readOnly?Math.min(prior.public.attempts,MAX_ATTEMPTS-1):prior.public.attempts,version:intent.version,releasedAt:this.now(),nextAt:0,error:null};storeCut(prior);}}
     if(old.exception&&currentException()?.id===old.exception)auditException(old.exception,'activated',{owner:old.owner,version:intent.version});
     q('DELETE FROM hosting_lease223 WHERE slot=1');
    });
    return true;
   }catch(error){
    const current=lease();if(current?.token!==old.token)throw error;
    if(readOnly){this.alert('hosting-intent',error);return false;}
    if(isReleaseRejected(error)){q('DELETE FROM hosting_lease223 WHERE slot=1');const stamp=ownerCut(old.owner);if(validCut(stamp)){const prior=loadCut(stamp);if(prior.public.phase!=='done'){prior.public={...prior.public,nextAt:0,error:errorText(error)};storeCut(prior);}}return true;}
    if(!current.intent)throw error;
    const failures=(current.intent.reconcileFailures??0)+1,delay=backoff(failures);
    putLease({...current,expires:this.now()+delay,intent:{...current.intent,reconcileFailures:failures,...(failures===MAX_ATTEMPTS?{exhaustedAt:this.now()}: {})}});
    if(failures<MAX_ATTEMPTS)await this.arm(this.now()+delay);else this.alert('hosting-intent',error);
    return false;
   }finally{this.reconciling=false;}
  };
  const pendingNotice=()=>this.notices?q('SELECT id,cutoff,part,kind,at,next,attempts FROM hosting_notice232 WHERE delivered=0 ORDER BY seq LIMIT 1')[0]??null:null;
  /** @preserve @param {'public'|'private'|'distribution'} part @param {boolean} resolved */
  const notice=(part,resolved)=>{
   if(!this.notices||!validCut(cutoff))return;
   if(resolved){
    // A successful later edition also resolves failures of superseded cuts.
    q("INSERT OR IGNORE INTO hosting_notice232(id,cutoff,part,kind,at,next) SELECT CAST(cutoff AS TEXT)||':'||part||':resolved',cutoff,part,'resolved',?,? FROM hosting_notice232 WHERE kind='failed' AND part=? AND cutoff<=? ORDER BY seq",now,now,part,cutoff);
    return;
   }
   q('INSERT OR IGNORE INTO hosting_notice232(id,cutoff,part,kind,at,next) VALUES(?,?,?,?,?,?)',cutoff+':'+part+':failed',cutoff,part,'failed',now,now);
  };
  if(input.action==='distribution-fail232'){notice('distribution',false);return done({ok:true});}
  if(input.action==='notice-pending'){
   const pending=pendingNotice();
   return done({notice:pending&&pending.next<=now?pending:null,nextAt:pending?.next??null});
  }
  if(['notice-ack','notice-retry'].includes(input.action)){
   const pending=pendingNotice();
   if(!pending||pending.id!==input.noticeId)throw Error('Aviso pendiente distinto.');
   if(input.action==='notice-ack'){
    if(typeof input.noticeReceipt!=='string'||!input.noticeReceipt.trim()||input.noticeReceipt.length>512)throw Error('Constancia de entrega inválida.');
    q('UPDATE hosting_notice232 SET delivered=1,receipt=?,confirmed_at=? WHERE id=?',input.noticeReceipt,now,pending.id);
    return done({ok:true,nextAt:null});
   }
   const nextAt=now+Math.min(3600000,60000*2**Math.min(6,Number(pending.attempts)));
   q('UPDATE hosting_notice232 SET attempts=attempts+1,next=? WHERE id=?',nextAt,pending.id);
   return done({ok:true,nextAt});
  }
  if(input.action==='reconcile'){const old=lease();return done({resolved:!old?.intent||await reconcile(old)});}
  if(input.action==='latest-cut'){
    if(!validCut(cutoff)||cutoff>now)throw Error('Corte inválido');
    const last=q('SELECT cutoff FROM hosting_cut223 WHERE cutoff<=? ORDER BY cutoff DESC LIMIT 1',now)[0]?.cutoff??0;
    const chosen=Math.max(cutoff,last),firstFlexible=chosen===cutoff&&(cutoff-4*3600000)%DAY!==0&&!q('SELECT cutoff FROM hosting_cut223 WHERE cutoff<=? AND (cutoff-14400000)%86400000<>0 LIMIT 1',now).length;
    return done({cutoff:chosen,firstFlexible});
   }
   if(input.action==='wake-plan'){
   const current=state(),held=lease();
   if(this.notices&&now>=current.cutoff+60000&&!held){
    if(current.public.phase==='pending'&&current.public.attempts===0)notice('public',false);
    if(current.private.phase==='pending'&&current.private.attempts===0)notice('private',false);
   }
   /** @preserve @type {number[]} */
   const pending=[];
   const oldRows=q('SELECT cutoff,value FROM hosting_cut223 WHERE cutoff<? AND json_extract(value,\'$.public.phase\') NOT IN (\'done\',\'superseded\') ORDER BY cutoff DESC',cutoff);
   for(const row of oldRows){const old=JSON.parse(row.value);if(old.public.phase==='released'&&old.public.attempts<MAX_ATTEMPTS)pending.push(old.cutoff);else if(!['done','superseded','released'].includes(old.public.phase)&&(!held||held.owner!=='daily:'+old.cutoff)){old.public={...old.public,phase:'superseded',nextAt:0};if(old.private?.phase!=='done')old.private={...old.private,phase:'superseded',nextAt:0};storeCut(old);q('DELETE FROM hosting_cut_files223 WHERE cutoff=?',old.cutoff);}}
   /** @preserve @type {number[]} */
   const times=[];
   /**
    * @preserve
    * @param {GLDHostingCutPart231} part
    */
   const add=(part,block=0)=>{if(!['done','superseded'].includes(part.phase)&&part.attempts<MAX_ATTEMPTS)times.push(Math.max(now+1000,part.nextAt??0,block));};
   add(current.private,current.private.claim?.expires??0);
   const canReconcile=!exhausted(held)||canInspectExhausted(held,now);
   if(canReconcile){
    add(current.public,held?.expires??0);
    for(const stamp of pending)add(loadCut(stamp).public,held?.expires??0);
    if(held?.intent)times.push(Math.max(now+1000,held.expires));
   }
   return done({state:current,pending:pending.reverse(),nextAt:times.length?Math.min(...times):null,hasIntent:!!held?.intent});
  }
  if(input.action==='status')return done({state:state()});
  // Recuperación manual (Gran Hermano): independiente de horarios y reintentos agotados; mismo lease y mismas etapas.
  if(input.action==='manual-status'){
   const current=state();
   /** @preserve @param {'public'|'private'} part */
   const last=part=>{
    if(current[part]?.phase==='done')return {cutoff,confirmedAt:current[part].confirmedAt??null};
    const row=q("SELECT value FROM hosting_cut223 WHERE cutoff<? AND json_extract(value,?)='done' ORDER BY cutoff DESC LIMIT 1",cutoff,'$.'+part+'.phase')[0];
    if(!row)return null;
    const cut=JSON.parse(row.value);
    return {cutoff:cut.cutoff,confirmedAt:cut[part].confirmedAt??null};
   };
   const held=lease();
   const notices=this.notices?{
    incidents:['public','private','distribution'].flatMap(part=>q(
     "SELECT f.cutoff,f.part,f.at,r.at AS resolved_at FROM hosting_notice232 f LEFT JOIN hosting_notice232 r ON r.id=CAST(f.cutoff AS TEXT)||':'||f.part||':resolved' WHERE f.kind='failed' AND f.part=? ORDER BY f.seq DESC LIMIT 1",part)),
    pending:pendingNotice(),
    lastConfirmed:q('SELECT id,cutoff,part,kind,receipt,confirmed_at FROM hosting_notice232 WHERE delivered=1 AND confirmed_at IS NOT NULL ORDER BY seq DESC LIMIT 1')[0]??null
   }:null;
   return done({state:current,notices,lastConfirmed:last('public'),lastPrivate:last('private'),busy:!!(held&&held.expires>now)||!!this.activating,intent:held?.intent?{exhausted:exhausted(held),until:held.expires}:null});
  }
  if(input.action==='manual-open'){
   const s=state();
   if(s.public.phase==='done'&&s.private.phase==='done')return done({state:s,done:true});
   const manual={by:String(input.by??'').slice(0,140),at:now,count:(s.manual?.count??0)+1};
   if(!['done','superseded'].includes(s.public.phase))s.public={...s.public,attempts:0,nextAt:0,stopped:false};
   if(!['done','superseded'].includes(s.private.phase)&&!(s.private.claim&&s.private.claim.expires>now))s.private={...s.private,attempts:0,nextAt:0,claim:null};
   this.storage.transactionSync(()=>{
    save({...s,manual});
    const held=lease();
    // Sólo la intención propia del corte diario se inspecciona ahora; la de otro publicador (código, urgencia) conserva su ciclo.
    if(held?.intent&&String(held.owner??'').startsWith('daily:'))putLease({...held,expires:Math.min(held.expires,now),intent:{...held.intent,reconcileFailures:0,reconcileAttempts:0,manualAt:now}});
   });
   return done({state:{...s,manual}});
  }
  if(input.action==='manual-result'){
   const s=state();s.manual={...(s.manual??{}),result:{at:now,ok:input.ok===true,message:String(input.message??'').slice(0,350)}};save(s);return done({state:s});
  }
  if(input.action==='exception-status'){
   const current=currentException();
   return done({current:current&&current.until>now?current:null,history:q('SELECT id,kind,at,value FROM hosting_exception232 ORDER BY seq DESC LIMIT 20').map(row=>({...row,value:JSON.parse(row.value)}))});
  }
  if(input.action==='exception-issue'){
   if(input.selection===true){const held=lease();if(held?.intent||held&&held.expires>now||this.activating||this.reconciling)throw Error('Hay una publicación en curso o pendiente de confirmación.');}
   exceptionTable();
   const reason=String(input.reason??'').trim(), by=String(input.by??'').trim(),until=Number(input.until);
   if(!by||!reason||reason.length>500||!Number.isSafeInteger(until)||until<=now||until>now+DAY)throw Error('Motivo o vigencia de excepción inválidos.');
   const value={id:this.uuid(),reason,by,until,at:now,scope:exceptionScope232(input.scope)};
   auditException(value.id,'issued',value);
   return done({current:value});
  }
  if(input.action==='exception-revoke'){
   const current=currentException();
   if(input.selection===true){const held=lease();if(current?.id!==input.exception||held?.exception===input.exception&&held?.intent)return done({current:current??null});}
   if(current)auditException(current.id,'revoked',{by:input.by});
   return done({current:null});
  }
  if(input.action==='exception-scope'){
   const value=requireLease(),permission=currentException();
   if(!value.owner.endsWith(':urgent')||!validCut(input.cutoff)||!permission||permission.until<=now||(value.exception&&value.exception!==permission.id)||(input.exception!==undefined&&input.exception!==permission.id)||permission.scope!==exceptionScope232(input.scope))throw Error('El alcance solicitado no tiene autorización vigente de Gran Hermano.');
   /** @preserve @type {string[]} */
   const approvedScope=JSON.parse(permission.scope);
   const exceptionCities=Array.from(new Set(approvedScope.map(scope=>String(JSON.parse(scope)[0]))));
   putLease({...value,exception:permission.id,cutoff:input.cutoff,exceptionCities});
   return done({ok:true});
  }
  if(input.action==='acquire'){
   if(!validOwner(input.owner))throw Error('Responsable inválido');
   let old=lease();
   if(this.activating||this.reconciling||old&&old.expires>now)return done({busy:true,nextAt:old?.expires??now+LEASE_MS});
   if(old?.intent){if(!await reconcile(old))return done({busy:true,nextAt:lease()?.expires??now+LEASE_MS});old=lease();if(old&&old.expires>this.now())return done({busy:true,nextAt:old.expires});}
   const value={owner:input.owner,token:this.uuid(),expires:this.now()+LEASE_MS};
   putLease(value);return done({token:value.token,expires:value.expires});
  }
  if(input.action==='check'){requireLease();return done({ok:true});}
  if(input.action==='renew'){
   const value=requireLease();value.expires=now+LEASE_MS;putLease(value);return done({ok:true});
  }
  if(input.action==='release'){
   const value=requireLease();if(value.intent||this.activating)return done({held:true});
   q('DELETE FROM hosting_lease223 WHERE slot=1');return done({ok:true});
  }
  if(input.action==='activate'){
   let value=requireLease();
   const {expected,version,urgentSummary}=input;
   if(value.owner.endsWith(':urgent')&&(!urgentSummary||!validCut(urgentSummary.cutoff)||!urgentSummary.revisions||!urgentSummary.cities||new TextEncoder().encode(JSON.stringify(urgentSummary)).byteLength>1800000))throw Error('Falta resumen íntegro para activar la urgencia');
   if(input.requireException===true){
    requireException(value);
    if(!urgentSummary||urgentSummary.cutoff!==value.cutoff||Object.keys(urgentSummary.cities).some(city=>!value.exceptionCities?.includes(city)))throw Error('La excepción no corresponde a la edición preparada.');
   }
   if(!validVersion(expected)||!validVersion(version))throw Error('Versión inválida');
   if(this.activating||value.intent&&(value.intent.expected!==expected||value.intent.version!==version))throw Error('Conflicto: activación pendiente');
   this.activating=true;
   try{
    const result=await this.releaseVersion({expected,version,urgent:Boolean(urgentSummary),beforeSubmit:async()=>{
     value=requireLease();
     // Si se perdió una respuesta no reenviar un POST potencialmente aplicado.
     if(input.requireException===true)requireException(value);
     if(value.intent)throw Error('Activación sin confirmación; se conserva la intención y se comprueba la versión activa.');
     if(this.authorizeRelease){
      await this.arm(this.now()+LEASE_MS);
      const stamp=ownerCut(value.owner);
      const files=new Map();
      if(validCut(stamp))for(const row of q('SELECT path,body FROM hosting_cut_files223 WHERE cutoff=? ORDER BY path,part',stamp))
       files.set(row.path,(files.get(row.path)??'')+row.body);
      await this.authorizeRelease({...input,owner:value.owner,cutoff:stamp??input.cutoff,files:validCut(stamp)?[...files]:input.files},()=>{
       value=requireLease();
       if(input.requireException===true)requireException(value);
       const until=this.now()+LEASE_MS;
       putLease({...value,intent:{expected,version,at:this.now(),pendingConfirmation:true},expires:until});
      });
      value=requireLease();
     }
     putLease({...value,intent:{expected,version,at:this.now(),...(this.authorizeRelease?{authorized:true}:urgentSummary?{urgentSummary}:{})},expires:this.now()+LEASE_MS});
     await this.arm(this.now()+LEASE_MS);
    }});
    value=requireLease();if(urgentSummary&&!this.authorizeRelease)await this.confirmIntent({urgentSummary});value=requireLease();if(input.requireException===true&&value.exception&&currentException()?.id===value.exception)auditException(value.exception,'activated',{owner:value.owner,version});delete value.intent;putLease(value);return done({result});
   }catch(error){
    // Una respuesta HTTP 4xx explícita prueba rechazo de esa petición.
    if(isReleaseRejected(error)){value=requireLease();delete value.intent;putLease(value);}
    throw error;
   }finally{this.activating=false;}
  }
  if(input.action==='private-claim'){
   const s=state();if(!cutDue(s.private,now)||s.private.claim&&s.private.claim.expires>now)return done({busy:true});
   const claim={token:this.uuid(),expires:now+LEASE_MS};
   s.private={...s.private,claim,attempts:s.private.attempts+1,startedAt:now,nextAt:now+LEASE_MS};save(s);return done({token:claim.token});
  }
  if(['private-done','private-fail'].includes(input.action)){
   const s=state();if(s.private.claim?.token!==input.token)throw Error('Conflicto: preparación privada ajena');
   s.private=input.action==='private-done'?{phase:'done',attempts:s.private.attempts,nextAt:0,confirmedAt:now}:{...retry(s.private,now,input.error),claim:null};
   this.storage.transactionSync(()=>{save(s);notice('private',input.action==='private-done');});return done({ok:true,state:s});
  }
  const current=requireLease();
  if(current.owner!=='daily:'+cutoff)throw Error('Coordinación de corte ajena');
  if(!validCut(cutoff))throw Error('Corte inválido');
  const s=state();
  if(input.action==='public-start'){
   if(!cutDue(s.public,now)||input.historical===true&&s.public.phase!=='released')return done({busy:true});s.public={...s.public,attempts:s.public.attempts+1,nextAt:now+LEASE_MS};save(s);return done({state:s});
  }
  if(input.action==='read-stage'){
   const files=new Map();
   for(const row of q('SELECT path,body FROM hosting_cut_files223 WHERE cutoff=? ORDER BY path,part',cutoff))files.set(row.path,(files.get(row.path)||'')+row.body);
   return done({files:[...files]});
  }
  if(input.action==='save-stage'){
   const {mode,files}=input;
   if(s.public.phase!=='pending'||(mode!=='data'&&mode!=='watermark'&&mode!=='none')||!Array.isArray(files))throw Error('Etapa de corte incompatible');
   const paths=new Set();let total=0;
   for(const [path,body] of files){
    if(typeof path!=='string'||!/^\/(?:stage\/plataforma\/(?:territorio-cache\.js|paquetes-ciudad\/[A-Za-z0-9_\/.-]+\.json)|plan\.json|summary\.json)$/.test(path)||path.includes('..')||paths.has(path)||typeof body!=='string')throw Error('Archivo de corte inválido');
    paths.add(path);total+=new TextEncoder().encode(body).length;
   }
   if(total>24*1024*1024||!paths.has('/summary.json')||!paths.has('/plan.json'))throw Error('Preparación de corte inválida o demasiado grande');
   this.storage.transactionSync(()=>{
    q('DELETE FROM hosting_cut_files223 WHERE cutoff=?',cutoff);
    for(const [path,body] of files)for(let offset=0,part=0;offset<body.length||part===0;offset+=65536,part++)q('INSERT INTO hosting_cut_files223(cutoff,path,part,body) VALUES(?,?,?,?)',cutoff,path,part,body.slice(offset,offset+65536));
    s.public={...s.public,phase:'prepared',mode,verify:input.verify===true,preparedAt:now,bytes:total};save(s);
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
    s.public={...s.public,phase:'done',confirmedAt:now,nextAt:0,error:null};save(s);notice('public',true);notice('distribution',true);
    q('DELETE FROM hosting_cut_files223 WHERE cutoff=?',cutoff);
    if(s.private.phase==='done')q('DELETE FROM hosting_cut223 WHERE cutoff<?',cutoff-14*DAY);
    else q("DELETE FROM hosting_cut223 WHERE cutoff<? AND cutoff<>COALESCE((SELECT cutoff FROM hosting_cut223 WHERE cutoff<? AND json_extract(value,'$.private.phase')='done' ORDER BY cutoff DESC LIMIT 1),0)",cutoff-14*DAY,cutoff);
   });return done({state:s});
  }
  if(input.action==='public-fail'){
   this.storage.transactionSync(()=>{
   if(input.rebase===true&&!current.intent&&s.public.phase!=='released'){
    q('DELETE FROM hosting_cut_files223 WHERE cutoff=?',cutoff);s.public=retry({phase:'pending',attempts:s.public.attempts,nextAt:0},now,input.error);save(s);
   }else{s.public=retry(s.public,now,input.error);save(s);}
   // Defecto persistente: sin reintentos automáticos inútiles; queda para la recuperación manual.
   if(input.permanent===true){s.public={...s.public,attempts:MAX_ATTEMPTS,stopped:true};save(s);}
   notice('public',false);
   });
   return done({state:s,held:!!current.intent});
  }
  throw Error('Operación de coordinación inválida');
  }catch(error){throw Object.assign(error instanceof Error?error:Error(String(error)),{metrics});}
  finally{this.observe(input,metrics,ok);}
 }
}
