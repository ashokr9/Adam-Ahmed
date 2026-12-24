const $=s=>document.querySelector(s)
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths={
 Dashboard:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 Employees:'M15 21v-2a6 5 0 0 0-12 0v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M16 4q6 3 0 7m1 4q5 1 4 6',
 Attendance:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18M9 15l2 2 4-4',
 Overtime:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 Leave:'M2 12a10 9 0 0 1 20 0Q17 9 12 12Q7 9 2 12M12 2v17q-2 5-4 0',
 Projects:'M2 18h20v3H2zM4 18a8 9 0 0 1 5-9m6 0a8 9 0 0 1 5 9M10 13V6h4v7',
 Sites:'M20 10q0 5-8 12Q4 15 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 Payroll:'M20 8V5H5a2 2 0 0 0 0 4h16v11H5q-2 0-2-2V7m18 6h-6v3h6',
 Analytics:'M3 3v18h18M8 16v-5m5 5V5m5 11V8',
 Reports:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 5h6',
 Assistant:'M10 4Q9 12 2 13q7 1 8 9 1-8 8-9-7-1-8-9M19 2v6m-3-3h6',
 Audit:'M12 2l8 3v7q0 6-8 10-8-4-8-10V5zM9 12l2 2 4-5',
 Search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 Theme:'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11',
 Alerts:'M3 18h18q-3-3-3-8a6 6 0 1 0-12 0q0 5-3 8M10 21h4',
 Export:'M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6',
 Menu:'M3 4h18v16H3zM9 4v16',
 Close:'M5 5l14 14M19 5 5 19',
 Arrow:'M4 12h16m-6-6 6 6-6 6',Check:'M4 12l5 5L20 6'
}
const icon=k=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>'
const btn=(a,label,cls='',title='')=>'<button type="button" data-action="'+esc(a)+'" class="'+cls+'"'+(title||!label.replace(/<[^>]+>/g,'').trim()?' aria-label="'+esc(title||a)+'"':'')+'>'+label+'</button>'
const brand='<div class="brand"><svg viewBox="65 52 435 292" role="img" aria-label="Touch Bridge Contracting LLC"><defs><clipPath id="mark"><rect x="70" y="55" width="425" height="280"/></clipPath></defs><image clip-path="url(#mark)" href="/logo.png" width="533" height="507"/></svg><div>TBC <span>AI</span><small>Touch Bridge<br>Contracting LLC</small></div></div>'
let d,page='Dashboard',range=14,metric='Present',filters={},sort='',desc=false,chat=[],busy=false,timer
const dialog=$('dialog')
const fmt=n=>n.toLocaleString('en-US')
const money=n=>'AED '+(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const total=(list,k)=>list.reduce((a,r)=>a+r[k],0)
const date=(s,year=false)=>new Date(s+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',...(year?{year:'numeric'}:{})})
const staff=id=>d.staff.find(s=>s.id===id),project=id=>d.projects.find(p=>p.id===id),site=id=>d.sites.find(s=>s.id===id)
const finance=()=>d.role!=='Supervisor'
const canEdit=()=>d.role!=='Viewer'
const badge=s=>'<span class="badge '+s+'">'+s+'</span>'
function toast(s){$('#toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',4200)}
async function api(path,body={}){
 const res=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const data=await res.json()
 if(res.status===401)login()
 if(!res.ok)throw Error(data.error)
 return data
}
function login(){
 dialog.close();d=null;chat=[]
 $('aside').innerHTML=$('header').innerHTML=''
 document.body.className='login'
 $('main').innerHTML='<form id="login" class="card">'+brand+'<h2>Sign in to the demo</h2><p>Use the credentials in local/accounts.txt</p><select name="role" aria-label="Role"><option>Admin</option><option>Supervisor</option><option>Viewer</option></select><input type="password" name="password" placeholder="Password" required><button class="primary">Sign in</button></form>'
}
const groups=()=>[['Workspace','Dashboard','Assistant'],['Operations','Projects','Sites','Employees','Attendance','Overtime','Leave'],['Insights',...(finance()?['Payroll']:[]),'Analytics','Reports',...(d.role==='Admin'?['Audit']:[])]]
const labels={Assistant:'AI Assistant',Leave:'Leave management',Audit:'Audit log'}
function shell(){
 document.body.className=''
 $('aside').innerHTML=brand+groups().map(([heading,...links])=>'<small>'+heading+'</small>'+links.map(k=>btn(k,icon(k)+(labels[k]||k),k===page?'active':'')).join('')).join('')+'<div class="bottom">'+btn('Account','<b class="avatar">'+d.role[0]+'D</b><div>'+d.role+'<p>Demo account</p></div>')+'</div>'
 $('header').innerHTML=btn('Menu',icon('Menu'))+'<span class="crumb">Workspace &nbsp; / &nbsp; </span><strong>'+(labels[page]||page)+'</strong><div class="spacer"></div>'+btn('Search',icon('Search')+'<span>Search workspace</span><kbd>Ctrl K</kbd>','search')+btn('Theme',icon('Theme'))+btn('Alerts',icon('Alerts'),alerts().length?'dot':'')+'<span class="demo">Demo</span>'
}
const colors=['#4859ce','#19a88a','#e7ad48','#8a68d3','#509cdc']
function alerts(){return [...(d.analysis.alert?['Unusual absence count today']:[]),...d.projects.filter(p=>p.shortage).map(p=>p.name+' · projected gap of '+p.shortage)]}
function spark(values,c){
 const min=Math.min(...values),span=Math.max(...values)-min||1
 const pts=values.map((v,i)=>i*6+','+(29-(v-min)/span*24)).join(' ')
 return '<svg class="spark" viewBox="0 0 78 34"><polygon points="0,34 '+pts+' 78,34" fill="'+c+'" opacity=".09"/><polyline points="'+pts+'" stroke="'+c+'" stroke-width="2" fill="none"/></svg>'
}
function stats(items){return '<div class="stats">'+items.map(([key,label,value,note,values],i)=>'<button data-action="'+key+'" class="card stat" style="--c:'+colors[i]+'"><div class="row"><i class="tile">'+icon(key)+'</i>'+label+'</div><strong>'+value+'</strong><p>'+note+'</p>'+(values?spark(values,colors[i]):'')+'</button>').join('')+'</div>'}
function dashboard(){
 const t=d.series.at(-1),n=d.staff.length,s=d.series.slice(-14)
 const items=[['Employees','Total workforce',n,'Across '+d.sites.length+' sites'],['Attendance','Present today',t.Present,(100*t.Present/n).toFixed(1)+'% attendance',s.map(r=>r.Present)],['Projects','Active projects',d.projects.filter(p=>p.progress<100).length,'Across '+new Set(d.sites.map(r=>r.city)).size+' cities'],finance()?['Payroll','Labour cost','<em>AED</em> '+fmt(Math.round(total(d.payroll,'total')/100)),'Month to date',s.map(r=>r.total)]:['Overtime','Overtime',t.ot+' h','Today',s.map(r=>r.ot)]]
 return '<div class="hero"><div><small>TOUCH BRIDGE CONTRACTING LLC</small><h1>Executive dashboard</h1><div class="row">'+icon('Attendance')+date(d.day,true)+' &nbsp; · &nbsp; UAE operations</div></div>'+btn('Export',icon('Export')+' Export Excel','light')+'</div>'+stats(items)+'<div class="charts"><section class="card"><div class="row"><h2>Attendance trend</h2><select id="range" aria-label="Period">'+[7,14,30,60].map(n=>'<option value="'+n+'" '+(n===range?'selected':'')+'>Last '+n+' days</option>').join('')+'</select></div><div class="row legend">'+['Present','Absent','Leave'].map((m,i)=>btn('metric:'+m,'<b style="background:'+colors[i]+'"></b>'+m,m===metric?'chosen':'')).join('')+'</div>'+chart()+'</section>'+donut()+'</div><section class="card"><div class="row"><h2>Project overview</h2>'+btn('Projects','View all '+icon('Arrow'),'link')+'</div>'+projectTable()+'</section>'
}
function chart(){
 const data=d.series.slice(-range),values=data.map(r=>r[metric])
 const c=colors[['Present','Absent','Leave'].indexOf(metric)]
 const low=Math.max(0,Math.floor((Math.min(...values)-2)/4)*4)
 const step=Math.ceil((Math.max(...values)-low+1)/4)
 const x=i=>40+i*536/(range-1),y=v=>170-((v-low)*38/step)
 let path='M40 '+y(values[0])
 values.slice(1).forEach((v,i)=>{const mid=(x(i)+x(i+1))/2;path+=' C'+mid+' '+y(values[i])+' '+mid+' '+y(v)+' '+x(i+1)+' '+y(v)})
 return `<svg class="chart" viewBox="0 0 600 206" role="img" aria-label="${metric} over ${range} days"><defs><linearGradient id="shade" x2="0" y2="1"><stop stop-color="${c}" stop-opacity=".22"/><stop offset="1" stop-color="${c}" stop-opacity=".01"/></linearGradient></defs>
 ${[0,1,2,3,4].map(i=>'<path stroke="var(--border)" stroke-dasharray="4 4" d="M40 '+(170-i*38)+'h536"/><text x="2" y="'+(174-i*38)+'">'+(low+i*step)+'</text>').join('')}
 <path d="${path} V170H40Z" fill="url(#shade)"/><path d="${path}" stroke="${c}" stroke-width="3" fill="none"/>
 ${values.map((v,i)=>'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="'+(range>14?2:4)+'" stroke="'+c+'" stroke-width="2.5" fill="var(--card)"><title>'+date(data[i].day)+' · '+v+' '+metric+'</title></circle>').join('')}
 ${Array.from({length:7},(_,i)=>Math.round(i*(range-1)/6)).map(i=>'<text x="'+x(i)+'" y="198" text-anchor="middle">'+date(data[i].day)+'</text>').join('')}</svg>`
}
function donut(){
 let start=0
 const fill=d.projects.map((p,i)=>colors[i]+' '+start+'% '+(start+=100*p.assigned/d.staff.length)+'%').join(',')
 return '<section class="card"><h2>Workforce by site</h2><div class="distribution"><div class="ring" style="background:conic-gradient('+fill+')"><div><strong>'+d.staff.length+'</strong><p>Employees</p></div></div><div>'+d.projects.map((p,i)=>btn('site:'+p.id,'<b style="background:'+colors[i]+'"></b>'+site(p.site).name+'<strong>'+p.assigned+'</strong>')).join('')+'</div></div></section>'
}
function table(headers,rows,sortable=false){
 return '<div class="scroll"><table><thead><tr>'+headers.map(k=>'<th>'+(sortable?btn('sort:'+k,k+(sort===k?(desc?' ↓':' ↑'):' ↕')):k)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+(rows.length?'':'<p>No matching records</p>')+'</div>'
}
function projectTable(){return table(['Project','Site','Workforce','Progress','Status'],d.projects.map((p,i)=>[btn('project:'+p.id,'<i class="tile" style="--c:'+colors[i]+'">'+icon('Projects')+'</i>'+p.name),site(p.site).name,p.assigned,'<progress value="'+p.progress+'" max="100"></progress> '+p.progress+'%',badge(p.progress===100?'Complete':'Active')]))}
function records(k){
 const person=r=>({ID:r.person,Employee:staff(r.person).name,Project:project(r.project).name})
 const costs=p=>finance()?{'Labour AED':p.total/100,'OT AED':p.extra/100}:{}
 switch(k){
 case 'Employees':return d.staff.map(s=>({ID:s.id,Employee:s.name,Department:s.department,Role:s.job,Project:project(s.project).name,Joined:s.joined,...(finance()?{'Salary AED':s.salary}:{})}))
 case 'Projects':case 'Dashboard':return d.projects.map(p=>({ID:p.id,Project:p.name,Scope:p.scope,'Progress %':p.progress,...(finance()?{'Package AED':p.budget,'Recorded labour AED':p.recorded/100}:{}),Site:site(p.site).name,Assigned:p.assigned,Start:p.start,End:p.end,...costs(p)}))
 case 'Sites':return d.projects.map(p=>({ID:p.site,Site:site(p.site).name,City:site(p.site).city,Project:p.name,Target:site(p.site).target,Present:p.present,Expected:p.expected,Gap:p.shortage}))
 case 'Analytics':return d.projects.map(p=>({Project:p.name,'Points / h':p.productivity,Hours:p.hours,'OT hours':p.ot,...costs(p)}))
 case 'Payroll':return d.payroll.map(r=>({ID:r.person,Employee:staff(r.person).name,Shifts:r.shifts,Absent:r.Absent,Leave:r.Leave,'OT hours':r.ot,'Base AED':r.base/100,'OT AED':r.extra/100,'Total AED':r.total/100}))
 case 'Audit':return d.audit
 default:return d.rows.filter(r=>k==='Attendance'||(k==='Leave'?r.status==='Leave':r.ot>0)).reverse().map(r=>({...person(r),Date:r.day,Status:r.status,'OT hours':r.ot,Points:r.points,...costs(r)}))
 }
}
function filtered(){
 const data=records(page).filter(r=>Object.entries(filters).every(([k,v])=>!v||(k==='query'?Object.values(r).join(' ').toLowerCase().includes(v.toLowerCase()):r[k]===v)))
 if(sort)data.sort((a,b)=>String(a[sort]).localeCompare(String(b[sort]),'en',{numeric:true})*(desc?-1:1))
 return data
}
let offset=0
function grid(){
 const rows=filtered(),keys=Object.keys(rows[0]||records(page)[0]||{})
 const edit=canEdit()&&['Attendance','Overtime','Leave','Projects','Sites'].includes(page)||page==='Employees'&&d.role==='Admin'
 if(offset>=rows.length)offset=0
 const action=({Projects:'project',Sites:'target',Employees:'assign'})[page]||'shift'
 $('#grid').innerHTML=table([...keys,...(edit?['']:[])],rows.slice(offset,offset+40).map(r=>[...keys.map(k=>k==='Status'?badge(r[k]):k.includes('AED')?r[k].toLocaleString('en-US',{minimumFractionDigits:2}):esc(r[k])),...(edit?[btn(action+':'+r.ID+':'+r.Date,'Edit','link')]:[])]),true)+'<div class="row pager">'+(rows.length?offset+1:0)+'–'+Math.min(offset+40,rows.length)+' of '+rows.length+'<div class="spacer"></div>'+(offset?btn('prev','Previous'):'')+(offset+40<rows.length?btn('next','Next'):'')+'</div>'
}
const options=(items,v)=>items.map(x=>'<option '+(x===v?'selected':'')+'>'+esc(x)+'</option>').join('')
function listing(){
 const a=d.analysis
 let info=''
 if(page==='Projects')info='<p>Fictional subcontract packages · Recorded labour covers all available shifts. The final labour and OT columns cover this month.</p>'
 if(page==='Analytics')info='<section class="card"><h2>Operations outlook</h2><p>Today’s absences · '+d.series.at(-1).Absent+' vs '+a.average+' average over the prior 28 days. '+(a.alert?'Review anomaly.':'Within two standard deviations.')+'</p>'+(finance()?'<p>Last 7 days · '+money(a.weekly)+' vs '+money(a.previous)+' previous week. Next 7 days · '+money(a.forecast)+' at the 14-day mean.</p>':'')+'<p>Month to date · synthetic output points per hour, including overtime.</p></section>'
 if(page==='Payroll')info='<section class="card"><h2>'+money(total(d.payroll,'total'))+' accrued this month</h2><p>Paid days earn 1/30 salary. Leave is paid. Overtime earns 125% of the hourly rate. Demo assumptions only.</p></section>'
 if(page==='Sites')info='<p>Expected attendance uses the last 14 days. Gap rounds unmet daily targets up to whole workers.</p>'
 return info+'<section class="card"><div class="row filters"><input data-filter="query" placeholder="Filter records" aria-label="Filter records" value="'+esc(filters.query)+'">'+(['Attendance','Leave','Overtime'].includes(page)?'<input aria-label="Date" type="date" data-filter="Date" min="'+d.series[0].day+'" max="'+d.day+'" value="'+esc(filters.Date)+'">':'')+['Project','Department','Status'].filter(k=>records(page)[0]?.[k]).map(k=>'<select aria-label="'+k+'" data-filter="'+k+'"><option value="">All · '+k+'</option>'+options([...new Set(records(page).map(r=>r[k]))],filters[k])+'</select>').join('')+btn('reset','Clear','link')+'</div><div id="grid"></div></section>'
}
function reports(){
 const keys=groups().flatMap(g=>g.slice(1)).filter(k=>!['Dashboard','Assistant','Reports'].includes(k))
 return '<div class="hero"><div><small>TOUCH BRIDGE CONTRACTING LLC</small><h1>Operations workbook</h1><p style="color:white">'+keys.length+' worksheets · '+date(d.day,true)+' · Synthetic data</p></div>'+btn('xlsx:All',icon('Export')+' Download Excel','light')+'</div><section class="card"><h2>Individual reports</h2>'+[...keys,'History'].map(k=>'<div class="row report">'+icon(k==='History'?'Attendance':k)+'<div class="spacer"><strong>'+(k==='History'?'All recorded shifts':k)+'</strong><p>'+note(k)+'</p></div>'+btn('csv:'+k,'CSV','link')+btn('xlsx:'+k,icon('Export')+' Excel','primary')+'</div>').join('')+'</section>'
}
function note(k){
 return ({Projects:'Package values and recorded labour since tracking began. Labour and OT columns are month to date.',Attendance:'Shift register for the last 60 days',History:'Full shift history since tracking began',Sites:'Daily target vs 14-day average attendance',Employees:'Current assignments and roles',Analytics:'Month to date · output points per worked hour',Leave:'Paid leave in the last 60 days',Overtime:'Extra hours in the last 60 days',Payroll:'Month to date · paid days at 1/30 salary and overtime at 125%',Audit:'Latest 100 actions · UTC'})[k]
}
let exporting=false
async function xlsx(k){
 if(exporting)return
 exporting=true
 try{
  toast('Preparing Excel workbook…')
  await new Promise(resolve=>setTimeout(resolve,40))
  const all=k==='All'||k==='Dashboard'
  const list=all?groups().flatMap(g=>g.slice(1)).filter(k=>!['Dashboard','Assistant','Reports'].includes(k)):[k]
  const tabs=[]
  for(const key of list){
   const subset=!all&&page===key
   const rows=key==='History'?(await api('history')).map(r=>({Date:r.day,ID:r.person,Employee:staff(r.person).name,Project:project(r.project).name,Status:r.status,'OT hours':r.ot,Points:r.points})):subset?filtered():records(key)
   if(!all&&!rows.length)return toast('No rows to export')
   tabs.push([key,rows,note(key)+(subset&&Object.values(filters).some(Boolean)?' · Filtered view':'')])
  }
  const blob=await excelBook(tabs,d.day)
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob);a.download='TBC-'+(all?'Operations':k)+'-'+d.day+'.xlsx';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  toast('Excel workbook ready')
 }finally{exporting=false}
}
async function csv(k){
 const rows=k==='History'?await api('history'):k===page&&page!=='Dashboard'?filtered():records(k)
 if(!rows.length)return toast('No rows to export')
 const encode=v=>'"'+String(v).replaceAll('"','""')+'"'
 const file=[Object.keys(rows[0]),...rows.map(Object.values)].map(r=>r.map(encode).join(',')).join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff'+file],{type:'text/csv'}));a.download='TBC-'+k+'-'+d.day+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function assistant(){
 const suggestions=['What can you do?','Summarize today','Who was absent today?',...(finance()?['Compare project budgets']:[]),'Forecast staffing gaps','Compare productivity',...(finance()?['Why did costs change?','Payroll report']:[])]
 const chips=questions=>'<div class="row filters">'+questions.map(q=>btn('ask:'+q,esc(q),'chip')).join('')+'</div>'
 const mark='<i class="orb">'+icon('Assistant')+'</i>'
 const messages=chat.map(({q,r},i)=>{
  const max=Math.max(1,...(r.bars||[]).map(b=>b.value))
  const bars=(r.bars||[]).map(b=>'<div class="compare"><div class="row"><span class="spacer">'+esc(b.label)+'</span><strong>'+esc(b.display)+'</strong></div><progress max="'+max+'" value="'+b.value+'"></progress></div>').join('')
  return '<article class="user">'+esc(q)+'</article><article><div class="row">'+mark+'<strong>TBC Assistant</strong></div><div class="answer">'+esc(r.text)+'</div>'+bars+''+(r.mode==='Local conversation'?'':'<p>'+esc(r.mode)+' · '+esc(r.tool||'Help')+' · '+esc(r.date||r.day)+'</p>')+'<div class="row filters">'+(r.page?btn('source:'+i,'Open '+r.page+' '+icon('Arrow'),'link'):'')+(r.exportable?btn('xlsx:Payroll','Download payroll Excel','link'):'')+(r.edit?btn('review:'+i,'Review correction','primary'):'')+'</div></article>'
 }).join('')
 const welcome='<div class="welcome">'+mark+'<h1>Hello! How can I help?</h1><p>Ask about your '+d.projects.length+' projects or '+d.staff.length+' employees, or start with a quick briefing.</p>'+chips(suggestions)+'</div>'
 return '<section class="card chat"><div class="row"><strong class="spacer">'+(d.model?'Model routing · questions sent to configured provider':'Offline assistant · local rules')+'</strong>'+btn('newChat','＋ New chat','chip')+'</div><div id="history" role="log" aria-live="polite">'+(chat.length||busy?messages:welcome)+(busy?'<article class="user">'+esc(busy)+'</article><div class="row thinking">'+mark+' Checking your records…</div>':'')+'</div>'+(chat.length&&!busy?chips(chat.at(-1).r.questions||suggestions.slice(0,3)):'')+'<form id="ask" class="row"><input name="q" maxlength="500" required placeholder="Ask a question or follow up…" aria-label="Message"><button class="primary" '+(busy?'disabled':'')+'>Send '+icon('Arrow')+'</button></form></section>'
}
function render(){
 shell()
 const special={Dashboard:dashboard,Assistant:assistant,Reports:reports}
 $('main').innerHTML=(page==='Dashboard'?'':'<div class="row title"><div><h1>'+(labels[page]||page)+'</h1><p>'+date(d.day,true)+(['Leave','Overtime','Attendance'].includes(page)?' · Last 60 days':'')+'</p></div>'+(!special[page]?btn('Export',icon('Export')+' Excel','primary'):'')+'</div>')+(special[page]||listing)()
 if(page==='Dashboard'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  document.querySelectorAll('.stat strong').forEach(el=>{
   const node=el.lastChild,original=node.textContent
   const value=Number(original.replaceAll(',','').trim())
   if(!Number.isFinite(value))return
   const start=performance.now()
   function count(time){
    const fraction=Math.max(0,Math.min(1,(time-start)/440))
    node.textContent=fraction===1?original:' '+fmt(Math.round(value*(1-(1-fraction)**3)))
    if(fraction<1&&el.isConnected)requestAnimationFrame(count)
   }
   requestAnimationFrame(count)
  })
 }
 if($('#grid'))grid()
 if($('#history')&&(chat.length||busy)){
  const panel=$('#history')
  panel.scrollTop=panel.scrollHeight
  const latest=panel.querySelector('article:last-child')
  if(latest&&latest.offsetHeight>panel.clientHeight)panel.scrollTop+=latest.getBoundingClientRect().top-panel.getBoundingClientRect().top
 }
}
function go(k,f={}){
 dialog.close();page=k;filters=k==='Attendance'?{Date:d.day,...f}:f;offset=0;sort='';render();window.scrollTo(0,0)
}
function modal(title,body){
 dialog.innerHTML='<div class="row"><h2>'+esc(title)+'</h2>'+btn('Close',icon('Close'))+'</div>'+body
 dialog.showModal()
}
function edit(kind,id,day,status){
 if(!canEdit())return
 let body='',title=''
 const number=(name,label,value,max)=>'<label>'+label+'<input type="number" min="0" required max="'+max+'" name="'+name+'" value="'+value+'"></label>'
 if(kind==='shift'){
 const r=d.rows.find(r=>r.person===id&&r.day===day)
 if(!r)return toast('Record outside the current window')
 title=staff(id).name+' · '+day
 body='<p>Currently '+r.status+' · '+r.ot+' h overtime · '+r.points+' points</p><label>Status<select name="status">'+options(['Present','Leave','Absent'],status||r.status)+'</select></label>'+number('ot','Overtime hours',r.ot,8)+number('points','Output points',r.points,500)+'<p>Leave and absence clear hours and points. This recalculates labour costs.</p>'
 }else if(kind==='assign'){
 title=staff(id).name;body='<label>Assignment from today<select name="project">'+d.projects.map(p=>'<option value="'+p.id+'" '+(staff(id).project===p.id?'selected':'')+'>'+p.name+'</option>').join('')+'</select></label>'
 }else if(kind==='target'){title=site(id).name;body=number('target','Staffing target',site(id).target,500)}
 else{title=project(id).name;kind='progress';body=number('progress','Completion %',project(id).progress,100)}
 modal(title,'<form id="change" data-kind="'+kind+'" data-id="'+id+'" data-day="'+day+'">'+body+'<button class="primary">Review changes</button></form>')
}
let pending
async function ask(q){
 q=q.trim()
 if(busy||!q)return
 const history=chat
 busy=q;render()
 try{const r=await api('ask',{q});if(d&&history===chat)chat.push({q,r})}
 catch(err){if(d&&history===chat)chat.push({q,r:{text:'I couldn’t complete that request. '+err.message,mode:'Local conversation',questions:[q]}})}
 finally{busy=false;if(d&&page==='Assistant'){render();$('#ask input').focus()}}
}
function search(q){
 const links=groups().flatMap(g=>g.slice(1)).map(k=>[k,k])
 const list=[...links,...d.staff.map(s=>[s.name,'person:'+s.id]),...d.projects.map(p=>[p.name,'site:'+p.id]),...d.sites.map(s=>[s.name,'location:'+s.id])]
 $('#results').innerHTML=list.filter(([v])=>v.toLowerCase().includes(q.toLowerCase())).slice(0,12).map(([v,k])=>btn(k,v)).join('')||'No results'
}
async function click(action){
 const [k,v,day]=action.split(':'),id=Number(v)
 if(groups().some(g=>g.slice(1).includes(k))){
 if(['Audit','Reports','Payroll','Dashboard'].includes(k))d=await api('state')
 return go(k)
 }
 switch(k){
 case 'Menu':return document.body.classList.toggle('toggle')
 case 'Theme':localStorage.theme=document.documentElement.classList.toggle('dark')?'dark':'';break
 case 'Search':modal('Search workspace','<input id="find" placeholder="People, sites, projects and pages" aria-label="Search"><div id="results"></div>');search('');$('#find').focus();break
 case 'Account':modal('Demo account','<p>Admin manages assignments and audit history. Supervisor edits operations without financial access. Viewer reads operations and finance.</p>'+btn('logout','Sign out','primary'));break
 case 'logout':await api('logout');login();break
 case 'Alerts':modal('Notifications',alerts().map(s=>'<p>'+s+'</p>').join('')||'<p>No active alerts</p>');dialog.insertAdjacentHTML('beforeend',btn('Sites','Review sites','link'));break
 case 'Close':dialog.close();break
 case 'person':go('Employees',{query:staff(id).name});break
 case 'location':go('Sites',{query:site(id).name});break
 case 'site':go('Employees',{Project:project(id).name});break
 case 'metric':metric=v;render();break
 case 'Export':await xlsx(page);break
 case 'xlsx':await xlsx(v);break
 case 'source':{
  const r=chat[id].r
  const f={}
  if(r.employee)f.query=r.employee
  if(r.shiftDate)f.Date=r.shiftDate
  if(r.page==='Attendance'){f.Date=r.date;if(r.status)f.Status=r.status}
  if(r.focus&&['Projects','Attendance','Overtime','Sites','Analytics','Employees'].includes(r.page))f.Project=r.focus
  return go(r.page,f)
 }
 case 'newChat':if(!busy){await api('reset-chat');chat=[];render();$('#ask input').focus()}break
 case 'csv':await csv(v);break
 case 'sort':desc=sort===v&&!desc;sort=v;grid();break
 case 'prev':offset-=40;grid();break
 case 'next':offset+=40;grid();break
 case 'reset':filters={};offset=0;render();break
 case 'project':if(!canEdit())return go('Projects',{Project:project(id).name})
 case 'target':case 'shift':case 'assign':edit(k,id,day);break
 case 'review':{const r=chat[id].r;edit('shift',r.edit.id,r.date,r.edit.status);break}
 case 'approve':d=await api('change',{...pending,confirm:true});dialog.close();render();toast('Changes saved');break
 case 'ask':await ask(action.slice(4))
 }
}
document.addEventListener('click',e=>{
 const a=e.target.closest('[data-action]')?.dataset.action
 if(a)click(a).catch(err=>toast(err.message))
 else if(e.target===dialog)dialog.close()
 else if(!e.target.closest('aside')&&innerWidth<901)document.body.classList.remove('toggle')
})
document.addEventListener('input',({target:t})=>{
 if(t.dataset.filter){filters[t.dataset.filter]=t.value;offset=0;grid()}
 if(t.id==='find')search(t.value)
 if(t.id==='range'){range=Number(t.value);render()}
})
document.addEventListener('keydown',e=>{
 if(d&&e.ctrlKey&&e.key==='k'){e.preventDefault();click('Search')}
})
document.addEventListener('submit',async e=>{
 e.preventDefault()
 const f=e.target,b=Object.fromEntries(new FormData(f))
 try{
 if(f.id==='login'){await api('login',b);d=await api('state');go('Dashboard')}
 if(f.id==='ask')await ask(b.q)
 if(f.id==='change'){
 const {kind,id,day}=f.dataset
 if(b.status&&b.status!=='Present')b.ot=b.points=0
 for(const k in b)if(k!=='status')b[k]=Number(b[k])
 pending={kind,id:Number(id),...(kind==='shift'?{day}:{}),...b}
 modal('Approve update?','<p>'+esc($('dialog h2').textContent)+'</p><p>'+Object.entries(b).map(([k,v])=>esc(k)+' · '+esc(v)).join('<br>')+'</p>'+btn('approve','Approve and save','primary')+btn('Close','Cancel'))
 }
 }catch(err){if(dialog.open)dialog.close();toast(err.message)}
})
async function boot(){
 document.documentElement.className=localStorage.theme||''
 const ticket=location.hash.slice(1)
 history.replaceState(null,'','/')
 if(ticket)await api('login',{ticket})
 d=await api('state');go('Dashboard')
 setInterval(async()=>{if(d&&!dialog.open&&new Date(Date.now()+14400000).toISOString().slice(0,10)!==d.day){d=await api('state');go(page)}},60000)
}
boot().catch(e=>{login();if(e.message!=='Sign in required')toast(e.message)})
