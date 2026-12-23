'use client'
import {strikeReadiness} from '@/lib/product/weekly'
import {instructionFixture} from '@/lib/world/instructions13'
import {useState} from 'react'
import type {Season,GameMatch} from '@/lib/sim/types'
import {worldPlayers,catalog} from '@/lib/world/catalog'
import {plan,STRIKES,type RugbyPlan,type Strike} from '@/lib/sim/rugby'
import {formations,calls,emptyBook,type Book,guards,lanes,F} from '@/lib/sim/fieldbook'
import {signals,sample} from '@/lib/sim/analysis8'
import {updateRugby} from '@/lib/sim/engine'
import {identity,canonicalTactics,advice} from '@/lib/sim/tactics25'
import {tendency} from '@/lib/sim/habits141'
import './architect142.css'
const names=(id:string)=>catalog.teams.find(t=>t.id===id)?.name
type Props={s:Season;mutate:(f:(s:Season)=>void)=>void;go:(tab:string)=>void}
const map={Base:[2,2,2,2],'1-3-3-1':[1,3,3,1],'2-4-2':[2,4,2],'1-3-2-2':[1,3,2,2]}
const templates=[
 {label:'Squeeze',attack:'Forward power',shape:'2-4-2',fold:'Anchor',plays:['power','midfield','exit'],sequence:['Carry tight','Carry tight','Short side'],def:'Aggressive line speed',detail:'Keep the pack connected. Repeating narrow carries leaves fewer runners wide.'},
 {label:'Stretch',attack:'Wide shape',shape:'1-3-3-1',fold:'Wrap',plays:['screen','tip','cross'],sequence:['Carry tight','Second receiver','Play wide'],def:'Drift',detail:'Fix the middle then play beyond it. Extra passes expose handling errors.'},
 {label:'Territory',attack:'Kick pressure',shape:'1-3-2-2',fold:'Hold',plays:['exit','blindside','cross'],sequence:['Base plan','Short side','Base plan'],def:'Blitz',detail:'Chase contestable kicks. A missed first tackle exposes the space behind.'}
] as const
export function Architect({s,mutate,go}:Props){
 const m=s.activeMatch,side=m?.teams.findIndex(t=>t.id===s.teamId)??-1,t=m?.teams[side],p=plan(t?.rugby??s.rugbyPlan),b=p.book??emptyBook(),seq=b.sequence??['Base plan','Base plan','Base plan']
 const [phase,set]=useState(0),[shirt,select]=useState(9),[undo,remember]=useState<RugbyPlan|null>(null)
 const players=new Map(worldPlayers(s).map(x=>[x.id,x])),ids=t?.lineup??s.selection,subject=players.get(ids[shirt])
 const fixture=instructionFixture(s),other=fixture&&(fixture.home===s.teamId?fixture.away:fixture.home)
 const report=other?sample(s.fixtures,other,5):null,lead=report&&signals(report.against)[0]
 const locked=!!m&&(m.finished||m.rugbyVersion!==2)
 function apply(next:RugbyPlan){
 if(locked)return
 remember(p)
 mutate(n=>{n.rugbyPlan=structuredClone(next);n.tactics=canonicalTactics(next,n.tactics);if(n.activeMatch)updateRugby(n.activeMatch,side,next)})
 }
 const patch=(change:Partial<Book>)=>apply({...p,book:{...b,...change}})
 const ready=strikeReadiness(s),pods=map[b.formation]
 const nodes=pods.flatMap((num,i)=>Array.from({length:num},(_,j)=>[100*(i+.5)/pods.length+(j-(num-1)/2)*6,42+Math.abs(j-(num-1)/2)*5]))
 const focus=seq[phase],dest=focus==='Play wide'?86:focus==='Short side'?14:focus==='Second receiver'?67:50
 return <div className="arch142"><section><header><strong>Attack shape</strong><span>{p.attack}</span><button onClick={()=>go('Selection')}>Team sheet ↗</button></header>
 <div className="field142">
 <svg viewBox="0 0 100 70" preserveAspectRatio="none" aria-hidden><path d="M12 0V70 M88 0V70 M0 19H100 M0 53H100" stroke="#ffffff65" strokeWidth=".3" strokeDasharray="2 1"/><path d="M0 35H100" stroke="#ffffff70" strokeWidth=".45"/><path d={`M46 41 Q57 28 ${dest} 17 l-2 4 m2 -4 l2 4`} fill="none" stroke="#f7cc71" strokeWidth=".9"/></svg>
 {nodes.concat([[46,58],[58,69],[7,73],[31,76],[74,73],[94,67],[50,88]]).map(([x,y],i)=><button key={i} title={players.get(ids[i])?.name} aria-pressed={i===shirt} onClick={()=>select(i)} style={{left:x+'%',top:y+'%'}}>{i+1}</button>)}
 <small>PHASE {phase+1}　/　{focus}</small></div>
 <div className="name142"><b>#{shirt+1}　{subject?.name??'Vacant'}</b>{subject&&<span>{tendency(subject)[0]} · {p.jobs?.[shirt]??'Default'}</span>}</div>
 <header><strong>Opposition · {names(other??'')??'Awaiting fixture'}</strong></header>
 {lead?<><p>In {report?.games.length} matches, opponents gained the line on {lead.t.gains} of {lead.t.carries} carries through the {lead.label} in midfield and attack zones.</p><button disabled={locked} onClick={()=>patch({rules:b.rules.map((c,i)=>i===5||i===6?lead.call:c)})}>Target {lead.label} in both zones</button></>:<p>Waiting for evidence: at least 15 carries in one channel over two or more matches. Leave the plan flexible.</p>}
 </section>
<section><header><strong>Game model</strong><button disabled={!undo||locked} onClick={()=>undo&&apply(undo)}>Undo</button></header>
 <div className="choices142">{templates.map(x=><button disabled={locked} key={x.label} aria-pressed={p.attack===x.attack} onClick={()=>apply({...identity(p,x.attack),defence:x.def,plays:[...x.plays],book:{...b,formation:x.shape,fold:x.fold,sequence:[...x.sequence],defence:x.def}})}>{x.label}</button>)}</div>
 <p>{templates.find(x=>x.attack===p.attack)?.detail??'Start with your current plan or apply a model. Zone rules take priority over the opening sequence.'}</p>
 <label>Forward pods<select disabled={locked} value={b.formation} onChange={e=>patch({formation:e.target.value as Book['formation']})}>{formations.map(x=><option key={x}>{x}</option>)}</select></label>
 <h3>Opening sequence</h3>
 {seq.map((call,i)=><label key={i}><button aria-pressed={phase===i} onClick={()=>set(i)}>Phase {i+1}</button><select disabled={locked} value={call} onFocus={()=>set(i)} onChange={e=>patch({sequence:seq.map((v,j)=>i===j?e.target.value as typeof v:v)})}>{calls.map(x=><option key={x}>{x}</option>)}</select></label>)}
 <p>Zone and game-state calls override this sequence. After three carries the base plan resumes.</p>
 <h3>Without the ball</h3>
 <label>Line<select disabled={locked} value={b.defence} onChange={e=>patch({defence:e.target.value as Book['defence']})}>{guards.map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Fold<select disabled={locked} value={b.fold??'Hold'} onChange={e=>patch({fold:e.target.value as Book['fold']})}><option>Hold</option><option>Wrap</option><option>Anchor</option></select></label>
 <p>{b.fold==='Wrap'?'Shift to the edge after first contact. Vulnerable near the ruck.':b.fold==='Anchor'?'Keep defenders tight after first contact. Vulnerable on the outside.':'Hold spacing across the line after contact.'}</p></section>
 <section><header><strong>Set-piece rehearsal</strong></header><p>Weekly training and rehearsal count equally. Pick up to three plays. The first gets extra work; unused plays fade.</p>
 {(Object.keys(STRIKES) as Strike[]).map(k=>{
 const i=p.plays.indexOf(k),val=t?.familiarity?.[k]??ready[k]
 return <div key={k} className="strike142"><label><input type="checkbox" disabled={locked||i<0&&p.plays.length>=3} checked={i>=0} onChange={()=>apply({...p,plays:i>=0?p.plays.filter(x=>x!==k):[...p.plays,k]})}/>{STRIKES[k].name}</label><span>{Math.round(val)}%</span><button disabled={locked||i<1} aria-label={'Prioritise '+STRIKES[k].name} onClick={()=>apply({...p,plays:[k,...p.plays.filter(x=>x!==k)]})}>{i===0?'1':'↑'}</button></div>
 })}
 <h3>Launch platform</h3>
 <label>Lineout<select disabled={locked} value={p.lineoutUse} onChange={e=>apply({...p,lineoutUse:e.target.value as RugbyPlan['lineoutUse']})}><option>Launch</option><option>Maul</option></select></label>
 <label>Scrum<select disabled={locked} value={p.scrumLaunch} onChange={e=>apply({...p,scrumLaunch:e.target.value as RugbyPlan['scrumLaunch']})}><option>Phase play</option><option>Number eight</option><option>Halfback</option></select></label>
 <button onClick={()=>go('Intelligence')}>Zone playbook →</button></section></div>
}
export function Debrief142({m,side}:{m:GameMatch;side:number}){
 const team=m.teams[side],log=team.tacticalLog??{},tip=advice(team),rows=m.trace?.filter(r=>r[0]===side&&r[11]&F.carry)??[]
 if(!rows.length)return null
 return <section className="review142"><b>How the plan played out</b>
 {lanes.slice(0,3).map((l,i)=>{const x=rows.filter(r=>r[8]===i);return <div key={l}>{l}<span>{x.filter(r=>r[11]&F.gain).length} / {x.length} gained 3 m · {x.filter(r=>r[11]&F.break).length} breaks</span></div>})}
 {!!(log.fold_matched||log.fold_exposed)&&<p>Defensive fold · {log.fold_matched??0} reads matched the attack, {log.fold_exposed??0} left the channel exposed.</p>}
 {tip&&<p>{tip.text}</p>}</section>
}
