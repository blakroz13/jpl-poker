import {playerLink} from './players.mjs'
import {hqPage} from './hq.mjs'
import {editorialStory,esc,partialPrizeNotice,roundCommentary} from './public-text.mjs'
import {mountWire,ticker,timeLeft} from './wire.mjs'
import {feed,foundation,documents,clock,stories,announcements,localSchedule,previewOptions,pastHonours} from './public-runtime.mjs'
import {links,sections,pending,calendar} from './sections.mjs'
export {feed}
const year=feed.scheduleYear??feed.fixtures[0]?.date?.slice(0,4)??feed.current?.season.year??''
const live=feed.current
const latest=live??feed.reviews[0]
const next=feed.fixtures.find(t=>t.status==='scheduled')
const event=t=>t.final?'Grand Final':'Round '+t.round
const date=t=>!t.date?'Date TBC':new Date(t.date+'T12:00:00Z').toLocaleDateString('en-AU',{day:'numeric',month:'short',year:'numeric',timeZone:'Australia/Brisbane'})+(t.time?' · '+t.time:'')
const delta=n=>n==null?'—':n===0?'·':n>0?'▲ '+n:'▼ '+Math.abs(n)
const top=rows=>rows.filter(p=>p.rank===1).map(p=>p.name).join(' & ')
const fmt=n=>n==null?'—':(n/100).toLocaleString('en-AU',{style:'currency',currency:'AUD',minimumFractionDigits:0})
const intro=(label,heading,detail='')=>'<small>'+label+'</small><h1>'+heading+'</h1>'+detail
const more=(label,href)=>'<a class="more" href="#'+href+'">'+label+' →</a>'
const people=(s,id)=>playerLink(s.players.find(p=>p.id===id),s.year)
const linkedTop=(rows,year)=>rows.filter(p=>p.rank===1).map(p=>playerLink(p,year)).join(' & ')
const leader=(s,type)=>s.honours.filter(x=>x.type===type).map(x=>people(s,x.id)).join(' & ')||'Unconfirmed'
const reviewLink=s=>more(s.year+' season review','review-'+s.year)
const standings=(table,x,limit=Infinity)=>table(['#','Player','Pts','Move','Form',...(limit===Infinity?['Final & prizes']:[])],x.standings.filter(p=>p.rank<=limit)
  .map(p=>[p.rank,playerLink(p,x.season.year),p.points,delta(p.movement),p.form,...(limit===Infinity?[esc(p.qualification)]:[])]))
const cash=(table,x)=>x.prizes.rows.length?table(['#','Player','Gross','Move'],x.prizes.rows.filter(p=>p.rank<=5)
  .map(p=>[p.rank,playerLink(p,x.season.year),fmt(p.winnings),delta(p.movement)])):'<p>Awaiting approved prize results.</p>'
function notices(items){
  return items.map(x=>'<article class="notice"><small>'+(x.pinned?'Pinned · ':'')+esc(x.date)+'</small><h3>'+esc(x.title)+'</h3><p>'+esc(x.body)+'</p></article>').join('')||'<p>No published announcements.</p>'
}
function intelligence(x){
  const mode=x.commentary?.mode??feed.mode
  const unique=new Map(x.news.stories.map(s=>[s.fact,s]))
  const items=[...unique.values()]
  const roundItems=items.filter(s=>s.round||/^Round \d+ ·/.test(s.fact))
  const stories=items.filter(s=>!roundItems.includes(s))
  const topic=item=>item.topic??item.scenario
  const feature=x.closed?['champion','winner','ko','money'].map(key=>stories.find(s=>topic(s)===key)).filter(Boolean):
    stories.slice(0,3)
  const featureHas=key=>feature.some(s=>topic(s)===key)
  const remaining=stories.filter(s=>!feature.includes(s)&&
    !(x.closed&&featureHas('champion')&&['lead','joint','close','takeover'].includes(topic(s)))&&
    !(x.closed&&featureHas('winner')&&['second','third','upset'].includes(topic(s))))
  const finalTopics=['last','haul','attended','eliminated','knockout','absent','guest','appearance']
  const finalStories=x.closed?remaining.filter(s=>finalTopics.includes(topic(s))):[]
  const highlights=remaining.filter(s=>!finalStories.includes(s))
  const group=(heading,entries)=>entries.length?'<section><h3>'+heading+'</h3>'+entries.map(editorialStory).join('')+'</section>':''
  const rounds=roundCommentary(roundItems)
  const expanded=group(x.closed?'Season highlights':'Around the table',highlights)+group('Grand Final notes',finalStories)+
    (rounds?'<section><h3>Earlier rounds</h3>'+rounds+'</section>':'')
  return '<section class="intel-editorial"><h2>JPL Intelligence</h2><small>'+esc(mode)+' · '+x.season.year+'</small>'+
    group(x.closed?'Season headlines':'Latest headlines',feature)+
    (expanded?'<details><summary>More from the table</summary>'+expanded+'</details>':'')+'</section>'
}
function upcoming(){
  return next?'<aside class="next"><small>Up next · Brisbane time</small><h2>'+event(next)+'</h2><p>'+formatLink(next)+' · '+date(next)+'</p><strong id="clock"></strong>'+more('Full schedule','schedule')+'</aside>':''
}
function formatLink(t){
  const label=esc(t.variation||'Unconfirmed')
  if(!t.blind||!documents().some(r=>r.kind==='blind'&&r.id===t.blind))return label
  return '<a href="#hq-blinds-'+encodeURIComponent(t.blind)+(t.variation==='HOP'?':hop':'')+'">'+label+'</a>'
}
function scheduleTable(table,fixtures){
  return table(['Event','Date & time','Format','Limit','Status'],fixtures.map(t=>[event(t),date(t),formatLink(t),t.capacity??'—',esc(t.status)]))
}
function headline(x){
  if(!x)return '<article class="lead">'+intro(year+' · Season preview','The next deal awaits','<p>Championship coverage begins with the first verified result.</p>')+'</article>'
  const s=x.season,last=s.events.at(-1)
  const winner=people(s,last.rows[0].id)
  const winners=s.honours.filter(h=>h.type==='champion')
  const title=winners.length?leader(s,'champion')+(winners.length===1?' takes the crown':' share the crown'):s.year+' season review'
  const heading=x.closed?title:winner+' wins '+event(last)
  const names=x.standings.filter(p=>p.rank===1).map(p=>p.name).join(', ')
  const deck=x.closed?'Grand Final winner · '+leader(s,'final'):linkedTop(x.standings,s.year)+esc(x.news.race.slice(names.length))
  return '<article class="lead"><small>'+s.year+' / '+(x.closed?'Season in review':event(last)+' · Results')+'</small><h1>'+heading+
    '</h1><p>'+deck+'</p>'+(x.closed?reviewLink(s):more('Championship Centre','ladder'))+'</article>'
}
function review(x,{table,card,podium}){
  const s=x.season
  const extreme=sign=>{
    const n=Math.max(0,...x.changes.map(p=>sign*p.movement))
    return x.changes.filter(p=>sign*p.movement===n)
  }
  const moves=[...extreme(1),...extreme(-1)]
  return intro('Season review · '+s.year,(['Pub Poker','No Mercy'].includes(feed.mode)?'Degenerate Season Review':'The season in review'))+
    podium(s)+'<div class="grid">'+card('Grand Final',leader(s,'final'))+card('Grim Reaper',leader(s,'reaper'))+
    card(x.prizes.partialCoverage?'Highest recorded winnings':'Money leader',linkedTop(x.prizes.rows,s.year)||'Unavailable',
      x.prizes.partialCoverage&&x.prizes.rows.length?'<small>'+fmt(x.prizes.rows[0].winnings)+'</small>':'')+'</div>'+
    '<h2>'+(x.prizes.partialCoverage?'Recorded Money List':'Final Money List')+'</h2>'+
    (x.prizes.partialCoverage?'<p>'+partialPrizeNotice+'</p>':'')+
    (x.prizes.rows.length?table(['#','Player','Nightly','Championship',x.prizes.partialCoverage?'Known gross':'Gross'],x.prizes.rows.map(p=>[p.rank,playerLink(p,s.year),fmt(p.nightly),fmt(p.championship),fmt(p.winnings)])):'<p>Awaiting verified prizes.</p>')+
    '<h2>Season records</h2><div class="grid">'+x.records.filter(r=>r.value&&['wins','streak','appearances','kos','podiums'].includes(r.key)).map(r=>
      card({wins:'Tournament wins',streak:'Consecutive wins',appearances:'Appearances',kos:'Eliminations',podiums:'Podiums'}[r.key],r.value,r.ids.map(id=>people(s,id)).join(' · '))).join('')+'</div>'+
    '<h2>Attendance & victories</h2><p>'+s.events.length+' tournaments · '+s.players.length+' players · '+s.players.reduce((a,p)=>a+p.appearances,0)+' entries</p>'+
    table(['Player','Played','Won','Podiums'],s.players.map(p=>[playerLink(p,s.year),p.appearances,p.wins,p.podiums]))+
    (moves.length?'<h2>Biggest ladder swings</h2>'+table(['Round','Player','Places'],moves.map(p=>[p.round,playerLink(p,s.year),delta(p.movement)])):'')+
    (s.summary?'<h2>Season funds</h2><div class="grid">'+card('Nightly prizes',fmt(s.summary.nightly))+card('Championship balance',fmt(s.summary.championship))+card('Mystery bounty',fmt(s.summary.bounty))+card('Expenses',fmt(s.summary.expenses))+'</div>':'')+
    intelligence(x)+more('Final standings and results',s.year)
}

export function newsPage(page,ui){
  const {card,table}=ui
  const items=announcements()
  const x=latest,s=x?.season
  if(page.startsWith('review-')){
    const item=feed.reviews.find(y=>'review-'+y.season.year===page)
    return item?review(item,ui):'<p>Review unavailable.</p>'
  }
  if(page==='hq')return hqPage(location.hash.slice(1),notices(items),documents(),foundation)
  if(page==='schedule')return intro(year+' · Brisbane time','Tournament Schedule')+pending(year,feed.fixtures)+upcoming()+
    (feed.fixtures.some(t=>t.time)?'<a download="JPL-'+year+'.ics" href="data:text/calendar;charset=utf-8,'+encodeURIComponent(calendar(feed.fixtures))+'">Download season calendar</a>':'')+
    scheduleTable(table,feed.fixtures)+localSchedule((y,rows)=>pending(y,rows)+scheduleTable(table,rows))
  const [section,selected]=page.split('-')
  if(Object.hasOwn(sections,section)){
    const editions=[live,...feed.reviews].filter(Boolean)
    const item=selected?editions.find(e=>e.season.year===Number(selected)):latest
    if(!item)return intro(String(year),'Championship Centre','<p>Awaiting published results.</p>')
    const season=item.season
    const heading=intro(season.year+' · '+(item.closed?'Final':'After '+event(season.events.at(-1))),'Championship Centre')+
      links(section,season.year,editions)
    if(section==='results')return heading+'<h2>Results</h2>'+[...season.events].reverse().map((t,i)=>'<details '+(i?'':'open')+'><summary>'+event(t)+' · '+t.date+'</summary>'+
      table(['#','Player','Pts','Prize'],t.rows.map(p=>[p.finish,people(season,p.id),p.points,fmt(p.prize)]))+'</details>').join('')
    if(section==='reaper'){
      const rows=season.players.filter(p=>p.kos!==null&&season.standings.some(m=>m.id===p.id)).sort((a,b)=>b.kos-a.kos)
      return heading+'<h2>Grim Reaper</h2>'+(item.closed?'<p>Honours · '+leader(season,'reaper')+'</p>':'')+
        (rows.length?table(['Rank','Player','Eliminations'],rows.map(p=>[1+rows.findIndex(r=>r.kos===p.kos),people(season,p.id),p.kos])):'<p>Credits awaiting verification.</p>')
    }
    if(section==='finances'){
      const f=season.summary
      return heading+'<h2>Season finances</h2>'+(f?'<div class="grid">'+card('Nightly prizes',fmt(f.nightly))+card('Championship available',fmt(f.championship))+card('Bounty available',fmt(f.bounty))+card('Expenses',fmt(f.expenses))+'</div>':'<p>No approved summary.</p>')+more('Money List','money-'+season.year)
    }
    return heading+standings(table,item)+'<p>Form shows points from up to three recent games. Movement compares the previous round.</p>'+intelligence(item)
  }
  const champ=feed.reviews[0]?.season
  const last=s?.events.at(-1)
  const earnings=feed.career
  const contenders=s?.players.filter(p=>s.standings.some(m=>m.id===p.id))??[]
  const koMax=Math.max(0,...contenders.map(p=>p.kos))
  const movers=[1,-1].map(sign=>{
    const n=Math.max(0,...(x?.standings??[]).map(p=>sign*p.movement))
    return n?delta(n*sign)+' '+x.standings.filter(p=>p.movement===sign*n).map(p=>playerLink(p,s.year)).join(', '):''
  }).filter(Boolean)
  return '<div class="wire"><strong>JPL WIRE</strong><div class="lane"><span class="track"></span></div><button type="button">Pause</button></div>'+
    '<div class="splash">'+headline(x)+upcoming()+'</div>'+
    (x?'<div class="finishes">'+last.rows.slice(0,3).map(p=>'<span><b>'+p.finish+'</b> '+people(s,p.id)+'</span>').join('')+'</div>':'')+
    (items[0]?.pinned?notices(items.slice(0,1)):'')+
    (x?'<div class="columns"><section>'+intelligence(x)+'</section><section><h2>'+s.year+' top five</h2>'+standings(table,x,5)+
      '<p>'+movers.join(' · ')+'</p>'+more('Full standings & form','ladder')+'</section></div>'+
      '<div class="grid">'+(x.news.reaper?card('Grim Reaper leader',contenders.filter(p=>p.kos===koMax).map(p=>playerLink(p,s.year)).join(' & ')+' · '+koMax+' KOs'):'')+
      (champ?card('Reigning champion',leader(champ,'champion'),reviewLink(champ)):'')+
      (s.summary?card('Championship pool',fmt(s.summary.championship),x.closed?'Final balance':'Projected '+fmt(x.projected))+card('Mystery bounty',fmt(s.summary.bounty)):'')+'</div>'+
      '<div class="columns"><section><h2>'+s.year+' Money List</h2>'+cash(table,x)+
        (x.prizes.partialCoverage?'<p>'+partialPrizeNotice+'</p>':'')+more('All prizes','money-'+s.year)+'</section>'+
      '<section><h2>Prize records</h2>'+(earnings.lifetime.rows.length?'<p>'+(earnings.lifetime.partialCoverage?'Highest recorded lifetime winnings':'Lifetime lead')+' · <b>'+linkedTop(earnings.lifetime.rows)+' · '+fmt(earnings.lifetime.rows[0].winnings)+'</b></p>'+
        earnings.best.map(p=>'<p>'+(earnings.lifetime.partialCoverage?'Highest recorded season':'Highest season')+' · '+p.year+' · '+playerLink(p,p.year)+' · '+fmt(p.winnings)+'</p>').join('')+
        (earnings.milestones.length?'<details><summary>Career milestones</summary>'+earnings.milestones.map(m=>'<p>'+esc(m)+'</p>').join('')+'</details>':'')+
        (earnings.lifetime.partialCoverage?'<small>Incomplete coverage · '+earnings.lifetime.partialCoverage.join(' / ')+'</small>':
          '<small>Coverage · '+earnings.lifetime.coverage.join(' / ')+'</small>'):'<p>Awaiting verified prizes.</p>')+'</section></div>':'')+
    (items.length===1&&items[0].pinned?'':'<h2>League announcements</h2>'+notices(items.slice(items[0]?.pinned?1:0,3)))+
    '<h2>From League HQ</h2><div class="hq-tabs">'+stories().map(r=>'<a href="'+r.href+'">'+esc(r.title)+'</a>').join('')+'</div>'+
    more('League HQ','hq')+previewOptions()
}

export function mountPage(page){
  const node=document.querySelector('#clock')
  const remaining=()=>timeLeft(next,clock())
  const wireTime=()=>remaining()?' · '+remaining():''
  const update=()=>{
    if(node)node.textContent=remaining()
    const wire=document.querySelector('#wire-clock')
    if(wire&&!wire.closest('.track').getAnimations().some(a=>a.playState==='paused'))wire.textContent=wireTime()
  }
  update()
  const timer=node?setInterval(update,1000):null
  let cleanup
  if(page==='news'){
    const x=latest
    const label=next?event(next)+' · '+next.variation+' · '+date(next):''
    const award=x?.records.find(r=>r.key==='wins'&&r.value)
    const wireStory=(topics,fallback)=>{
      const story=topics.map(topic=>x?.news.stories.find(s=>(s.topic??s.scenario)===topic)).find(Boolean)
      return story?story.fact+(story.quip&&story.quip.length<95?' — '+story.quip:''):fallback
    }
    const championship=wireStory(['champion','lead','joint','close'],x?.news.race)
    const podium=wireStory(['winner'],x?.news.podium)
    const items=ticker([...(x?.closed?[championship,podium]:[podium,championship]),
      wireStory(['ko'],x?.news.reaper),...(x?.news.movers??[]).map(fact=>
        wireStory([fact.startsWith('▲')?'rise':'fall'],fact)),
      x?.prizes.rows.length?(x.prizes.partialCoverage?'Recorded Money List':'Money List')+' · '+top(x.prizes.rows)+' · '+fmt(x.prizes.rows[0].winnings):'',
      label,award?x.season.year+' most wins · '+award.names.join(', ')+' · '+award.value:'',
      ...announcements().slice(0,3).map(n=>n.title),
      ...stories().slice(0,2).map(r=>'League HQ · '+r.title)])
    cleanup=mountWire(document.querySelector('.wire'),items,next?{label,read:wireTime}:null)
  }
  return ()=>{clearInterval(timer);cleanup?.()}
}
