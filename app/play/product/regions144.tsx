'use client'
import {useState,useMemo} from 'react'
import {positionLabel} from '@/lib/product/display'
import {downloadCareer} from '@/lib/sim/save'
import {unions} from "@/lib/world/cups144"
import {currentLine,evidence,districts,enableRegions,followLocal,regionalPool,requestFile,type Line,type Pyramid} from '@/lib/world/pyramid144'
import {worldPlayers,worldAge} from '@/lib/world/catalog'
import type {Season} from '@/lib/sim/types'
import './regions144.css'

type Props={s:Season;open:(id:string)=>void;mutate:(fn:(s:Season)=>void)=>void}
const average=(r?:Line)=>r?.apps?(r.ratings/(r.apps*10)).toFixed(2):'—'
const sizes={Small:260,Standard:520,Large:780}
export function Regions(props:Props){
 const {s,mutate}=props
 const [size,set]=useState<Pyramid['size']>('Standard')
 if(s.world!.regional)return <Board {...props}/>
 return <section className="panel enable144">
 <small>RECRUITMENT　/　NEW ZEALAND</small><h2>Regional club rugby</h2>
 <p>Follow players from 26 districts, compare club performances and refer three prospects each season. A referral makes the player available to every club.</p>
 <div>{(Object.keys(sizes) as Array<keyof typeof sizes>).map(k=><button key={k} aria-pressed={size===k} onClick={()=>set(k)}><b>{k}</b>{sizes[k]} local players</button>)}</div>
 <p>Expansion starts with the next eligible round. Club appearances run during Super Rugby rounds 5–14. No results are added for past weeks. These are fictional regional players, not official union squads.</p>
 <button className="primary" disabled={!!s.activeMatch} onClick={()=>{downloadCareer(s);mutate(n=>enableRegions(n,size))}}>Export backup & enable {size.toLowerCase()} pool</button>
 <p>{s.activeMatch?'Finish the current match before expanding.':'Optional for existing careers. Restore your exported backup to go back.'}</p>
 </section>
}

export function ClubHistory({s,id}:{s:Season;id:string}){
 const history=s.world!.regional?.history[id]
 const reps=s.world!.regional?.heart?.filter(h=>h.players[id])??[]
 return <>{reps.length>0&&<section className="history144"><h3>Heartland Championship</h3>{[...reps].reverse().map(h=>{
  const r=h.players[id]
  return <div key={h.year}><b>{h.year} · {unions[r.team]}</b><span>{r.apps} games · {r.minutes} min · {r.tries} tries · {r.points} points · {(r.ratings/r.apps/10).toFixed(2)} avg</span></div>
 })}</section>}{!!history?.length&&<section className="history144"><h3>Regional club record</h3>
 {[...history].reverse().map(r=><div key={r.year}><b>{r.year} · {r.region}</b><span>{r.apps} games · {r.minutes} min · {r.tries} tries · {average(r)} avg</span></div>)}</section>}</>
}

function Board({s,mutate,open}:Props){
 const db=s.world!.regional!
 const [scope,filter]=useState('All players'),[region,area]=useState('All districts'),[pos,role]=useState('All positions')
 const [q,search]=useState(''),[id,select]=useState(''),[youth,age]=useState(false)
 const [order,rank]=useState('Form')
 const pool=useMemo(()=>{
  const rows=regionalPool(s),seen=new Set(rows.map(p=>p.id))
  for(const p of worldPlayers(s)){
   if(seen.has(p.id)||!db.regions[p.id]||s.world!.players[p.id].retired)continue
   if(!(db.following.includes(p.id)||db.reports.includes(p.id)||db.breakouts.includes(p.id)))continue
   rows.push({id:p.id,name:p.name,position:p.position,age:worldAge(s,p)??0,region:db.regions[p.id],injured:s.condition[p.id].injuryWeeks,local:false})
  }
  return rows.map(p=>({...p,line:currentLine(db,p.id),watched:db.following.includes(p.id),publicFile:db.breakouts.includes(p.id),referred:db.reports.includes(p.id)}))
 },[s,db])
 const score=(row:typeof pool[number])=>{
  const r=row.line
  if(!r)return -1
  return order==='Minutes'?r.minutes:order==='Tries'?r.tries:order==='Tackles'?r.tackles:order==='Metres'?r.metres:(r.ratings+130)/(r.apps+2)
 }
 const rows=pool.filter(p=>(scope==='All players'||(scope==='Watching'?p.watched:scope==='Discoveries'?p.publicFile:p.referred))&&
 (region==='All districts'||p.region===region)&&(pos==='All positions'||p.position===pos)&&(!youth||p.age<23)&&p.name.toLowerCase().includes(q.toLowerCase().trim()))
 .sort((a,b)=>score(b)-score(a)||a.name.localeCompare(b.name))
 const p=rows.find(x=>x.id===id)??rows[0],line=p?.line,ready=!!p&&evidence(db,p.id)>=3
 const games=Math.max(0,db.through-4)
 const reset=()=>{area('All districts');role('All positions');age(false);search('');select('')}
 return <section className="regional144">
 <header><div><small>NEW ZEALAND　 /　 {s.year}</small><h2>Regional club rugby</h2></div>
 <div><b>{pool.length}</b><small>Players</small></div>
 <div><b>{games} / 10</b><small>Rounds elapsed</small></div>
 <div><b>{3-db.reports.length} / 3</b><small>Referrals left</small></div></header>
 <nav>{['All players','Watching','Discoveries','My referrals'].map(t=><button key={t} aria-pressed={t===scope} onClick={()=>{filter(t);reset()}}>{t}{t==='Watching'?' · '+db.following.length:t==='Discoveries'?' · '+db.breakouts.length:''}</button>)}</nav>
 <div className="filter144"><input aria-label="Find regional player" value={q} placeholder="Find a player" onChange={e=>search(e.target.value)}/>
 <select aria-label="District" value={region} onChange={e=>area(e.target.value)}>{['All districts',...districts].sort().map(x=><option key={x}>{x}</option>)}</select>
 <select aria-label="Position" value={pos} onChange={e=>role(e.target.value)}><option>All positions</option>{[...new Set(pool.map(p=>p.position))].sort().map(x=><option value={x} key={x}>{positionLabel(x)}</option>)}</select>
 <label><input type="checkbox" checked={youth} onChange={e=>age(e.target.checked)}/> Under 23</label>
 <select aria-label="Sort regional players" value={order} onChange={e=>rank(e.target.value)}>{['Form','Minutes','Tries','Tackles','Metres'].map(x=><option value={x} key={x}>By {x.toLowerCase()}</option>)}</select>
 <button onClick={reset}>Clear filters</button></div>
 <div className="grid144">
 <div className="list144"><table><thead><tr>{['Player','District','Age','Apps','Min','Tries','Tkl','Metres','Avg'].map(k=><th key={k}>{k}</th>)}</tr></thead>
 <tbody>{rows.map(x=><tr key={x.id} data-active={p===x} onClick={()=>select(x.id)}>
 <td><button onClick={()=>select(x.id)}>{x.watched?'★ ':''}{x.name}</button><small>{positionLabel(x.position)}{x.injured?' · Injured':''}</small></td>
 <td>{x.region}</td><td>{x.age||'—'}</td><td>{x.line?.apps??0}</td><td>{x.line?.minutes??0}</td><td>{x.line?.tries??'—'}</td><td>{x.line?.tackles??'—'}</td><td>{x.line?.metres??'—'}</td><td><b>{average(x.line)}</b></td>
 </tr>)}</tbody></table>
 {!rows.length&&<p>{scope==='Discoveries'?'Public reports arrive after Super Rugby rounds 9 and 14.':scope==='Watching'?'Watch players to follow their progress here.':scope==='My referrals'?'Your referrals this season will appear here.':'No matches. Try clearing your filters.'}</p>}</div>
 <aside>{p&&<><small>{p.referred?'REFERRED':p.publicFile?'PUBLIC DISCOVERY':p.local?'REGIONAL PLAYER':'SENIOR FILE'}</small>
 <h3>{p.name}</h3><p>{positionLabel(p.position)} · {p.age} years · {p.region}</p>
 <button disabled={!p.watched&&(db.following.length>=30||!p.local&&!!s.management?.players[p.id].clubId)} onClick={()=>mutate(n=>followLocal(n,p.id))}>{p.watched?'★ Watching · remove':'+ Watch player'} ({db.following.length}/30)</button>
 <hr/><b>{p.injured?'Injured · '+p.injured+' weeks':!line?'Awaiting an appearance':!ready?'Limited evidence':line.minutes>=300?'Established sample':'Early evidence'}</b>
 {line&&<p>{line.minutes} minutes · {line.tries} tries<br/>{(line.tackles*80/line.minutes).toFixed(1)} tackles and {Math.round(line.metres*80/line.minutes)} metres per 80 minutes.</p>}
 {p.local?<><p>Refer after three club or Heartland appearances to open a full player file. Rivals can approach him too. This uses one of your three referrals.</p>
 <button className="primary" disabled={!!s.activeMatch||!ready||db.reports.length>=3} onClick={()=>mutate(n=>requestFile(n,p.id))}>{!ready?'Needs '+(3-evidence(db,p.id))+' more games':db.reports.length<3?'Refer to recruitment →':'No referrals left'}</button></>:<button className="primary" onClick={()=>open(p.id)}>Open player file →</button>}
 <ClubHistory s={s} id={p.id}/></>}
 <p>Club rounds run during Super Rugby rounds 5–14. Form ranking tempers small samples with two average games. Ratings reflect club rugby only.</p></aside>
 </div></section>
}
