'use client';
import {useState} from 'react';
import type {Season} from '@/lib/sim/types';
import {ratio,sample,totals,signals,percentile,xp,measures,type Sample} from '@/lib/sim/analysis8';
import {bands,band,lanes,triggers,calls,emptyBook,guards,F,formations,type Book} from '@/lib/sim/fieldbook';
import {model} from '@/lib/sim/possession-model';
import {plan} from '@/lib/sim/rugby';
import {catalog} from '@/lib/world/catalog';
import {nextClubFixture} from '@/lib/management/advice';
import {setEmphasis,weekKey} from '@/lib/product/weekly';
import {calendarDate} from '@/lib/world/calendar';
import './intelligence8.css';

type Props={s:Season;mutate:(f:(s:Season)=>void)=>void;open:(id:string)=>void};
const pct=(n:number|null)=>n===null?'—':Math.round(n*100)+'%';
const fmt=(n:number|null)=>n===null?'—':n.toFixed(2);
const name=(id:string)=>catalog.teams.find(t=>t.id===id)?.name??id;
const tabs=['Overview','Pitch','Opposition','Playbook','Review','Players'];
function Stats({rows}:{rows:Sample[]}){
 const t=totals(rows);
 return <div className="ri-stats">{[
 ['22 visits',t.entries,t.inside+' points'],['Points / visit',fmt(t.ppe),pct(t.conversion)+' tries'],
 ['Gain line',pct(t.gain),t.gains+' / '+t.carries+' attempts'],
 ['Quick ball',pct(t.fast),t.slow+' slow returns'],['Breakdown losses',t.lost,pct(t.loss)+' of attempts'],
 ['Net / kick',t.kicks?fmt(t.distance)+' m':'—',t.pressure+' forced clearances']
 ].map(([k,v,h])=><div key={k}><small>{k}</small><strong>{v}</strong><small>{h}</small></div>)}</div>
}
function Pitch({rows,open}:{rows:Sample[];open:Props['open']}){
 const [zone,setZone]=useState(-1),[lane,setLane]=useState(-1),[mode,setMode]=useState('Carries'),[index,setIndex]=useState(0);
 const plays=rows.filter(({r})=>mode==='Kicks'?r[12]:mode==='Breaks'?r[11]&F.break:mode==='Losses'?r[11]&(F.loss|F.error):r[11]&F.carry);
 const selected=plays.filter(({r})=>(zone<0||band(r[2])===zone)&&(lane<0||r[8]===lane)).reverse();
 const t=totals(selected),item=selected[index]??selected[0];
 const cells=Array.from({length:4},(_,i)=>bands.map((_,j)=>plays.filter(({r})=>r[8]===i&&band(r[2])===j).length));
 const peak=Math.max(1,...cells.flat());
 const player=item&&Object.values(item.m.teams[item.r[0]].players).find(p=>p.shirtNumber===item.r[9]);
 return <div className="ri-grid"><section>
 <div className="ri-bar">{['Carries','Breaks','Losses','Kicks'].map(x=><button key={x} aria-pressed={mode===x} onClick={()=>{setMode(x);setIndex(0);setLane(-1);setZone(-1)}}>{x}</button>)}</div>
 <h3>Territory by channel <small>Attack →</small></h3>
 <div className="ri-pitch">{bands.map((x,i)=><button key={x} aria-pressed={zone===i} onClick={()=>{setZone(zone===i?-1:i);setLane(-1);setIndex(0)}}>{x}</button>)}
 {cells.flatMap((line,i)=>line.map((v,j)=><button key={i+'-'+j} aria-pressed={lane===i&&zone===j} style={{background:'rgba(65,223,178,'+(.035+.43*v/peak)+')'}} onClick={()=>{setLane(i);setZone(j);setIndex(0)}}><small>{lanes[i]}</small><b>{v||'·'}</b></button>))}</div>
 <p>Columns show starting territory. Rows are tactical channels, not GPS coordinates. Kicks show the calling channel. Losses include spills and contact turnovers.</p>
 <button onClick={()=>{setLane(-1);setZone(-1);setIndex(0)}}>Clear selection</button>
 </section><section><h3>{lane>=0?lanes[lane]+' · ':''}{bands[zone]??'All areas'} <small>{selected.length} actions</small></h3>
 <p>{mode==='Kicks'?t.regains+' regained · '+t.pressure+' forced returns · '+t.net+' m net':t.metres+' m carried · '+t.breaks+' breaks · '+t.lost+' breakdown losses'}</p>
 {item?<><div className="ri-bar"><button disabled={index===0} onClick={()=>setIndex(index-1)}>← Newer</button><button disabled={index>=selected.length-1} onClick={()=>setIndex(index+1)}>Older →</button></div>
 <h3>{item.date.slice(0,10)} · {item.r[1]}′</h3>
 {player&&<button onClick={()=>open(player.id)}>#{item.r[9]} {player.name} ↗</button>}
 <p>{item.m.teams[item.r[0]].name} v {item.m.teams[1-item.r[0]].name}</p>
 <p>{item.r[12]?item.r[2]+' → '+(item.r[12]-1)+' m landing · '+(item.r[14]-item.r[2])+' m net':item.r[10]+' m carry'} · {calls[item.r[7]]}</p>
  {!!item.r[12]&&<div className="ri-kick" aria-label="Kick flight from start to landing, with resulting field position">
 <div style={{left:item.r[2]+'%',width:(item.r[12]-1-item.r[2])+'%'}}/><i style={{left:item.r[14]+'%'}}/>
 </div>}
 {!!item.r[12]&&<p>Mint: kick to landing · gold: end of exchange at {item.r[14]} m. {item.r[11]&F.regain?'Regained.':item.r[11]&F.forced?'Forced clearance.':''}</p>}
 <h4>Possession · {fmt(xp(item.chain[0]))} xP at start</h4>
 <div className="ri-chain">{item.chain.map((r,i)=><span key={i} className={r===item.r?'ri-chosen':''}>{r[2]} m · {r[11]&F.try?'Try':r[12]?'Kick':r[11]&F.loss?'Lost contact':r[11]&F.error?'Error':r[11]&F.penalty?'Penalty':r[11]&F.held?'Held up':lanes[r[8]]+' +'+r[10]} {r[13]?' · '+r[13]+' pts':''}</span>)}</div></>:<p>No actions in this selection.</p>}
 </section></div>
}

const notes=[
 'Keep the current game plan.','After one phase, clear long before the opposition 30.','Heavy cleanout, tight five carry. Costs energy.',
 'Send the back three wide at pace. Risk: handling errors.','Loose forwards attack the short side against a drift.',
 'Centres distribute behind the first wave. Risk: handling errors.','Contest after two phases before their 35. Risk: lost possession.',
 'Slow down and secure the ruck. Fewer outside options.'
];
function Planner({s,mutate,draft,setDraft}:{s:Season;mutate:Props['mutate'];draft:Book;setDraft:(b:Book)=>void}){
 const [active,set]=useState(5);
 const pods=draft.formation==='Base'?[]:draft.formation.split('-').map(Number);
 const setCall=(j:number)=>setDraft({...draft,rules:draft.rules.map((c,i)=>i===active?calls[j]:c)});
 const saved=plan(s.rugbyPlan).book??emptyBook();
 const dirty=JSON.stringify(draft)!==JSON.stringify(saved);
 const weekly=s.weekly?.clubs[s.teamId];
 const trained=weekly?.applied===weekKey(calendarDate(s));
 return <div className="ri-grid"><section>
 <h3>Forward shape <small>Across the pitch</small></h3>
 <div className="ri-bar">{formations.map(x=><button key={x} onClick={()=>setDraft({...draft,formation:x})} aria-pressed={draft.formation===x}>{x}</button>)}</div>
 <div className="ri-pods">{pods.length?pods.map((n,i)=><div key={i}>{Array.from({length:n},(_,j)=><i key={j}/>)}</div>):'Existing carrier and support instructions'}</div>
 <p>{['No shape override.','Balanced support. Pack handling tests their defence.','Heavy rucks and loose forwards. Carrying tests their defence.','Light rucks and midfield distribution. Handling tests their cover.'][formations.indexOf(draft.formation)]}</p>
 <h3>Possession instructions <small>Attack →</small></h3>
 <div className="ri-zones">{bands.map((b,i)=><button key={b} aria-pressed={active===i+3} onClick={()=>set(i+3)}>{b}<strong>{draft.rules[i+3]}</strong></button>)}</div>
 <h4>Overrides · first active instruction wins</h4>
 <div className="ri-bar">{triggers.slice(0,3).map((x,i)=><button key={x} onClick={()=>set(i)} aria-pressed={active===i}>{x} · {draft.rules[i]}</button>)}</div>
 <p>Overrides take priority over field zones. A called strike or set piece can supersede an instruction. The standing plan returns on the next phase.</p>
 </section><section><h3>{triggers[active]} <small>Choose a call</small></h3>
 <div className="ri-options">{calls.map((c,j)=><button key={c} aria-pressed={c===draft.rules[active]} onClick={()=>setCall(j)}>{c}</button>)}</div>
 <p>{notes[calls.indexOf(draft.rules[active])]}</p>
 <h4>Without the ball</h4>
 {(['defence','goal','back'] as const).map((k,i)=><label key={k}>{['Main line','Defending own 22','Backfield'][i]}<select value={draft[k]} onChange={e=>setDraft({...draft,[k]:e.target.value})}>{(k==='back'?['Base','Balanced','Deep cover','Chase pressure']:guards).map(x=><option key={x}>{x}</option>)}</select></label>)}
 <div className="ri-bar"><button className="primary" disabled={!dirty||!!s.activeMatch} onClick={()=>mutate(n=>{n.rugbyPlan={...plan(n.rugbyPlan),book:structuredClone(draft)}})}>{dirty?'Save playbook':'Plan saved'}</button>
 <button onClick={()=>setDraft(structuredClone(saved))}>Undo edits</button><button onClick={()=>setDraft(emptyBook())}>Reset</button></div>
 <p>{s.activeMatch?'Finish the match before saving changes.':dirty?'Draft only. Save before leaving Intelligence.':'Saved for future fixtures. Changes apply to both simulation and watched play.'}</p>
 <details><summary>Training · {weekly?.emphasis??'Balanced'}</summary><p>{trained?'This week’s session has run. Changes apply next week.':'Uses the regular weekly session. Replaces your existing emphasis.'}</p><div className="ri-bar">{(['Attack','Defence','Kicking / territory','Set piece'] as const).map(f=><button key={f} disabled={!!s.activeMatch} aria-pressed={weekly?.emphasis===f} onClick={()=>mutate(n=>setEmphasis(n,f))}>{f}</button>)}</div></details>
 </section></div>
}
function ChannelTable({rows}:{rows:Sample[]}){
 return <table><thead><tr><th>Channel</th><th>Carries</th><th>Gain line</th><th>Breaks</th><th>Lost at ruck</th></tr></thead>
 <tbody>{lanes.slice(0,3).map((x,i)=>{const t=totals(rows.filter(({r})=>r[8]===i));return <tr key={x}><td>{x}</td><td>{t.carries}</td><td>{pct(t.gain)}</td><td>{t.breaks}</td><td>{t.lost}</td></tr>})}</tbody></table>
}
function Review({rows,s}:{rows:Sample[];s:Season}){
 const first=rows[0],other=first?.m.teams[1-first.r[0]];
 const previous=first?sample(s.fixtures.filter(f=>f.date<first.date),other.id,5).against:[];
 const planned=rows.filter(({r})=>r[7]!==0&&[5,6].includes(r[6])&&(r[11]&F.carry));
 const compare=lanes.slice(0,3).map((label,i)=>{
  const actual=totals(planned.filter(x=>x.r[8]===i));
  const before=totals(previous.filter(x=>x.r[8]===i&&[2,3].includes(band(x.r[2]))));
  return {label,actual,before};
 }).filter(c=>c.actual.carries>0);

 const groups=new Map<string,Sample[]>();
 for(const x of rows){
  const r=x.r,k=triggers[r[6]]+' · '+calls[r[7]];
  if(!groups.has(k))groups.set(k,[]);groups.get(k)!.push(x);
 }
 const t=totals(rows);
 return <><Stats rows={rows}/><div className="ri-grid"><section><h3>Instructions in play</h3>
 <table><thead><tr><th>Situation · call</th><th>Phases</th><th>Gain line</th><th>Breaks</th><th>Kicks</th></tr></thead><tbody>
 {[...groups].map(([k,list])=>{const a=totals(list);return <tr key={k}><td>{k}</td><td>{list.length}</td><td>{pct(a.gain)}</td><td>{a.breaks}</td><td>{a.kicks}</td></tr>})}</tbody></table>
 <h4>Shape use</h4>
 {formations.map((label,i)=>{const plays=rows.filter(x=>x.r[15]===i);const a=totals(plays);return plays.length?<div className="ri-line" key={label}><span>{label}</span><b>{a.carries} carries</b><span>{pct(a.fast)} quick ball</span></div>:null})}
 <p>Calls show the instruction active at phase start. A penalty or strike can change the outcome. Different situations are not controlled comparisons.</p></section><section>
 <h3>Did the matchup hold?</h3>
 {compare.length?compare.map(({label,actual,before})=><div key={label} className="ri-line"><b>{label} · {actual.gains}/{actual.carries} gained 3 m</b><span>{pct(actual.gain)} vs {before.carries>=15?pct(before.gain):'limited evidence'}</span></div>):<p>No custom midfield or attack-zone carries recorded.</p>}
 {compare.length>0&&<p>Custom calls between 40 m and their 22 compared with what {other.name} conceded in the same channel in up to five previous matches. Small samples can swing widely.</p>}
 <h3>Scoring against expectation</h3><div className="ri-big">{t.pointsFor} pts <small>vs {fmt(t.expected)} xP</small></div>
 <p>{t.possessions} possessions · {t.entries} visits to the 22 · {t.inside} points from visits.</p>
 <h4>Possession value by start zone</h4>
 {bands.map((x,i)=>{const a=totals(rows.filter(({chain})=>band(chain[0][2])===i));return <div className="ri-line" key={x}><span>{x}</span><b>{a.possessions} starts</b><span>{a.pointsFor} / {fmt(a.expected)} xP</span></div>})}
 <p>One prediction per possession. A kick returned to touch starts a new possession. Conversions belong to the try.</p>
 </section></div></>
}
export default function Intelligence({s,mutate,open}:Props){
 const f=nextClubFixture(s),next=f?.home===s.teamId?f.away:f?.home;
 const clubs=catalog.teams.filter(t=>t.competition===s.world!.primary);
 const [tab,set]=useState('Overview'),[n,limit]=useState(5),[target,pick]=useState(next??clubs.find(x=>x.id!==s.teamId)!.id);
 const [defend,flip]=useState(false),[game,select]=useState(''),[draft,setDraft]=useState<Book>(()=>structuredClone(plan(s.rugbyPlan).book??emptyBook()));
 const mine=sample(s.fixtures,s.teamId,n),op=sample(s.fixtures,target,n);
 const team=tab==='Opposition'?op:mine;
 const latest=mine.games.at(-1)?.id,reviewId=mine.games.some(x=>x.id===game)?game:latest;
 const data=defend?team.against:team.attack;
 const rows=tab==='Review'?data.filter(x=>x.m.id===reviewId):data;
 const all=totals(data),ideas=signals(op.against);
 const peers=tab==='Overview'?clubs.filter(t=>t.id!==s.teamId).map(t=>sample(s.fixtures,t.id,n)).filter(x=>x.games.length).map(x=>totals(defend?x.against:x.attack)):[];
 const review=(id:string)=>{select(id);set('Review')};
 const [metric,track]=useState<'ppe'|'gain'|'fast'|'line'|'loss'|'distance'>('ppe');
 const series=mine.games.map(g=>({g,t:totals(data.filter(x=>x.m.id===g.id))}));
 const playerRows=new Map<string,Sample[]>();
 if(tab==='Players')for(const x of rows){
  const player=Object.values(x.m.teams[x.r[0]].players).find(p=>p.shirtNumber===x.r[9]);if(!player)continue;
  if(!playerRows.has(player.id))playerRows.set(player.id,[]);playerRows.get(player.id)!.push(x);
 }
 return <div className="ri">
 <header><div className="ri-bar">{tabs.map(x=><button key={x} aria-pressed={tab===x} onClick={()=>{set(x);flip(false)}}>{x}</button>)}</div>
 {tab!=='Playbook'&&<div className="ri-bar">{tab!=='Opposition'&&<button aria-pressed={defend} onClick={()=>flip(!defend)}>{defend?'Against us':'Our attack'} ⇄</button>}
 <select aria-label="Match window" value={n} onChange={e=>limit(+e.target.value)}>{[1,3,5,10,99].map(v=><option value={v} key={v}>{v===99?'Season':'Last '+v}</option>)}</select></div>}</header>
 {tab==='Playbook'?<Planner {...{s,mutate,draft,setDraft}}/>:<>
 <div className="ri-title"><h3>{tab==='Opposition'?<select aria-label="Opponent" value={target} onChange={e=>pick(e.target.value)}>{clubs.filter(t=>t.id!==s.teamId).map(t=><option key={t.id} value={t.id}>{t.name}{t.id===next?' · next':''}</option>)}</select>:name(s.teamId)} {tab!=='Opposition'&&<small>{defend?'Opposition possessions':'In possession'}</small>}</h3>
 {tab==='Review'&&latest?<select aria-label="Match to review" value={reviewId} onChange={e=>select(e.target.value)}>{mine.games.slice().reverse().map(g=><option key={g.id} value={g.id}>R{g.round} · {name(g.home)} {g.result!.teams[0].stats.score} – {g.result!.teams[1].stats.score} {name(g.away)}</option>)}</select>:<small>{team.games.length} tracked matches · {s.year} · {s.world!.primary}</small>}</div>
 {!team.games.length?<section><h3>Waiting for match evidence</h3><p>Finish and confirm a fixture in 8.0 to start this report. Earlier matches have no phase records. You can prepare your playbook now.</p><button onClick={()=>set('Playbook')}>Build playbook →</button></section>:<>
 {tab==='Overview'&&<><Stats rows={rows}/><div className="ri-grid"><section>
 <h3>Competition benchmarks <small>{peers.length} other clubs</small></h3>
 <table><thead><tr><th>Measure</th><th>Club</th><th>Peer mean</th><th>Percentile</th></tr></thead><tbody>
 {measures.map(([k,label,hint])=>{
 const xs=peers.map(t=>t[k]).filter((v):v is number=>v!==null);
 const mean=ratio(xs.reduce((a,b)=>a+b,0),xs.length),p=percentile(all[k],xs,defend!==['error','loss'].includes(k));
 const show=k==='ppe'||k==='distance'?fmt:pct;
 return <tr key={k} title={hint}><td>{label}</td><td>{show(all[k])}</td><td>{show(mean)}</td><td>{p===null?'—':<><meter value={p} min={0} max={100}/>{p}</>}</td></tr>
 })}</tbody></table><p>Higher percentile is better for your club. Requires three peers with evidence. Hover a row for its definition.</p>
 </section><section><h3>Match trend</h3>
 <select aria-label="Trend metric" value={metric} onChange={e=>track(e.target.value as typeof metric)}>{measures.filter(([k])=>['ppe','gain','fast','line','loss','distance'].includes(k)).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select>
 {series.map(({g,t},i)=>{const value=t[metric],peak=Math.max(.01,...series.map(x=>Math.abs(x.t[metric]??0)));
 const rolling=totals(data.filter(x=>series.slice(Math.max(0,i-4),i+1).some(y=>y.g.id===x.m.id)))[metric];
 const show=metric==='ppe'||metric==='distance'?fmt:pct;
 return <button key={g.id} className="ri-trend" onClick={()=>review(g.id)}><span>R{g.round} · {name(g.home===s.teamId?g.away:g.home)}</span><i style={{width:Math.abs(value??0)/peak*100+'%'}}/><b>{show(value)}</b><small>{show(rolling)}</small></button>})}
 <p>Match value · trailing five within this window. Select a match for the full review.</p>
 <details><summary>Expected points model</summary><p>Average scoring to possession end from each 10 m band. Fit on 216 simulated matches, checked on 72 unseen matches. Error (RMSE) {fmt(model.field)} points vs {fmt(model.baseline)} for a flat prediction. This estimates simulation outcomes, not real-world odds.</p></details>
 </section></div></>}
 {tab==='Pitch'&&<Pitch key={String(defend)+n} rows={data} open={open}/>}
 {tab==='Review'&&<Review rows={rows} s={s}/>}
 {tab==='Opposition'&&<><Stats rows={op.attack}/><div className="ri-grid"><section>
 <h3>How they attack</h3><ChannelTable rows={op.attack}/>
 <h3>What they concede</h3><ChannelTable rows={op.against}/>
 <p>Channel totals cover the whole pitch. The recommendation only considers carries starting between 40 m and their 22.</p>
 </section><section><h3>Where to test them</h3>
 {ideas.length?ideas.map(({i,label,t,call},j)=><div key={i} className="ri-idea"><small>{j?'Alternative':'First look'} · {label}</small><h3>{call}</h3>
 <p>{t.gains} of {t.carries} carries gained 3 m or more. {t.breaks} breaks, {t.errors} errors and {t.lost} breakdown losses.</p>
 <button onClick={()=>{const rules=draft.rules.slice();rules[5]=rules[6]=call;setDraft({...draft,rules});set('Playbook')}}>Draft for midfield & attack →</button></div>):<p>Need at least 15 attempts in a channel across two matches. No recommendation yet.</p>}
 <p>Ranked on gains and breaks less losses, discounted for small samples. A pattern worth testing, not a guaranteed advantage.</p></section></div></>}
 {tab==='Players'&&<section><h3>Individual involvement <small>By recorded carrier or kicker</small></h3>
 <table><thead><tr>{['Player','Carries','Gain line','Metres','Breaks','Lost at ruck','Kicks','Net m','Forced exits'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
 {[...playerRows].sort((a,b)=>b[1].length-a[1].length).map(([id,x])=>{const t=totals(x);return <tr key={id}><td><button onClick={()=>open(id)}>{x[0].m.teams[x[0].r[0]].players[id].name}</button></td><td>{t.carries}</td><td>{pct(t.gain)}</td><td>{t.metres}</td><td>{t.breaks}</td><td>{t.lost}</td><td>{t.kicks}</td><td>{t.net}</td><td>{t.pressure}</td></tr>})}</tbody></table>
 </section>}
 </>}</>}
 </div>
}
