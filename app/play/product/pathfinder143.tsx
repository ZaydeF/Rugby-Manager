import {useMemo,useState} from 'react'
import {outsideSquads} from '@/lib/world/pathfinder143'
import {positionLabel} from '@/lib/product/display'
import type {Season} from '@/lib/sim/types'
import {initMarket} from '@/lib/market/state'
export function Pathfinder({s,open,mutate}:{s:Season;open:(id:string)=>void;mutate:(fn:(s:Season)=>void)=>void}){
 const [status,set]=useState('All'),[pos,change]=useState('All'),[young,restrict]=useState(false),[q,search]=useState('')
 const all=useMemo(()=>outsideSquads(s),[s])
 const rows=all.filter(x=>(status==='All'||x.status===status)&&(pos==='All'||x.position===pos)&&(!young||(x.age??99)<23)&&[x.name,x.club].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
 .sort((a,b)=>(b.evidence?.year??0)-(a.evidence?.year??0)||(b.evidence?.line?.minutes??0)-(a.evidence?.line?.minutes??0)||a.name.localeCompare(b.name))
 const list=s.market?.shortlist??[]
 return <section className="panel path143">
 <h2>Outside {s.world!.primary==='SR'?'Super Rugby':'the NPC'}</h2>
 <p>Players without a current registration in your competition. Other contracts and eligibility still apply. Showing the latest available senior or U21 season from this year or last.</p>
 <div className="inline-actions">{['All',s.world!.primary==='SR'?'NPC only':'SR only','Unattached','Contracted'].map(k=><button className={k===status?'primary':'secondary'} key={k} onClick={()=>set(k)}>{k} · {all.filter(x=>k==='All'||x.status===k).length}</button>)}
 <input placeholder="Find player or club" value={q} onChange={e=>search(e.target.value)}/>
 <select aria-label="Position" value={pos} onChange={e=>change(e.target.value)}><option value="All">All positions</option>{Array.from(new Set(all.map(x=>x.position))).sort().map(k=><option key={k} value={k}>{positionLabel(k)}</option>)}</select>
 <label><input type="checkbox" checked={young} onChange={e=>restrict(e.target.checked)}/> Under 23</label></div>
 <small>{rows.length} players · most recent season, then minutes played</small>
 <div className="results143"><table><thead><tr>{['Player','Age','Position','Registration','Evidence','Min','Tries','Rating','Watch'].map(h=><th key={h}>{h}</th>)}</tr></thead>
 <tbody>{rows.map(x=>{
 const line=x.evidence?.line,seen=list.includes(x.id)
 return <tr key={x.id}><td><button onClick={()=>open(x.id)}>{x.name} ↗</button></td><td>{x.age??'—'}</td><td>{positionLabel(x.position)}</td><td>{x.club??x.status}{x.talking?' · In talks':''}</td><td>{x.evidence?x.evidence.year+' '+x.evidence.comp:'—'}</td><td>{line?Math.round(line.minutes):'—'}</td><td>{line?.tries??'—'}</td><td>{line?.apps?(line.ratings/line.apps).toFixed(2):'—'}</td><td><button className="secondary" disabled={!seen&&list.length>=1000} onClick={()=>mutate(n=>{const market=initMarket(n);market.shortlist=market.shortlist.includes(x.id)?market.shortlist.filter(id=>id!==x.id):[...market.shortlist,x.id]})}>{seen?'Remove':'+ Shortlist'}</button></td></tr>
 })}</tbody></table></div>
 {!rows.length&&<p>No matching players. Look again after contract expiry or change a filter.</p>}</section>
}
