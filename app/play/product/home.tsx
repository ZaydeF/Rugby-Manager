import {ranked} from '@/lib/world/schedule';
import {kitStyle} from '../team-kit';
import {Week} from './week';
import {useMemo} from 'react';
import type {Season} from '@/lib/sim/types';
import {catalog,worldPlayers,availability,registration} from '@/lib/world/catalog';
import {calendarDate,matchDue} from '@/lib/world/calendar';
import {boardReport,ensurePulse,selectionDilemmas} from '@/lib/world/pulse';
import {needsReply} from '@/lib/market/state';
import {playerReadiness} from '@/lib/world/readiness';
import {ActionQueue,MetricRow,StaffMessage} from './primitives';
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
 return {date,board,next,days,actions:actions.slice(0,5),stories,ready,ids,form:s.standings.find(r=>r.id===s.teamId)?.form.slice(-5).join(' ')||'No matches played'};
 },[s]);
 const f=model.next;
 const squad=new Map(worldPlayers(s).map(p=>[p.id,p]));
 const dates=s.fixtures.filter(g=>!g.result&&[g.home,g.away].includes(s.teamId)).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,4);
 return <div className="d-home">
 <section className="d-fixture">
 <header><span>{s.world!.primary==='SR'?'Super Rugby Pacific':'NPC'} {f&&'  /  Round '+f.round}</span><b>{f?model.days===0?'MATCH DAY':model.days+' DAYS TO KICK-OFF':'OFFSEASON'}</b></header>
 {f?<><div className="d-duel">{[f.home,f.away].map((id,i)=><div key={id} style={kitStyle(id)}>
 <svg viewBox="0 0 110 100" aria-hidden="true"><path fill="var(--kit)" stroke="#ffffff55" d="M36 4 9 15 1 42 21 50 26 38 25 96 85 96 84 38 89 50 109 42 101 15 74 4Z"/><path d="M36 4 Q55 38 74 4M4 36L23 44M87 44L106 36" stroke="var(--kit-trim)" strokeWidth="6" fill="none"/><path fill="var(--kit-trim)" d="M63 29h11v9l-5 4-6-4z"/><path fill="#0002" d="M26 48 32 89 85 96H25Z"/></svg>
 <strong>{club(id)}</strong><small>{i?'Away':'Home'}</small></div>)}<i>V</i></div>
 <footer><span>{f.date.slice(0,10)} · {f.venue}</span><button onClick={()=>navigate(s.activeMatch?'Match':'Matchday')}>Match centre →</button></footer></>:<button onClick={()=>navigate('Legacy')}>Review the season →</button>}
 </section>
 <section className="d-league"><h2>Standings <button onClick={()=>navigate('Table')}>Full table ↗</button></h2>
 <div className="d-line"><small>#</small><small>Club</small><small>P</small><small>+/−</small><small>Pts</small></div>
 {ranked(s.standings).map((r,i)=><div key={r.id} className={'d-line '+(r.id===s.teamId?'is-own':'')}><span>{i+1}</span><strong style={kitStyle(r.id)}>{r.name}</strong><span>{r.played}</span><span>{r.for-r.against}</span><b>{r.points}</b></div>)}
 </section>
 <div className="d-week"><Week s={s} go={navigate}/></div>
 <section className="d-priority"><h2>Manager’s desk <button onClick={()=>navigate('Inbox')}>Inbox ↗</button></h2>
 <ActionQueue actions={model.actions.map(a=>({...a,action:()=>a.player?onPlayer(a.player):navigate(a.route??'Inbox')}))}/>
 <h2>Next fixtures <button onClick={()=>navigate('Schedule')}>Calendar ↗</button></h2>
 {dates.map(g=><button className="d-link" key={g.id} onClick={()=>navigate('Schedule')}><time>{g.date.slice(5,10)}</time>{club(g.home===s.teamId?g.away:g.home)}<small>{g.home===s.teamId?'Home':'Away'}</small></button>)}
 {model.stories.slice(0,2).map(x=><StaffMessage key={x.id} owner={x.category} date={x.date} title={x.title} onClick={()=>navigate('Inbox')}>{x.text}</StaffMessage>)}
 </section>
 <section className="d-sheet"><h2>Starting XV <button onClick={()=>navigate('Selection')}>Edit team ↗</button></h2>
 {s.selection.slice(0,15).map((id,i)=>{const p=squad.get(id);if(!p)return null;const r=playerReadiness(s,id);return <button key={i} className="d-link" onClick={()=>onPlayer(id)}><time>{i+1}</time>{p.name}<small className={r.ready?'d-positive':'d-warn'}>{availability(s,id)!=='AVAILABLE'?'Out':r.condition+'%'}</small></button>})}</section>
 <section className="d-board"><h2>Club targets</h2>
 <MetricRow label="Finish" value={'Top '+model.board.targetRank}/><MetricRow label="Board confidence" value={model.board.confidence+'%'}/><MetricRow label="Available & ready" value={model.ready+' / '+model.ids.length}/><MetricRow label="U23 minutes" value={Math.round(model.board.minutes)+' / '+model.board.target}/>
 <progress max={Math.max(1,model.board.target)} value={model.board.minutes}/><p>{model.board.supporters}</p><button className="secondary" onClick={()=>navigate('Depth')}>Review succession →</button></section>
 </div>;
}
