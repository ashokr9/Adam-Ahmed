import {sum,shift} from './data.mjs'
import {conversation} from './conversation.mjs'
const intents={
 correct:/\b(mark|correct|fix|update|change)\b.*(present|leave|absen|attendance|shift|#\d)/,
 anomaly:/unusual|pattern|anomal|outlier/,
 absent:/absen|missing|off sick|no.show|didn.t (?:show|come)|not (?:at work|present)|who.s off|who is off/,
 present:/\bpresent\b|who (?:came|showed up|is working)|checked in|at work/,
 leave:/on leave|vacation|leave today/,
 budget:/budget|contract|package|how much.*left/,
 productivity:/productiv|efficien|output/,
 overtime:/overtime|\bot\b|extra hours/,
 cost:/cost|spend|expensive|increase|expenditure/,
 payroll:/payroll|salary|wage|earn|pay slip|payslip|how much.*paid/,
 shortage:/predict|short|forecast|gap|understaff/,
 project:/project|site|progress|completion|crew/,
 workforce:/\b(employees?|workers?|staff|people|headcount|workforce)\b/,
 summary:/summar|overview|operation|attendance|brief|status|how are (?:things|we|sites)|^today\??$/
}
const money=n=>'AED '+(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const rank=(list,key)=>[...list].sort((x,y)=>y[key]-x[key])
export async function answer(d,q,context={}){
 const small=conversation(q,d.role,context)
 context.offer=small.offer||null
 if(small.text)return {...small,date:d.day}
 const result=await lookup(d,small.query||q,context)
 if(small.prefix)result.text=small.prefix+result.text
 return result
}
async function lookup(d,q,context){
 const {staff,day,projects,series,rows,role}=d
 const lower=q.trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\b(?:employee|worker|staff)(?: id)?\s*#?\s*(\d+)\b/g,'#$1').replace(/\s+/g,' ')
 const finance=role!=='Supervisor'
 const mentioned=projects.filter(p=>[p.name,p.name.split(' ')[0],d.sites.find(s=>s.id===p.site).name].some(n=>lower.includes(n.toLowerCase())))
 let tool=Object.keys(intents).find(k=>intents[k].test(lower))
 if(tool==='project'&&intents.workforce.test(lower)&&!/\b(budget|progress|completion)\b/.test(lower))tool='workforce'
 if(/^(?:show |list |what are |how many )?(?:our |all |active )?(?:projects|sites)(?: do we have)?[?!.]*$/.test(lower))tool='project'
 let mode='Offline rules'
 if(process.env.TBC_MODEL&&process.env.TBC_ENDPOINT){
  try{
   const res=await fetch(process.env.TBC_ENDPOINT,{method:'POST',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/json',...(process.env.TBC_KEY?{Authorization:'Bearer '+process.env.TBC_KEY}:{})},body:JSON.stringify({model:process.env.TBC_MODEL,messages:[{role:'system',content:'Classify the request. Return only one label or unknown. '+Object.keys(intents).join(', ')},{role:'user',content:q}]})})
   const intent=(await res.json()).choices[0].message.content.trim()
   if(Object.hasOwn(intents,intent)&&(!tool||intent===tool)){tool=intent;mode='Model routing'}
  }catch{mode='Provider unavailable · offline rules'}
 }
 const dateFollow=/^(?:(?:what about|how about|and|for) )?(?:today|yesterday|\d{4}-\d{2}-\d{2})[?!.]*$/.test(lower)
 const follow=dateFollow||/what about|how about|\bthere\b|that (?:site|project)|same|its |their |them|again|the first|\bhis |\bher /.test(lower)
 const previous=context.tool
 if(follow&&previous!=='correct'&&(!tool||dateFollow))tool=previous
 if(!tool&&mentioned.length)tool='project'
 const focused=mentioned.length?mentioned:follow&&context.project&&!/all (sites|projects)/.test(lower)?projects.filter(p=>p.id===context.project):projects
 const p=focused.length===1?focused[0]:null
 const person=staff.find(s=>lower.includes(s.name.toLowerCase())||new RegExp('#'+s.id+'\\b').test(lower))
 const selected=person||((dateFollow||/\b(them|their|him|his|her|same person)\b/.test(lower))&&staff.find(s=>s.id===context.person))
 if(selected&&(!tool||tool==='workforce'||tool==='summary'))tool='profile'
 if(!tool&&dateFollow)tool='summary'
 if(!tool&&/^(?:hi|hey|hello)\b/.test(lower))tool='help'
 const date=lower.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0]||(/yesterday/.test(lower)?shift(day,-1):/the first/.test(lower)&&context.date?context.date:day)
 const reply=(text,page,extras={})=>({text,page,tool,mode,focus:p?.name,date,...extras})
 if(!finance&&(['cost','payroll','budget'].includes(tool)||/expend|cost|salary|payroll|wage|money/.test(lower)))return reply('Supervisor accounts cannot access financial reports. You can still check hours and attendance.')
 if(/#\d/.test(lower)&&!person)return reply('That employee ID is not in the roster.')
 if(!series.some(r=>r.day===date)||/last (month|year)|tomorrow/.test(lower))return reply('For a daily lookup, choose a date between '+series[0].day+' and '+day+' using YYYY-MM-DD. Monthly totals cover this month to date.')
 if(date!==day&&!['summary','absent','present','profile','leave','correct','overtime','payroll'].includes(tool))return reply('I can look up attendance, leave, overtime or pay for '+date+'. Project and trend analysis uses the current reporting period.')
 const scoped=rows.filter(r=>focused.some(x=>x.id===r.project))
 const daily=scoped.filter(r=>r.day===date)
 const people=new Map(staff.map(s=>[s.id,s]))
 const named=status=>daily.filter(r=>r.status===status).map(r=>people.get(r.person))
 const prefix=(p?p.name+' · ':focused.length===projects.length?'':focused.map(x=>x.name).join(' + ')+' · ')
 const period=/yesterday|today|\d{4}-\d{2}-\d{2}/.test(lower)?date:day.slice(0,7)
 const entries=scoped.filter(r=>r.day.startsWith(period))
 const bars=(list,key,format=String)=>rank(list,key).map(x=>({label:x.name,value:x[key],display:format(x[key])}))
 const next=(...questions)=>({questions})
 if(tool){context.tool=tool;context.project=p?.id;context.date=date}
 if(tool)context.person=selected?.id
 if(tool==='correct'&&!selected&&/\bfirst\b/.test(lower)&&!['absent','leave','present'].includes(previous))return reply('Which worker do you mean? Give a full name or #ID before preparing a change.','Attendance')
 switch(tool){
 case 'workforce':{
  const list=focused.map(x=>({...x,count:daily.filter(r=>r.project===x.id).length}))
  return reply(prefix+'There are '+daily.length+' employees across '+focused.length+' '+(focused.length===1?'project':'projects')+'. '+named('Present').length+' are present today.','Employees',{bars:bars(list,'count'),...next('Who was absent today?','Compare projects','Forecast staffing gaps')})
 }
 case 'profile':{
  if(!selected)return reply('Give a full employee name or an ID such as #1.')
  const r=daily.find(x=>x.person===selected.id)
  if(!r)return reply('No shift found in this selection.')
  return reply(selected.name+' · '+selected.job+'\n'+projects.find(x=>x.id===r.project).name+' · '+r.status+' · '+r.ot+' overtime hours on '+date+'.','Employees',{employee:selected.name,...next(...(role==='Viewer'?[]:['Mark #'+selected.id+' present '+date]),...(finance?['Payroll for #'+selected.id]:[]))})
 }
 case 'correct':{
  if(role==='Viewer')return reply('Viewer access is read-only.')
  const s=selected||(/first/.test(lower)&&!/#\d/.test(lower)&&named(previous==='leave'?'Leave':previous==='present'?'Present':'Absent')[0])
  if(!s)return reply('Which worker? Give a full name or ID and the status, for example “Mark #1 present today”.','Attendance')
  const r=daily.find(r=>r.person===s.id)
  if(!r)return reply('I cannot find this worker at that site on '+date+'. Check the assignment.','Attendance')
  const status=/leave/.test(lower)?'Leave':/absent/.test(lower)?'Absent':/present/.test(lower)?'Present':null
  if(!status)return reply('Which status should I prepare for '+s.name+'?',null,next(...['present','absent','on leave'].map(v=>'Mark #'+s.id+' '+v+' '+date)))
  return reply(s.name+' · '+date+'\n'+r.status+' → '+status+'. Review hours and output before saving. No change has been made.',null,{edit:{id:s.id,status}})
 }
 case 'present':case 'leave':case 'absent':{
  const status=tool==='leave'?'Leave':tool==='present'?'Present':'Absent',list=named(status)
  if(selected){
   const r=daily.find(x=>x.person===selected.id)
   if(!r)return reply('No shift found for this worker in that selection.')
   return reply(selected.name+' · '+date+' · '+r.status,'Attendance',{employee:selected.name})
  }
  return reply(prefix+date+' · '+list.length+(tool==='leave'?' on leave':tool==='present'?' present':' absent')+'\n'+list.slice(0,10).map(s=>'#'+s.id+' '+s.name).join(', ')+(list.length>10?'\nOpen Attendance to see all '+list.length+' names.':''),'Attendance',{status,...next(date===day?'What about yesterday?':'What about today?','Who is on leave today?','Check unusual attendance')})
 }
 case 'budget':case 'project':{
  const financial=tool==='budget'
  const key=financial?'budget':'progress'
  const top=rank(focused,key)[0]
  const detail=p?p.scope+' · '+p.present+' of '+p.assigned+' present. Target completion '+p.end+'.'+(financial?' Recorded labour '+money(p.recorded)+' ('+(p.recorded/p.budget).toFixed(1)+'% of package value).':''):top.name+' leads by '+(financial?'package value.':'reported progress.')
  const lead=p?p.name+' · ':focused.length+' projects, '+focused.filter(x=>x.progress<100).length+' active. '
  return reply(lead+detail+(financial?' Package values include non-labour allowances. They are synthetic estimates.':''),'Projects',{bars:bars(focused,key,v=>financial?money(v*100):v+'%'),...next(...(p?['Who was absent there?',finance?'What is its budget?':'Overtime there']:focused.slice(0,3).map(x=>'Show '+x.name)))})
 }
 case 'anomaly':{
  const counts=series.slice(-29,-1).map(s=>scoped.filter(r=>r.day===s.day&&r.status==='Absent').length)
  const mean=counts.reduce((v,n)=>v+n,0)/28
  const sd=Math.sqrt(counts.reduce((v,n)=>v+(n-mean)**2,0)/28)
  const n=named('Absent').length
  return reply(prefix+n+' absent today. The prior 28 days averaged '+mean.toFixed(2)+' with a standard deviation of '+sd.toFixed(2)+'. '+(Math.abs(n-mean)>2*sd?'Outside the usual two-deviation range. Check the roster.':'Within two standard deviations.'),'Analytics')
 }
 case 'shortage':return reply('Estimated staffing gaps using 14 days of attendance against each target. Check the roster before moving people.','Sites',{bars:bars(focused,'shortage',v=>v+' workers'),...next('Compare productivity','Who was absent today?')})
 case 'productivity':return reply('Output per worked hour this month. '+rank(focused,'productivity')[0].name+' has the highest rate in this selection.','Analytics',{bars:bars(focused,'productivity',v=>v+' pts/h'),...next('Compare overtime','Forecast staffing gaps')})
 case 'overtime':{
  if(selected){
   const list=entries.filter(r=>r.person===selected.id)
   if(!list.length)return reply('No matching shifts for this selection.')
   return reply(selected.name+' · '+period+' · '+sum(list,'ot')+' overtime hours'+(finance?' worth '+money(sum(list,'extra')):'')+'.','Overtime',{employee:selected.name,...(period.length===10?{shiftDate:date}:{})})
  }
  const byMoney=finance&&!/hours/.test(lower)
  const data=focused.map(x=>({...x,ot:sum(entries.filter(r=>r.project===x.id),'ot'),extra:finance?sum(entries.filter(r=>r.project===x.id),'extra'):0}))
  return reply(prefix+period+' · '+sum(data,'ot')+' overtime hours'+(finance?' worth '+money(sum(data,'extra')):'')+'. Highest first.','Overtime',{...(period.length===10?{shiftDate:date}:{}),bars:bars(data,byMoney?'extra':'ot',byMoney?money:v=>v+' h'),...next('Compare overtime hours',finance?'Why did costs change?':'Compare productivity')})
 }
 case 'payroll':{
  const list=selected?entries.filter(r=>r.person===selected.id):entries
  if(!list.length)return reply('No matching shifts for this selection.')
  return reply(prefix+(selected?selected.name+' · ':'')+period+' · '+money(sum(list,'total'))+' accrued, including '+money(sum(list,'extra'))+' overtime.'+(selected?' Monthly salary '+money(selected.salary*100)+'.':''),'Payroll',{employee:selected?.name,...next('Why did costs change?','Compare overtime'),exportable:!selected&&!p&&focused.length===projects.length&&period.length===7})
 }
 case 'cost':{
  const week=scoped.filter(r=>r.day>=series.at(-7).day),prior=scoped.filter(r=>r.day>=series.at(-14).day&&r.day<series.at(-7).day)
  const weekly=sum(week,'total'),before=sum(prior,'total'),delta=weekly-before
  const extra=sum(week,'extra')-sum(prior,'extra')
  return reply(prefix+'Seven-day cost '+(delta>0?'rose by ':delta<0?'fell by ':'was unchanged at ')+money(delta?Math.abs(delta):weekly)+'.\nPaid base change '+money(delta-extra)+' · overtime change '+money(extra)+'. Next week at the 14-day average: '+money(Math.round((weekly+before)/2))+'.','Analytics',{bars:[{label:'Last 7 days',value:weekly,display:money(weekly)},{label:'Prior 7 days',value:before,display:money(before)}],...next('Compare overtime','Payroll report')})
 }
 case 'summary':return reply(prefix+date+' · '+named('Present').length+' present, '+named('Absent').length+' absent and '+named('Leave').length+' on leave. '+sum(daily,'ot')+' overtime hours.'+(finance?' Labour cost '+money(sum(daily,'total'))+'.':''),'Dashboard',next('Who was absent today?','Forecast staffing gaps','Compare productivity'))
 default:return reply('I’m not sure what you mean yet. Are you looking for a person, a site or a report? You can give me a full name, an ID like #1, or a project name.',null,next('What can you do?','Compare projects','How do I export to Excel?'))
 }
}
