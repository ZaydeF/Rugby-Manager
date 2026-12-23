'use client'
import {useState,useRef} from 'react'
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog'
import {catalog,ledger,registration,worldPlayers} from '@/lib/world/catalog'
import {positionLabel} from '@/lib/product/display'
import type {Season} from '@/lib/sim/types'
import type {NationalSquad} from '@/lib/world/types'
import {toNPC} from '@/lib/world/calendar'
import {dutyDescription} from '@/lib/world/representative'
import './architect142.css'

export function ProvincialStart({s,commit}:{s:Season;commit:(n:Season)=>void}){
 const [status,set]=useState(''),[error,warn]=useState(''),cancel=useRef(false)
 if(s.world!.primary!=='NPC'||!['preseason','SR','international'].includes(s.world!.phase)||s.activeMatch)return null
 async function holiday(){
 if(!confirm('Simulate up to the week before your first NPC fixture? Intervening days will advance without your input, including contract deadlines.'))return
 cancel.current=false;warn('');set('Preparing season…')
 try{
 const n=structuredClone(s)
 if(await toNPC(n,async(date,round)=>{set(date+' · Super Rugby round '+round);await new Promise(r=>setTimeout(r,10));return !cancel.current})&&!cancel.current)commit(n)
 }catch(e){warn((e as Error).message)}finally{set('')}
 }
 return <div className="bar142"><b>{error||'NPC career · Super Rugby is running in the background'}</b><button className="go142" disabled={!!status} onClick={()=>void holiday()}>Simulate to NPC week →</button>
 <Dialog open={!!status} onOpenChange={v=>{if(!v)cancel.current=true}}><DialogContent><DialogTitle>Preparing your NPC season</DialogTitle><DialogDescription>{status}</DialogDescription><progress/><button onClick={()=>{cancel.current=true}}>Cancel simulation</button></DialogContent></Dialog></div>
}
export function NationalCall({s,list,close,go,open}:{s:Season;list:NationalSquad;close:()=>void;go:(page:string)=>void;open:(id:string)=>void}){
 const players=new Map(worldPlayers(s).map(p=>[p.id,p])),team=(id?:string)=>catalog.teams.find(t=>t.id===id)?.name
 const own=(id:string)=>registration(s,id,s.world!.primary)?.teamId===s.teamId
 const selected=list.ids.filter(own),omitted=list.omissions.filter(x=>own(x.id))
 const [tab,set]=useState('The squad'),[focus,choose]=useState(selected.find(x=>list.newCaps.includes(x))??list.newCaps[0]??selected[0]??list.ids[0])
 const options=tab==='First selections'?list.newCaps:tab==='Recalls'?list.recalls:tab==='Omissions'?list.omissions.map(x=>x.id):tab==='Your club'?[...selected,...omitted.map(x=>x.id)]:list.ids
 const id=options.includes(focus)?focus:options[0],p=players.get(id),row=ledger(s,'SR',id,list.year)
 const badge=(x:string)=>list.newCaps.includes(x)?'NEW':list.recalls.includes(x)?'BACK':list.ids.includes(x)?'':'OUT'
 const action=(page:string)=>{close();go(page)}
 return <Dialog open onOpenChange={v=>{if(!v)close()}}><DialogContent className="call142 translate-x-0 translate-y-0" showCloseButton={false}>
 <header><div><small>NEW ZEALAND RUGBY　/　NATIONAL SELECTION　/　{list.year}</small><DialogTitle>ALL BLACKS <i>{list.year}</i></DialogTitle>
 <DialogDescription>{list.ids.length} selected　·　{list.newCaps.length} first selections　·　{list.recalls.length} recalls</DialogDescription></div>
 <svg aria-hidden viewBox="0 0 180 120"><g fill="#dae4e9"><path d="M8 117 Q80 30 168 5 Q79 37 15 118Z"/>{Array.from({length:12},(_,i)=>{const x=26+i*11,y=99-12*i+.38*i*i,a=1-i*.058;return <g key={i} transform={`translate(${x} ${y}) scale(${a}) rotate(${i*3-38})`}><path d="M0 0Q-17 -18 0 -55 Q7 -25 0 0 M3 2Q25 0 43 19 Q19 19 3 2"/></g>})}</g></svg></header>
 <nav>{['The squad','First selections','Recalls','Omissions','Your club'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>set(t)}>{t}</button>)}</nav>
 <div className="callbody142"><main>{['prop','hooker','lock','loose_forward','scrum_half','fly_half','center','outside_back'].map(pos=>{
 const ids=options.filter(x=>players.get(x)?.position===pos)
 return ids.length?<section key={pos}><h3>{positionLabel(pos)} <span>{ids.length}</span></h3>{ids.map(x=><button key={x} aria-pressed={x===id} onClick={()=>choose(x)}><b>{players.get(x)?.name}</b><em>{badge(x)}</em><small>{team(registration(s,x,'SR')?.teamId)??team(registration(s,x,'NPC')?.teamId)??'Unattached'}</small></button>)}</section>:null
 })}{!options.length&&<p>No players in this group.</p>}</main>
 <aside>{p&&<><small>{badge(id)==='NEW'?'FIRST SELECTION':badge(id)==='OUT'?'MISSED SELECTION':badge(id)==='BACK'?'RECALLED':'NATIONAL SQUAD'}</small><h2>{p.name}</h2><p>{positionLabel(p.position)} · {team(registration(s,id,'NPC')?.teamId)??'No provincial club'}</p>
 {row&&<div>{row.apps} SR games　·　{row.tries} tries　·　{Math.round(row.minutes)} min</div>}<p>{list.reasons[id]??list.omissions.find(x=>x.id===id)?.reason}</p>
 <button onClick={()=>{close();open(id)}}>View player ↗</button></>}
 <hr/><small>{team(s.teamId)} · CLUB IMPACT</small><h2>{selected.length} selected</h2>{selected.map(x=><button key={x} onClick={()=>{choose(x);set('Your club')}}>{players.get(x)?.name}<small>{dutyDescription(s,x)||'Selected for New Zealand'}</small></button>)}
 {!selected.length&&<p>No call-ups from your club this time.</p>}
 {omitted.length>0&&<p>Not retained: {omitted.map(x=>players.get(x.id)?.name).join(', ')}</p>}
 </aside></div>
 <footer><button onClick={()=>action('All Blacks')}>International duty</button><button onClick={()=>action('Selection')}>Review cover</button><button className="go142" onClick={close}>Continue to career →</button></footer>
 </DialogContent></Dialog>
}
