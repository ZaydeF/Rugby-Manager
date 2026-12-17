import {useState} from 'react';
import type {Season,GameMatch} from '@/lib/sim/types';
import {race} from '@/lib/world/race11';
import {catalog,ledger,registration,worldPlayers} from '@/lib/world/catalog';
import {playerReadiness} from '@/lib/world/readiness';
import {positionLabel} from '@/lib/product/display';
import {kitStyle} from '../team-kit';

export function Stadium(){
 return <svg className="stadium11" viewBox="0 0 960 260" preserveAspectRatio="none" aria-hidden="true">
 <defs><pattern id="crowd11" width="31" height="9" patternUnits="userSpaceOnUse"><path stroke="#c9dfff" opacity=".32" strokeDasharray="1 4 3 6 2 1 1 8" d="M0 2H31M-8 7H31"/></pattern>
 <radialGradient id="flood11"><stop stopColor="#fff"/><stop offset=".12" stopColor="#c6e1ff" stopOpacity=".6"/><stop offset="1" stopColor="#569dff" stopOpacity="0"/></radialGradient></defs>
 <path fill="#0b192c" d="M0 51Q480 200 960 51V260H0Z"/>
 <path fill="url(#crowd11)" d="M0 64Q480 213 960 64V260H0Z"/>
 <path stroke="#add3fc" opacity=".32" strokeWidth="3" fill="none" d="M0 60Q480 209 960 60M0 131Q480 234 960 131"/>
 {[0,1].map(n=><g key={n} transform={n?'translate(960 0) scale(-1 1)':''}><ellipse cx="94" cy="80" rx="198" ry="120" fill="url(#flood11)"/><path stroke="#ecf8ff" strokeDasharray="4 3" strokeWidth="5" d="M26 55L150 94M26 63L150 102"/><path fill="#c3eaff" opacity=".06" d="M25 64L153 102 480 260H137Z"/></g>)}
 <path fill="#124440" d="M0 201Q480 188 960 201V260H0Z"/><path stroke="#ceefff" opacity=".38" d="M0 218H960M480 195V260M438 195V130M522 195V130M438 174H522" strokeWidth="3"/></svg>
}
export function Form11({form}:{form:string[]}){
 return <span className="form11" aria-label="Recent form, oldest first">{form.length?form.slice(-5).map((x,i)=><i data-result={x} key={i}>{x}</i>):'—'}</span>
}
export function League11({s,open}:{s:Season;open:(id:string)=>void}){
 const [id,pick]=useState(s.teamId);
 const a=race(s,id),leader=a.rows[0],next=a.games[0],gap=leader.points-a.row.points;
 const club=(id:string)=>catalog.teams.find(t=>t.id===id)?.name;
 const title=a.finished?'Regular season complete':!a.started?'Opening round':gap?gap+' pts off first':'Level on points with first';
 return <div className="table11"><section className="sheet11"><h3>{s.world!.primary==='SR'?'Super Rugby Pacific':'NPC'} · {s.year}<small>Top {a.cut} advance</small></h3>
 <table><thead><tr>{['#','Club','P','W','D','L','PF','PA','+/−','BP','Form','Pts'].map(x=><th key={x}>{x}</th>)}</tr></thead>
 <tbody>{a.rows.map((r,i)=><tr key={r.id} style={kitStyle(r.id)} onClick={()=>pick(r.id)} className={(i===a.cut?'cut11 ':'')+(r.id===id?'mine11':'')}><td>{i+1}</td><td><button aria-pressed={id===r.id}>{r.name}{r.id===s.teamId?' •':''}</button></td>
 {[r.played,r.wins,r.draws,r.losses,r.for,r.against,r.for-r.against,r.bonus].map((x,j)=><td key={j}>{x}</td>)}<td><Form11 form={r.form}/></td><td><b>{r.points}</b></td></tr>)}</tbody></table></section>
 <aside className="sheet11"><small>Club focus · #{a.index+1}</small><h2>{a.row.name}</h2><b>{a.status}</b><p>{a.started&&!a.finished&&a.index===0?'League leaders':title}</p>
 <button onClick={()=>open(id)}>Open club →</button>
 {(!a.finished||a.inside)&&<h3>{a.finished?'Finals results':a.games.length+' league games left'}</h3>}
 {a.finished?s.fixtures.filter(f=>f.round>(a.cut===6?16:10)&&[f.home,f.away].includes(id)).map(f=><p key={f.id}>{f.stage} · {club(f.home===id?f.away:f.home)}<br/>{f.result?f.result.teams.map(t=>t.stats.score).join(' – ')+' (home first)':f.date.slice(0,10)}</p>):next?<p>Next · {club(next.home===id?next.away:next.home)} ({next.home===id?'H':'A'})<br/>{next.date.slice(0,10)}</p>:<p>Awaiting other results.</p>}
 <h3>Recent results</h3>{s.world!.pulse?.matches.filter(m=>m.competition===s.world!.primary&&[m.home,m.away].includes(id)).slice(-4).reverse().map(m=><p key={m.id}>{club(m.home===id?m.away:m.home)} · {m.home===id?m.score.join('–'):m.score.slice().reverse().join('–')}<br/>{m.date}</p>)}{!a.row.played&&<p>No league games played this season.</p>}
 </aside></div>
}

export function Compare11({s,id,open}:{s:Season;id:string;open:(id:string)=>void}){
 const comp=s.world!.primary,all=worldPlayers(s),p=all.find(x=>x.id===id)!;
 const [other,set]=useState(''),[rate,toggle]=useState(true),[local,limit]=useState(true);
 const pool=all.filter(x=>x.id!==id&&x.position===p.position&&!s.world!.players[x.id].retired&&(!local||registration(s,x.id,comp)?.teamId===s.teamId)).sort((a,b)=>a.name.localeCompare(b.name));
 const q=pool.find(x=>x.id===other)??pool[0];
 const rows=[p,q].filter(Boolean).map(x=>{
 const r=ledger(s,comp,x.id),ready=playerReadiness(s,x.id);
 const stat=(key:'tries'|'tackles'|'metres'|'turnovers')=>!r?.minutes?null:rate?+(80*r[key]/r.minutes).toFixed(1):r[key];
 return {x,r,values:[Math.round(r?.minutes??0),r?.apps?+(r.ratings/r.apps).toFixed(2):null,stat('metres'),stat('tackles'),stat('turnovers'),stat('tries'),ready.condition,ready.sharpness]};
 });
 return <section className="compare11 sheet11"><h3>{positionLabel(p.position)} · {s.year} {comp}
 <button onClick={()=>{limit(!local);set('')}}>{local?'Search all clubs':'My squad'}</button><button onClick={()=>toggle(!rate)}>{rate?'Show totals':'Show per 80'}</button></h3>
 {!q?<p>No other active player at this position in this group.</p>:<>
 <div><b>{p.name}</b><small>{rate?'Rates per 80':'Season totals'}</small><select aria-label="Compare player" value={q.id} onChange={e=>set(e.target.value)}>{pool.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
 {['Minutes','Avg rating','Metres','Tackles','Turnovers','Tries','Condition %','Sharpness %'].map((label,i)=>{
 const [a,b]=rows.map(x=>x.values[i]);
 return <div key={label}><b data-best={a!=null&&b!=null&&a>b}>{a??'—'}</b><small>{label}</small><b data-best={a!=null&&b!=null&&b>a}>{b??'—'}</b></div>})}
 <p>{rows.filter(x=>(x.r?.minutes??0)<160).map(x=>x.x.name+': under 160 minutes. ').join('')}Rates use minutes played. A dash means no recorded sample.</p>
 <button onClick={()=>open(q.id)}>View {q.name} →</button></>}</section>
}

export function Touchline11({m,side,bench}:{m:GameMatch;side:number;bench:()=>void}){
 const team=m.teams[side],opp=m.teams[1-side],diff=team.stats.score-opp.stats.score;
 const base=m.events.filter(e=>e.minute<=m.minute-10).at(-1)?.score??[0,0];
 const flags=team.lineup.map(id=>team.players[id]).filter(p=>p&&!p.sentOff&&!p.left&&(p.injured||p.condition.fatigue>=35||(team.minuteLimits?.[p.id]??81)<=p.stats.minutes));
 const stat=(n:number)=>n>0?'+'+n:String(n);
 return <div className="touch11"><b>{m.finished?'Full time':m.minute===40?'Interval':m.minute>40?'Second half':'First half'} · {diff===0?'Level':diff>0?'Ahead '+diff:'Behind '+(-diff)}</b>
 {m.minute>=1&&<span>Last {Math.min(10,Math.floor(m.minute))}′ · {team.stats.score-base[side]}–{opp.stats.score-base[1-side]}</span>}<span>Breaks {stat(team.stats.linebreaks-opp.stats.linebreaks)}</span>
 <span>Penalties {team.stats.penalties}–{opp.stats.penalties}</span>
 {!m.finished&&<button data-risk={!!flags.length} title={flags.map(p=>p.name).join(', ')} onClick={bench}>{flags.length?flags.length+' to review':'Bench'} · {team.bench.length} unused →</button>}</div>
}
export function Scout11({s,id}:{s:Season;id:string}){
 const a=race(s,id),r=a.row;
 return <section className="scout11"><small>League form · {r.played} played</small>
 <div>{[['League',r.played?'#'+(a.index+1):'—'],['Pts / game',r.played?(r.for/r.played).toFixed(1):'—'],['Against / game',r.played?(r.against/r.played).toFixed(1):'—'],['Tries / game',r.played?(r.triesFor/r.played).toFixed(1):'—']].map(([k,v])=><div key={k}>{k}<b>{v}</b></div>)}</div>
 <Form11 form={r.form}/></section>
}

export function Milestones11({s,id}:{s:Season;id:string}){
 const w=s.world!,pulse=w.pulse;
 const records=(pulse?.matches??[]).flatMap(m=>{
 const x=m.players.find(x=>x.id===id&&x.stats.minutes>0);
 if(!x)return [];
 const side=x.team===m.home?0:1;
 const opponent=catalog.teams.find(c=>c.id===(side?m.home:m.away))?.name;
 return [{date:m.date,stats:x.stats,captain:m.captains[side]===id,detail:m.competition+' · '+opponent+' · '+m.score[side]+'–'+m.score[1-side]}];
 }).sort((a,b)=>a.date.localeCompare(b.date));
 const best=records.filter(r=>r.stats.minutes>=30).sort((a,b)=>b.stats.rating-a.stats.rating)[0];
 const moments=[
 ...records.slice(0,1).map(r=>({date:r.date,title:'First appearance in match archive',text:r.detail})),
 ...records.filter(r=>r.stats.tries>0).slice(0,1).map(r=>({date:r.date,title:'First try in match archive',text:r.detail})),
 ...records.filter(r=>r.captain).slice(0,1).map(r=>({date:r.date,title:'Led the side',text:r.detail})),
 ...(best?[{date:best.date,title:'Best rating · '+best.stats.rating.toFixed(1),text:best.detail+' · '+Math.round(best.stats.minutes)+' min'}]:[]),
 ...(pulse?.stories??[]).filter(x=>x.players.includes(id)&&!x.title.endsWith(': first club appearance in this career')&&/debut|first |career|retire|signs|milestone|captain|award/i.test(x.title)).map(x=>({date:x.date,title:x.title,text:x.text}))
 ].sort((a,b)=>b.date.localeCompare(a.date));
 const career=w.players[id].milestones;
 return <section className="sheet11 moments11"><h3>Career milestones <small>{records.length} archived {records.length===1?'appearance':'appearances'}</small></h3>
 {career.slice().reverse().map((x,i)=><p key={i}>{x}</p>)}
 {moments.map((x,i)=><p key={x.title+i}><small>{x.date}</small><b>{x.title}</b>{x.text}</p>)}
 {!moments.length&&!career.length&&<p>Milestones appear here after recorded appearances and career events.</p>}
 {!!records.length&&<small>Archive covers retained matches only. Best rating requires 30 minutes played.</small>}</section>
}
