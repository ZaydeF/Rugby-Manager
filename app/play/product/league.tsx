import {useState} from 'react';
import type {Season} from '@/lib/sim/types';
import {catalog,worldPlayers} from '@/lib/world/catalog';
import {incumbent,leaders,living,nameOf,rivalries} from '@/lib/world/living';
import {positionLabel} from '@/lib/product/display';
import {POSITION_TARGET} from '@/lib/management/config';
import './league.css';

const metrics={tries:'Tries',apps:'Appearances',metres:'Metres',tackles:'Tackles',rating:'Rating'};
export function League({s,mutate,open,go}:{s:Season;mutate:(f:(n:Season)=>void)=>void;open:(id:string)=>void;go:(tab:string)=>void}){
 const w=s.world!,l=w.living,m=s.management!;
 const [comp,setComp]=useState(w.primary),[tab,setTab]=useState('Clubs'),[year,setYear]=useState(0),[u24,setU24]=useState(false),[stat,setStat]=useState<keyof typeof metrics>('tries');
 const clubs=catalog.teams.filter(t=>t.competition===comp),ids=new Set(clubs.map(c=>c.id)),players=new Map(worldPlayers(s).map(p=>[p.id,p]));
 const teams=clubs.map(t=>{
  const coach=incumbent(s,t.id),squad=w.memberships.filter(r=>r.active&&r.teamId===t.id&&!w.players[r.playerId].retired);
  const gaps=Object.entries(POSITION_TARGET).map(([position,goal])=>{
   const count=squad.filter(r=>players.get(r.playerId)?.position===position).length;
   return {position,short:goal-count};
  }).sort((a,b)=>b.short-a.short);
  return {...t,coach,size:squad.length,gap:gaps[0],expiring:squad.filter(r=>(comp==='NPC'?w.provincialContracts?.[r.playerId]?.endYear??m.players[r.playerId].contractEnd:m.players[r.playerId].contractEnd)<=s.year).length};
 });
 const rivalry=rivalries(s,comp);
 const rows=tab==='Records'?leaders(s,comp,u24&&!year?s.year:year).filter(p=>(!u24||p.age<24)&&(stat!=='rating'||p.minutes>=160)).sort((a,b)=>b[stat]-a[stat]||b.minutes-a.minutes).slice(0,25):[];
 const deals=[...m.transfers.filter(t=>ids.has(t.to??'')).map(t=>({id:t.playerId,year:t.year,club:t.to!,salary:t.salary,kind:t.kind,fee:t.fee})),...(l?.moves??[]).filter(t=>ids.has(t.club)).map(t=>({...t,fee:0}))].filter(t=>!year||year===t.year).sort((a,b)=>b.year-a.year||b.salary-a.salary);
 const years=Array.from({length:s.year-w.originYear+1},(_,i)=>s.year-i);
 const player=(id:string)=><button className="text-link" onClick={()=>open(id)}>{players.get(id)?.name??'Former player'}</button>;
 const period=<select aria-label="Record season" value={year} onChange={e=>setYear(+e.target.value)}>{(!u24||tab!=='Records')&&<option value={0}>All seasons</option>}{years.map(y=><option key={y}>{y}</option>)}</select>;
 const table=(heads:string[],body:React.ReactNode[])=>body.length?<div className="world-table-wrap"><table className="world-table"><thead><tr>{heads.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{body}</tbody></table></div>:<p className="empty-state">No qualifying records for this view yet.</p>;
 return <section className="panel league95">
 <header><div><span className="eyebrow">Competition centre · {s.year}</span><h2>{comp==='SR'?'Super Rugby Pacific':'National Provincial Championship'}</h2></div>
 <select aria-label="League" value={comp} onChange={e=>setComp(e.target.value==='SR'?'SR':'NPC')}><option value="SR">Super Rugby</option><option value="NPC">NPC</option></select></header>
 <nav className="inbox-filter-tabs">{['Clubs','Movement','Rivalries','Records','Coaches'].map(t=><button key={t} aria-current={t===tab?'page':undefined} onClick={()=>{if(t==='Records'&&!year)setU24(false);setTab(t)}}>{t}</button>)}</nav>
 {tab==='Clubs'&&<>
 {comp===w.primary&&<aside><label><input type="checkbox" disabled={!!s.activeMatch} checked={!!l?.protect} onChange={e=>{const value=e.target.checked;mutate(n=>{living(n).protect=value})}}/> Delegate cover renewals · {nameOf(s.teamId)}</label><button onClick={()=>go('Contracts')}>Review contracts →</button><small>At rollover, extend expiring players one year at a 4% rise where a position falls below target. Subject to payroll room. Skips planned releases, listed players and open talks.</small></aside>}
 {table(['Club','Head coach','Recruitment','Squad','Expiring','Largest gap'],teams.map(t=><tr key={t.id} data-own={t.id===s.teamId}><td>{t.name}</td><td>{t.id===s.teamId?'You':t.coach.vacant?'Vacant':t.coach.coach}</td><td>{t.id===s.teamId?'Manager led':t.coach.style}</td><td>{t.size}</td><td>{t.expiring}</td><td>{t.gap.short>0?positionLabel(t.gap.position)+' · '+t.gap.short:'Covered'}</td></tr>))}
 <small>Active registrations include academy and short-term cover. Gaps compare registered positions to squad targets.</small></>}
 {tab==='Movement'&&<><header><h3>Contracts & placements</h3>{period}</header>{table(['Year','Player','Club','Action','Salary','Fee'],deals.map((t,i)=><tr key={i}><td>{t.year}</td><td>{player(t.id)}</td><td>{nameOf(t.club)}</td><td>{t.kind}</td><td>{t.kind==='Released'?'—':'$'+t.salary.toLocaleString()}</td><td>${t.fee.toLocaleString()}</td></tr>))}</>}
 {tab==='Rivalries'&&<><p>Last four seasons · repeat meetings ranked by recency, margins of seven or fewer and knockout stakes.</p>{table(['Matchup','Meetings','W–D–L','Close','Finals','Latest'],rivalry.map(r=><tr key={r.a+':'+r.b}><td>{nameOf(r.a)} / {nameOf(r.b)}</td><td>{r.games}</td><td>{r.wins}–{r.games-r.wins-r.defeats}–{r.defeats}</td><td>{r.close}</td><td>{r.knockouts}</td><td>{r.last}</td></tr>))}</>}
 {tab==='Records'&&<><header>{period}<select aria-label="Rank players by" value={stat} onChange={e=>setStat(e.target.value as keyof typeof metrics)}>{Object.entries(metrics).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><label><input type="checkbox" checked={u24} onChange={()=>{if(!year)setYear(years.find(y=>Object.keys(w.stats[y+'-'+comp]??{}).length>0)??s.year);setU24(!u24)}}/> U24</label></header><small>Career save only · 160 minutes to rank by rating. U24 uses age in the selected season ({year||s.year}).</small>
 {table(['#','Player','Apps','Tries','Metres','Tackles','Rating'],rows.map((r,i)=><tr key={r.id}><td>{i+1}</td><td>{player(r.id)}</td><td>{r.apps}</td><td>{r.tries}</td><td>{Math.round(r.metres)}</td><td>{r.tackles}</td><td>{r.rating.toFixed(2)}</td></tr>))}</>}
 {tab==='Coaches'&&<><p>Vacancies open after a poor regular season. New appointments set the next recruitment priority.</p>{table(['Year','Club','Coach','Decision','Record / brief'],(l?.posts??[]).filter(p=>ids.has(p.club)).slice().reverse().map((p,i)=><tr key={i}><td>{p.year}</td><td>{nameOf(p.club)}</td><td>{p.coach}</td><td>{p.vacant?'Departed':'Appointed'}</td><td>{p.vacant?p.record:p.style}</td></tr>))}</>}
 </section>
}
