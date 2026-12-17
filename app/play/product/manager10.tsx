import {useState} from 'react';
import type {Season} from '../../../lib/sim/types';
import {apply,accept,appointNational,brief,contract,enrol,jobs,mustChoose,nationalEligible,prioritise,speak,specialities,statements,terms,type Term} from '../../../lib/world/manager';
import {watch} from '../../../lib/world/international';
import {nameOf} from '../../../lib/world/living';
import {ManagerCareer} from '../setup/career-setup';
import './manager10.css';

type Props={s:Season;go:(tab:string)=>void;mutate:(fn:(n:Season)=>void)=>void};
const pay=(v:number)=>'$'+(v/1000)+'k';
export function CoachNotice({s,tab,go}:Omit<Props,'mutate'>&{tab:string}){
 const w=s.world!,m=w.manager;
 const msg=mustChoose(s)?'Contract decision required before next season':tab!=='Home'?null:m?.next?'Next season · '+nameOf(m.next.club):w.phase==='offseason'&&m?'Review coaching vacancies':m?.warning??(!m&&!s.champion&&w.phase!=='offseason'?'Start a coaching career · Review contract':null);
 return msg?<button className="coach-notice" onClick={()=>go('Manager')}>{msg} →</button>:null;
}
export function Manager10({s,go,mutate}:Props){
 const [tab,set]=useState('Board'),[term,choose]=useState<Term>('Standard'),[query,search]=useState('');
 const [skill,train]=useState<typeof specialities[number]>('Player development');
 const w=s.world!,m=w.manager,c=s.careerIdentity!,off=w.phase==='offseason',locked=!!s.activeMatch;
 const b=m?brief(s):null,q=m?.press.find(x=>x.year===s.year),h=m?.history.find(x=>x.year===s.year);
 const offer=contract(s,s.teamId,term,s.year),post=m?.national,closed=w.squads.some(x=>x.year===s.year&&x.nation==='New Zealand');
 const selector=<><select aria-label="Contract terms" value={term} onChange={e=>choose(e.target.value as Term)}>{terms.map(t=><option key={t}>{t}</option>)}</select> {term==='Security'?'3 years · target eased by one place':term==='Standard'?'2 years · club target':'1 year · aim two places higher'}</>;
 const staff=<ManagerCareer s={s} mutate={mutate} navigate={go}/>;
 return <div className="coach10">
 <header><div><small>{nameOf(s.teamId)} / {s.year}</small><h2>{c.setup.manager.firstName} {c.setup.manager.lastName}</h2>{m?.skill??'Head coach'}</div>
 {Object.entries({'Reputation':c.reputation,'Authority':m?.authority,'Annual salary':m&&pay(m.deal.salary),'Through':m?.deal.end}).map(([k,v])=>v!=null&&<div key={k}><small>{k}</small><strong>{v}</strong></div>)}</header>
 {!m?<><article><h3>Sign your first coaching contract</h3><p>Enable board reviews, dismissal and job offers for this career. Leave unsigned to keep managing without job risk.</p>
 <select aria-label="Speciality" value={skill} onChange={e=>train(e.target.value as typeof skill)}>{specialities.map(x=><option key={x}>{x}</option>)}</select> {selector}
 <p>Earn extra reputation for {skill==='Player development'?'meeting the U23 minutes target':skill==='Recruitment'?'giving a new signing 240 minutes':'maintaining 72% squad morale'}. Salary is a career record, separate from player wages.</p>
 <button className="sign" disabled={locked||off||!!s.champion} onClick={()=>mutate(n=>enrol(n,skill,term))}>{off||s.champion?'Available next season':'Sign · '+pay(offer.salary)+' per year through '+offer.end}</button></article>{staff}</>:b&&<>
 <nav>{['Board','Jobs','Media','Selection','History','Staff'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>set(t)}>{t}</button>)}</nav>
 {tab==='Board'&&<div className="coach-grid"><article><small>Board confidence</small><h2>{h?.confidence??b.confidence}% · {b.games?b.wins+' wins in '+b.games:'Preseason'}</h2>
 {b.scores.map((x,i)=><div className="cmetric" key={x.name}><div>{x.name}<span>{i===0?'Club target: top '+b.targetRank+' · '+(b.played?'rank '+b.rank:'predicted '+b.predicted):x.note}</span></div><div className="cbar"><i style={{width:x.score+'%',background:x.score>=65?'#70dfbc':x.score>=45?'#edbc71':'#f37e83'}}/></div><b>{Math.round(x.score)}</b></div>)}
 </article><article><small>{m.deal.terms} contract</small><h2>Finish in the top {b.goal}</h2>
 <p>{h?.note??m.warning??'The board reviews results, squad health and finances alongside your contract target and authority.'}</p>
 {h&&<p>Reputation {h.change>0?'+':''}{h.change} · {h.minutes} U23 minutes</p>}
 <h3>{m.next?'Moving forward · '+nameOf(m.next.club):mustChoose(s)?'Decision required':off?'Coaching market open':'Public commitment'}</h3>
 <p>{m.next?pay(m.next.salary)+' annually through '+m.next.end:off?m.dismissed?'You will leave at rollover. NPC clubs will consider you regardless of reputation.':'Review offers before advancing to next season.':q?.message??'Give the squad a public vote of confidence or set a measurable goal.'}</p>
 <button className="sign" onClick={()=>set(off?'Jobs':'Media')}>{off?'Contract desk':'Press room'} →</button></article></div>}
 {tab==='Jobs'&&<article><small>Coaching market / {s.year+1}</small><h2>{m.next?'Signed · '+nameOf(m.next.club):off?'Open positions':'Window opens after the NPC final'}</h2>
 {m.next?<p>{m.next.terms} · {pay(m.next.salary)} annually through {m.next.end}. Advance to next season to start.</p>:off&&<>
 {selector}<p>One application per club. A matching speciality adds five interview points. Accepting an offer is binding.</p>
 {!m.dismissed&&m.deal.end<=s.year&&<button className="sign" onClick={()=>mutate(n=>accept(n,n.teamId,term))}>Renew at {nameOf(s.teamId)} · {pay(contract(s,s.teamId,term).salary)}</button>}
 {jobs(s).map(j=>{
 const id=j.team.id,a=m.applications.find(x=>x.year===s.year&&x.club===id),t=a?.terms??term,d=contract(s,id,t),need=j.required?j.required+(t==='Security'?2:t==='Performance'?4:0):0;
 return <div className="cjob" key={id}><div><b>{j.team.name}</b><span>{j.team.competition} · {j.post.style}</span></div><div>{c.reputation+j.fit} / {need}<span>Interview / required</span></div><div>{pay(d.salary)} · {d.end}<span>{t} · final season</span></div>
 <button disabled={locked||a?.result==='Declined'} onClick={()=>mutate(n=>a?accept(n,id,t):apply(n,id,t))}>{a?.result==='Offered'?'Accept offer':a?.result??'Apply'}</button></div>})}</>}</article>}
 {tab==='Media'&&<article><small>Press room / one commitment per season</small><h2>{q?.message??'Set expectations'}</h2>
 <p>Kept promises add six authority points. Broken promises cost eight. Both affect your reputation.</p>
 {statements.filter(t=>!q||q.message===t).map(t=><div key={t} className="cmetric"><div>{t}<span>{t==='Back the captain'?'Keep your captain and reach 65% morale':t==='Make room for youth'?'Reach '+(q?.baseline??Math.round(b.minutes)+320)+' U23 minutes':'Finish in the top '+(q?.baseline??Math.min(b.goal,w.primary==='SR'?6:8))}</span></div>
 <button disabled={!!q||locked||off||!!h} onClick={()=>mutate(n=>speak(n,t))}>{q?.outcome??(q?'Pending':'Commit')}</button></div>)}
 <h3>Assistant responsibilities</h3>
 {(['delegatePress','delegateCaptain'] as const).map(k=><label key={k}><input type="checkbox" checked={m[k]} onChange={()=>mutate(n=>{n.world!.manager![k]=!m[k]})}/> {k==='delegatePress'?'Make the public commitment after a round':'Replace a departed captain or cover an injury of five weeks or longer'}</label>)}</article>}
 {tab==='Selection'&&<article><small>International / concurrent appointment</small><h2>New Zealand selection</h2>
 {!post||post.end<s.year?<><p>Finish top four or win Super Rugby and reach 70 reputation. Serve two seasons alongside your club role.</p><button disabled={locked||closed||!nationalEligible(s)} onClick={()=>mutate(appointNational)}>{closed?'Squad announced · return next year':'Accept selection role'}</button></>:<>
 <p>Through {post.end} · {post.priorities.length}/3 priorities. {closed?'Squad announced.':'The selectors prioritise available nominees, subject to position limits.'}</p>
 <input placeholder="Search by name or position" value={query} onChange={e=>search(e.target.value)}/>
 {watch(s).filter(x=>post.priorities.includes(x.p.id)||(x.p.name+' '+x.p.position.replaceAll('_',' ')).toLowerCase().includes(query.toLowerCase())).sort((a,b)=>+post.priorities.includes(b.p.id)- +post.priorities.includes(a.p.id)).slice(0,16).map(x=>{
 const chosen=post.priorities.includes(x.p.id);
 return <div className="cmetric" key={x.p.id}><div>{x.p.name}<span style={{textTransform:'capitalize'}}>{x.p.position.replaceAll('_',' ')} · {x.minutes} min · {x.label}</span></div><button disabled={locked||closed||!chosen&&(x.injured||post.priorities.length>=3)} onClick={()=>mutate(n=>prioritise(n,x.p.id))}>{chosen?'Remove':'Prioritise'}</button></div>})}</>}</article>}
 {tab==='History'&&<article><small>Career record</small><h2>{m.history.filter(x=>x.title).length} titles · {m.history.reduce((a,x)=>a+x.wins,0)} wins</h2>
 {!m.history.length&&<p>Your first review arrives after your competition final.</p>}
 {m.history.slice().reverse().map(x=><div key={x.year} className="cjob"><div>{x.year} · {nameOf(x.club)}<span>{x.note}</span></div><div>#{x.rank} / top {x.target}<span>{x.wins} wins in {x.played}</span></div><div>{x.minutes} min<span>U23 minutes</span></div><div>{x.rep} ({x.change>0?'+':''}{x.change})<span>Reputation</span></div></div>)}</article>}
 {tab==='Staff'&&staff}</>}</div>
}
