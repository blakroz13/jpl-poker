export const titles={champion:'Champion',second:'Runner-up',third:'Third place',final:'Grand Final winner',reaper:'Grim Reaper'}
export const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const partialPrizeNotice='Incomplete prize coverage. Rankings use known recorded amounts only. A dash means the amount is unknown.'

export function editorialStory({fact,quip}){
  const headline=esc(fact)
  return '<article class="story"><p><strong>'+headline+(quip&&!/[.!?]$/.test(fact)?'.':'')+
    '</strong>'+(quip?' '+esc(quip):'')+'</p></article>'
}

export function roundCommentary(stories){
  const rounds=new Map()
  for(const story of stories){
    const match=/^Round (\d+) · (.+)$/.exec(story.fact)
    const round=story.round??Number(match?.[1])
    if(!round)continue
    if(!rounds.has(round))rounds.set(round,[])
    rounds.get(round).push({...story,fact:match?.[2]??story.fact})
  }
  return [...rounds].sort(([a],[b])=>a-b).map(([round,items])=>
    '<section><h4>Round '+round+'</h4>'+items.map(editorialStory).join('')+'</section>').join('')
}
