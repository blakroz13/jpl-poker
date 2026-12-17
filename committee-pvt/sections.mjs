export const sections={ladder:'Standings',results:'Results',reaper:'Grim Reaper',finances:'Finances'}
export function links(section,year,editions){
  const nav=Object.entries(sections).map(([key,label])=>'<a href="#'+key+'-'+year+'" aria-current="'+(key===section)+'">'+label+'</a>')
  const seasons=editions.map(x=>'<a href="#'+section+'-'+x.season.year+'" aria-current="'+(year===x.season.year)+'">'+x.season.year+'</a>')
  return '<div class="hq-tabs">'+nav.join('')+'</div><div class="years">'+seasons.join('')+'</div>'
}
export function pending(year,fixtures){
  if(Number(year)!==2027)return ''
  const count=fixtures.filter(t=>t.variation==='HOP'&&t.status!=='cancelled').length
  return count<2?'<p><strong>Two HOP tournaments in 2027</strong> · '+(2-count)+' date'+(count?'':'s')+' TBC. Other regular fixtures may change format.</p>':''
}
export function calendar(fixtures){
  const stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//JPL//Season//EN']
  for(const t of fixtures.filter(t=>t.date&&t.time)){
    const start=new Date(t.date+'T'+t.time+':00+10:00').toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
    lines.push('BEGIN:VEVENT','UID:jpl-'+t.date.slice(0,4)+'-'+t.round+'@jpl','DTSTAMP:'+stamp,'DTSTART:'+start,
      'SUMMARY:JPL '+(t.final?'Grand Final':'Round '+t.round)+(t.variation==='HOP'?' HOP':''),
      'STATUS:'+(t.status==='cancelled'?'CANCELLED':t.status==='postponed'?'TENTATIVE':'CONFIRMED'),'END:VEVENT')
  }
  return [...lines,'END:VCALENDAR',''].join('\r\n')
}
export function headlines(rows){
  const latest=new Map()
  for(const r of rows.filter(x=>x.status==='published'&&x.kind!=='blind'&&!x.example)){
    if(!latest.has(r.series)||latest.get(r.series).version<r.version)latest.set(r.series,r)
  }
  return [...latest.values()].reverse().map(r=>({title:r.title,href:'#hq-'+(r.kind==='agm'?'agm':'rules')+'-'+r.year}))
}
