import {useState} from 'react';
import type {Season,GameMatch} from '@/lib/sim/types';
import {queue,type Order} from '@/lib/sim/bench';
import {canCover} from '@/lib/sim/selection';
import {award,project,windows} from '@/lib/sim/touchline';
import {ranked} from '@/lib/world/schedule';
import {positionLabel} from '@/lib/product/display';

export function Bench({m,side,mutate}:{m:GameMatch;side:number;mutate:(f:(s:Season)=>void)=>void}){
 const t=m.teams[side],end=m.extraTime?100:80;
 const [off,setOff]=useState(''),[on,setOn]=useState(''),[from,setFrom]=useState(Math.max(Math.floor(m.minute),55)),[until,setUntil]=useState(end);
 const [score,setScore]=useState<Order['score']>('Any score'),[condition,setCondition]=useState(100);
 const active=m.orders?.filter(o=>!o.result)??[];
 const cover=(id:string)=>t.bench.filter(k=>!active.some(o=>o.into===k)&&!t.players[k].injured&&canCover(t.players[k],t.players[id]));
 const choices=t.lineup.filter(id=>!active.some(o=>o.out===id)&&!t.players[id].sentOff&&!t.players[id].injured&&cover(id).length);
 const out=choices.includes(off)?off:choices[0],options=out?cover(out):[],into=options.includes(on)?on:options[0];
 const q=t.players[into],p=t.players[out];
 return <div className="rail85">
 <header><b>Bench instructions</b><span>{t.bench.length} unused</span></header>
 {m.orders?.map((o,i)=><article key={i}><b>{t.players[o.into]?.name} ↑ · {t.players[o.out]?.name} ↓</b>
 <small>{o.from}–{o.until}′ · {o.score} · ≤ {o.condition}% · {o.result??'Waiting'}</small>
 {!o.result&&!m.finished&&<button onClick={()=>mutate(s=>{s.activeMatch!.orders!.splice(i,1)})}>Remove</button>}</article>)}
 {!m.finished&&p&&q?<><div className="pairs85">
 <label>Off · condition<select value={out} onChange={e=>{setOff(e.target.value);setOn('')}}>{choices.map(id=><option key={id} value={id}>{t.players[id].name} · {Math.round(100-t.players[id].condition.fatigue)}%</option>)}</select></label>
 <label>On · sharpness<select value={into} onChange={e=>setOn(e.target.value)}>{options.map(id=><option key={id} value={id}>{t.players[id].name} · {Math.round(t.players[id].condition.sharpness)}%</option>)}</select></label>
 <label>From minute<input type="number" min={0} max={end-1} value={from} onChange={e=>setFrom(+e.target.value)}/></label>
 <label>Before minute<input type="number" min={1} max={end} value={until} onChange={e=>setUntil(+e.target.value)}/></label>
 <label>Score<select value={score} onChange={e=>setScore(e.target.value as Order['score'])}>{['Any score','Leading','Trailing','Within seven'].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Condition at or below<select value={condition} onChange={e=>setCondition(+e.target.value)}>{[100,90,85,80,75,70,65,60,55,50].map(x=><option value={x} key={x}>{x===100?'Any':x+'%'}</option>)}</select></label></div>
 <small>{positionLabel(q.position)} → {positionLabel(p.playingPosition??p.position)} · {q.position===(p.playingPosition??p.position)?'Natural fit':'Cover'}{t.minuteLimits?.[into]?' · Earliest safe entry '+(end-t.minuteLimits[into])+'′':''}{[t.kicker,t.tacticalKicker].includes(out)?' · Check kicking duties':''}</small>
 <button className="primary" disabled={from>=until||until>end||until<=m.minute||from<0||!Number.isInteger(from)||!Number.isInteger(until)||until<=end-(t.minuteLimits?.[into]??100)} onClick={()=>mutate(s=>{const error=queue(s.activeMatch!,{side,out,into,from,until,score,condition});if(error)throw Error(error)})}>Queue substitution</button>
 <small>All conditions must match in the same phase. The assistant reserves this pair unless medical cover is needed. Manual changes take priority.</small></>:<small>{m.finished?'Full time':'No unreserved pairs available'}</small>}
 </div>
}

export function Ladder({s,side}:{s:Season;side:number}){
 const m=s.activeMatch!,npc=s.world?.primary==='NPC',cut=npc?8:6;
 if(m.knockout)return <div className="rail85"><b>Knockout · no league points</b>{m.decider||'Level at 80′ leads to extra time, then a kicking contest if still level.'}</div>
 const rows=project(s.standings,m,npc),base=ranked(s.standings),a=m.teams[side].stats,b=m.teams[1-side].stats;
 const g=award(m,side,npc);
 return <div className="rail85"><header><b>As it stands · +{g.points} pts</b><span>Top {cut} qualify</span></header>
 <small>{g.attack?'Try bonus earned':(npc?4-a.tries:3-a.tries+b.tries)+' more unanswered tries for bonus'} · {g.loss?'Losing bonus earned':a.score<b.score?(b.score-a.score-7)+' points from losing bonus':'Lose by seven or less for a point'}</small>
 <table><thead><tr>{['#','Club','Move','P','Diff','BP','Pts'].map(x=><th key={x}>{x}</th>)}</tr></thead>
 <tbody>{rows.map((r,i)=>{const d=base.findIndex(x=>x.id===r.id)-i;return <tr key={r.id} className={i===cut?'cut85':''} data-own={r.id===s.teamId}><td>{i+1}</td><td>{r.name}</td><td>{d>0?'↑'+d:d<0?'↓'+(-d):'–'}</td><td>{r.played}</td><td>{r.for-r.against}</td><td>{r.bonus}</td><td><b>{r.points}</b></td></tr>})}</tbody></table><small>Only this fixture is projected. Other results enter at round close.</small></div>
}

export function Pressure({m,side,adjust}:{m:GameMatch;side:number;adjust:()=>void}){
 const [pick,setPick]=useState(-1),all=windows(m,side),now=Math.min(all.length-1,Math.max(0,Math.ceil(m.minute/10)-1)),w=all[pick<0?now:pick]??all[now];
 const max=Math.max(1,...all.flatMap(x=>[x.own.pressure,x.opp.pressure]));
 return <div className="rail85"><header><b>Pressure · {w.start}–{w.start+10}′</b><button onClick={()=>setPick(-1)}>Follow play</button></header>
 {!m.trace?.length?<small>No recorded phases yet. Older fixtures may lack phase data.</small>:<>
 <small>Phases starting in the attacking 40 · your side above, opposition below</small>
 <div className="bars85">{all.map(x=><button key={x.start} disabled={m.minute<=x.start} aria-pressed={x===w} onClick={()=>setPick(x.start/10)}><span>{x.own.pressure}</span><i style={{height:38*x.own.pressure/max}}/><i style={{height:38*x.opp.pressure/max}}/><span>{x.opp.pressure}</span><small>{x.start}′</small></button>)}</div>
 {(['phases','entries','quick','breaks','loss'] as const).map((k,i)=><header key={k}><b>{w.own[k]}</b>{['Phases','22 entries','Quick ball','Line breaks','Possession losses'][i]}<b>{w.opp[k]}</b></header>)}
 <small>{w.opp.pressure>=w.own.pressure+3?'Pinned back. Consider clearing earlier in your own 40; you may surrender possession.':w.own.loss>=3?'Repeated losses. Tighten your carries or commit more support at the cost of fatigue.':w.own.pressure>=4&&!w.own.breaks?'Sustained pressure without a break. Try a wider first receiver, with more handling risk.':'No clear pressure imbalance. Compare adjacent windows before changing shape.'}</small>
 {!m.finished&&<button className="secondary" onClick={adjust}>Adjust game plan</button>}</>}
 {m.intelligence?.changes.filter(c=>c.side===side).slice(-4).map((c,i)=><small key={i}>{Math.floor(c.minute)}′ · {c.reason}</small>)}</div>
}
export function Changes({m,side}:{m:GameMatch;side:number}){
 const t=m.teams[side],subs=m.events.filter(e=>e.kind==='substitution'&&e.side===side);
 return <div className="rail85"><header><b>{t.name} · {subs.length} changes</b><span>{t.bench.length} unused</span></header>
 {subs.slice().reverse().map(e=><small key={e.id}>{e.minute}′ · {e.text}</small>)}</div>
}
