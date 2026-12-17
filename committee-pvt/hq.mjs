import {esc} from './public-text.mjs'
import {categories,effective} from './src/hq.mjs'
import {formats,rotation} from './src/formats.mjs'

const timing=r=>'Season '+r.year+(r.date?' · from '+esc(r.date):'')+' · v'+r.version
const label=r=>'Published'
export function displayDocument(r,format=r.format){
  const title='<small>'+label(r)+' · '+timing(r)+'</small><h3>'+esc(r.title)+'</h3>'
  if(r.kind==='rule')return title+'<p>'+esc(r.body)+'</p>'
  if(r.kind==='agm'){
    const list=deferred=>r.items.map((x,i)=>[x,i]).filter(([x])=>(x.state==='Deferred')===deferred).map(([x,i])=>
      '<section class="outcome"><small>AGM-'+r.year+'-'+String(i+1).padStart(2,'0')+' · '+esc(x.state)+
      (deferred?'':' · Effective '+x.effective+(x.date?' · '+esc(x.date):''))+'</small><p>'+esc(x.body)+'</p></section>').join('')
    const open=list(true)
    return title+'<b>'+esc(r.meeting)+'</b><p>'+esc(r.summary)+'</p><h3>Decisions & confirmations</h3>'+list(false)+
      (open?'<h3>Deferred discussion</h3>'+open:'')+(r.minutes?'<details><summary>Published minutes</summary><p>'+esc(r.minutes)+'</p></details>':'')
  }
  return title+'<p>'+formats[format]+' · Starting chips '+r.stack.toLocaleString('en-AU')+' · Add-on/rebuy '+(r.addon??'unspecified')+'</p>'+
    '<div class="steps">'+rotation(r.steps,format).map(s=>s.break?'<strong>Break · '+s.minutes+' min</strong>':
      '<div><b>Level '+s.level+' · '+s.small+' / '+s.big+'</b><span>'+s.minutes+' min · Ante '+(s.ante||'None')+'</span><span>'+s.game+'</span></div>').join('')+'</div>'
}
const article=(row,format)=>'<article>'+displayDocument(row,format)+'</article>'
export function hqPage(hash,announcements,documents,foundation=[]){
  const rows=documents.filter(r=>r.status==='published')
  const [,section='agm',value]=hash.split('-')
  const year=Number(value)||2027
  const tabs={agm:'AGM History',rules:'JPL Rules',blinds:'Blind Structures'}
  const nav='<h1>League HQ</h1><div class="hq-tabs">'+Object.entries(tabs).map(([key,t])=>
    '<a href="#hq-'+key+'" aria-current="'+(section===key)+'">'+t+'</a>').join('')+'</div>'
  let body=''
  if(section==='agm'){
    body='<p>Annual meeting · Grand Final day. Decisions and deferred discussions are listed separately.</p>'+
      effective(rows.filter(r=>r.kind==='agm'),2199).sort((a,b)=>Number(b.year===year)-Number(a.year===year)||b.year-a.year).map(r=>article(r)).join('')
  }else if(section==='rules'){
    const rules=rows.filter(r=>r.kind==='rule')
    const years=[...new Set([2026,2027,...rules.map(r=>r.year)])].sort((a,b)=>b-a)
    const selected=effective(rules,year)
    body='<div class="years">'+years.map(y=>'<a href="#hq-rules-'+y+'" aria-current="'+(year===y)+'">'+y+'</a>').join('')+'</div>'+
      '<p>Season '+year+' · Latest wording effective by season end.</p>'+(foundation.length?'<p>Operating summaries explain system behaviour and await official wording.</p>':'')+
      categories.map((category,i)=>{
        const docs=selected.filter(r=>r.category===category)
        const summary=year>=2027&&foundation[i]?'<p><small>Operating summary</small><br>'+foundation[i]+'</p>':''
        return '<details '+(docs.length?'open':'')+'><summary>'+category+'</summary>'+summary+
          (docs.length?docs.map(r=>article(r)).join(''):!summary?'<p>Official text not available for this season.</p>':'')+'</details>'
      }).join('')+
      '<details><summary>Published rule versions</summary>'+rules.map(r=>article(r)).join('')+'</details>'
  }else{
    const id=hash.slice('hq-blinds-'.length)
    const docs=rows.filter(r=>r.kind==='blind')
    const ref=docs.find(r=>r.id===id.replace(/:hop$/,'')&&(!id.endsWith(':hop')||r.format!=='final'&&r.steps.some(s=>s.break)))
    body='<p>Regular, HOP and Grand Final use the same 2027 levels and breaks, without antes. Grand Final stacks are doubled.</p>'+
      (ref?article(ref,id.endsWith(':hop')?'hop':ref.format)+'<a href="#hq-blinds">All structures →</a>':docs.map(r=>article(r)).join(''))
  }
  return '<div class="hq">'+nav+body+'<h2>League announcements</h2>'+announcements+'</div>'
}
