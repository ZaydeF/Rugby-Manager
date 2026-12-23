'use client';
import './product/shell14.css';
import {useEffect,useRef} from 'react';
import {department} from '@/lib/product/navigation';
import {LayoutDashboard,Users,ClipboardList,GitBranch,CalendarDays,Trophy,Globe,Mail,Building2,HeartPulse,ChevronRight,Activity,ArrowUpRight,Shield,Goal,Radio,ScanSearch,ChartColumn,UserRoundCog} from 'lucide-react';
import type {Season} from '@/lib/sim/types';
import {catalog,availability,registration,worldPlayers} from '@/lib/world/catalog';
import {calendarDate,matchDue} from '@/lib/world/calendar';
import {ensurePulse,boardReport,selectionDilemmas} from '@/lib/world/pulse';
import {ranked} from '@/lib/world/schedule';
import {playerReadiness} from '@/lib/world/readiness';
import {kitStyle} from './team-kit';

const name=(id:string)=>catalog.teams.find(t=>t.id===id)?.name??'Club';
export function ClubMark({id,large=false}:{id:string;large?:boolean}){const t=catalog.teams.find(t=>t.id===id);return <span className={`club-mark ${large?'large':''}`} style={kitStyle(id)} aria-hidden="true"><Shield/><b>{t?.abbr?.slice(0,3)??name(id).slice(0,3).toUpperCase()}</b></span>;}
const groups = [
  ['Manager', ['Home', 'Inbox', 'Schedule']],
  ['First team', ['Squad', 'Selection', 'Tactics', 'Coaching', 'Fitness']],
  ['Operations', ['Recruitment', 'Development', 'Depth', 'Staff', 'Club', 'Legacy']],
  ['Rugby world', ['Table', 'Stats', 'All Blacks']],
] as const;

type RailRoute = typeof groups[number][1][number] | 'Match';
const routes: Record<RailRoute, [string, typeof Mail]> = {
  Home: ['Overview', LayoutDashboard], Inbox: ['Inbox', Mail], Schedule: ['Calendar', CalendarDays],
  Squad: ['Squad', Users], Selection: ['Team sheet', ClipboardList], Tactics: ['Tactics', Goal],
  Coaching: ['Training', Activity], Fitness: ['Medical', HeartPulse], Staff: ['Staff', UserRoundCog],
  Recruitment: ['Recruitment', ScanSearch], Development: ['Academy', GitBranch], Club: ['Club', Building2],
  Table: ['Competition', Trophy], Stats: ['Statistics', ChartColumn], 'All Blacks': ['International', Globe],
  Depth: ['Succession', GitBranch], Legacy: ['Dynasty', Trophy],
  Match: ['Match centre', Radio],
};

type NavigationProps = {s:Season; tab:string; navigate:(tab:string)=>void};
const dateFormat = new Intl.DateTimeFormat('en-NZ', {
  weekday:'short', day:'numeric', month:'short', year:'numeric', timeZone:'UTC'
});

// Optional drop-in replacement for the first div inside .world-top.
export function WorkspaceTitle({s,tab,navigate,title}:NavigationProps & {title?:string}) {
  const section = department(tab);
  const label = section.pages.find(([route])=>route===tab)?.[1];
  const date = calendarDate(s);
  return <div className="rm14-title">
    <div className="eyebrow">
      {section.route===tab ? <span>{section.name}</span> :
        <button type="button" onClick={()=>navigate(section.route)}>{section.name}</button>}
      <ChevronRight size={11} aria-hidden="true"/>
      <time dateTime={date}>{dateFormat.format(new Date(date))}</time>
    </div>
    <h1>{title ?? label ?? tab}</h1>
  </div>;
}

export function WorkspaceNavigation({s,tab,navigate}:NavigationProps) {
  const rail = useRef<HTMLElement>(null);
  const match = !!s.activeMatch;
  const active = tab==='Match' && match ? tab :
    groups.some(([,pages])=>pages.some(page=>page===tab)) ? tab : department(tab).route;
  const club = name(s.teamId);
  useEffect(()=>{
    const root = rail.current;
    const current = root?.querySelector('button[aria-current="page"]');
    if (!root || !current) return;
    const frame = root.getBoundingClientRect(), row = current.getBoundingClientRect();
    // Scroll only the navigation, never the career page behind it.
    if (row.top < frame.top) root.scrollTop += row.top-frame.top;
    if (row.bottom > frame.bottom) root.scrollTop += row.bottom-frame.bottom;
    if (row.left < frame.left) root.scrollLeft += row.left-frame.left;
    if (row.right > frame.right) root.scrollLeft += row.right-frame.right;
  },[active,match]);

  function link(id:RailRoute) {
    const [label,Icon] = routes[id];
    return <button type="button" key={id} data-route={id}
      aria-current={active===id?'page':undefined} onClick={()=>navigate(id)}>
      <Icon size={16} strokeWidth={1.8} aria-hidden="true"/><span>{label}</span>
      {id==='Match' && <b>{s.activeMatch?.finished?'FT':'Live'}</b>}
    </button>;
  }

  return <>
    <div className="rm14-brand">
      <svg viewBox="0 0 36 32" fill="currentColor" aria-hidden="true">
        <path d="M7 2h18c12 0 12 15 1 19l5 9h-9l-7-14h7c5 0 6-7 1-7H4z"/>
        <path d="M3 13h10L6 30H0zM13 21l4 9H9z" opacity=".72"/>
      </svg>
      <strong>RUGBY<span>MANAGER</span></strong><b>14.4.2</b>
    </div>
    <button type="button" className="rm14-club" onClick={()=>navigate('Squad')} aria-label={'Open '+club+' squad'}>
      <ClubMark id={s.teamId}/>
      <span><strong>{club}</strong><small>{s.world!.primary==='SR'?'Super Rugby':'NPC'} · {s.year}</small></span>
    </button>
    <nav ref={rail} className="product-primary-nav rm14-rail" aria-label="Career departments">
      {groups.map(([group,pages])=><div key={group}>
        <small>{group}</small>
        {pages.map(link)}
        {group==='First team' && match && link('Match')}
      </div>)}
    </nav>
  </>;
}
export function ManagerDesk({s,navigate,onPlayer,onClub}:{s:Season;navigate:(tab:string)=>void;onPlayer:(id:string)=>void;onClub:(id:string)=>void}){
  const pulse=ensurePulse(s),board=boardReport(s),date=calendarDate(s),due=matchDue(s),all=worldPlayers(s),ids=all.filter(p=>registration(s,p.id,s.world!.primary)?.teamId===s.teamId).map(p=>p.id),ready=ids.filter(id=>playerReadiness(s,id).ready&&availability(s,id)==='AVAILABLE'),injured=ids.filter(id=>s.condition[id].injuryWeeks>0),unsharp=ids.filter(id=>s.condition[id].sharpness<70&&!s.condition[id].injuryWeeks),next=s.fixtures.filter(f=>!f.result&&[f.home,f.away].includes(s.teamId)).sort((a,b)=>a.date.localeCompare(b.date))[0],last=pulse.matches.filter(m=>[m.home,m.away].includes(s.teamId)).at(-1),stories=pulse.stories.filter(x=>x.clubs.includes(s.teamId)||x.important).slice(0,5),dilemmas=selectionDilemmas(s).slice(0,3);
  const days=Array.from({length:7},(_,i)=>new Date(Date.parse(date)+i*86400000).toISOString().slice(0,10));
  return <div className="manager-desk"><div className="workspace-page-intro"><div><span className="eyebrow">MANAGER OVERVIEW</span><h2>Your club. Your next decision.</h2><p>{name(s.teamId)} · {s.year} season</p></div><div className="desk-confidence"><span>Board confidence</span><strong>{board.confidence}<small>/100</small></strong><b>{board.label}</b></div></div>
    <div className="workspace-metrics">{[{label:'Match ready',value:`${ready.length}/${ids.length}`,note:`For ${s.world!.primary}`,icon:Shield},{label:'Medical room',value:injured.length,note:'Currently injured',icon:HeartPulse},{label:'Needs match time',value:unsharp.length,note:'Below 70% sharpness',icon:Activity},{label:'League position',value:`${board.rank}`,note:`Target: top ${board.targetRank}`,icon:Trophy}].map(({label,value,note,icon:Icon})=><button key={label} onClick={()=>navigate(label==='League position'?'Table':'Fitness')}><Icon size={18}/><div><span>{label}</span><strong>{value}</strong><small>{note}</small></div><ArrowUpRight size={14}/></button>)}</div>
    <div className="desk-grid"><section className="panel desk-inbox"><div className="section-heading"><h2><Mail size={15}/> Club briefing</h2><button onClick={()=>navigate('Inbox')}>Inbox <ChevronRight size={13}/></button></div>{stories.map(x=><button className="desk-message" key={x.id} onClick={()=>x.players[0]?onPlayer(x.players[0]):navigate('Inbox')}><span className={`message-dot ${x.important?'important':''}`}/><span><small>{x.category} <time>{x.date.slice(5)}</time></small><strong>{x.title}</strong><p>{x.text}</p></span><ChevronRight size={13}/></button>)}{!stories.length&&<div className="workspace-empty"><Mail size={24}/><h3>Your first briefing</h3><p>Selection updates, player stories and match reports will arrive here as the season unfolds.</p><button onClick={()=>navigate('Selection')}>Review your starting XV <ChevronRight size={14}/></button></div>}<div className="desk-brief-footer"><span>{board.supporters}</span><button onClick={()=>navigate(s.world!.primary==='NPC'?'Union':'Club')}>Club report <ArrowUpRight size={12}/></button></div></section>
    <div className="desk-centre"><section className="panel desk-fixture"><div className="section-heading"><h2>{due?'Matchday':'Next fixture'}</h2><span>{next?`ROUND ${next.round}`:'SEASON BREAK'}</span></div>{next?<><div className="fixture-context">{new Date(next.date).toLocaleDateString('en-NZ',{weekday:'long',day:'numeric',month:'short',timeZone:'UTC'})} · {s.world!.primary}</div><div className="fixture-clubs"><button onClick={()=>onClub(next.home)}><ClubMark id={next.home} large/><b>{name(next.home)}</b><small>HOME</small></button><span>v</span><button onClick={()=>onClub(next.away)}><ClubMark id={next.away} large/><b>{name(next.away)}</b><small>AWAY</small></button></div><p>{next.venue||'Venue to be confirmed'}</p><div className="fixture-readiness"><span><i/>{ready.length} match ready</span><span>{injured.length} injured</span></div><button className="primary fixture-action" onClick={()=>navigate(due?'Matchday':'Selection')}>{due?'Prepare for kick-off':'Prepare your matchday 23'} <ChevronRight size={16}/></button></>:<div className="workspace-empty"><Trophy size={28}/><h3>The next chapter awaits</h3><p>Review your squad and prepare for the next campaign.</p><button onClick={()=>navigate('Squad')}>Open squad <ArrowUpRight size={13}/></button></div>}</section>
    <section className="panel desk-week"><div className="section-heading"><h2><CalendarDays size={15}/> The week ahead</h2><button onClick={()=>navigate('Schedule')}>Schedule <ChevronRight size={13}/></button></div><div className="desk-calendar">{days.map((d,i)=>{const fixture=s.fixtures.find(f=>f.date.slice(0,10)===d&&[f.home,f.away].includes(s.teamId));return <button key={d} className={`${i===0?'today':''} ${fixture?'has-match':''}`} onClick={()=>navigate(fixture?'Schedule':'Fitness')}><span>{new Date(d).toLocaleDateString('en-NZ',{weekday:'short',timeZone:'UTC'})}</span><b>{Number(d.slice(-2))}</b>{fixture?<><Goal size={15}/><small>{name(fixture.home===s.teamId?fixture.away:fixture.home)}</small></>:<Activity size={13}/>}</button>})}</div></section>
    {last&&<button className="panel desk-last" onClick={()=>navigate('Schedule')}><span>LAST RESULT</span><strong>{name(last.home)} <b>{last.score.join(' – ')}</b> {name(last.away)}</strong><ChevronRight size={15}/></button>}</div>
    <section className="panel desk-table"><div className="section-heading"><h2>{s.world!.primary==='SR'?'Super Rugby':'NPC'} table</h2><button onClick={()=>navigate('Table')} aria-label="Full league table"><ArrowUpRight size={14}/></button></div><table className="world-table"><thead><tr><th>#</th><th>Club</th><th>P</th><th>Pts</th></tr></thead><tbody>{ranked(s.standings).map((r,i)=><tr key={r.id} className={r.id===s.teamId?'dash-own':''}><td>{i+1}</td><td><button onClick={()=>onClub(r.id)}>{r.name}</button></td><td>{r.played}</td><td><b>{r.points}</b></td></tr>)}</tbody></table><div className="table-legend"><i/> Your club</div></section></div>
    <section className="panel desk-decisions"><div className="section-heading"><h2><ClipboardList size={15}/> Selection room</h2><button onClick={()=>navigate('Selection')}>Team selection <ChevronRight size={13}/></button></div><div className="desk-decision-grid">{dilemmas.length?dilemmas.map(d=><article key={d.id+d.title}><span className="eyebrow">SELECTION DECISION</span><h3>{d.title}</h3><p>{d.text}</p><button onClick={()=>onPlayer(d.id)}>Review player <ArrowUpRight size={13}/></button></article>):<article><span className="eyebrow">SQUAD REVIEW</span><h3>No urgent selection concerns</h3><p>Assess your positional cover and choose the right balance for the next match.</p><button onClick={()=>navigate('Selection')}>Open selection <ArrowUpRight size={13}/></button></article>}<article className="desk-performance-link"><HeartPulse size={22}/><h3>Pick the player, not just the rating.</h3><p>Compare physical condition, match sharpness and readiness for each competition.</p><button onClick={()=>navigate('Fitness')}>Performance department <ArrowUpRight size={13}/></button></article></div></section>
  </div>;
}
