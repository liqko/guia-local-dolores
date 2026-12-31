import {DatabaseSync} from 'node:sqlite';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const prior=execFileSync('git',['show','400e3747087ee5bc4777390da529524ae95b76f3:worker/worker.txt'],{encoding:'utf8',maxBuffer:4e6});
const current=readFileSync('worker/worker.txt','utf8');
const cutoff=Date.UTC(2026,11,29,4);
const results={};
globalThis.fetch=()=>assert.fail('Red no autorizada');
for(const [name,source] of Object.entries({base400e374:prior,correccion:current})){
 const {GLD_PUBLICADOR223}=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {GLD_PUBLICADOR223};').toString('base64'));
 const db=new DatabaseSync(':memory:');
 const metrics=results[name]={};
 let rows=0,writes=0,statements=0;
 const storage={transactionSync:fn=>fn(),sql:{exec(sql,...args){
  const stmt=db.prepare(sql);
  statements++;
  if(stmt.columns().length){
   const data=stmt.all(...args);
   rows+=data.length;
   return data;
  }
  writes+=stmt.run(...args).changes;
  return [];
 }}};
 const make=delivery=>new GLD_PUBLICADOR223.HostingCoordinator223(storage,{notices:true,delivery,now:()=>cutoff+100});
 let actor=make(true);
 const run=async(label,fn)=>{
  rows=writes=statements=0;
  const result=await fn();
  metrics[label]={statements,rows,writes};
  return result;
 };
 const send=(action,extra={})=>actor.dispatch({action,cutoff,...extra});
 const {token}=await send('acquire',{owner:'daily:'+cutoff});
 for(const cause of ['inicial','recurrente']){
  db.prepare('INSERT OR REPLACE INTO hosting_cut223 VALUES(?,?)').run(cutoff,JSON.stringify({cutoff,public:{phase:'released',attempts:1}}));
  await run(cause,()=>send('public-fail',{token,error:cause}));
  await run('duplicado_'+cause,()=>send('public-fail',{token,error:cause}));
  await run('cierre_'+cause,()=>send('public-done',{token}));
 }
 const {notice}=await send('notice-pending');
 await send('notice-retry',{noticeId:notice.id});
 const read=()=>db.prepare('SELECT count(*) n FROM hosting_notice232 WHERE delivered=0').get().n;
 metrics.beforeRestart=read();
 actor=make(false);
 metrics.afterRestart=read();
 const insert=db.prepare("INSERT INTO hosting_notice232(id,part,kind,cutoff,at,next,closed_at,delivered) VALUES(?,'public','failed',?,?,?,?,2)");
 for(let i=1;i<=500;i++)insert.run('fixture-'+i,cutoff-i,cutoff,cutoff,cutoff);
 const status=await run('consulta',()=>send('manual-status'));
 metrics.episodes=status.notices.incidents.length;
 metrics.total=db.prepare("SELECT count(*) n FROM hosting_notice232 WHERE kind='failed'").get().n;
 metrics.incidentBytes=Buffer.byteLength(JSON.stringify(status.notices.incidents));
 db.close();
}
assert.equal(results.correccion.total,502);
assert.equal(results.correccion.episodes,30);
assert.equal(results.correccion.afterRestart,4);
assert.equal(results.correccion.consulta.writes,0);
console.log(JSON.stringify(results,null,2));
