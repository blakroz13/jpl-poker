export const phases={active:'Mid-season',final:'Grand Final next',closed:'Season complete',upcoming:'New season published',first:'No prior results'}
export const voices=['JPL Default','Professional','Friendly','Pub Poker','No Mercy']

export function timeLeft(next,now){
  if(!next?.time)return ''
  const seconds=Math.floor((Date.parse(next.date+'T'+next.time+':00+10:00')-now)/1000)
  if(!Number.isFinite(seconds)||seconds<=0)return ''
  return Math.floor(seconds/86400)+'d '+[seconds/3600,seconds/60,seconds].map((n,i)=>String(Math.floor(n)%(i?60:24)).padStart(2,'0')).join(':')
}
export function ticker(values){
  return [...new Set(values.filter(Boolean).map(v=>v.trim()).filter(Boolean))]
}
export function tickerState(reduced,paused){
  return {scroll:!reduced&&!paused,label:reduced?'Next headline':paused?'Resume':'Pause'}
}
export function mountWire(container,items,countdown){
  const track=container.querySelector('.track')
  const button=container.querySelector('button')
  const media=matchMedia('(prefers-reduced-motion: reduce)')
  let paused=false,index=0
  function draw(){
    const state=tickerState(media.matches,paused)
    button.textContent=state.label
    const text=media.matches?items[index]:items.join('　 ◆　 ')
    track.textContent=text
    if(countdown&&text.includes(countdown.label)){
      const split=text.indexOf(countdown.label)+countdown.label.length
      const time=document.createElement('span')
      time.id='wire-clock'
      time.textContent=countdown.read()
      track.replaceChildren(text.slice(0,split),time,text.slice(split))
    }
    track.getAnimations().forEach(a=>{
      a.effect.updateTiming({duration:Math.max(20000,track.scrollWidth*18)})
      if(state.scroll)a.play()
      else a.pause()
    })
  }
  button.onclick=()=>{
    if(media.matches)index=(index+1)%items.length
    else paused=!paused
    draw()
  }
  media.addEventListener('change',draw)
  draw()
  return ()=>media.removeEventListener('change',draw)
}
