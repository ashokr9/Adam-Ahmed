import {DatabaseSync} from 'node:sqlite'
export const today=()=>new Date(Date.now()+14400000).toISOString().slice(0,10)
export const shift=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
export const sum=(rows,key)=>rows.reduce((v,r)=>v+r[key],0)
export function pay(salary,status,ot){
 const base=status==='Absent'?0:Math.round(salary*100/30)
 const extra=Math.round(salary*100*ot*5/960)
 return {base,extra,total:base+extra}
}
export function transaction(db,fn){
 db.exec('BEGIN IMMEDIATE')
 try{const result=fn();db.exec('COMMIT');return result}
 catch(e){db.exec('ROLLBACK');throw e}
}
export function open(file,day=today()){
 const db=new DatabaseSync(file)
 db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS site(id INTEGER PRIMARY KEY,name TEXT UNIQUE,city TEXT,target INTEGER);
 CREATE TABLE IF NOT EXISTS project(id INTEGER PRIMARY KEY,name TEXT UNIQUE,site INTEGER REFERENCES site,start TEXT,end TEXT,budget INTEGER,progress INTEGER CHECK(progress BETWEEN 0 AND 100));
 CREATE TABLE IF NOT EXISTS staff(id INTEGER PRIMARY KEY,name TEXT,job TEXT,department TEXT,salary INTEGER CHECK(salary>0),joined TEXT,project INTEGER REFERENCES project);
 CREATE TABLE IF NOT EXISTS log(day TEXT,person INTEGER REFERENCES staff,project INTEGER REFERENCES project,status TEXT CHECK(status IN ('Present','Absent','Leave')),ot INTEGER CHECK(ot BETWEEN 0 AND 8 AND (status='Present' OR ot=0)),points INTEGER,PRIMARY KEY(day,person));
 CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,time TEXT,actor TEXT,action TEXT,details TEXT);
 CREATE TABLE IF NOT EXISTS users(role TEXT PRIMARY KEY,salt TEXT,hash TEXT);`)
 if(!db.prepare('SELECT 1 FROM site').get())transaction(db,()=>{
 const locations=[['Creek Harbour','Dubai','Creekside Residences',37,4850000,68],['Al Reem Island','Abu Dhabi','Reem Heights',30,4450000,52],['Aljada','Sharjah','Aljada Business Park',24,2950000,81],['Jebel Ali','Dubai','Gateway Logistics Hub',19,4150000,39],['Yas Island','Abu Dhabi','Yas Garden Villas',14,2550000,61]]
 locations.forEach(([name,city,p,t,b,v],i)=>{
 db.prepare('INSERT INTO site VALUES(?,?,?,?)').run(i+1,name,city,t)
 db.prepare('INSERT INTO project VALUES(?,?,?,?,?,?,?)').run(i+1,p,i+1,shift(day,-450-i*15),shift(day,760-v*8),b,v)
 })
 const first='Adil Ravi Samir Ali Faisal Karim Bilal Omar Nabil Yusuf Rohan Ibrahim Hamza Hassan Sanjay Manuel Arjun Faris'.split(' ')
 const last='Khan Ahmed Rahman Shah Malik Abbas Saleem Iqbal'.split(' ')
 const jobs=[['Project manager','Management',22000],['Site engineer','Engineering',11500],['Safety officer','HSE',7200],['Foreman','Operations',5200],['Electrician','MEP',3400],['Plumber','MEP',3050],['Steel fixer','Civil',2350],['Carpenter','Civil',2600],['Mason','Civil',2400],['Helper','Operations',1550]]
 for(let i=0;i<128;i++){
 const project=[38,69,94,114,128].findIndex(n=>i<n)+1
 const j=i-[0,38,69,94,114][project-1]
 const [job,dept,salary]=jobs[j<4?j:4+(j%6)]
 db.prepare('INSERT INTO staff VALUES(?,?,?,?,?,?,?)').run(i+1,first[i%18]+' '+last[Math.floor(i/18)],job,dept,salary+i%5*100,shift(day,-500-i*7),project)
 }
 })
 // Replace only the original demo allowances. Preserve customized values and shift history.
 if(db.prepare('PRAGMA user_version').get().user_version===0)transaction(db,()=>{
  const replace=db.prepare('UPDATE project SET budget=? WHERE id=? AND budget=?')
  const prior=[146,120,78,52,63]
  ;[4850000,4450000,2950000,4150000,2550000].forEach((amount,i)=>replace.run(amount,i+1,prior[i]*1000000))
  db.exec('PRAGMA user_version=1')
 })
 extend(db,day)
 return db
}
export function extend(db,day){
 const latest=db.prepare('SELECT max(day) d FROM log').get().d
 if(latest>=day)return
 const staff=db.prepare('SELECT * FROM staff').all()
 const add=db.prepare('INSERT INTO log VALUES(?,?,?,?,?,?)')
 transaction(db,()=>{
 for(let d=latest?shift(latest,1):shift(day,-399);d<=day;d=shift(d,1)){
 let seed=Date.parse(d)/86400000*997
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const miss=.022+.06*rand()
 for(const s of staff){
 if(s.joined>d)continue
 const r=rand(),status=r<miss?'Absent':r<miss+.033?'Leave':'Present'
 const ot=status==='Present'&&rand()<.16+s.project*.03?1+Math.floor(rand()*3):0
 add.run(d,s.id,s.project,status,ot,status==='Present'?Math.round((8+ot)*(6+rand()*5+s.project*.32)):0)
 }
 }
 })
}
export function snapshot(db,day,role){
 const finance=role!=='Supervisor'
 const sites=db.prepare('SELECT * FROM site').all()
 const projects=db.prepare('SELECT * FROM project').all()
 const packages=['Block A · civil works','Tower B · interiors','Office fit-out','Warehouse services','Villa finishing']
 for(const p of projects)p.scope=packages[p.id-1]
 if(finance){
  const costs=db.prepare(`SELECT l.project AS id, SUM(CASE WHEN status='Absent' THEN 0 ELSE round(salary*100.0/30) END + round(salary*100.0*ot*5/960)) AS amount
    FROM log l JOIN staff s ON s.id=l.person WHERE day<=? GROUP BY l.project`).all(day)
  for(const p of projects)p.recorded=costs.find(x=>x.id===p.id)?.amount??0
 }
 const staff=db.prepare('SELECT * FROM staff').all()
 const rows=db.prepare('SELECT * FROM log WHERE day BETWEEN ? AND ? ORDER BY day,person').all(shift(day,-59),day)
 const people=new Map(staff.map(s=>[s.id,s]))
 const daily={},months={}
 for(const r of rows){
 const s=people.get(r.person)
 const money=pay(s.salary,r.status,r.ot)
 if(finance)Object.assign(r,money)
 const a=daily[r.day]??={day:r.day,Present:0,Absent:0,Leave:0,ot:0}
 a[r.status]++;a.ot+=r.ot
 if(finance)a.total=(a.total||0)+money.total
 if(r.day.startsWith(day.slice(0,7))){
 const p=months[s.id]??={person:s.id,shifts:0,Absent:0,Leave:0,ot:0,base:0,extra:0,total:0}
 if(r.status==='Present')p.shifts++
 else p[r.status]++
 p.ot+=r.ot
 if(finance)for(const k in money)p[k]+=money[k]
 }
 }
 const series=Object.values(daily)
 const mean=(key,n,skip=0)=>sum(series.slice(-n-skip,skip?-skip:undefined),key)/n
 const avg=mean('Absent',28,1)
 const sd=Math.sqrt(series.slice(-29,-1).reduce((v,r)=>v+(r.Absent-avg)**2,0)/28)
 const analysis={average:+avg.toFixed(2),sd:+sd.toFixed(2),alert:Math.abs(daily[day].Absent-avg)>2*sd}
 if(finance)Object.assign(analysis,{weekly:sum(series.slice(-7),'total'),previous:sum(series.slice(-14,-7),'total'),forecast:Math.round(mean('total',14)*7)})
 for(const p of projects){
 const history=rows.filter(r=>r.project===p.id),now=history.filter(r=>r.day===day)
 const month=history.filter(r=>r.day.startsWith(day.slice(0,7)))
 p.assigned=now.length;p.present=now.filter(r=>r.status==='Present').length
 p.expected=+(history.filter(r=>r.day>=shift(day,-13)&&r.status==='Present').length/14).toFixed(1)
 p.shortage=Math.max(0,Math.ceil(sites.find(s=>s.id===p.site).target-p.expected))
 p.hours=month.filter(r=>r.status==='Present').length*8+sum(month,'ot')
 p.productivity=p.hours?+(sum(month,'points')/p.hours).toFixed(2):0
 p.ot=sum(month,'ot')
 if(finance){p.total=sum(month,'total');p.extra=sum(month,'extra')}else delete p.budget
 }
 if(!finance)staff.forEach(s=>delete s.salary)
 const audit=role==='Admin'?db.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 100').all():[]
 return {day,role,sites,projects,staff,rows,series,analysis,payroll:finance?Object.values(months):[],audit}
}
