import type {GameMatch} from './types.ts'
import {F,emptyBook} from './fieldbook.ts'
import {plan,type RugbyPlan} from './rugby.ts'

// Pressure is a descriptive index. Never feed it back into scoring or player ratings.
export function broadcast(m:GameMatch,side:number){
 const recent=[0,1].map(()=>({carries:0,breaks:0,gains:0,entries:0,metres:0,wide:0,inside:0,wideGains:0,insideGains:0}))
 const bars=Array.from({length:Math.max(16,Math.ceil(m.minute/5))},()=>[0,0])
 const start=Math.max(0,m.minute-12)
 for(const r of m.trace??[]){
  const flags=r[11],carry=!!(flags&F.carry),line=!!(flags&F.break),gain=!!(flags&F.gain)
  const enter=r[2]<78&&!!(flags&F.entry)
  bars[Math.min(bars.length-1,Math.floor(r[1]/5))][r[0]]+=Math.max(0,(carry?1:0)+(gain?1:0)+(line?3:0)+(enter?4:0)+(r[2]>=78?2:0)-(flags&F.loss?2:0))
  if(r[1]<Math.floor(start))continue
  const t=recent[r[0]]
  if(enter)t.entries++
  if(!carry)continue
  t.carries++;t.metres+=r[10]
  if(line)t.breaks++
  if(gain)t.gains++
  if(r[8]===1){t.wide++;if(gain)t.wideGains++}
  if(r[8]===0){t.inside++;if(gain)t.insideGains++}
 }
 const diff=m.teams[side].stats.score-m.teams[1-side].stats.score
 const headline=m.finished?(diff===0?'Honours even':diff>0?'Victory':'Defeat'):m.minute>=70&&Math.abs(diff)<=7?
 diff===0?'Level · a drop goal can split them':diff>0?'One score ahead · keep the exit clean':diff>=-3?'Penalty range could change the result':diff===-7?'A converted try draws it level':'A converted try takes the lead':
 diff===0?'Level':diff>0?'Ahead by '+diff:'Behind by '+(-diff)
 return {headline,bars,recent}
}
export function readAttack(m:GameMatch,side:number):{reason:string;patch:Partial<RugbyPlan>}|null{
 if(!m.trace||m.minute<12||m.minute>=75||m.finished)return null
 const p=plan(m.teams[side].rugby),book=p.book??emptyBook()
 const r=broadcast(m,side).recent[1-side]
 for(const wide of [true,false]){
  const attempts=wide?r.wide:r.inside,gains=wide?r.wideGains:r.insideGains,fold=wide?'Wrap':'Anchor'
  if(book.fold===fold||attempts<7||attempts<.5*r.carries||gains<.43*attempts)continue
  return {reason:gains+' of '+attempts+' '+(wide?'edge':'central')+' carries gained 3 m in the last 12 minutes. '+(wide?'Wrap earlier, leaving fewer defenders at the ruck.':'Anchor at the ruck, leaving space outside.'),patch:{book:{...book,fold}}}
 }
 return null
}
