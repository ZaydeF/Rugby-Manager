import {useState} from 'react';
import type {Season} from '@/lib/sim/types';
import {worldPlayers,registration,availability} from '@/lib/world/catalog';
import {positionLabel} from '@/lib/product/display';
import {ensurePulse,setCaptain} from '@/lib/world/pulse';
import {canPraise,links,praise,renewal12,replies,reply,standing,traits} from '@/lib/world/room12';
import {nameOf} from '@/lib/world/living';
import './room12.css';

type Props={s:Season;mutate:(fn:(n:Season)=>void)=>void;onPlayer:(id:string)=>void};
const band=(v:number)=>v>=65?'Strong':v>=58?'Steady':v>=52?'Wary':'Strained';
const grade=(v:number)=>v>=70?'High':v<50?'Low':'Moderate';
export function RoomPlans({s,go}:{s:Season;go:()=>void}){
 const plans=Object.entries(s.world!.room?.people??{}).filter(([id,r])=>r.plan&&registration(s,id,s.world!.primary)?.teamId===s.teamId);
 if(!plans.length)return null;
 const all=worldPlayers(s);
 return <div className="plans12">{plans.map(([id,r])=>{
  const index=s.selection.indexOf(id),q=r.plan!;
  return <button key={id} onClick={go}><b>{all.find(x=>x.id===id)?.name}</b> · {availability(s,id)!=='AVAILABLE'?'Paused':index<0?'Outside 23':'#'+(index+1)} · {q.target==='Minutes'?Math.ceil(40-q.minutes)+' min owed':'20+ minutes · 7.0 target'} · {3-q.games} eligible games left →</button>
 })}</div>
}
export default function SquadDynamics({s,mutate,onPlayer}:Props){
 const [focus,select]=useState(''),[filter,setFilter]=useState('All'),[query,search]=useState('');
 const w=s.world!,pulse=ensurePulse(s),room=w.room,people=room?.people??{},all=worldPlayers(s),names=new Map(all.map(p=>[p.id,p.name]));
 const priority=(id:string)=>people[id]?.ask?0:people[id]?.plan?1:people[id]?.rival?2:standing(s,id)!=='Squad'?3:4;
 const own=all.filter(p=>registration(s,p.id,w.primary)?.teamId===s.teamId).sort((a,b)=>priority(a.id)-priority(b.id)||a.name.localeCompare(b.name));
 const visible=own.filter(p=>(filter==='All'||filter==='Meetings'&&priority(p.id)<=1||filter==='Leaders'&&standing(s,p.id)!=='Squad'||filter==='At risk'&&((people[p.id]?.trust??60)<58||people[p.id]?.rival))&&p.name.toLowerCase().includes(query.toLowerCase()));
 const player=visible.find(x=>x.id===focus)??visible[0],id=player?.id,r=people[id];
 const meetings=own.filter(x=>people[x.id]?.ask).length,plans=own.filter(x=>people[x.id]?.plan).length;
 const group=id?links(s,id):[],cost=id?Math.round((renewal12(s,id,s.teamId)-1)*1000)/10:0;
 const log=room?.log.filter(x=>x.id===id)??[],concerns=s.management!.concerns.filter(c=>own.some(p=>p.id===c.playerId)&&c.status==='open');
 return <div className="room12">
 <header><div><small>{nameOf(s.teamId)} / {s.year}</small><h2>Dressing room</h2></div>
 <div><small>Meetings</small><strong>{meetings}</strong></div><div><small>Open plans</small><strong>{plans}</strong></div><div><small>Morale</small><strong>{Math.round(own.reduce((n,p)=>n+s.condition[p.id].morale,0)/Math.max(1,own.length))}%</strong></div>
 {(['captain','vice'] as const).map(role=><label key={role}><small>{role==='captain'?'Captain':'Vice-captain'}</small><select aria-label={role==='captain'?'Club captain':'Club vice-captain'} disabled={!!s.activeMatch} value={pulse[role]} onChange={e=>mutate(n=>setCaptain(n,e.target.value,role))}><option value="">Not appointed</option>{own.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>)}</header>
 <details className="trend141"><summary>Leadership &amp; mentoring · {own.filter(p=>people[p.id]?.mentor).length} / 3 pairs</summary>
 {['Captain','Vice-captain','Senior voice'].map(rank=><div className="log141" key={rank}><b>{rank}</b><div>{own.filter(p=>standing(s,p.id)===rank).map(p=><button key={p.id} onClick={()=>onPlayer(p.id)}>{p.name}</button>)}</div></div>)}
 {own.filter(p=>people[p.id]?.mentor).map(p=><div key={p.id} className="log141"><button onClick={()=>onPlayer(people[p.id].mentor!)}>{names.get(people[p.id].mentor!)}</button> → <button onClick={()=>onPlayer(p.id)}>{p.name}</button><span>{people[p.id].sessions??0} / 6 credits</span></div>)}
 <p>Choose a player aged 24 or younger and open Relationships to assign a mentor.</p></details>
 <div className="roomGrid"><section>
 <nav>{['All','Meetings','Leaders','At risk'].map(k=><button key={k} aria-pressed={filter===k} onClick={()=>{setFilter(k);select('')}}>{k}</button>)}</nav>
 <input type="search" placeholder="Find squad player" aria-label="Find squad player" value={query} onChange={e=>search(e.target.value)}/>
 <div className="rlist">{visible.map(x=>{const a=people[x.id];return <button key={x.id} aria-pressed={x.id===id} onClick={()=>select(x.id)}><div>{x.name}<small>{positionLabel(x.position)} · {standing(s,x.id)==='Squad'?s.management!.players[x.id].role:standing(s,x.id)}</small></div><b data-ask={!!a?.ask}>{a?.ask?'Wants a chat':a?.plan?a.plan.games+' / 3 games':a?.rival?'Interest':band(a?.trust??60)}</b></button>})}</div>
 </section>
 {player?<article>
 <div className="rtitle"><div><small>{standing(s,id)} · {s.management!.players[id].role} · {positionLabel(player.position)}</small><h2>{player.name}</h2></div><button onClick={()=>onPlayer(id)}>Profile ↗</button></div>
 <div className="rstats">{Object.entries({Trust:band(r?.trust??60),Respect:band(r?.respect??60),Morale:Math.round(s.condition[id].morale)+'%',Renewal:cost?(cost>0?'+':'')+cost+'%':'Neutral'}).map(([k,v])=><div key={k}><small>{k}</small><b>{v}</b></div>)}</div>
 <div className="rminutes"><small>Available matches · minutes</small>{r?.window.map((n,i)=><b key={i} data-zero={n===0}>{n}′</b>)}{!r?.window.length&&<small>Awaiting first match</small>}</div>
 {r?.ask?<div className="rmeeting"><small>Private meeting · {3-r.wait} eligible games to reply</small><h3>“{r.ask}”</h3>
 {replies.map((x,i)=><button key={x} disabled={!!s.activeMatch} onClick={()=>mutate(n=>reply(n,id,x))}><b>{x}</b><small>{['Be honest about rotation. No guarantee.','40 total minutes across three available games.','Give one 20-minute appearance. A 7.0 earns recognition.'][i]}</small></button>)}</div>:
 r?.plan?<div className="rmeeting"><small>Agreement · {3-r.plan.games} eligible games left</small><h3>{r.plan.target==='Minutes'?Math.max(0,Math.ceil(40-r.plan.minutes))+' minutes still owed':'20 minutes and a 7.0 rating'}</h3><p>{r.last}</p><p>Assistant selection can favour a close bench option. Check the 23 yourself before kick-off.</p>{availability(s,id)!=='AVAILABLE'&&<p>Review paused while unavailable.</p>}</div>:<div className="rmeeting"><small>Latest conversation</small><p>{r?.last||'No concerns raised. Routine rotation is expected.'}</p>
 {canPraise(s,id)&&<button onClick={()=>mutate(n=>praise(n,id))}>Praise last performance →</button>}</div>}
 {!!s.activeMatch&&<p>Complete your match to hold a conversation.</p>}
  {standing(s,id)!=='Squad'&&group.length>0&&<p>As a leader, keeping or breaking an agreement can affect the morale of the teammates below.</p>}
 {r?.rival&&<p>Transfer watch · {nameOf(r.rival)} have shown interest. No confirmed deal.</p>}
 <h3>Personality <small>Simulated for this career</small></h3>
 <div className="rstats">{Object.entries(traits(s,id)).map(([k,v])=><div key={k}><small>{k}</small><b>{grade(v)}</b></div>)}</div>
 <h3>Playing connections <small>Last eight club matches</small></h3>
 {group.length?group.map(([other,n])=><button key={other} onClick={()=>{search('');setFilter('All');select(other)}}>{names.get(other)} · {n} shared games ↗</button>):<p>Two shared appearances of 20 minutes each establish a connection.</p>}
 <details><summary>Conversation history · {log.length}</summary>{log.map((x,i)=><p key={i}><b>{x.date} · {nameOf(x.club)} · {x.kind}</b><br/>{x.text}</p>)}</details>
 </article>:<article><p>No players match this view.</p><button onClick={()=>{search('');setFilter('All')}}>Show squad</button></article>}</div>
 {!!concerns.length&&<section>Other concerns · {concerns.map(c=><button key={c.id} onClick={()=>onPlayer(c.playerId)}>{names.get(c.playerId)} · {c.message}</button>)}</section>}
 </div>
}
