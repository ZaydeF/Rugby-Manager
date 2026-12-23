import {useState} from 'react'
import type {GameMatch,Season} from '@/lib/sim/types'
import {broadcast,readAttack} from '@/lib/sim/broadcast143'
import {diagnosis} from '@/lib/sim/intelligence'
import {plan} from '@/lib/sim/rugby'
import {updateRugby} from '@/lib/sim/engine'
import './broadcast143.css'

type Props={m:GameMatch;side:number;pause:()=>void;mutate:(fn:(s:Season)=>void)=>void;open:(id:string)=>void}
export function Broadcast({m,side,pause,mutate,open}:Props){
 const [ignored,ignore]=useState(-15)
 const {headline,bars,recent}=broadcast(m,side),own=m.teams[side],opp=m.teams[1-side]
 const left=recent[side],right=recent[1-side],margin=own.stats.score-opp.stats.score
 const ready=m.rugbyVersion===2&&!m.finished&&!m.pendingPenalty&&m.minute>=12&&m.minute-Math.max(ignored,own.lastAdviceMinute??0)>=10
 const fold=ready?readAttack(m,side):null
 const tip=fold?{title:'Defensive fold',text:fold.reason,patch:fold.patch}:ready?diagnosis(m,side).suggestions[0]:null
 const latest=m.events.at(-1)
 const peak=Math.max(12,...bars.map(x=>Math.abs(x[0]-x[1])))
 const phase=m.phase===0?'New possession':'Phase '+(m.phase+1)
 const distance=Math.round(100-m.field)
 const focus=m.minute>=70&&Math.abs(margin)<=7
 const player=Object.values(own.players).filter(p=>p.stats.minutes>=5).sort((a,b)=>b.stats.rating-a.stats.rating)[0]
 return <div className="cast143">
 <header data-close={focus}><b>{headline}</b><span>{m.finished?'Full time':m.minute===0?'Kick-off':m.teams[m.possession].name+' · '+phase+' · '+distance+' m to go'}</span></header>
 <div className="ticker143"><b>{Math.floor(latest?.minute??0)}′</b><span>{latest?.text??'Waiting for kick-off.'}</span></div>
 <section>
 <header><b>Attacking pressure</b><small>5 min intervals · {m.minute>0?'last bar may be partial':'awaiting play'}</small></header>
 <div className="plot143"><div><b>{own.name}</b><b>{opp.name}</b></div>
 {bars.map((x,i)=>{
 const v=x[side]-x[1-side],h=45*Math.abs(v)/peak
 return <div key={i} title={i*5+'–'+(i+1)*5+' min · pressure '+x[side]+' : '+x[1-side]}><i style={{height:h+'%',top:(v>=0?50-h:50)+'%',background:v>=0?'#55d8c2':'#f4ac64'}}/><small>{(i+1)*5}′</small></div>
 })}</div>
 <small>Weighted by carries, gains, breaks and play in the 22. Not a win probability.</small>
 <header><b>Last {Math.min(12,Math.floor(m.minute))} minutes</b><span>Us / Them</span></header>
 <div className="splits143">{(['carries','metres','breaks','entries'] as const).map((k,i)=><div key={k}><small>{['Carries','Metres','Breaks','22 entries'][i]}</small><b>{left[k]} <em>/ {right[k]}</em></b></div>)}</div>
 </section>
 {tip&&<article><strong>Assistant · {tip.title}</strong><p>{tip.text}</p>
 <button onClick={()=>{pause();mutate(n=>{
 const game=n.activeMatch!
 if(game.id!==m.id||game.finished||game.pendingPenalty)return
 updateRugby(game,side,{...plan(game.teams[side].rugby),...tip.patch},tip.text)
 });ignore(m.minute)}}>Apply & pause</button>
 <button onClick={()=>ignore(m.minute)}>Hold for 10 min</button></article>}
 {player&&<article><small>Highest rated · {own.name}</small><br/><button onClick={()=>{pause();open(player.id)}}>{player.name} · {player.stats.rating.toFixed(1)} ↗</button>
 <p>{player.stats.metres} m · {player.stats.linebreaks} breaks · {player.stats.tackles} tackles · {player.stats.missedTackles} missed · {player.stats.errors} errors</p></article>}
 </div>
}

export function MatchPlayers({m,side,open}:{m:GameMatch;side:number;open:(id:string)=>void}){
 const [club,change]=useState(side)
 const [order,sort]=useState<'rating'|'metres'|'tackles'|'missedTackles'|'errors'|'turnovers'>('rating')
 const rows=Object.values(m.teams[club].players).filter(p=>p.entered||p.stats.minutes>0||m.teams[club].lineup.includes(p.id)).sort((a,b)=>b.stats[order]-a.stats[order]||b.stats.minutes-a.stats.minutes)
 return <section className="cast143 players143">
 <header>{m.teams.map((t,i)=><button key={t.id} aria-pressed={i===club} onClick={()=>change(i)}>{t.name}</button>)}
 <select aria-label="Rank players by" value={order} onChange={e=>sort(e.target.value as typeof order)}>
 <option value="rating">Rating</option><option value="metres">Metres</option><option value="tackles">Tackles</option><option value="missedTackles">Missed tackles</option><option value="turnovers">Turnovers</option><option value="errors">Errors</option></select></header>
 <small>Minutes · metres · tackles / missed · turnovers · errors · rating</small>
 {rows.map(p=>{
 const t=p.stats
 return <details key={p.id}><summary><b>{p.name}</b><span>{Math.round(t.minutes)}′</span><span>{t.metres}</span><span>{t.tackles}/{t.missedTackles}</span><span>{t.turnovers}</span><span>{t.errors}</span><strong style={{color:t.rating>=7?'#70e1c4':t.rating<6?'#ff9789':'#ffd38c'}}>{t.rating.toFixed(1)}</strong></summary>
 <article>{t.tries} tries · {t.assists} assists · {t.linebreaks} breaks · {t.offloads} offloads · {t.penalties} penalties · {t.conversions} conversions · {t.penaltyGoals} penalty goals
 <br/><button onClick={()=>open(p.id)}>Open player ↗</button></article></details>
 })}</section>
}
