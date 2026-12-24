import http from 'node:http'
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto'
import {readFileSync,mkdirSync,writeFileSync,appendFileSync} from 'node:fs'
import {execFile} from 'node:child_process'
import {open,today,extend,snapshot,transaction} from './data.mjs'
import {answer} from './agent.mjs'
const dir=process.env.TBC_DIR||'local'
mkdirSync(dir,{recursive:true})
const log=m=>{console.log(m);appendFileSync(dir+'/startup.log',new Date().toISOString()+' '+m+'\n')}
process.on('uncaughtException',e=>{log(e.message);process.exit(1)})
const db=open(dir+'/demo.sqlite')
const token=()=>randomBytes(24).toString('hex')
if(!db.prepare('SELECT 1 FROM users').get())transaction(db,()=>{
 let file='Demo only. Keep this file private.\n'
 for(const role of ['Admin','Supervisor','Viewer']){
 const salt=token(),password=token().slice(0,16)
 db.prepare('INSERT INTO users VALUES(?,?,?)').run(role,salt,scryptSync(password,salt,32))
 file+=role+' '+password+'\n'
 }
 writeFileSync(dir+'/accounts.txt',file,{flag:'wx'})
})
const audit=(actor,action,details)=>db.prepare('INSERT INTO audit(time,actor,action,details) VALUES(?,?,?,?)').run(new Date().toISOString(),actor,action,details)
const sessions=new Map()
const port=Number(process.env.PORT||4185),host='127.0.0.1:'+port,url='http://'+host
const instance=token()
const instanceFile=dir+'/instance-'+port+'.txt'
function launchBrowser(address){
 execFile('rundll32.exe',['url.dll,FileProtocolHandler',address],e=>{
  if(e)log('Open '+url+' and use local/accounts.txt')
 })
}
let ticket=token(),expires=Date.now()+120000,failures=[]
function check(ok,msg='Invalid input',status=400){if(!ok)throw Object.assign(Error(msg),{status})}
function change(role,b){
 check(role!=='Viewer','Read-only',403)
 check(b.confirm===true&&Number.isInteger(b.id))
 const integer=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max
 let result
 if(b.kind==='shift'){
 check(['Present','Leave','Absent'].includes(b.status)&&integer(b.ot,8)&&integer(b.points,500))
 check(b.status==='Present'||(!b.ot&&!b.points))
 check(typeof b.day==='string'&&b.day<=today())
 result=db.prepare('UPDATE log SET status=?,ot=?,points=? WHERE person=? AND day=?').run(b.status,b.ot,b.points,b.id,b.day)
 }else if(b.kind==='progress'){
 check(integer(b.progress,100))
 result=db.prepare('UPDATE project SET progress=? WHERE id=?').run(b.progress,b.id)
 }else if(b.kind==='target'){
 check(integer(b.target,500))
 result=db.prepare('UPDATE site SET target=? WHERE id=?').run(b.target,b.id)
 }else{
 check(role==='Admin','Admin required',403)
 check(b.kind==='assign'&&integer(b.project,5)&&b.project>0)
 result=db.prepare('UPDATE staff SET project=? WHERE id=?').run(b.project,b.id)
 db.prepare('UPDATE log SET project=? WHERE day=? AND person=?').run(b.project,today(),b.id)
 }
 check(result.changes===1,'Record missing')
 audit(role,b.kind,JSON.stringify(b))
}
const files={'/excel.js':['excel.js','text/javascript'],'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css'],'/logo.png':['logo.png','image/png'],'/sky.svg':['sky.svg','image/svg+xml']}
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
 const send=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
 try{
 check(req.headers.host===host,'Local only',403)
 const path=req.url
 if(Object.hasOwn(files,path)){
 const [name,type]=files[path]
 const data=readFileSync('public/'+name)
 res.setHeader('Content-Type',type+'; charset=utf-8');return res.end(data)
 }
 if(path==='/health')return send({ready:true,instance})
 check(req.method==='POST'&&req.headers.origin===url&&req.headers['content-type']==='application/json','Invalid request',403)
 let raw=''
 req.setEncoding('utf8')
 for await(const chunk of req){raw+=chunk;check(raw.length<=4096)}
 let b
 try{b=JSON.parse(raw)}catch{check(false)}
 check(b&&typeof b==='object')
 const key=req.headers.cookie?.match(/(?:^|; )tbc_app=([a-f0-9]+)/)?.[1]
 if(path==='/login'){
 let role='Admin'
 if(ticket&&b.ticket===ticket&&Date.now()<expires)ticket=null
 else{
 failures=failures.filter(t=>Date.now()-t<60000)
 check(failures.length<8,'Try again in one minute',429)
 const u=db.prepare('SELECT * FROM users WHERE role=?').get(String(b.role))
 if(!u||!timingSafeEqual(u.hash,scryptSync(String(b.password),u.salt,32))){failures.push(Date.now());check(false,'Invalid credentials',401)}
 role=u.role
 }
 const id=token()
 sessions.delete(key)
 sessions.set(id,{role,until:Date.now()+28800000,context:{}})
 res.setHeader('Set-Cookie','tbc_app='+id+'; HttpOnly; SameSite=Strict; Path=/')
 audit(role,'Sign in','Local demo')
 return send({role})
 }
 const session=sessions.get(key)
 check(session&&session.until>Date.now(),'Sign in required',401)
 const {role,context}=session
 if(path==='/logout'){sessions.delete(key);return send({})}
 const day=today()
 extend(db,day)
 if(path==='/history'){
 const history=db.prepare('SELECT day,person,project,status,ot,points FROM log ORDER BY day,person').all()
 audit(role,'Export','All shift history')
 return send(history)
 }
 if(path==='/change')transaction(db,()=>change(role,b))
 if(path==='/state'||path==='/change')return send({...snapshot(db,day,role),model:!!(process.env.TBC_MODEL&&process.env.TBC_ENDPOINT)})
 if(path==='/reset-chat'){session.context={};return send({})}
 if(path==='/ask'){
 check(typeof b.q==='string'&&b.q.trim()&&b.q.length<=500)
 const response=await answer(snapshot(db,day,role),b.q,context)
 audit(role,'Assistant',response.tool||'Unknown')
 return send({...response,day})
 }
 check(false,'Unknown resource',404)
 }catch(e){if(!e.status)log(e.message);send({error:e.status?e.message:'Service error. Check startup.log and model configuration.'},e.status||500)}
})
server.on('error',async e=>{
 if(e.code==='EADDRINUSE'&&process.argv.includes('--launch')){
  try{
   const saved=readFileSync(instanceFile,'utf8')
   const check=await fetch(url+'/health',{signal:AbortSignal.timeout(2000),redirect:'error'})
   if((await check.json()).instance===saved){
    log('Already running. Reopening '+url)
    db.close()
    if(!process.env.TBC_NO_BROWSER)launchBrowser(url)
    return
   }
  }catch{}
 }
 log(e.code==='EADDRINUSE'?'Port in use by another instance. Close the previous TBC AI window or set PORT.':e.message)
 process.exit(1)
})
server.listen(port,'127.0.0.1',async()=>{
 for(const path of ['/health',...Object.keys(files)])if(!(await fetch(url+path)).ok)throw Error('Missing '+path)
 writeFileSync(instanceFile,instance)
 log('Ready '+url+' | Close this console or press Ctrl+C to stop.')
 if(process.argv.includes('--launch')&&!process.env.TBC_NO_BROWSER)launchBrowser(url+'/#'+ticket)
})
