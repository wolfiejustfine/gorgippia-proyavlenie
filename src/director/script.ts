import data from './score.json'

export type Shot=[at:number,set:string,id:string,camera:number[],plan:string,action:string,light:string,intent:string,guest:string]
export const {title,duration}=data
export const chapters=data.chapters as [number,string][]
export const shots=data.shots as Shot[]
export const voice=data.voice as [number,number,string][]
export const sounds=data.sounds as [number,string][]
export const clock=(sec:number)=>String(Math.floor(sec/60)).padStart(2,'0')+':'+String(Math.floor(sec%60)).padStart(2,'0')
export const at=(list:[number,...unknown[]][],time:number)=>{
  const next=list.findIndex(row=>row[0]>time)
  return (next<0?list.length:next)-1
}
export const ease=(t:number)=>{
  t=Math.max(0,Math.min(1,t))
  return t*t*(3-2*t)
}
export const mix=(a:number,b:number,q:number)=>a+(b-a)*q
export function sample(index:number,time:number,reduce:boolean){
  const [start,set,id,goal]=shots[index],prev=shots[index-1],end=shots[index+1]?.[0]??duration
  const p=ease((time-start)/(end-start))
  let from=prev?.[1]===set?prev[3]:goal
  const room=set==='room'
  if(id==='morning')from=[.057,.115,.041,.33,-.225,.665]
  if(id==='invitation')from=[.035,.112,-.013,.24,0,.306]
  if(id==='stones')from=[816,576,164,99]
  const move=reduce?1:room?p:ease((time-start)/(id==='stones'?4.6:1.55))
  return goal.map((v,i)=>mix(from[i],v,move)*(i>=2&&!reduce&&!room?1-.026*Math.sin(p*Math.PI):1))
}

// One recording per subtitle, numbered from 001.
// Vite embeds only the files supplied for this cut. No speech service or network.
const takes=import.meta.glob<string>('./voices/*.mp3',{eager:true,query:'?url',import:'default'})
export async function decodeTakes(ctx:AudioContext,ready:(i:number,take:AudioBuffer)=>void){
  for(const [path,url] of Object.entries(takes)){
    const n=Number(path.match(/(\d+)\.mp3$/)?.[1])-1
    if(!voice[n])continue
    let take:AudioBuffer
    try{take=await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer())}
    catch{console.warn('Пропущена запись',n+1);continue}
    ready(n,take)
  }
}
