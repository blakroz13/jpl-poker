import {check,formats} from './formats.mjs'
export const categories=['Membership and Speedbumps','Tournament participation and capacity','Buy-ins and prize allocations',
  'Championship scoring','Tournament conduct','Final table inactivity','Eliminations','Tournament game formats',
  'Grand Final eligibility and rules','Championship prize eligibility','Disputes and adjudication']
const integer=(n,min=1)=>Number.isSafeInteger(n)&&n>=min
const text=(x,limit=5000)=>{
  check(typeof x==='string'&&x.trim()&&x.length<=limit,'Complete the required text within the limit.')
  return x.trim()
}
function date(value){
  check(typeof value==='string'&&/^\d{4}-\d\d-\d\d$/.test(value)&&Number.isFinite(Date.parse(value))&&
    new Date(value).toISOString().slice(0,10)===value,'Check the date.')
  return value
}
function steps(rows,format){
  check(Array.isArray(rows)&&rows.length&&rows.length<=100,'Enter 1–100 levels and breaks.')
  const result=rows.map((row,i)=>{
    check(integer(row.minutes)&&row.minutes<=1440,'Enter a positive duration in minutes.')
    if(row.break===true){
      check(i>0&&i<rows.length-1&&!rows[i-1].break,'Place breaks between levels.')
      return {break:true,minutes:row.minutes}
    }
    check(integer(row.small)&&integer(row.big)&&row.big>=row.small&&
      (row.ante===null||integer(row.ante,0)),'Check blinds and antes.')
    return {small:row.small,big:row.big,ante:row.ante,minutes:row.minutes}
  })
  check(format!=='hop'||result.some(s=>s.break),'HOP needs a scheduled break.')
  return result
}

// Explicit fields only. Effective seasons need no fabricated calendar date.
export function documentData(input,versions=[]){
  const {kind,year}=input
  check(['agm','rule','blind'].includes(kind)&&integer(year,1900)&&year<=2199,'Choose a valid season.')
  const base={kind,year,title:text(input.title,100),date:input.date?date(input.date):null}
  if(base.date)check(Number(base.date.slice(0,4))===year,'Effective date must be in the applicable season.')
  if(kind==='agm'){
    const meeting=date(input.meeting)
    check(Number(meeting.slice(0,4))===year,'Check meeting year.')
    check(Array.isArray(input.items)&&input.items.length<=60,'Check decisions.')
    const items=input.items.map(item=>{
      check(['Approved','Confirmed','Deferred'].includes(item.state),'Check the decision status.')
      if(item.state==='Deferred')return {state:item.state,body:text(item.body)}
      check(integer(item.effective,year)&&item.effective<=2199,'Check the effective season.')
      if(item.date)check(date(item.date)>=meeting&&Number(item.date.slice(0,4))===item.effective,'Check outcome date and season.')
      return {state:item.state,body:text(item.body),effective:item.effective,date:item.date?date(item.date):null}
    })
    return {...base,meeting,summary:text(input.summary),minutes:input.minutes?text(input.minutes,20000):'',items}
  }
  if(kind==='rule'){
    check(categories.includes(input.category),'Choose a rule category.')
    return {...base,category:input.category,body:text(input.body)}
  }
  const {format,addon}=input
  check(Object.hasOwn(formats,format)&&year>=2027,'Choose a tournament type for 2027 or later.')
  check(addon===null||integer(addon,0),'Check the add-on.')
  let stack=input.stack,source=null
  if(format==='final'){
    const regular=versions.find(x=>x.id===input.source&&x.status==='published'&&x.kind==='blind'&&x.format==='regular')
    check(regular&&regular.year<=year&&(!regular.date||regular.date<=(base.date??year+'-01-01')),'Select an applicable regular stack version.')
    stack=regular.stack*2
    source=regular.id
  }
  check(integer(stack),'Enter a starting stack.')
  const levels=steps(input.steps,format)
  if(year===2027)for(const level of levels.filter(l=>!l.break)){
    check(!level.ante,'JPL has no antes in 2027.')
    level.ante=0
  }
  return {...base,format,stack,addon,source,steps:levels}
}

export function parseSteps(value){
  return value.trim().split(/\r?\n/).map(line=>{
    const parts=line.trim().split(/\s+/)
    if(parts.length===2&&parts[0].toLowerCase()==='break')return {break:true,minutes:Number(parts[1])}
    check(parts.length===4,'Use small big ante minutes or break minutes.')
    return {small:Number(parts[0]),big:Number(parts[1]),ante:parts[2]==='-'?null:Number(parts[2]),minutes:Number(parts[3])}
  })
}
export function publicHQ(rows){
  return rows.filter(r=>r.status==='published').map(r=>{
    const data=documentData(r,rows.map(x=>x.kind==='blind'&&x.status==='withdrawn'?{...x,status:'published'}:x))
    return {...data,id:r.id,status:'published',series:r.series,version:r.version,example:r.example===true}
  })
}
export function effective(rows,year,on=year+'-12-31'){
  const result=new Map()
  for(const row of rows.filter(r=>r.status==='published'&&r.year<=year&&(!r.date||r.date<=on))
    .sort((a,b)=>a.year-b.year||String(a.date??'').localeCompare(b.date??'')||a.version-b.version))result.set(row.series,row)
  return [...result.values()]
}
export function revise(rows,command){
  const old=rows.find(r=>r.id===command.id)
  if(command.id)check(old,'Version not found.')
  if(command.action==='save'){
    const data=documentData(command.data,rows)
    if(old)check(old.kind===data.kind,'Keep the document type.')
    const edit=old?.status==='draft'
    const id=edit?old.id:crypto.randomUUID()
    const series=old?.series??id
    if(data.kind==='agm'){
      check(!rows.some(r=>r.kind==='agm'&&r.year===data.year&&r.series!==series),'Use New version on the existing annual meeting.')
      if(old&&old.status!=='draft')check(data.year===old.year,'Keep the original meeting season.')
    }
    if(data.kind==='rule')for(const r of rows.filter(r=>r.series===series&&r.status!=='draft')){
      check((data.date??data.year+'-01-01')>=(r.date??r.year+'-01-01'),'An amendment cannot predate the original rule.')
    }
    const version=edit?old.version:1+Math.max(0,...rows.filter(r=>r.series===series).map(r=>r.version))
    const draft={...data,id,series,version,status:'draft',example:old?.example===true}
    return [...rows.filter(r=>r.id!==id),draft]
  }
  check(old&&command.approved===true,'Review and confirm this version.')
  const publishing=command.action==='publish'
  check((publishing&&old.status==='draft')||(command.action==='withdraw'&&old.status==='published'),'Invalid publication change.')
  if(publishing)documentData(old,rows)
  return rows.map(r=>r===old?{...r,status:publishing?'published':'withdrawn'}:r)
}
