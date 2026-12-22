import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const source=readFileSync(new URL('../../worker/worker.txt',import.meta.url),'utf8');
const start=source.indexOf('GldPublicCache119.prototype.requestCommercePreparation209=');
const end=source.indexOf('GldPublicCache119.prototype.runCommercePreparation209=',start);
assert(start>=0&&end>start);
const actor=class {};
const guardStart=source.indexOf('function confirmedAdvertiserGone276(');
const guardEnd=source.indexOf('\nGldPublicCache119.prototype.ghDetail204=',guardStart);
assert(guardStart>=0&&guardEnd>guardStart);
Function('GldPublicCache119',source.slice(guardStart,guardEnd)+'\n'+source.slice(start,end))(actor);
actor.prototype.query=()=>[]; // Sin tabla maestra en las pruebas de programación inicial.

test('la lectura comercial conserva la alarma de recuperación y rearma si se perdió',async()=>{
 const current=new actor();
 let alarm=Date.now()+60_000;
 const calls={get:0,put:0,alarm:0};
 current.state={storage:{
  async get(){calls.get++;return {aid:'A',attempts:2,commerce:true,adminDetail:false};},
  async put(){calls.put++;},
  async getAlarm(){return alarm;},
  async setAlarm(next){calls.alarm++;alarm=next;}
 }};
 await current.requestCommercePreparation209('A');
 await current.requestCommercePreparation209('A');
 assert.deepEqual(calls,{get:1,put:0,alarm:0});
 alarm=null;
 await current.requestCommercePreparation209('A');
 assert.equal(calls.alarm,1);
 assert(alarm>Date.now());
});

test('una ficha sin preparación conserva la programación inicial',async()=>{
 const current=new actor();
 let saved,alarm;
 current.state={storage:{async get(){return null;},async put(_key,value){saved=value;},
  async getAlarm(){return null;},async setAlarm(value){alarm=value;}}};
 await current.requestCommercePreparation209('A');
 assert.deepEqual(saved,{aid:'A',attempts:0,adminDetail:false,commerce:true});
 assert(alarm>Date.now());
});

test('las preparaciones comercial y administrativa comparten la misma alarma sin perder tareas',async()=>{
 const current=new actor();
 let saved=null,alarm=null,writes=0,alarms=0;
 current.state={storage:{async get(){return saved;},async put(_key,value){saved=structuredClone(value);writes++;},
  async getAlarm(){return alarm;},async setAlarm(value){alarm=value;alarms++;}}};
 await current.requestCommercePreparation209('A',true);
 assert.deepEqual(saved,{aid:'A',attempts:0,adminDetail:true,commerce:false});
 const first=alarm;
 await current.requestCommercePreparation209('A');
 assert.deepEqual(saved,{aid:'A',attempts:0,adminDetail:true,commerce:true});
 await current.requestCommercePreparation209('A',true);
 await current.requestCommercePreparation209('A');
 assert.equal(writes,2);
 assert.equal(alarms,1);
 assert.equal(alarm,first);
});
