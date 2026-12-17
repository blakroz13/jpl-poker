import {editorialStory,esc,titles,partialPrizeNotice,roundCommentary} from './public-text.mjs'

export const playerURL=(id,year)=>'#player/'+encodeURIComponent(id)+(year?'/'+year:'')
export function playerLink(p,year){
  return p?'<a class="player-link" href="'+playerURL(p.id,year)+'">'+esc(p.name)+'</a>':'Unconfirmed'
}

export function searchPlayers(players,term){
  const query=term.trim().toLocaleLowerCase('en-AU')
  return players.filter(p=>[p.name,...p.aliases].some(v=>v.toLocaleLowerCase('en-AU').includes(query)))
}

const rank=n=>n==null?'—':'#'+n
const years=items=>items.map(p=>p.year).join(', ')
const played=p=>p.rounds.filter(r=>r.status==='played')
const sum=(items,key)=>items.reduce((n,p)=>n+p[key],0)
const roundLabel=r=>r.final?'GF':'R'+r.round
const move=n=>n==null?'No comparison':n===0?'Unchanged':(n>0?'▲ Up ':'▼ Down ')+Math.abs(n)

export function statistics(seasons){
  const entries=seasons.flatMap(played)
  const attendance=seasons.filter(p=>p.attendance!=null)
  const total=sum(attendance,'attendance')
  return {
    appearances:entries.length,
    attendance:total?Math.round(100*sum(attendance,'appearances')/total)+'%':'—',
    wins:sum(seasons,'wins'),podiums:sum(seasons,'podiums'),finalWins:sum(seasons,'finalWins'),
    average:entries.length?(sum(entries,'finish')/entries.length).toFixed(1):'—',
    best:entries.length?rank(Math.min(...entries.map(r=>r.finish))):'—',
    ...Object.fromEntries(['firstOuts','kos','credit'].map(key=>{
      const known=seasons.filter(p=>p[key]!=null)
      return [key,known.length?sum(known,key):'—']
    }))
  }
}

function results(players){
  if(!players.length)return '<p role="status">No matching player. Try part of a name or an approved alias.</p>'
  return '<div class="grid directory">'+players.map(p=>'<a href="'+playerURL(p.id)+'"><strong>'+esc(p.name)+
    ' ↗</strong><small>'+p.role+' · '+years(p.seasons)+'</small></a>').join('')+'</div>'
}
export function mountSearch(players){
  const input=document.querySelector('#find-player')
  if(!input)return
  input.oninput=()=>{document.querySelector('#players-found').innerHTML=results(searchPlayers(players,input.value))}
}
function directory(players){
  return '<h1>Player Centre</h1><label class="find">Find a player<input type="search" id="find-player" placeholder="Name or alias" autocomplete="off"></label>'+
    '<div id="players-found" aria-live="polite">'+(players.length?results(players):'<p>Awaiting published results.</p>')+'</div>'
}

// Position one always sits at the top. Never bridge a missing observation.
export function chart(entries,key,title){
  const values=entries.map(r=>r.status==='played'?r[key]:null)
  if(!values.some(Number.isInteger))return ''
  const width=Math.max(300,entries.length*38)
  const worst=Math.max(2,...values.filter(Number.isInteger))
  const x=i=>Math.round((i+.5)*width/entries.length)
  const y=n=>28+Math.round((n-1)*88/(worst-1))
  let path=''
  const dots=entries.map((r,i)=>{
    const v=values[i]
    if(v!=null)path+=(values[i-1]!=null?'L':'M')+x(i)+' '+y(v)
    return '<text x="'+x(i)+'" y="144">'+roundLabel(r)+'</text>'+
      (v==null?'<text x="'+x(i)+'" y="75">—</text>':'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="4"/><text x="'+x(i)+'" y="'+(y(v)-10)+'">'+rank(v)+'</text>')
  }).join('')
  const label=entries.map((r,i)=>roundLabel(r)+' '+rank(values[i])).join(', ')
  return '<article><h3>'+title+'</h3><div class="plot"><svg role="img" aria-label="'+title+' · '+label+'" viewBox="0 0 '+width+' 154" width="'+width+'">'+
    '<path class="guide" d="M0 28H'+width+' M0 116H'+width+'"/><path d="'+path+'"/>'+dots+'</svg></div></article>'
}

function statsTable(profile,p,table,money){
  const seasons=profile.seasons,a=statistics([p]),b=statistics(seasons)
  const fields={appearances:'Appearances',attendance:'Member attendance',wins:'Tournament wins',credit:'Championship win credits',
    podiums:'Tournament podiums',average:'Average finish',best:'Best finish',kos:'Eliminations',firstOuts:'First out',finalWins:'Grand Final wins'}
  const rows=Object.entries(fields).map(([key,label])=>{
    const subset=seasons.filter(s=>s[key]!=null)
    const note=['attendance','credit','kos','firstOuts'].includes(key)&&subset.length&&subset.length!==seasons.length?
      '<small>'+years(subset)+'</small>':''
    return [label,a[key],b[key]+note]
  })
  for(const type of ['champion','reaper']){
    const known=profile.titleYears[type]
    rows.push([type==='champion'?'Championship titles':'Grim Reaper titles',
      known.includes(p.year)?Number(p.titles.includes(type)):'—',
      known.length?seasons.filter(s=>known.includes(s.year)&&s.titles.includes(type)).length+'<small>'+known.join(', ')+'</small>':'—'])
  }
  rows.push([profile.partialPrizes?'Known gross winnings':'Gross winnings',money(p.winnings),money(profile.winnings)+(profile.moneyYears.length?'<small>'+profile.moneyYears.join(', ')+'</small>':'')])
  const best=seasons.find(s=>profile.bestYears.includes(s.year))
  return '<h2>By the numbers</h2>'+table(['Statistic',p.year,'Career'],rows)+
    (best?'<p>'+(profile.partialPrizes?'Highest recorded earnings':'Highest earnings')+' · <b>'+money(best.winnings)+'</b> in '+profile.bestYears.join(' & ')+'</p>':'')+
    '<p>Coverage · '+years(seasons)+'. Only verified seasons count. A dash means unavailable or ineligible. Attendance requires a complete member record. Gross prizes include nightly, Grand Final and championship awards (owner-approved historical allocations for 2026). Mystery bounties are excluded.</p>'
}

export function playerPage(hash,feed,{card,table,money}){
  const {players}=feed
  if(hash==='players')return directory(players)
  const [,key,year]=hash.split('/')
  const profile=players.find(p=>encodeURIComponent(p.id)===key)
  const p=year?profile?.seasons.find(x=>String(x.year)===year):profile?.seasons[0]
  const back='<a class="more" href="#players">← Find a player</a>'
  if(!p)return back+'<h1>Player record unavailable</h1><p>No published results for this player and season.</p>'
  const rival=r=>r.ids.length?r.ids.map(id=>playerLink(players.find(v=>v.id===id),p.year)).join(' & ')+' · '+r.count+(r.ids.length>1?' each':''):'—'
  const achievements=profile.seasons.flatMap(s=>s.titles.map(t=>'<a href="#'+s.year+'">'+s.year+' · '+titles[t]+'</a>'))
  const chips=profile.seasons.map(s=>'<a href="'+playerURL(p.id,s.year)+'" aria-current="'+(p===s)+'">'+s.year+'</a>').join('')
  const championship=p.member?card('Championship',rank(p.position),move(p.movement)):card('Role','Speedbump','No championship ranking')
  const log=p.rounds.map(r=>[(r.final?'Grand Final':'Round '+r.round)+'<small>'+esc(r.date)+'</small>',...(r.status==='played'?
    [rank(r.finish),rank(r.memberFinish),r.points??'—',r.kos??'—',money(r.prize)]:
    [r.status==='absent'?'Absent':'No record','—','—','—','—'])])
  const mode=p.commentaryMode??feed.mode
  const stories=p.stories.filter(item=>!item.round&&!/^Round \d+ ·/.test(item.fact))
  const earlier=roundCommentary(p.stories)
  const expanded=stories.slice(4).map(editorialStory).join('')+
    (earlier?'<section><h3>Earlier rounds</h3>'+earlier+'</section>':'')
  const active=feed.current?.season.year===p.year
  return '<div class="player">'+back+'<div class="lead"><small>'+profile.role+' · '+p.year+' · '+(active?'In progress':'Completed season')+
    '</small><h1>'+esc(profile.name)+'</h1><div class="years">'+chips+'</div></div>'+
    '<p>Grand Final & championship prizes · '+esc(p.qualification)+'</p><div class="grid player-cards">'+championship+
    card(p.partialPrizes?'Known gross winnings':'Gross winnings',money(p.winnings),p.moneyRank?'Money List '+rank(p.moneyRank):'')+
    card('Grim Reaper',rank(p.koRank),p.kos===null?'Unconfirmed':p.kos+' eliminations')+card('Tournament wins',p.wins,p.appearances+' appearances')+'</div>'+
    (p.partialPrizes||profile.partialPrizes?'<p>'+partialPrizeNotice+'</p>':'')+
    '<h2>Player Spotlight</h2><small>JPL Intelligence · '+esc(mode)+'</small>'+stories.slice(0,4).map(editorialStory).join('')+
    (expanded?'<details><summary>More from the table</summary>'+expanded+'</details>':'')+
    '<div class="columns"><section><h3>Nemesis</h3>'+rival(p.nemesis)+'</section><section><h3>Favourite victim</h3>'+rival(p.victim)+'</section></div>'+
    (achievements.length?'<h3>Verified honours</h3><div class="badges">'+achievements.join('')+'</div>':'')+
    '<h2>'+p.year+' results</h2><div class="columns">'+chart(p.rounds,'position','Championship position')+chart(p.rounds,'finish','Tournament finish')+'</div>'+
    '<p>First place is at the top. Gaps mark missed or unavailable results. GF = Grand Final.</p>'+
    table(['Event','Overall','Member','Pts','KOs','Prize'],log)+
    statsTable(profile,p,table,money)+'<h2>Season history</h2>'+
    table(['Season','Championship','Played','Wins','KOs','Gross'],profile.seasons.map(s=>[
      '<a href="'+playerURL(p.id,s.year)+'">'+s.year+'</a>',rank(s.position)+(feed.current?.season.year===s.year&&s.position?' live':''),
      s.appearances,s.wins,s.kos??'—',money(s.winnings)]))+'</div>'
}
