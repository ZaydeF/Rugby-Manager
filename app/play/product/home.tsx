import {race} from '@/lib/world/race11';
import {brief,mustChoose} from '@/lib/world/manager';
import {Form11,Stadium} from './press11';
import {kitStyle} from '../team-kit';
import {Week} from './week';
import './desk14.css';
import {useEffect,useRef,useMemo,useState} from 'react';
import type {Season} from '@/lib/sim/types';
import {catalog,worldPlayers,availability,registration} from '@/lib/world/catalog';
import {calendarDate,matchDue} from '@/lib/world/calendar';
import {boardReport,ensurePulse,selectionDilemmas} from '@/lib/world/pulse';
import {needsReply} from '@/lib/market/state';
import {playerReadiness} from '@/lib/world/readiness';

const club=(id:string)=>catalog.teams.find(t=>t.id===id)?.name??'Club';
export default function ProductHome({s,navigate,onPlayer}:{s:Season;navigate:(tab:string)=>void;onPlayer:(id:string)=>void}){
 const model=useMemo(()=>{const date=calendarDate(s),p=ensurePulse(s),board=boardReport(s),next=s.fixtures.filter(f=>!f.result&&[f.home,f.away].includes(s.teamId)).sort((a,b)=>a.date.localeCompare(b.date))[0],all=worldPlayers(s),ids=all.filter(p=>registration(s,p.id,s.world!.primary)?.teamId===s.teamId).map(p=>p.id),days=next?Math.max(0,Math.ceil((Date.parse(next.date.slice(0,10))-Date.parse(date))/86400000)):null,threads=(s.market?.threads??[]).filter(t=>needsReply(s,t)),dilemmas=selectionDilemmas(s),ready=ids.filter(id=>availability(s,id)==='AVAILABLE'&&playerReadiness(s,id).ready).length;
 const actions:{id:string;title:string;detail:string;route?:string;player?:string;urgent?:boolean}[]=[];
 if(s.activeMatch)actions.push({id:'active',title:s.activeMatch.finished?'Review the match result':'Return to your match',detail:s.activeMatch.finished?'Confirm the result to continue into recovery.':'Playback is paused when you leave the match centre.',route:'Match',urgent:true});
 else if(s.world!.phase==='offseason')actions.push({id:'window',title:'Review transfer-window business',detail:`Day ${s.market?.windowDay??0} of 42 · Review offers and expiring contracts`,route:'RecruitInbox'});
 else if(next)actions.push({id:'selection',title:matchDue(s)?'Name your 23 for today’s match':`Prepare for ${club(next.home===s.teamId?next.away:next.home)}`,detail:`${days===0?'Today':days+' days'} · ${next.venue} · ${s.world!.primary}`,route:matchDue(s)?'Matchday':'Preparation',urgent:(days??9)<=1});
 for(const project of s.clubIdentity?.projects??[])if(project.opened===s.year&&project.missed>=2)actions.push({id:'project-'+project.id,title:(all.find(p=>p.id===project.id)?.name??'Prospect')+' needs minutes',detail:project.missed+' opportunities below 20 minutes · compare senior places',route:'Coaching',urgent:project.missed>=3});
 if(!s.world!.classes?.some(x=>x.year===s.year&&x.picks.length)&&!s.activeMatch)actions.push({id:'scholarships',title:'Scout the '+s.year+' scholarship class',detail:'Eight prospects · three trials · two places',route:'Intake'});
 const expiring=ids.filter(id=>s.management!.players[id]?.clubId===s.teamId&&s.management!.players[id].contractEnd<=s.year&&!s.managerPlans?.releaseAtExpiry.includes(id));
 if(expiring.length)actions.push({id:'expire',title:expiring.length+' contracts expire this season',detail:'Review renewals or delegate proposals and approvals in Staff.',route:'Contracts',urgent:s.world!.phase==='offseason'});
 for(const t of threads.slice(0,2))actions.push({id:t.id,title:'Contract response requires your decision',detail:`${all.find(p=>p.id===t.playerId)?.name??'Player'} · ${Math.max(0,t.expires-(s.market?.day??0))} market days remaining`,route:'RecruitInbox',urgent:t.expires-(s.market?.day??0)<=1});
 for(const d of (s.world!.phase==='offseason'?[]:dilemmas).slice(0,2))actions.push({id:d.id+d.title,title:d.title,detail:d.text,player:d.id});
 const stories=[...p.stories].filter(x=>x.clubs.includes(s.teamId)||x.important).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,4);
 return {date,board,next,days,actions:actions.sort((a,b)=>Number(!!b.urgent)-Number(!!a.urgent)),stories,ready,ids,form:s.standings.find(r=>r.id===s.teamId)?.form.slice(-5).join(' ')||'No matches played'};
 },[s]);
 const f=model.next;
 const squad=new Map(worldPlayers(s).map(p=>[p.id,p]));
 const dates=s.fixtures.filter(g=>!g.result&&[g.home,g.away].includes(s.teamId)).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,4);
 const [list,setList]=useState('Priorities'),[xi,setXi]=useState(false);
 const table=race(s),m=s.world!.manager,b=m?brief(s):null;
 const review=m?.history.find(h=>h.year===s.year);
 const start=Math.max(0,Math.min(table.index-2,table.rows.length-5));
 const off=s.world!.phase==='offseason',actions=[...model.actions];
 if(off&&m&&!m.next&&!mustChoose(s))actions.unshift({id:'vacancies',title:'Coaching market open',detail:'Compare vacancies before the season changes',route:'Manager'});
 if(mustChoose(s)||m?.warning&&!m.next&&!m.history.some(h=>h.year===s.year))actions.unshift({id:'manager',title:off?'Secure next season’s contract':'Board ultimatum',detail:off?'Choose a job before advancing to next season':m!.warning!,route:'Manager',urgent:true});
 for(const [id,r] of Object.entries(s.world!.room?.people??{}))if(r.plan&&model.ids.includes(id)){
  const due=3-r.plan.games,available=availability(s,id)==='AVAILABLE';
  actions.unshift({id:'plan-'+id,title:squad.get(id)?.name+' · '+(r.plan.target==='Minutes'?Math.ceil(40-r.plan.minutes)+' min owed':'Form challenge'),detail:(available?due+' eligible matches left':'Paused · unavailable')+' · Review selection',route:'Selection',urgent:available&&due===1});
 }
 const conversations=Object.entries(s.world!.room?.people??{}).filter(([id,r])=>r.ask&&model.ids.includes(id));
 if(conversations.length)actions.unshift({id:'meet',title:conversations.length===1?squad.get(conversations[0][0])?.name+' wants a meeting':conversations.length+' private meetings',detail:'Review playing time before the next match',route:'Dynamics',urgent:true});
 const leadership=s.careerIdentity?.setup.manager;
 const last=s.fixtures.filter(x=>x.result&&[x.home,x.away].includes(s.teamId)).at(-1);
 const desk=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const node=desk.current, parent=node?.parentElement;
  if(!node||!parent)return;
  const size=()=>{
   const offset=node.getBoundingClientRect().top-parent.getBoundingClientRect().top+parent.scrollTop;
   node.style.setProperty('--desk-offset',Math.max(0,Math.round(offset))+'px');
  };
  size();
  const observer=new ResizeObserver(size);
  observer.observe(parent);
  if(node.previousElementSibling)observer.observe(node.previousElementSibling);
  return ()=>observer.disconnect();
 },[s]);
 actions.sort((a,b)=>Number(!!b.urgent)-Number(!!a.urgent));
 return <div className="desk14" ref={desk}>
 <div className="fixture14">
 <Stadium/>
 <header>{s.world!.primary==='SR'?'Super Rugby Pacific':'NPC'} · {f?f.round>(table.cut===6?16:10)?f.stage:'Round '+f.round:s.year}<b>{s.activeMatch?'Match in progress':f?model.days===0?'Match day':model.days+(model.days===1?' day':' days')+' to kick-off':off?'Transfer window':'Season review'}</b></header>
 {f?<div className="duel14">{[f.home,f.away].map(id=><div key={id} style={kitStyle(id)}>
 <svg viewBox="0 0 110 100" aria-hidden="true"><path fill="var(--kit)" stroke="#ffffff55" d="M36 4 9 15 1 42 21 50 26 38 25 96 85 96 84 38 89 50 109 42 101 15 74 4Z"/><path d="M36 4 Q55 38 74 4M4 36L23 44M87 44L106 36" stroke="var(--kit-trim)" strokeWidth="6" fill="none"/><path fill="var(--kit-trim)" d="M63 29h11v9l-5 4-6-4z"/><path fill="#0002" d="M26 48 32 89 85 96H25Z"/></svg>

 <div><strong>{club(id)}</strong><Form11 form={table.rows.find(x=>x.id===id)?.form??[]}/></div></div>)}
 <i>{s.activeMatch?s.activeMatch.teams.map(t=>t.stats.score).join(' : '):'VS'}</i></div>:<div className="end14"><strong>{club(s.teamId)}</strong>{table.status} · {table.row.wins} wins in {table.row.played} league matches</div>}
 <footer>{f?new Date(f.date).toLocaleDateString('en-NZ',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})+'   /   '+f.venue:last?'Last result · '+last.result!.teams.map(t=>t.name+' '+t.stats.score).join(' – '):club(s.teamId)}
 <button onClick={()=>navigate(s.activeMatch?'Match':f?'Matchday':'History')}>{s.activeMatch?'Resume match':f?'Match centre':'Season review'} →</button></footer></div>
 <section className="card14 ladder14"><h3>Standings · {table.row.wins}W / {table.row.played}P <button onClick={()=>navigate('Table')}>Full table ↗</button></h3>
 {table.rows.slice(start,start+5).map((r,i)=><div key={r.id} style={kitStyle(r.id)} className={r.id===s.teamId?'ours14':''}><small>{start+i+1}</small><b>{r.name}</b><span>{r.played} P</span><strong>{r.points} pts</strong></div>)}
 <button onClick={()=>navigate('Table')}>{table.status} →</button></section>
 <div className="strip14"><Week s={s} go={navigate}/></div>
 <section aria-label="Manager’s desk" className="card14 tasks14"><h3>{['Priorities','Fixtures','News'].map(x=><button key={x} aria-label={x==='Fixtures'?'Next fixtures':undefined} aria-pressed={list===x} onClick={()=>setList(x)}>{x}{x==='Priorities'?' · '+actions.length:''}</button>)}<button onClick={()=>navigate('Inbox')}>Inbox ↗</button></h3>
 {list==='Priorities'?actions.length?actions.map(a=><button key={a.id} data-hot={a.urgent} title={a.detail} onClick={()=>a.player?onPlayer(a.player):navigate(a.route??'Inbox')}><span>{a.title}</span><small>{a.detail}</small></button>):<p>No decisions due today.</p>:list==='Fixtures'?dates.length?dates.map(g=><button key={g.id} onClick={()=>navigate('Schedule')}>{club(g.home===s.teamId?g.away:g.home)} · {g.home===s.teamId?'Home':'Away'}<small>{g.date.slice(0,10)} · {g.venue}</small></button>):<p>No further fixtures scheduled.</p>:model.stories.length?model.stories.map(x=><button key={x.id} onClick={()=>x.players[0]&&squad.has(x.players[0])?onPlayer(x.players[0]):navigate('Inbox')}>{x.title}<small>{x.date} · {x.text}</small></button>):<p>No club news yet.</p>}</section>
 <section className="card14 lineup14"><h3>{xi?'Replacements':'Starting XV'}<button onClick={()=>setXi(!xi)}>{xi?'Starting XV':'Bench'} ⇄</button><button onClick={()=>navigate('Selection')}>Edit ↗</button></h3>
 <div>{s.selection.slice(xi?15:0,xi?23:15).map((id,i)=>{const p=squad.get(id),r=p&&playerReadiness(s,id);return <button key={i} title={p&&r?p.name+' · '+r.condition+'% condition · '+r.sharpness+'% sharp · '+r.maxMinutes+' min limit':undefined} disabled={!p} onClick={()=>onPlayer(id)}><small>{i+(xi?16:1)}</small><span>{p?.name??'Unfilled'}</span><b title={r?(r.ready?'Ready':'Review readiness')+' · '+r.sharpness+'% sharp':undefined} data-risk={!r||!r.ready||availability(s,id)!=='AVAILABLE'}>{!r?'—':availability(s,id)!=='AVAILABLE'?'Out':r.condition+'%'}</b></button>})}</div></section>
 <section className="card14 board14"><h3>Club targets<button onClick={()=>navigate('Manager')}>Manager ↗</button></h3>
 <strong>{club(s.teamId)}</strong>
 <small>{leadership&&leadership.firstName+' '+leadership.lastName+' · '}{m?m.skill+' · '+m.deal.end:'Open career · review contract'}</small>
 {[['Board confidence',(review?.confidence??b?.confidence??model.board.confidence)+'%','Manager'],['League target','Top '+(b?.goal??model.board.targetRank),'Table'],['Available & ready',model.ready+' / '+model.ids.length,'Fitness'],['U23 minutes',Math.round(model.board.minutes)+' / '+model.board.target,'Depth']].map(([k,v,t])=><button key={k} onClick={()=>navigate(t)}>{k}<b>{v}</b></button>)}
 <progress aria-label="U23 minutes toward target" max={Math.max(1,model.board.target)} value={model.board.minutes}/></section></div>;
}
