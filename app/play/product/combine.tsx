import {Headshot} from './headshot';
import {useState} from 'react';
import type {Season} from '@/lib/sim/types';
import {worldPlayers,ledger,catalog,registration} from '@/lib/world/catalog';
import {board,prospects,visit,scoutCircuit} from '@/lib/world/combine';
import {standing,offer,progress,pivots,roots,conversion,routes,targets,minutes,type Route} from '@/lib/world/generations';
import {makeOffers} from '@/lib/world/engine';
import {positionLabel} from '@/lib/product/display';
import {StarRating} from '../stars';
import {payroll} from '@/lib/management/state';
import {reserved} from '@/lib/market/engine';

import {Files} from "./living141";
export function Combine({s,mutate,open,go}:{s:Season;mutate:(f:(n:Season)=>void)=>void;open:(id:string)=>void;go:(tab:string)=>void}){
 const [index,setIndex]=useState(0),[choices,setChoices]=useState<string[]>([]),[year,setYear]=useState(s.year);
 const [pledges,setPledges]=useState<Record<string,Route>>({});
 const path=(id:string)=>pledges[id]??'Open competition';
 const w=s.world!,current=board(s),prior=w.classes?.find(x=>x.year===year),visits=current?.visits.length??0;
 const finance=s.management!.finances[s.teamId],space=finance.payrollCap-payroll(s,s.teamId)-reserved(s,s.teamId).salary;
 const rows=prior?.picks.length?[]:prospects(s),row=rows[index],p=row?.player;
 const roster=new Map(worldPlayers(s).map(p=>[p.id,p]));
 const club=(id?:string)=>catalog.teams.find(t=>t.id===id)?.name??'Unattached';
 const candidates=Array.from({length:8},(_,i)=>'trial-'+s.teamId+'-'+year+'-'+i);
 const archive=candidates.flatMap(id=>{
  const player=roster.get(id);if(!player)return [];
  let senior=0,youth=0,tries=0;
  for(let y=year;y<=s.year;y++){const r=ledger(s,w.primary,id,y);senior+=r?.minutes??0;tries+=r?.tries??0;youth+=ledger(s,w.primary==='SR'?'SR-U21':'NPC-U21',id,y)?.minutes??0}
  return [{player,senior,youth,tries}];
 }).sort((a,b)=>b.senior-a.senior||b.youth-a.youth);
 const track=standing(s);
 const due=(w.classes??[]).flatMap(b=>b.picks).filter(id=>registration(s,id,w.primary)?.teamId===s.teamId&&(w.primary==='NPC'?w.provincialContracts?.[id]?.endYear??s.management!.players[id].contractEnd:s.management!.players[id].contractEnd)<=s.year);
 const reserves=rows.filter(r=>!choices.includes(r.player.id)).sort((a,b)=>b.rank-a.rank).slice(0,2);
 return <section className="panel d-combine"><Files s={s} open={open}/>
 <header className="section-heading"><div><span className="eyebrow">ACADEMY   /   PLAYER INTAKE</span><h2>Scholarship class of {year}</h2></div>
 <select aria-label="Intake year" value={year} onChange={e=>setYear(+e.target.value)}>{[s.year,...(w.classes??[]).filter(b=>b.year!==s.year&&b.picks.length).map(b=>b.year).reverse()].map(x=><option key={x}>{x}</option>)}</select></header>
 {due.length>0&&<button className="text-link" onClick={()=>go('Contracts')}>Expiring this year · {due.map(id=>roster.get(id)?.name).join(', ')} → Contracts</button>}
 {prior?.picks.length?<><div className="g-paths">{prior.picks.map(id=>{
 const q=roster.get(id)!,j=prior.journeys?.[id];if(!j)return null;
 const count=progress(s,id,year,j.route),goal=targets[j.route],now=minutes(s,id,s.year),town=roots(s,q,s.teamId);
 return <article key={id}><div className="g-heading"><Headshot seed={s.seed} id={id}/><div><small>{town.town} · {town.source} · {town.priority}</small><button onClick={()=>open(id)}>{q.name}</button></div><b>{prior.shortlist?.includes(id)?'Accepted':'Reserve signed'}</b></div>
 {goal?<><div className="g-summary"><strong>{j.route}</strong><span>{j.verdict??'Due '+(year+1)} · {Math.floor(count)} / {goal} min</span></div><progress value={Math.min(goal,count)} max={goal}/></>:<small>Open competition · no guaranteed minutes</small>}
 {j.reviews.at(-1)&&<p>{j.reviews.at(-1)!.year} · {j.reviews.at(-1)!.reason}</p>}
 {pivots[q.position]&&!j.converted&&s.year<=year+2&&registration(s,id,w.primary)?.teamId===s.teamId&&!w.players[id].retired&&<><button className="text-link" disabled={!!s.activeMatch} onClick={()=>mutate(n=>conversion(n,id))}>{j.pivot?'Cancel conversion · '+Math.floor(now.senior+now.youth-(j.before??0))+' / 240 min':'Retrain as '+positionLabel(pivots[q.position])}</button><small>240 new minutes before rollover · slower growth during retraining</small></>}
 </article>})}</div>
 {prior.shortlist?.filter(id=>!prior.picks.includes(id)).map(id=><p key={id} className="d-warn">{roster.get(id)?.name} chose {club(prior.clubs[id])}. Your next reserve took the place.</p>)}
 <p>Follow both your signings and the six you passed on. Minutes and tries cover {w.primary} and its development competition since intake.</p>
 <div className="world-table-wrap"><table className="world-table"><thead><tr>{['Player','Position','Signed by','Current club','U21 min','Senior min','Tries','Latest review'].map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>
 {archive.map(({player:q,senior,youth,tries})=><tr key={q.id}><td><button className="academy-link" onClick={()=>open(q.id)}><Headshot seed={s.seed} id={q.id}/>{q.name}</button>{prior.picks.includes(q.id)&&<small className="d-positive">{prior.focus===q.id?'Lead scholarship':'Your pick'}</small>}</td><td>{positionLabel(q.position)}</td><td>{club(prior.clubs[q.id])}</td><td>{club(registration(s,q.id,w.primary)?.teamId)}</td><td>{Math.round(youth)}</td><td>{Math.round(senior)}</td><td>{tries}</td><td><details><summary>{prior.journeys?.[q.id]?.reviews.at(-1)?.reason??'Awaiting review'}</summary>{prior.journeys?.[q.id]?.reviews.map(r=><small key={r.year}>{r.year} · {Math.floor(r.senior)} senior / {Math.floor(r.youth)} U21 · {r.reason}</small>)}</details></td></tr>)}
 </tbody></table></div><button className="primary" onClick={()=>go('Youth')}>Plan development minutes →</button></>:<>
 <div className="circuit141"><div><b>{current?.circuit??'Assign your regional scout'}</b><small>{current?.circuit?'Scouting complete · reports updated. Private trials can refine them further.':'One circuit per year. Improve the estimates for everyone on that circuit before using private trials.'}</small></div>
 {!current?.circuit&&Array.from(new Set(rows.map(x=>x.origin.source))).map(source=><button key={source} disabled={!!s.activeMatch} title={rows.filter(x=>x.origin.source===source).map(x=>x.player.name).join(', ')} onClick={()=>mutate(n=>scoutCircuit(n,source))}>{source} · {rows.filter(x=>x.origin.source===source).length}</button>)}</div>
 <div className="d-class-head"><strong>8 prospects</strong><strong>{3-visits} private {visits===2?'trial':'trials'} left</strong><strong>{choices.length} / 2 selected</strong><small title="Last four intakes. Delivered commitments help win contested offers; missed ones hurt.">Trust · {track.delivered} kept / {track.missed} missed · {track.trust>0?'Helpful':track.trust<0?'Under scrutiny':'Neutral'}</small></div>
 <div className="d-class"><div>{rows.map((x,i)=><button key={x.player.id} className="d-candidate" aria-pressed={i===index} onClick={()=>setIndex(i)}><Headshot seed={s.seed} id={x.player.id}/><span>{choices.includes(x.player.id)?'✓ ':''}{x.player.name}<small>{positionLabel(x.player.position)} · {x.player.age} · {x.player.nation}</small></span><div><StarRating value={x.estimate}/><small>{choices.includes(x.player.id)?path(x.player.id):x.tested?'Assessed':'Early projection'}</small></div></button>)}</div>
 <article><Headshot seed={s.seed} id={p.id}/><span className="eyebrow">{positionLabel(p.position)}  /  {row.temperament}</span><h2>{p.name}</h2>
 <div className="g-origin"><b>{row.origin.town}</b> · {row.origin.source}{row.scouted?' · Scout attended':''}<small>Values {row.origin.priority.toLowerCase()} · {row.confidence}% scouting confidence</small><progress value={row.confidence} max={100}/><small>{offer(s,p,row.cover,row.rival,true,path(p.id),row.tested).competing?'Also considering '+club(row.rival):'No competing offer'}</small></div>
 <p className="d-fit">{row.style} · {row.cover} senior players in this unit, {row.ending} out of contract by next year.</p>
 <p>{row.ready?'Could compete for senior minutes.':'Needs development minutes.'} Strongest signal: {row.strong.replaceAll('_',' ')}. {row.tested?'Work on '+row.weak.replaceAll('_',' ')+'.':'Use a private trial to investigate.'}</p>
 {row.tested?<><small>Successful repetitions · ten attempts per drill</small>{row.trials.map(t=><div className="d-reps" key={t.skill}><span>{positionLabel(t.skill)}</span><progress value={t.success} max={10}/><b>{t.success}/10</b></div>)}</>:<button className="secondary" disabled={!!s.activeMatch||visits>=3} onClick={()=>mutate(n=>visit(n,p.id))}>Run private trial</button>}
 <p>Stars estimate future level. Trials reduce uncertainty; a single good session can mislead.</p>
 <button className="secondary" disabled={!!s.activeMatch||choices.length>=2&&!choices.includes(p.id)} onClick={()=>setChoices(choices.includes(p.id)?choices.filter(x=>x!==p.id):[...choices,p.id])}>{choices.includes(p.id)?'Remove from pair':'Select '+p.name}</button>
 </article>
 <aside><h3>Your scholarships</h3>
 <button className="text-link" disabled={!!s.activeMatch} onClick={()=>setChoices(rows.slice().sort((a,b)=>b.rank-a.rank).slice(0,2).map(x=>x.player.id))}>Suggest pair by need & upside</button>{[0,1].map(i=><div key={i} className="d-pick"><small>{i?'Second scholarship':'Lead scholarship'}</small><strong>{rows.find(x=>x.player.id===choices[i])?.player.name??'Open place'}</strong>{choices[i]&&rows.filter(x=>x.player.id===choices[i]).map(x=>{
 const id=x.player.id,bid=offer(s,x.player,x.cover,x.rival,!i,path(id),x.tested);
 return <div key={id}><select aria-label={'Offer for '+x.player.name} value={path(id)} onChange={e=>setPledges({...pledges,[id]:e.target.value as Route})}>{routes.map(r=><option key={r} value={r}>{r}</option>)}</select><small className={bid.interest==='Rival leads'?'d-warn':'d-positive'}>{bid.interest}{bid.competing?' · '+club(x.rival):''}</small></div>
 })}</div>)}
 {choices.length===2&&<button className="text-link" onClick={()=>setChoices([...choices].reverse())}>Swap lead ↔</button>}
 <small>Lead gets extra coaching with game time. By {s.year+1}: 320 combined minutes for development, 160 senior for rotation. Missed promises can reduce trust and attract rival interest.</small>
 {choices.length===2&&<p>In case of rejection, reserves sign on open terms in order: {reserves.map(r=>r.player.name).join(', ')}.</p>}
 <p>Two contracts through {s.year+2} · $36,000 per year. The other six can sign elsewhere.</p>
 {space<36000&&<p className="d-warn">Insufficient payroll room.</p>}
 <button className="primary" disabled={choices.length!==2||!!s.activeMatch||space<36000} onClick={()=>mutate(n=>makeOffers(n,choices,choices.map(path)))}>Submit offers</button></aside>
 </div></>}
 </section>
}
