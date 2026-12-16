import {Headshot} from './headshot';
import {useState} from 'react';
import type {Season} from '@/lib/sim/types';
import {worldPlayers,ledger,catalog,registration} from '@/lib/world/catalog';
import {board,prospects,visit} from '@/lib/world/combine';
import {signScholarships} from '@/lib/world/engine';
import {positionLabel} from '@/lib/product/display';
import {StarRating} from '../stars';
import {payroll} from '@/lib/management/state';
import {reserved} from '@/lib/market/engine';

export function Combine({s,mutate,open,go}:{s:Season;mutate:(f:(n:Season)=>void)=>void;open:(id:string)=>void;go:(tab:string)=>void}){
 const [index,setIndex]=useState(0),[choices,setChoices]=useState<string[]>([]),[year,setYear]=useState(s.year);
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
 return <section className="panel d-combine">
 <header className="section-heading"><div><span className="eyebrow">ACADEMY   /   PLAYER INTAKE</span><h2>Scholarship class of {year}</h2></div>
 <select aria-label="Intake year" value={year} onChange={e=>setYear(+e.target.value)}>{[s.year,...(w.classes??[]).filter(b=>b.year!==s.year&&b.picks.length).map(b=>b.year).reverse()].map(x=><option key={x}>{x}</option>)}</select></header>
 {prior?.picks.length?<><p>Follow both your signings and the six you passed on. Minutes and tries cover {w.primary} and its development competition since intake.</p>
 <div className="world-table-wrap"><table className="world-table"><thead><tr>{['Player','Position','Signed by','Current club','U21 min','Senior min','Senior tries'].map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>
 {archive.map(({player:q,senior,youth,tries})=><tr key={q.id}><td><button className="academy-link" onClick={()=>open(q.id)}><Headshot seed={s.seed} id={q.id}/>{q.name}</button>{prior.picks.includes(q.id)&&<small className="d-positive">{prior.focus===q.id?'Lead scholarship':'Your pick'}</small>}</td><td>{positionLabel(q.position)}</td><td>{club(prior.clubs[q.id])}</td><td>{club(registration(s,q.id,w.primary)?.teamId)}</td><td>{Math.round(youth)}</td><td>{Math.round(senior)}</td><td>{tries}</td></tr>)}
 </tbody></table></div><button className="primary" onClick={()=>go('Youth')}>Plan development minutes →</button></>:<>
 <div className="d-class-head"><strong>8 prospects</strong><strong>{3-visits} private {visits===2?'trial':'trials'} left</strong><strong>{choices.length} / 2 selected</strong><small>Closes at season rollover</small></div>
 <div className="d-class"><div>{rows.map((x,i)=><button key={x.player.id} className="d-candidate" aria-pressed={i===index} onClick={()=>setIndex(i)}><Headshot seed={s.seed} id={x.player.id}/><span>{choices.includes(x.player.id)?'✓ ':''}{x.player.name}<small>{positionLabel(x.player.position)} · {x.player.age} · {x.player.nation}</small></span><div><StarRating value={x.estimate}/><small>{x.tested?'Assessed':'Early projection'}</small></div></button>)}</div>
 <article><Headshot seed={s.seed} id={p.id}/><span className="eyebrow">{positionLabel(p.position)}  /  {row.temperament}</span><h2>{p.name}</h2>
 <p className="d-fit">{row.style} · {row.cover} senior players in this unit, {row.ending} out of contract by next year.</p>
 <p>{row.ready?'Could compete for senior minutes.':'Needs development minutes.'} Strongest signal: {row.strong.replaceAll('_',' ')}. {row.tested?'Work on '+row.weak.replaceAll('_',' ')+'.':'Use a private trial to investigate.'}</p>
 {row.tested?<><small>Successful repetitions · ten attempts per drill</small>{row.trials.map(t=><div className="d-reps" key={t.skill}><span>{positionLabel(t.skill)}</span><progress value={t.success} max={10}/><b>{t.success}/10</b></div>)}</>:<button className="secondary" disabled={!!s.activeMatch||visits>=3} onClick={()=>mutate(n=>visit(n,p.id))}>Run private trial</button>}
 <p>Stars estimate future level. Trials reduce uncertainty; a single good session can mislead.</p>
 <button className="secondary" disabled={!!s.activeMatch||choices.length>=2&&!choices.includes(p.id)} onClick={()=>setChoices(choices.includes(p.id)?choices.filter(x=>x!==p.id):[...choices,p.id])}>{choices.includes(p.id)?'Remove from pair':'Select '+p.name}</button>
 </article>
 <aside><h3>Your scholarships</h3>
 <button className="text-link" disabled={!!s.activeMatch} onClick={()=>setChoices(rows.slice().sort((a,b)=>b.rank-a.rank).slice(0,2).map(x=>x.player.id))}>Suggest pair by need & upside</button>{[0,1].map(i=><div key={i} className="d-pick"><small>{i?'Second scholarship':'Lead scholarship'}</small><strong>{rows.find(x=>x.player.id===choices[i])?.player.name??'Open place'}</strong></div>)}
 {choices.length===2&&<button className="text-link" onClick={()=>setChoices([...choices].reverse())}>Swap lead ↔</button>}
 <p>The lead receives extra coaching this season and next. Its impact depends on youth staff quality and match minutes.</p>
 <p>Two contracts through {s.year+2} · $36,000 per year. The other six can sign elsewhere.</p>
 {space<36000&&<p className="d-warn">Insufficient payroll room.</p>}
 <button className="primary" disabled={choices.length!==2||!!s.activeMatch||space<36000} onClick={()=>mutate(n=>signScholarships(n,choices,choices[0]))}>Sign both players</button></aside>
 </div></>}
 </section>
}
