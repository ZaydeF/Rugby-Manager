import type {Season,GameMatch} from '@/lib/sim/types';
import {nextBlock} from '@/lib/club/identity';
import {playerReadiness} from '@/lib/world/readiness';
import {availability,catalog} from '@/lib/world/catalog';
import {kickCount} from '@/lib/sim/intelligence';
import {useState} from 'react';

export function Week({s,go}:{s:Season;go:(tab:string)=>void}){
 const {fixture,used,capacity}=nextBlock(s),xi=s.selection.slice(0,15).filter(id=>s.condition[id]);
 const risk=xi.filter(id=>availability(s,id)!=='AVAILABLE'||playerReadiness(s,id).maxMinutes<80);
 const projects=s.clubIdentity?.projects.filter(p=>p.opened===s.year)??[];
 const prior=s.fixtures.filter(f=>f.result&&[f.home,f.away].includes(s.teamId)).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5).reverse();
 const closing=s.clubIdentity?.system?.closing;
 return <><nav className="week-grid" aria-label="Club decisions">{[
 ['Selection','Starting XV',xi.length+' / 15',risk.length?risk.length+' availability or minutes flags':'Review the bench'],
 ['Programme','Coaching',fixture?Math.max(0,capacity-used)+' slots left':'No fixture',used+' used this week'],
 ['Projects','Academy',projects.length+' / 2 funded',projects.filter(p=>p.missed>=2).length+' need minutes'],
 ['Combinations','Closing plan',closing?closing.minute+'′ review':'Manual',closing?'Behind: '+closing.behind:'Set score triggers']
 ].map(([page,label,value,detail])=><button key={page} onClick={()=>go(page)}><small>{label}</small><b>{value}</b><span>{detail}</span></button>)}</nav>
 {prior.length>0&&<div className="week-form"><span>Recent results</span>{prior.map(f=>{const a=f.result!.teams.find(t=>t.id===s.teamId)!,b=f.result!.teams.find(t=>t!==a)!,diff=a.stats.score-b.stats.score;
 return <button key={f.id} onClick={()=>go('Schedule')} title={b.name}><b className={diff>0?'won':diff<0?'lost':''}>{diff>0?'W':diff<0?'L':'D'} {a.stats.score}–{b.stats.score}</b> {catalog.teams.find(t=>t.id===b.id)?.name??b.name}</button>})}</div>}</>;
}

export function MatchWindows({m,side}:{m:GameMatch;side:number}){
 const [period,setPeriod]=useState(0);
 const rows=m.intelligence?.samples[side];if(!rows?.length||m.minute<1)return null;
 const periods=rows.filter(r=>r.minute<m.minute-.01),from=periods[period]??periods[0],t=m.teams[side];
 if(!from)return null;
 const diff=(k:string)=>(t.tacticalLog?.[k]??0)-(from.log[k]??0);
 return <section className="window-review"><label>Match trends · {t.name}<select aria-label="Compare match periods" value={period} onChange={e=>setPeriod(Number(e.target.value))}>{periods.map((r,i)=><option key={i} value={i}>Since {Math.floor(r.minute)}′</option>)}</select></label>
 <div>{[['Points',t.stats.score-from.score],['Breaks',t.stats.linebreaks-from.linebreaks],['Errors',t.stats.errors-from.errors],['Penalties',t.stats.penalties-from.penalties],['Kicks',kickCount(t.tacticalLog??{})-kickCount(from.log)],['Regains',diff('kick_regains')],['Launches',diff('system_launches')],['Launch losses',diff('system_lost')]].map(([label,value])=><span key={label}><b>{value}</b>{label}</span>)}</div></section>
}
