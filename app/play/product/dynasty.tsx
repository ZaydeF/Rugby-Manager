import {useState} from 'react';
import {SLOTS} from '@/lib/sim/config';
import {POSITION_MIN} from '@/lib/management/config';
import {positionLabel} from '@/lib/product/display';
import {worldPlayers,worldAge,registration,catalog} from '@/lib/world/catalog';
import {ranked} from '@/lib/world/schedule';
import type {Season} from '@/lib/sim/types';
import PlayerStars from '../stars';

export function Dynasty({s,legacy,open,go}:{s:Season;legacy:boolean;open:(id:string)=>void;go:(page:string)=>void}){
 const [offset,setOffset]=useState(0),[comp,setComp]=useState(s.world!.primary);
 const w=s.world!,all=worldPlayers(s),players=new Map(all.map(p=>[p.id,p]));
 const club=(id:string)=>catalog.teams.find(t=>t.id===id)?.name??id;
 if(legacy){
 const matches=(w.pulse?.matches??[]).filter(m=>m.competition===comp&&[m.home,m.away].includes(s.teamId));
 const totals=new Map<string,{apps:number;ratings:number;minutes:number;tries:number}>();
 function credit(id:string,apps:number,ratings:number,minutes:number,tries:number){
 const r=totals.get(id)??{apps:0,ratings:0,minutes:0,tries:0};r.apps+=apps;r.ratings+=ratings;r.minutes+=minutes;r.tries+=tries;totals.set(id,r);
 }
 for(const m of matches)for(const r of m.players)if(r.team===s.teamId&&r.stats.minutes>0)credit(r.id,1,r.stats.rating,r.stats.minutes,r.stats.tries);
 for(const [k,rows] of Object.entries(w.pulse?.archived??{}))if(k.endsWith('-'+comp))for(const r of rows)if(r.team===s.teamId)credit(r.id,r.apps,r.sum.rating??0,r.sum.minutes??0,r.sum.tries??0);
 const pool=Array.from(totals).filter(([,r])=>r.minutes>=320).sort(([,a],[,b])=>(b.ratings+65)/(b.apps+10)-(a.ratings+65)/(a.apps+10));
 const best=SLOTS.slice(0,15).map(([,positions])=>{
 const i=pool.findIndex(([id])=>positions.split('|').includes(players.get(id)?.position??''));
 return i<0?null:pool.splice(i,1)[0];
 });
 const margin=(m:typeof matches[number])=>(m.home===s.teamId?1:-1)*(m.score[0]-m.score[1]);
 const wins=matches.filter(m=>margin(m)>0).sort((a,b)=>margin(b)-margin(a));
 const awards=w.pulse?.awards.filter(a=>a.competition===comp&&!a.round&&a.ids.length===1).slice(-5);
 const reviews=w.reviews.filter(r=>r.competition===comp).slice().reverse();
 const seasons=Object.entries(w.stats).filter(([k])=>k.endsWith('-'+comp)).flatMap(([k,stats])=>Object.entries(stats).filter(([,r])=>r.apps).map(([id,r])=>({year:k.slice(0,4),id,...r})));
 return <><div className="workspace-filters">{(['SR','NPC'] as const).map(x=><button key={x} className={comp===x?'primary':'secondary'} onClick={()=>setComp(x)}>{x==='SR'?'Super Rugby Pacific':'NPC'}</button>)}<button className="secondary" onClick={()=>go('History')}>Club archive →</button></div>
 {comp===w.primary&&<section className="panel"><h2>{club(s.teamId)} · {wins.length} wins from {matches.length} matches</h2>
 {wins[0]&&<p>Largest winning margin · {wins[0].date.slice(0,10)} · {club(wins[0].home)} {wins[0].score.join(' – ')} {club(wins[0].away)}</p>}
 <details><summary>Club XV since {w.originYear} · {best.filter(Boolean).length} positions filled</summary>
 <p>Minimum 320 minutes for this club. Average ratings weighted towards 6.5 for short careers. Each player appears once.</p>
 {best.map((row,i)=>row?<button className="d-link" key={i} onClick={()=>open(row[0])}><time>{i+1}</time>{players.get(row[0])?.name}<small>{row[1].apps} apps · {row[1].tries} tries · {(row[1].ratings/row[1].apps).toFixed(2)}</small></button>:<p key={i}>{i+1} · {SLOTS[i][0]} · No qualifier yet</p>)}</details></section>}
 {!!awards?.length&&<section className="panel"><h2>Recent awards</h2>{awards.slice().reverse().map(a=><button key={a.id} className="d-link" onClick={()=>open(a.ids[0])}><time>{a.year}</time>{a.kind}<small>{players.get(a.ids[0])?.name}</small></button>)}</section>}
 <section className="panel"><h2>Honours board</h2>{reviews.length?<table className="world-table"><thead><tr>{['Year','Champion','Regular season leader','Breakout','Most improved'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{reviews.map(r=><tr key={r.year}><td>{r.year}</td><td>{club(r.champion)}</td><td>{ranked(r.table)[0]?.name}</td>{[r.breakout,r.improved].map((id,i)=><td key={i}>{id&&players.has(id)?<button onClick={()=>open(id)}>{players.get(id)?.name}</button>:'—'}</td>)}</tr>)}</tbody></table>:<p>The first champion will appear after the competition review.</p>}</section>
 <h2>Best individual seasons · since {w.originYear}</h2>
 <div className="d-records">{(['tries','metres','tackles','turnovers','minutes','starts'] as const).map(stat=><section key={stat} className="panel"><h3>{positionLabel(stat)}</h3>
 {seasons.length===0&&<small>Awaiting the first fixture</small>}
 {seasons.filter(r=>r[stat]>0).sort((a,b)=>b[stat]-a[stat]).slice(0,5).map(r=><button key={r.id+r.year} className="d-link" onClick={()=>open(r.id)}><time>{r.year}</time>{players.get(r.id)?.name??'Former player'}<small>{Math.round(r[stat]).toLocaleString()}</small></button>)}</section>)}</div></>;
 }
 const year=s.year+offset;
 const list=all.filter(p=>registration(s,p.id,w.primary)?.teamId===s.teamId&&!w.players[p.id].retired).map(p=>{
 const c=s.management!.players[p.id],age=worldAge(s,p);
 return {p,c,age:age===null?null:age+offset,end:w.primary==='NPC'?w.provincialContracts?.[p.id]?.endYear??(c.clubId===s.teamId?c.contractEnd:0):c.contractEnd,academy:registration(s,p.id,w.primary)?.type==='ACADEMY'};
 }).sort((a,b)=>b.c.ability-a.c.ability);
 return <section className="panel"><div className="section-heading"><h2>Contracted cover</h2><button className="secondary" onClick={()=>go('Recruitment')}>Find replacements →</button></div>
 <div className="workspace-filters">{[0,1,2,3].map(i=><button className={offset===i?'primary':'secondary'} key={i} onClick={()=>setOffset(i)}>{s.year+i}</button>)}</div>
 <p>Current registrations through {year}. Ages advance; stars reflect today’s assessment. Academy players are shown separately. No assumed renewals.</p>
 <div className="world-table-wrap"><table className="world-table"><thead><tr>{['Unit','Senior / target','First option','Next option','Academy','Unconfirmed for '+year].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
 {Object.entries(POSITION_MIN).map(([pos,target])=>{
 const unit=list.filter(x=>x.p.position===pos),held=unit.filter(x=>!offset||x.end>=year),senior=held.filter(x=>!x.academy),lost=unit.filter(x=>!held.includes(x));
 return <tr key={pos}><td>{positionLabel(pos)}</td><td><b className={senior.length<target?'d-warn':'d-positive'}>{senior.length} / {target}</b></td>
 {[senior[0],senior[1],held.find(x=>x.academy)].map((x,i)=><td key={i}>{x?<><button onClick={()=>open(x.p.id)}>{x.p.name} · {x.age??'—'}</button><div><PlayerStars s={s} id={x.p.id}/></div></>:'—'}</td>)}
 <td>{lost.length?<details><summary>{lost.length} players</summary>{lost.map(x=><button className="d-link" key={x.p.id} onClick={()=>open(x.p.id)}>{x.p.name} · {x.end||'Unknown'}</button>)}</details>:'—'}</td></tr>
 })}</tbody></table></div></section>
}
