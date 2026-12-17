import {esc} from './public-text.mjs'

export const historyDisclaimer='*Due to old age, selective memory and some genuinely questionable record keeping, championship winners prior to 2024 are our best guesstimates. If you have evidence that proves us wrong (or a better memory than the rest of us), please contact the JPL admin.'

export function championshipList(honours,archives=[]){
  const years=new Map()
  for(const row of honours){
    if(row.type==='champion'||row.type==='season-break')years.set(row.year,row)
  }
  for(const season of archives){
    const names=season.honours.filter(h=>h.type==='champion')
      .map(h=>season.players.find(p=>p.id===h.id)?.name).filter(Boolean)
    if(names.length)years.set(season.year,{year:season.year,name:names.join(' & '),type:'champion'})
  }
  return [...years.values()].sort((a,b)=>b.year-a.year)
}

export function historyDisplay(honours,archives,card){
  const rows=championshipList(honours,archives)
  if(!rows.length)return ''
  return '<h2>Championship history</h2><div class="grid">'+rows.map(r=>
    card(r.year,esc(r.name??'No season held')+(r.name&&r.year<2024?'*':''),'')).join('')+'</div>'+
    (rows.some(r=>r.name&&r.year<2024)?'<p>'+esc(historyDisclaimer)+'</p>':'')
}
