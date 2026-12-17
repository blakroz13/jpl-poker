export const formats={regular:'No Limit Hold’em',hop:'HOP',final:'Grand Final'}
const seasonYear=s=>Number(s.starts_on?.slice(0,4)??s.label)
export function check(ok,message){if(!ok)throw Error(message)}
export function modern(season,t){
  return seasonYear(season)>=2027&&!t.historical
}
export function capacity(season,t){
  if(!modern(season,t))return null
  const n=t.capacity??24
  check(Number.isInteger(n)&&n>=2&&n<=24,'Capacity must be between 2 and 24.')
  return n
}
export function checkCapacity(season,t,count){
  const limit=capacity(season,t)
  check(limit===null||count<=limit,'Capacity exceeded. Count members and Speedbumps together.')
}
export function formatOf(season,t){
  if(!modern(season,t))return t.variation
  return formats[t.format]??(t.is_final?formats.final:t.variation)
}
export function checkHops(season,events,publish=false){
  if(!modern(season,{}))return
  const count=events.filter(t=>!t.historical&&t.format==='hop'&&t.status!=='cancelled').length
  check(count<=2,'Only two HOP tournaments per season.')
  if(publish&&seasonYear(season)===2027)return 2-count
}
export function assign(season,t,format,limit,template){
  check(modern(season,t)&&t.status!=='completed','Historical and completed fixtures are locked.')
  check(Object.hasOwn(formats,format)&&t.is_final===(format==='final'),'Check the tournament format.')
  capacity(season,{...t,capacity:limit})
  if(template)check(template.kind==='blind'&&template.status==='published'&&template.year<=seasonYear(season)&&
    (!template.date||template.date<=t.event_date)&&(template.format===format||format==='hop'&&template.format==='regular')&&
    (format!=='hop'||template.steps.some(s=>s.break)),'Choose a published structure applicable to this event and date.')
  return {format,capacity:limit,variation:formats[format],blind_id:template?.id??null}
}
export function rotation(steps,format){
  let after=false,level=0
  return steps.map(step=>{
    if(step.break){after=true;return {break:true,minutes:step.minutes}}
    level++
    const game=format==='hop'&&!after?(level%2?'No Limit Omaha':'Pineapple'):formats.regular
    return {...step,level,game}
  })
}
