import {usePreference} from '../use-preference';
import {assessedStars} from '@/lib/scouting';
import PlayerStars from '../stars';
import {positionLabel} from '@/lib/product/display';
import {useMemo,useState} from 'react';
import type {Season} from '@/lib/sim/types';
import {worldPlayers,worldAge,registration,availability,ledger} from '@/lib/world/catalog';
import {playerReadiness} from '@/lib/world/readiness';
import './roster14.css';
import {catalog} from '@/lib/world/catalog';
import {Jersey} from '../team-kit';
export default function SquadTable({s,onPlayer}:{s:Season;onPlayer:(id:string,view?:string)=>void}){const key='roster-'+s.seed+'-'+s.teamId;
 const [query,setQuery]=usePreference(key+'-query',''),[position,setPosition]=usePreference(key+'-position','All'),[view,setView]=usePreference('squad-view','Selection',true),[sort,setSort]=usePreference('squad-sort','name',true),[selected,setSelected]=useState<string[]>([]),[status,setStatus]=usePreference(key+'-status','All'),[group,setGroup]=usePreference(key+'-group','Senior');
 const [reverse,setReverse]=usePreference('squad-reverse',false,true)
 const [menu,show]=useState<{id:string;x:number;y:number}|null>(null)
 const squad=useMemo(()=>worldPlayers(s).filter(p=>registration(s,p.id,s.world!.primary)?.teamId===s.teamId).map(p=>{const c=s.management!.players[p.id],r=playerReadiness(s,p.id),l=ledger(s,s.world!.primary,p.id);const shirt=s.selection.slice(0,23).indexOf(p.id)+1;
 return {p,c,r,shirt,minutes:l?.minutes??0,expiry:s.world!.primary==='NPC'?s.world!.provincialContracts?.[p.id]?.endYear:c.contractEnd,academy:registration(s,p.id,s.world!.primary)?.type==='ACADEMY',age:worldAge(s,p),form:l?.apps?l.ratings/l.apps:null,available:availability(s,p.id)};}),[s]);
 const pool=squad.filter(x=>group==='All'||x.academy===(group==='Academy'));
 const concern=(x:typeof squad[number])=>!x.r.ready||x.available!=='AVAILABLE'||x.r.maxMinutes<80;
 const rows=pool.filter(x=>x.p.name.toLowerCase().includes(query.trim().toLowerCase())&&
   (position==='All'||x.p.position===position)&&
   (status==='All'||status==='Available'&&x.available==='AVAILABLE'||status==='Needs attention'&&concern(x)||status==='Match 23'&&x.shirt||status==='Expiring'&&(x.expiry??Infinity)<=s.year));
 rows.sort((a,b)=>{
  const diff=sort==='minutes'?b.minutes-a.minutes:sort==='name'?a.p.name.localeCompare(b.p.name):
   sort==='ability'?assessedStars(s,b.c.ability)-assessedStars(s,a.c.ability):
   sort==='sharpness'?b.r.sharpness-a.r.sharpness:sort==='form'?(b.form??0)-(a.form??0):
   sort==='shirt'?(a.shirt||99)-(b.shirt||99):sort==='condition'?b.r.condition-a.r.condition:
   sort==='age'?(a.age??99)-(b.age??99):sort==='position'?a.p.position.localeCompare(b.p.position):
   (a.expiry??9999)-(b.expiry??9999);
  return (reverse?-1:1)*diff||a.p.name.localeCompare(b.p.name);
 });
 const reset=()=>{setPosition('All');setQuery('');setStatus('All');setGroup('All')};
 const columns:Record<string,string>={Player:'name',Position:'position',Age:'age',Ability:'ability',Min:'minutes',Condition:'condition',Sharpness:'sharpness',Rating:'form',Form:'form',Contract:'contract',Expiry:'contract'};
 const sortBy=(v:string)=>{setReverse(sort===v&&!reverse);setSort(v)};
 return <section className="roster14">{menu&&<div className="shade141" onClick={()=>show(null)} onKeyDown={e=>{if(e.key==='Escape')show(null)}}><div className="menu141" style={{top:menu.y,left:menu.x}}><b>{squad.find(x=>x.p.id===menu.id)?.p.name}</b>{['Overview','Performance','Medical','Relationships','Compare'].map((v,i)=><button type="button" autoFocus={!i} key={v} onClick={()=>onPlayer(menu.id,v)}>{v}</button>)}</div></div>}
 <header>
 <Jersey team={s.teamId}/>
 <div><small>{catalog.teams.find(t=>t.id===s.teamId)?.name} · {s.year}</small>
 <h2>First-team squad</h2></div>
 <nav aria-label="Squad breakdown">
 {([['All',pool.length],['Match 23',pool.filter(x=>x.shirt).length],['Available',pool.filter(x=>x.available==='AVAILABLE').length],['Needs attention',pool.filter(concern).length],['Expiring',pool.filter(x=>(x.expiry??Infinity)<=s.year).length]] as const).map(([label,n])=>
 <button key={label} aria-pressed={status===label} onClick={()=>setStatus(status===label?'All':label)}><b>{n}</b>{label==='All'?group:label}</button>)}
 </nav></header>
 <div className="filters14">
 <select aria-label="Table view" value={view} onChange={e=>setView(e.target.value)}>{['Selection','Performance','Readiness','Contracts'].map(v=><option key={v}>{v}</option>)}</select><select aria-label="Squad group"  value={group} onChange={e=>setGroup(e.target.value)}>{["Senior","Academy","All"].map(g=><option key={g}>{g}</option>)}</select><input aria-label="Search first-team squad" placeholder="Search players" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Squad position" value={position} onChange={e=>setPosition(e.target.value)}><option value="All">All positions</option>{[...new Set(squad.map(x=>x.p.position))].map(p=><option key={p} value={p}>{positionLabel(p)}</option>)}</select><select aria-label="Squad availability" value={status} onChange={e=>setStatus(e.target.value)}>{['All','Match 23','Available','Needs attention','Expiring'].map(x=><option key={x} value={x}>{x==='All'?'All statuses':x}</option>)}</select><select aria-label="Squad sort" value={sort} onChange={e=>{setSort(e.target.value);setReverse(false)}}>{[['shirt','Shirt number'],['age','Age'],['position','Position'],['condition','Condition'],['minutes','Minutes'],['name','Name'],['ability','Ability'],['sharpness','Sharpness'],['form','Form'],['contract','Contract expiry']].map(([v,n])=><option key={v} value={v}>{n}</option>)}</select>
 <button onClick={()=>setReverse(!reverse)} aria-label="Reverse sort order">{(['name','position','age','contract','shirt'].includes(sort)!==reverse)?'↑':'↓'}</button>
 <button onClick={reset}>Reset</button>
 </div>
 <div className="legend14"><b aria-live="polite">{rows.length} of {squad.length} registered</b><span>Stars · staff assessment &amp; projected potential</span><span>Tick players to compare</span></div>
 {selected.length>0&&<section className="compare-tray"><header><strong>Selection comparison · {Math.min(selected.length,4)} of {selected.length}</strong><button className="text-link" onClick={()=>setSelected([])}>Clear</button></header><div>{selected.slice(0,4).map(id=>{const x=squad.find(v=>v.p.id===id);if(!x)return null;const l=ledger(s,s.world!.primary,id);return <article key={id}><button onClick={()=>onPlayer(id)}>{x.p.name}</button><small>{positionLabel(x.p.position)} · {x.age??'—'}</small><PlayerStars s={s} id={id}/><span>{Math.round(l?.minutes??0)}′ played · {x.form?.toFixed(2)??'Unrated'}</span><span>{x.r.sharpness}% sharp · {x.r.maxMinutes}′ limit</span><small>{x.available==='AVAILABLE'?x.r.status:x.available.replaceAll('_',' ')}</small><button className="text-link" onClick={()=>setSelected(ids=>ids.filter(k=>k!==id))}>Remove</button></article>})}</div></section>}<div className="world-table-wrap"><table className="world-table"><thead><tr><th><input type="checkbox" aria-label="Select visible players" checked={rows.length>0&&rows.every(x=>selected.includes(x.p.id))} onChange={e=>setSelected(e.target.checked?[...new Set([...selected,...rows.map(x=>x.p.id)])]:selected.filter(id=>!rows.some(x=>x.p.id===id)))}/></th>{['Player','Position','Age','Ability','Potential',...(view==='Performance'?['Apps','Starts','Min','Tries','Metres','Tackles','Rating']:view==='Readiness'?['Fitness','Sharpness','NPC','Super Rugby','Test','Limit']:view==='Contracts'?['Role','Annual salary','Expiry','Focus']:['Condition','Sharpness','Form','Morale','Role','Contract'])].map(x=><th key={x} scope="col">{columns[x]?<button onClick={()=>sortBy(columns[x])}>{x}{columns[x]===sort?(['name','position','age','contract','shirt'].includes(sort)!==reverse?' ↑':' ↓'):''}</button>:x}</th>)}</tr></thead><tbody>{rows.map(({p,c,r,age,form,available,shirt})=><tr key={p.id} data-selected={selected.includes(p.id)}><td><input type="checkbox" aria-label={`Select ${p.name} for review`} checked={selected.includes(p.id)} onChange={e=>setSelected(ids=>e.target.checked?[...ids,p.id]:ids.filter(id=>id!==p.id))}/></td><td><button title={positionLabel(p.position)+' · '+(worldAge(s,p)??'—')+' · '+s.management!.players[p.id].role+' · Right-click for actions'} onContextMenu={e=>{e.preventDefault();show({id:p.id,x:Math.max(0,Math.min(e.clientX,innerWidth-234)),y:Math.max(0,Math.min(e.clientY,innerHeight-270))})}} onClick={()=>onPlayer(p.id)}><span className="shirt14"  data-start={shirt>0&&shirt<16}>{shirt||'—'}</span> {p.name}</button>{available!=='AVAILABLE'&&<small>{available.replaceAll('_',' ')}</small>}</td><td>{positionLabel(p.position)}</td><td>{age??'—'}</td><td><PlayerStars s={s} id={p.id}/></td><td><PlayerStars s={s} id={p.id} potential/></td> {view==='Performance'?(()=>{const l=ledger(s,s.world!.primary,p.id);return <><td>{l?.apps??0}</td><td>{l?.starts??0}</td><td>{Math.round(l?.minutes??0)}</td><td>{l?.tries??0}</td><td>{l?.metres??0}</td><td>{l?.tackles??0}</td><td data-grade={form==null?'':form>=7?'good':form<6?'low':'mid'}>{form?.toFixed(2)??'—'}</td></>})():view==='Readiness'?<><td>{Math.round(s.condition[p.id].fitness)}%</td><td>{Math.round(r.sharpness)}%</td>{(['NPC','SR','Test'] as const).map(k=>{const level=playerReadiness(s,p.id,k);return <td key={k} className={level.ready?'d-positive':'d-warn'}>{level.status}</td>})}<td>{r.maxMinutes}′</td></>:view==='Contracts'?<><td>{c.role}</td><td>{c.clubId===s.teamId?'$'+c.salary.toLocaleString('en-NZ'):'Separate deal'}</td><td>{s.world!.primary==='NPC'?s.world!.provincialContracts?.[p.id]?.endYear??'—':c.contractEnd}</td><td>{c.focus}</td></>:<><td data-grade={r.condition>=90?'good':r.condition<70?'low':'mid'}>{r.condition}%</td><td>{r.sharpness.toFixed(0)}%<small>{r.status}</small></td><td data-grade={form==null?'':form>=7?'good':form<6?'low':'mid'}>{form?.toFixed(2)??'—'}</td><td>{Math.round(s.condition[p.id].morale)}</td><td>{c.role}</td><td>{s.world!.primary==='NPC'?s.world!.provincialContracts?.[p.id]?.endYear??'—':c.contractEnd}</td></>}</tr>)}</tbody></table>
 {!rows.length&&<div className="empty-state">No players match this view. <button onClick={reset}>Show all players</button></div>}
 </div>{selected.length>0&&<div className="inline-actions"><button className="secondary" onClick={()=>onPlayer(selected[0])}>Review first selected player</button><button className="secondary" onClick={()=>setSelected([])}>Clear selection</button></div>}</section>;
}
