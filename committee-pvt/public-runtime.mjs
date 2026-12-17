import {headlines} from './sections.mjs'

async function load(){
  try{
    const response=await fetch(new URL("https://aoehuyyqfpuaslwxaumh.supabase.co/functions/v1/jpl-public",import.meta.url),{credentials:'omit',cache:'no-store'})
    if(response.ok)return await response.json()
  }catch{}
  document.querySelector('#view').textContent='League information is unavailable. Please refresh shortly.'
  throw Error('Public feed unavailable')
}
export const feed=await load()
export const foundation=[]
export const clock=Date.now
export const documents=()=>feed.documents
export const stories=()=>headlines(feed.documents)
export const announcements=()=>feed.notices
export const pastHonours=()=>feed.historicalHonours??[]
export const previewOptions=()=>''
export const localSchedule=()=>''
