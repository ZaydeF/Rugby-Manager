'use client'
import {instructionFixture} from '@/lib/world/instructions13'
import {useState} from 'react'
import type {Season} from '@/lib/sim/types'
import type {Universe} from '@/lib/types'
import {matchSlots,slotSuitability} from '@/lib/sim/positions'
import {selectionDrop,selectionErrors,selectionScore,kickers} from '@/lib/sim/selection'
import {compatibleJob,JOBS,roleFit,type Job} from '@/lib/sim/tactics25'
import {plan} from '@/lib/sim/rugby'
import {playerReadiness} from '@/lib/world/readiness'
import {ledger,availability} from '@/lib/world/catalog'
import {positionLabel} from '@/lib/product/display'
import {pick} from '@/lib/world/engine'
import {tendency} from '@/lib/sim/habits141'
import PlayerStars from '../stars'
import './architect142.css'
type Props={s:Season;data:Universe;mutate:(fn:(n:Season)=>void)=>void;go:(tab:string)=>void;open:(id:string)=>void}
const tone=(x:number)=>x>=85?'good':x<70?'bad':'mid'
export default function Sheet142({s,data,mutate,go,open}:Props){
 const squad=data.players.filter(p=>p.squad_id===s.teamId),pool=new Map(squad.map(p=>[p.player_id,p])),slots=matchSlots(s.benchSplit)
 const issues=selectionErrors(s.selection,squad,s.condition,s.benchSplit),locked=!!s.activeMatch
 const [target,focus]=useState(()=>Math.max(0,s.selection.findIndex((id,i)=>!pool.has(id)||pool.get(id)?.unavailable||!slotSuitability(pool.get(id)!.position,i,s.benchSplit).allowed)))
 const [q,search]=useState(''),[filter,show]=useState('All'),[note,tell]=useState(''),[prior,remember]=useState<Pick<Season,'selection'|'kicker'|'secondaryKicker'|'tacticalKicker'>|null>(null)
 const player=pool.get(s.selection[target]),game=plan(s.rugbyPlan),job=game.jobs?.[String(target)]??'Default'
 const fixture=instructionFixture(s)
 function choose(i:number){focus(i);search('');show('All');tell('')}
 function move(id:string,to=target){
 const outgoing=pool.get(s.selection[to])
 if(locked)return
 try{
 const next=selectionDrop(s.selection,squad,s.condition,id,{slot:to},s.benchSplit)
 const swap=s.selection.indexOf(id)
 remember({selection:s.selection,kicker:s.kicker,secondaryKicker:s.secondaryKicker,tacticalKicker:s.tacticalKicker})
 mutate(n=>{
 n.selection=next
 const starters=next.slice(0,15),order=kickers(squad.filter(p=>starters.includes(p.player_id)))
 if(!starters.includes(n.kicker))n.kicker=order[0]?.player_id??''
 if(!starters.includes(n.secondaryKicker)||n.secondaryKicker===n.kicker)n.secondaryKicker=order.find(x=>x.player_id!==n.kicker)?.player_id??n.kicker
 if(!starters.includes(n.tacticalKicker))n.tacticalKicker=next[9]||n.kicker
 })
 tell(pool.get(id)?.name+' → #'+(to+1)+(outgoing?' · '+outgoing.name+(swap<0?' out':' → #'+(swap+1)):''))
 }catch(e){tell((e as Error).message)}
 }
 const candidates=squad.filter(p=>p.player_id!==s.selection[target]&&p.name.toLowerCase().includes(q.toLowerCase())).map(p=>{
 const id=p.player_id,index=s.selection.indexOf(id),fit=slotSuitability(p.position,target,s.benchSplit),ready=playerReadiness(s,id)
 let why=''
 try{selectionDrop(s.selection,squad,s.condition,id,{slot:target},s.benchSplit)}catch(e){why=(e as Error).message}
 return {p,id,index,fit,ready,why,score:selectionScore(p,s.condition[id])*fit.factor}
 }).filter(x=>x.fit.allowed&&(filter==='All'||(filter==='Outside 23'?x.index<0:!x.why&&x.fit.label==='Natural'))).sort((a,b)=>Number(!!a.why)-Number(!!b.why)||b.score-a.score)
 function row(id:string,i:number){
 const p=pool.get(id),r=p&&playerReadiness(s,id),status=p&&availability(s,id),invalid=!p||p.unavailable||!slotSuitability(p.position,i,s.benchSplit).allowed
 return <button key={i} className="shirt142" aria-label={'Change '+(i+1)+' '+(p?.name??'Vacant')} aria-pressed={target===i} title={slots[i][0]+' · '+(p?.name??'Vacant')+' · '+(status==='AVAILABLE'?r?.status:status)} onClick={()=>choose(i)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();choose(i);move(e.dataTransfer.getData('text/plain'),i)}}>
 <b className={invalid?'bad':''}>{i+1}</b><span>{slots[i][0].replace(' cover','').replace('Loosehead','LH').replace('Tighthead','TH')}</span><strong>{p?.name??'Vacant'}</strong>{r?<><em className={tone(r.condition)}>{r.condition}</em><em className={tone(r.sharpness)}>{r.sharpness}</em></>:<><em>—</em><em>—</em></>}</button>
 }
 const header=(label:string)=><div className="shirt142 labels142"><span>#</span><span>Role</span><span>{label}</span><span title="Condition">Con</span><span title="Sharpness">Shp</span></div>
 return <div className="sheet142"><div className="bar142">
 <b>{issues.length?issues[0]:'Match 23 · Ready'}</b>
 <button disabled={locked||!prior} onClick={()=>{mutate(n=>Object.assign(n,prior));remember(null);tell('Previous selection restored')}}>Undo</button>
 <button disabled={locked} onClick={()=>{remember({selection:s.selection,kicker:s.kicker,secondaryKicker:s.secondaryKicker,tacticalKicker:s.tacticalKicker});mutate(pick);tell('Assistant picked the 23')}}>Auto pick</button>
 <button onClick={()=>go('Tactics')}>Tactics</button>
 <button className="go142" disabled={!locked&&!fixture} onClick={()=>go(locked?'Match':'Matchday')}>{locked?'Resume':'Matchday'} →</button></div>
 <div className="sheets142">
 <section>{header('Starting XV')}{s.selection.slice(0,15).map(row)}</section>
 <section>{header('Bench · '+(s.benchSplit??'5-3'))}{s.selection.slice(15).map((id,i)=>row(id,15+i))}
 <div className="slot142"><small>SHIRT {target+1} · {slots[target][0]}</small>
 {player&&<><button onClick={()=>open(player.player_id)}>{player.name} ↗</button>
 <p>{tendency({id:player.player_id,position:player.position})[0]} · {playerReadiness(s,player.player_id).maxMinutes} min limit</p>
 {target<15&&<><select aria-label="Shirt assignment" disabled={locked} value={compatibleJob(player.position,job)?job:'Default'} onChange={e=>{const v=e.target.value as Job;mutate(n=>{n.rugbyPlan={...plan(n.rugbyPlan),jobs:{...game.jobs,[target]:v}}})}}>
 {(Object.keys(JOBS) as Job[]).filter(j=>compatibleJob(player.position,j)).map(j=><option key={j} value={j}>{JOBS[j].label} {j!=='Default'?' · '+roleFit(player,j):''}</option>)}</select><p>{compatibleJob(player.position,job)?JOBS[job].hint:'Role incompatible · using positional default'}</p></>}</>}
 </div></section>
 <section className="replace142"><header><small>REPLACE #{target+1} · {slots[target][0]}</small><h3>{player?.name??'Fill vacancy'}</h3><div><input placeholder="Find replacement" value={q} onChange={e=>search(e.target.value)}/><select aria-label="Replacement pool" value={filter} onChange={e=>show(e.target.value)}>{['All','Outside 23','Natural'].map(x=><option key={x}>{x}</option>)}</select></div></header>
 <div className="options142">{candidates.map(({p,id,index,fit,ready,why})=>{
 const stats=ledger(s,s.world!.primary,id)
 return <article key={id} draggable={!locked&&!why} onDragStart={e=>e.dataTransfer.setData('text/plain',id)}><div><button onClick={()=>open(id)}>{p.name} ↗</button><small>{positionLabel(p.position)} · {fit.label} {index>=0?' · #'+(index+1):''}</small></div><button disabled={locked||!!why} title={why||'Use '+p.name} onClick={()=>move(id)}>{why?'Blocked':index<0?'Bring in':'Swap'}</button><footer><PlayerStars s={s} id={id}/><em className={tone(ready.condition)}>Con {ready.condition}</em><em className={tone(ready.sharpness)}>Shp {ready.sharpness}</em><span>{stats?.apps?(stats.ratings/stats.apps).toFixed(2):'—'}</span></footer>
 {why&&<small className="bad">{why}</small>}</article>})}
 {!candidates.length&&<p>No matching cover. Change the filter or choose another shirt.</p>}</div>
 <div role="status">{locked?'Selection locked during play':note||'Choose a shirt, then bring in or swap a player.'}</div></section>
 </div></div>
}
