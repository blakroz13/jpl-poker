import {playerLink,playerPage,mountSearch} from './players.mjs'
import {historyDisplay} from './history-display.mjs'
import {pastHonours} from './public-runtime.mjs'
import {titles,esc,partialPrizeNotice} from './public-text.mjs'
import {feed,newsPage,mountPage} from './news.mjs'

const data={seasons:feed.reviews.map(x=>x.season),current:feed.current?.season.year??(feed.reviews[0]?.season.year+1),
  records:feed.records,lists:{lifetime:feed.career.lifetime}}
for(const edition of [feed.current,...feed.reviews].filter(Boolean))data.lists[edition.season.year]=edition.prizes

const view=document.querySelector('#view')
const money=n=>n==null?'—':(n/100).toLocaleString('en-AU',{style:'currency',currency:'AUD',minimumFractionDigits:0})
const trophy=`<svg aria-hidden="true" viewBox="0 0 180 180">
<defs><linearGradient id="metal"><stop stop-color="#ac7428"/><stop offset=".25" stop-color="#ffefa9"/><stop offset=".55" stop-color="#efbb50"/><stop offset="1" stop-color="#996023"/></linearGradient></defs>
<g stroke="url(#metal)" fill="none" stroke-width="8"><path d="M50 37H14Q17 92 66 94M130 37H166Q163 92 114 94"/></g>
<path fill="url(#metal)" d="M42 22H138Q137 100 96 111V126L114 141H66L84 126V111Q43 100 42 22M38 12H142V20H38M55 145H125V155H55M48 158H132V167H48"/>
<text x="90" y="80" text-anchor="middle" fill="#163723" font-size="54">♠</text></svg>`
const name=(s,id)=>playerLink(s.players.find(p=>p.id===id),s.year)
function award(s,type){
  return s.honours.filter(x=>x.type===type).map(h=>{
    const count=type==='champion'?data.seasons.filter(year=>year.year<=s.year&&
      year.honours.some(a=>a.type===type&&a.id===h.id)).length:0
    return name(s,h.id)+(count>1?' · '+count+'× champion':'')
  }).join(' & ')
}
const card=(label,value,detail='')=>`<article><small>${label}</small><strong>${value}</strong>${detail}</article>`
function podium(s){
  return '<div class="grid podium">'+['champion','second','third'].map((key,i)=>
    card('0'+(i+1)+'　'+titles[key],award(s,key)||'—')).join('')+'</div>'
}
function wall(){
  const last=data.seasons.find(s=>s.year===data.current-1)
  const king=last&&award(last,'champion')
  const past=pastHonours().sort((a,b)=>b.year-a.year)
  return `<h1>Wall of Honour</h1>`+(king?`<div class="hero"><div><small>♛　REIGNING CHAMPION · ${last.year}</small>
    <h2>${king}</h2><a href="#${last.year}">Relive the season →</a></div>${trophy}</div>`:'')+
    data.seasons.map(s=>`<section><h2>${s.year} <a href="#${s.year}">Season archive →</a> <a href="#review-${s.year}">Season review →</a></h2>${podium(s)}
    <div class="extras">${['final','reaper'].map(k=>'<span>'+titles[k]+'　<b>'+(award(s,k)||'Unconfirmed')+'</b></span>').join('')}
    ${data.lists[s.year]?.partialCoverage&&data.lists[s.year].rows.length?
      '<span>Highest recorded winnings　<b>'+data.lists[s.year].rows.filter(p=>p.rank===1).map(p=>playerLink(p,s.year)).join(' & ')+
      ' · '+money(data.lists[s.year].rows[0].winnings)+'</b> · Incomplete coverage</span>':''}</div></section>`).join('')+
    historyDisplay(past,data.seasons.filter(s=>s.year<=2026),card)+
    '<h2>Earlier honours</h2><p>Earlier results are incomplete. Historical honours do not count towards career figures.</p>'+
    '<div class="grid">'+past.filter(h=>!['champion','season-break'].includes(h.type)).map(h=>card(h.year+' · '+titles[h.type],esc(h.name))).join('')+'</div>'
}

function records(){
  const labels={champion:'Championships',final:'Grand Final wins',wins:'Tournament wins',podiums:'Tournament podiums',
    appearances:'Appearances',kos:'Eliminations',winnings:'Career prize winnings',streak:'Consecutive wins'}
  return '<h1>All-time records</h1><p>Completed verified seasons only. Each card lists the years counted. Missing seasons break winning streaks.</p>'+
    '<div class="grid records">'+data.records.map(r=>card(labels[r.key],r.value===null?'—':r.key==='winnings'?money(r.value):r.value,
      '<b>'+r.names.map((name,i)=>playerLink({id:r.ids[i],name})).join(' · ')+'</b><small>'+
      (r.partialCoverage?'Recorded winnings · incomplete coverage in '+r.partialCoverage.join(' / '):r.coverage.join(' / ')||'Awaiting verified results')+'</small>')).join('')+
    '</div><p>Wins and podiums use actual finishes, including Speedbumps. Prize totals include paid nightly and championship awards. Bounties are excluded.</p>'
}

function table(headers,rows){
  return '<div class="scroll" tabindex="0"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+
    '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
}
function archive(s){
  if(!s)return '<h1>Season archives</h1><p>Awaiting verified season results.</p>'
  const f=s.summary
  const ko=s.players.filter(p=>p.kos!==null&&s.standings.some(m=>m.id===p.id)).sort((a,b)=>b.kos-a.kos)
  const player=id=>name(s,id)+(s.year===data.current-1&&s.honours.some(h=>h.type==='champion'&&h.id===id)?' ♛':'')
  const events=[...s.events].reverse().map(e=>`<details ${e.final?'open':''}><summary>${e.final?'Grand Final':'Round '+e.round} · ${e.date} · ${e.rows.length} players</summary>`+
    table(['#','Player','Points','Prize'],e.rows.map(p=>[p.finish,player(p.id)+(p.member?'':' · Speedbump'),p.points,money(p.prize)]))+'</details>').join('')
  return '<h1>Season archives</h1><a href="#review-'+s.year+'">Read the '+s.year+' season review →</a><div class="years">'+data.seasons.map(x=>'<a href="#'+x.year+'" aria-current="'+(x===s)+'">'+x.year+'</a>').join('')+
    '</div><h2>'+s.year+' championship</h2>'+podium(s)+
    '<h2>Final standings</h2>'+table(['#','Member','Games','Wins','Points','Final & prizes'],s.standings.map(p=>[p.rank,player(p.id),p.games,p.wins,p.points,esc(p.qualification)]))+
    '<p>Championship wins follow the season’s scoring rules. Tournament statistics use finishing order.</p>'+
    '<h2>Tournament results</h2>'+events+
    '<h2>Players & attendance</h2><p>'+s.players.length+' players · '+s.events.length+' tournaments · '+s.players.reduce((n,p)=>n+p.appearances,0)+' entries</p>'+
    table(['Player','Played','Wins','Top 3','Winnings'],s.players.map(p=>[player(p.id),p.appearances,p.wins,p.podiums,money(p.winnings)]))+
    '<h2>Grim Reaper</h2>'+(ko.length?table(['Rank','Player','Eliminations'],ko.map(p=>[1+ko.findIndex(x=>x.kos===p.kos),player(p.id),p.kos])):'<p>Knockout credits awaiting verification.</p>')+
    '<h2>Season finances</h2>'+(f?'<div class="grid">'+card('Nightly prizes paid',money(f.nightly))+card('Championship available',money(f.championship))+
      card('Bounty available',money(f.bounty))+card('Expenses',money(f.expenses))+'</div>':'<p>No approved summary.</p>')+
    '<p>Winnings include nightly and championship prizes. The 2026 championship uses owner-approved historical allocations. A dash means unavailable or unconfirmed.</p>'+
    (s.partialPrizes?'<p>'+partialPrizeNotice+'</p>':'')
}

function moneyPage(period){
  const list=data.lists?.[period]
  if(!list)return '<h1>JPL Money List</h1><p>No published list for this period.</p>'
  const {rows,coverage,partialCoverage}=list
  const tabs=['lifetime',...Object.keys(data.lists).filter(k=>k!=='lifetime').reverse()].map(key=>
    '<a href="#money-'+key+'" aria-current="'+(period===key)+'">'+(key==='lifetime'?'Lifetime':key)+'</a>').join('')
  return '<h1>JPL Money List</h1><div class="years">'+tabs+'</div>'+
    (partialCoverage?'<p>'+partialPrizeNotice+' Partial seasons · '+partialCoverage.join(' / ')+
      (coverage.length?'. Full coverage · '+coverage.join(' / '):'')+'</p>':
      '<p>Verified seasons only · '+(coverage.join(' / ')||'No approved earnings')+'. Earlier results are incomplete.</p>')+
    (rows.length?'<div class="hero"><div><small>'+(partialCoverage?'Highest recorded winnings':'Top earner')+' · '+money(rows[0].winnings)+'</small><h2>'+
      rows.filter(p=>p.rank===1).map(p=>playerLink(p,period==='lifetime'?null:period)).join(' & ')+'</h2></div>'+trophy+'</div>'+
      '<h2>'+(partialCoverage?'Known gross prize winnings':'Gross prize winnings')+'</h2>'+table(['Rank','Player','Nightly','Championship',partialCoverage?'Known total':'Total'],rows.map(p=>
        [p.rank+(p.movement?' '+(p.movement>0?'▲':'▼')+Math.abs(p.movement):''),playerLink(p,period==='lifetime'?null:period),money(p.nightly),money(p.championship),money(p.winnings)])):'')+
    '<p>Nightly prizes include the Grand Final and eligible Speedbump wins. 2026 uses owner-approved historical allocations. Other seasons use paid championship prizes. Mystery bounties are excluded. Buy-ins are not deducted.</p>'
}

let cleanup
function render(){
  cleanup?.()
  const hash=location.hash.slice(1)||'news'
  const hq=/^hq(?:-(?:rules|blinds|agm)(?:-[\w:-]+)?)?$/.test(hash)
  const hub=hq||/^(ladder|results|reaper|finances)(-\d{4})?$/.test(hash)||['news','schedule'].includes(hash)||/^review-\d{4}$/.test(hash)
  const s=data.seasons.find(s=>String(s.year)===hash)
  const moneyTab=/^money(?:-(lifetime|\d{4}))?$/.exec(hash)
  const page=hq?'hq':hash==='players'||hash.startsWith('player/')?'players':hub?hash:moneyTab?'money':s?'archive':['records','archive'].includes(hash)?hash:'wall'
  const tab=/^(ladder|results|reaper|finances)(-|$)/.test(page)?'ladder':page
  document.title=(document.querySelector('nav a[href="#'+tab+'"]')?.textContent??'Season review')+' · JPL Poker'
  for(const link of document.querySelectorAll('nav a'))link.setAttribute('aria-current',link.hash==='#'+tab?'page':'false')
  if(page==='players'){
    view.innerHTML=playerPage(hash,feed,{card,table,money})
    mountSearch(feed.players)
  }else view.innerHTML=hub?newsPage(page,{card,table,podium}):moneyTab?moneyPage(moneyTab[1]??'lifetime'):page==='wall'?wall():page==='records'?records():archive(s??data.seasons[0])
  cleanup=mountPage(page)
  window.scrollTo(0,0)
}
window.addEventListener('hashchange',render)
window.addEventListener('pageshow',render)
render()
