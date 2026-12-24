import test from 'node:test'
import assert from 'node:assert/strict'
import {open,shift,snapshot,transaction,extend,pay,sum} from './data.mjs'
import {answer} from './agent.mjs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const day='2026-12-24'
const db=open(':memory:',day)
const d=snapshot(db,day,'Admin')
delete process.env.TBC_MODEL
test('400 days and 128 distinct staff',()=>{
 assert.equal(db.prepare('select count(*) n from log').get().n,51200)
 assert.equal(new Set(d.staff.map(s=>s.name)).size,128)
 assert.deepEqual(db.prepare('pragma foreign_key_check').all(),[])
})
test('January and leap day',()=>{
 assert.equal(shift('2024-03-01',-1),'2024-02-29')
 assert.equal(shift('2026-01-01',-1),'2025-12-31')
})
test('salary, paid leave, overtime and absence',()=>{
 assert.deepEqual(pay(3000,'Present',2),{base:10000,extra:3125,total:13125})
 assert.equal(pay(3000,'Leave',0).total,10000)
 assert.equal(pay(3000,'Absent',0).total,0)
 assert.equal(pay(22000,'Present',0).base,73333)
})
test('project, payroll and daily figures match',()=>{
 assert.equal(sum(d.projects,'total'),sum(d.payroll,'total'))
 assert.equal(sum(d.payroll,'total'),sum(d.series.slice(-24),'total'))
 assert.equal(sum(d.projects,'assigned'),128)
})
test('failed write rolls back',()=>{
 assert.throws(()=>transaction(db,()=>{db.exec('update site set target=0; update project set progress=110')}))
 assert.equal(db.prepare('select target from site where id=1').get().target,37)
})
test('catch-up is idempotent',()=>{
 extend(db,'2026-12-26');extend(db,'2026-12-26')
 assert.equal(db.prepare('select count(*) n from log').get().n,51456)
})
for(const [q,k] of Object.entries({'Who was absent today?':'absent','Why did costs change?':'cost','Compare productivity':'productivity','Unusual attendance':'anomaly','Predict shortages':'shortage','Highest overtime expenditure':'overtime','Generate payroll report':'payroll','Summarize operations':'summary','Mark #46 present':'correct'})){
 test('route '+k,async()=>{const r=await answer(d,q,{});assert.equal(r.tool,k);assert.ok(r.text.length>20);if(k==='correct')assert.equal(r.edit.id,46)})
}
test('project budgets cover recorded labour and match per-shift rounding',()=>{
 assert.equal(sum(d.projects,'budget'),18950000)
 for(const p of d.projects){
  const ledger=db.prepare('SELECT salary,status,ot FROM log JOIN staff ON staff.id=log.person WHERE log.project=? AND day<=?').all(p.id,day)
  assert.equal(p.recorded,ledger.reduce((n,r)=>n+pay(r.salary,r.status,r.ot).total,0))
  assert.ok(p.budget<5000000&&p.budget*100>p.recorded)
 }
})
test('migration preserves customized budgets and progress',()=>{
 const path=join(mkdtempSync(join(tmpdir(),'tbc-migrate-')),'demo.sqlite')
 const old=open(path,day)
 old.exec('PRAGMA user_version=0;UPDATE project SET budget=146000000 WHERE id=1;UPDATE project SET budget=3333333,progress=74 WHERE id=2')
 old.close()
 const fresh=open(path,day)
 assert.equal(fresh.prepare('SELECT budget FROM project WHERE id=1').get().budget,4850000)
 assert.equal(fresh.prepare('SELECT budget FROM project WHERE id=2').get().budget,3333333)
 assert.equal(fresh.prepare('SELECT progress FROM project WHERE id=2').get().progress,74)
 fresh.close()
})
test('project and date follow-ups stay scoped',async()=>{
 const ctx={}
 const result=await answer(d,'Show Reem Heights',ctx)
 assert.equal(result.bars.length,1)
 assert.equal((await answer(d,'Who was absent there?',ctx)).focus,'Reem Heights')
 const yesterday=await answer(d,'What about yesterday?',ctx)
 assert.equal(yesterday.date,'2026-12-23')
 assert.equal(yesterday.tool,'absent')
 assert.equal(yesterday.focus,'Reem Heights')
})
test('role and roster limits in assistant',async()=>{
 const supervisor=snapshot(db,day,'Supervisor')
 assert.match((await answer(supervisor,'Compare project budgets',{})).text,/cannot/)
 assert.equal((await answer(d,'Mark #999 present',{})).edit,undefined)
 assert.equal((await answer(d,'Adil Khan',{})).employee,'Adil Khan')
})
test('greetings do not trigger financial summaries',async()=>{
 for(const q of ['hi','Hi!','hey there','HELLO TBC AI','👋','good morning','مرحبا']){
  const r=await answer(d,q,{})
  assert.equal(r.tool,'greeting')
  assert.doesNotMatch(r.text,/AED|absent/)
 }
 assert.match((await answer(d,'hi')).text,/^Hello!/)
})
test('a greeting plus a question still answers the question',async()=>{
 const r=await answer(d,'Hey, who was absent today?')
 assert.equal(r.tool,'absent')
 assert.match(r.text,/Hello!.*4 absent/)
})
test('small talk preserves site and date follow-ups',async()=>{
 const c={}
 await answer(d,'Show Reem Heights',c)
 assert.equal((await answer(d,'thank you!',c)).tool,'thanks')
 const r=await answer(d,'Who was absent there?',c)
 assert.equal(r.focus,'Reem Heights')
 assert.match(r.text,/#46/)
 assert.equal((await answer(d,'Yesterday?',c)).date,'2026-12-23')
})
test('help, reports and restricted guidance',async()=>{
 assert.equal((await answer(d,'what can u do')).tool,'help')
 assert.equal((await answer(d,'How do I export to Excel?')).page,'Reports')
 assert.match((await answer({...d,role:'Viewer'},'help')).text,/read-only/)
 assert.equal((await answer(d,'bye')).questions.length,0)
})
test('offer is consumed once and never approves an edit',async()=>{
 const c={}
 await answer(d,'how are you?',c)
 assert.equal((await answer(d,'yes please',c)).tool,'summary')
 await answer(d,'Mark #46 present',c)
 assert.equal((await answer(d,'yes',c)).edit,undefined)
})
test('worker follow-ups never substitute the whole company for the worker',async()=>{
 const c={}
 assert.equal((await answer(d,'employee 1',c)).employee,'Adil Khan')
 assert.match((await answer(d,'his salary',c)).text,/22,000.00/)
 assert.equal((await answer(d,'what about his overtime?',c)).employee,'Adil Khan')
 assert.equal((await answer(d,'yesterday?',c)).shiftDate,'2026-12-23')
})
test('headcount, explanations and clarification',async()=>{
 assert.match((await answer(d,'How many employees do we have?')).text,/128 employees/)
 const c={}
 await answer(d,'Why did costs change?',c)
 assert.match((await answer(d,'why?',c)).text,/seven days/)
 assert.match((await answer(d,'nonsense')).text,/not sure/)
})
test('HTTP live session and operations',{timeout:30000},async t=>{
 const dir=mkdtempSync(join(tmpdir(),'tbc-'))
 const port=20000+Math.floor(Math.random()*20000)
 const base='http://127.0.0.1:'+port
 const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,TBC_DIR:dir,PORT:String(port)},windowsHide:true})
 t.after(()=>child.kill())
 const started=await Promise.race([once(child.stdout,'data'),once(child,'exit')])
 assert.match(String(started[0]),/Ready/)
 const duplicate=spawn(process.execPath,['server.mjs','--launch'],{env:{...process.env,TBC_DIR:dir,PORT:String(port),TBC_NO_BROWSER:'1'},windowsHide:true})
 let output=''
 duplicate.stdout.on('data',chunk=>output+=chunk)
 assert.equal((await once(duplicate,'exit'))[0],0)
 assert.match(output,/Already running/)
 let cookie=''
 async function post(path,b={},code=200,origin=base){
 const r=await fetch(base+'/'+path,{method:'POST',headers:{origin,cookie,'Content-Type':'application/json'},body:JSON.stringify(b)})
 assert.equal(r.status,code,path)
 if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 return r.json()
 }
 const credentials=readFileSync(dir+'/accounts.txt','utf8').trim().split('\n').slice(1)
 async function login(i){const [role,password]=credentials[i].split(' ');await post('login',{role,password})}
 await post('state',{},401)
 await post('login',{role:'Admin',password:'bad'},401)
 await login(1)
 await post('state',{},403,'https://example.org')
 const s=await post('state')
 assert.ok(!JSON.stringify(s).match(/"salary"|"budget"|"total"|"extra"/))
 assert.match((await post('ask',{q:'payroll'})).text,/cannot/)
 const move={kind:'assign',id:1,project:2,confirm:true}
 await post('change',move,403)
 await login(2)
 const target={kind:'target',id:1,target:44,confirm:true}
 await post('change',target,403)
 await login(0)
 assert.match((await post('ask',{q:'hi'})).text,/^Hello!/)
 await post('ask',{q:'Show Reem Heights'})
 await post('reset-chat')
 assert.equal((await post('ask',{q:'Who was absent there?'})).focus,undefined)
 await post('change',{...target,confirm:false},400)
 assert.equal((await post('change',target)).sites[0].target,44)
 assert.equal((await post('change',move)).staff[0].project,2)
 assert.equal((await post('change',{kind:'progress',progress:84,id:1,confirm:true})).projects[0].progress,84)
 const shift={kind:'shift',id:1,day:s.day,status:'Leave',ot:0,points:0,confirm:true}
 await post('change',{...shift,ot:2},400)
 const paid=await post('change',shift)
 const unpaid=await post('change',{...shift,status:'Absent'})
 assert.equal(paid.payroll[0].total-unpaid.payroll[0].total,73333)
 assert.equal(unpaid.audit[0].action,'shift')
 assert.equal((await post('history')).length,51200)
 await post('logout')
 await post('state',{},401)
})
