// Handle ordinary conversation locally without replacing the last operational question.
export function conversation(input,role,context){
 const finance=role!=='Supervisor'
 const examples=['Summarize today','Who was absent today?',finance?'Compare project budgets':'Compare productivity']
 const message=(tool,text,questions=examples,page)=>({tool,text,questions,page,mode:'Local conversation'})
 const normalized=input.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/[^\p{L}\p{N}#'-]+/gu,' ').trim()
 const greeting=normalized.match(/^(hi+|he+y+|hello+|hiya|howdy|yo|good morning|good afternoon|good evening|morning|salaam|salam|السلام عليكم|مرحبا|أهلا|اهلا)(?: there)?(?: tbc(?: ai)?| assistant)?(?: |$)/u)
 const hello=greeting?.[1]||''
 const rest=normalized.slice(greeting?.[0].length||0).trim()
 const salutation=hello.startsWith('good ')?hello[0].toUpperCase()+hello.slice(1)+'!':hello==='morning'?'Good morning!':/sala|السلام/.test(hello)?'Wa alaikum assalam!':/[\u0600-\u06ff]/.test(hello)?'مرحباً!':'Hello!'
 if((greeting&&!rest)||/^👋[\u{1F3FB}-\u{1F3FF}]?$/u.test(input.trim()))
  return message('greeting',salutation+' I’m the TBC assistant. What would you like to check?')
 if(/^(how (are|r) (you|u)( doing| today)?|how.s it going|what.s up|whats up|how do you do)$/.test(rest))
  return {...message('greeting',(hello?salutation+' ':'')+'I’m ready to help. Would you like a quick briefing on today’s sites?',['Yes please','No thanks']),offer:'brief'}
 if(/^(thanks?( you)?( a lot| so much)?|thank you( very much)?|thx|ty|appreciate it|great|perfect|awesome|nice|ok(ay)?|cool)( tbc( ai)?)?$/.test(rest))
  return message('thanks','You’re welcome!',['Show projects','How do I export to Excel?'])
 if(/^(goodbye|bye( bye)?|see you( later)?|good night|that.s all|thats all)$/.test(rest))
  return message('goodbye','Goodbye! Have a good day.',[])
 if(/^(who are you|what are you|what is tbc( ai)?|are you (a robot|real|an? ai|chatgpt)|how do you work)$/.test(rest))
  return message('about','I’m the TBC assistant for Touch Bridge Contracting LLC. I use local rules to look up synthetic records and calculate answers. An optional language model can help classify questions. I can prepare edits for review, but I can’t approve them.')
 if(/^(please )?(help( me)?|what can (you|u) (do|help (me )?with)|what (can|should) i ask( you)?|what do you do|can you help( me)?|how (do i|to) (use (you|this)|get started)|examples|show examples|menu|commands)$/.test(rest))
  return message('help','Ask about a project, worker or date. Try “Show Reem Heights”, then “Who was absent there?” and “What about yesterday?”\n\n'+(finance?'I can also explain labour costs or show monthly payroll. ':'You can compare hours and staffing across sites. ')+(role==='Viewer'?'Your account is read-only.':'To prepare a correction, try “Mark #1 present”. You review it before anything changes.'),['Show Reem Heights','How do I export to Excel?','How many employees do we have?'])
 if(/^(yes|yes please|sure|go ahead|please do|ok yes)$/.test(rest)&&context.offer==='brief')return {query:'Summarize today'}
 if(/^(no|no thanks|no thank you|never mind|nevermind|cancel|stop)$/.test(rest))return message('cancel','Okay. I haven’t changed any records.',[])
 if(/^(why|explain( that)?|how did you calculate (that|it)|what does that mean|tell me more)$/.test(rest)){
  const details={
   cost:'I compare the most recent seven days with the previous seven. The change in base pay plus the change in overtime pay equals the change in labour cost.',
   payroll:'Each paid day earns 1/30 of monthly salary. Leave is paid, absence earns zero, and extra hours earn 125% of the hourly rate. Amounts are rounded to fils per shift.',
   project:'Progress is entered by a project lead. Attendance comes from the daily register. Progress and labour spending measure different things.',
   budget:'The package amount includes allowances beyond labour. I total pay from recorded shifts. Materials and other costs are missing, so I can’t infer remaining funds.',
   shortage:'I compare each site’s staffing target with its average daily attendance over 14 days and round each shortfall up to whole workers.',
   productivity:'I divide monthly output points by regular hours plus overtime. These synthetic points illustrate workload, not individual performance.',
   overtime:'I add the extra hours on each shift. Overtime pay depends on each worker’s salary, so the most hours may not produce the largest bill.',
   anomaly:'I compare today’s absence count with the previous 28 days. A difference greater than two standard deviations triggers a review.'
  }
  const why=details[context.tool]||(['absent','leave','summary','present'].includes(context.tool)?'I count one shift per person for the selected date. Each record has exactly one status. The register records the status, not the reason someone was away.':null)
  return message('explain',why||'Which result should I explain? Ask about a calculation or choose a starting point below.')
 }
 if(/\b(excel|xlsx|export|download|reports?)\b/.test(rest)&&!/(payroll|salary|wages?)/.test(rest)){
  return message('guide','Open Reports and choose Download Excel for the complete workbook. For one sheet, use the Excel button beside its name. To export a selection, filter the table on its own page first.',['Summarize today','Compare projects'],'Reports')
 }
 if(/^(how (do|can) i|how to|help me) (correct|edit|fix|change|update|mark).*?(attendance|absence|absent|leave|shift|present)/.test(rest))
  return message('guide',role==='Viewer'?'Your account can inspect shifts. An Admin or Supervisor can review corrections.':'Open Attendance, select a date and find the worker. Choose Edit, check the status, hours and output, then review and approve. You can also ask me to prepare an edit by employee ID.',['Who was absent today?'],'Attendance')
 return {prefix:hello?salutation+' ':''}
}
