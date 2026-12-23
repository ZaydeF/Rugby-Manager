'use client';
import {quickSim} from '@/lib/world/engine';
import {SelectionRoles,ClubTactics,ClubProgramme,AcademyProjects} from './product/club-identity';
import StaffOffice from './product/staff-office';
import {developmentText} from '@/lib/scouting';
import {positionLabel} from '@/lib/product/display';

import RecruitmentWorkspace from './product/recruitment';
import SquadDynamics,{RoomPlans} from './product/dynamics';
import WeeklyPreparation from './product/preparation';
import {Manager10,CoachNotice} from './product/manager10';
import Manager14 from './product/profile14';
import CareerSetup from './setup/career-setup';
import {useEffect,useRef,useState,useMemo} from 'react';
import {usePreference} from './use-preference';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import type {Season,GameMatch} from '@/lib/sim/types';
import {catalog,projected,worldPlayers,worldAge,registration,availability,ledger,KEY} from '@/lib/world/catalog';
import {newWorld,advanceWorld,start,pick} from '@/lib/world/engine';
import {Lead,Network,Battle,Workload,Follow,Switch13} from './product/return13';
import Instructions13 from './product/instructions13';
import Stats13 from './product/stats13';
import Market13 from './product/market13';
import {Calendar,Representative,History,PlanningTabs,PastMatch} from './product/archive';

import {ranked} from '@/lib/world/schedule';
import {migrateWorld} from '@/lib/world/migrate';
import legacy from '@/data/generated/simulation-catalog.json';
import {careerURL,loadCareer,saveCareer,verifyCareer,downloadCareer,SaveConflictError,inspectAccountSave,keepSession} from '@/lib/sim/save';
import {validSave} from '@/lib/sim/validation';
import {advanceMatch,instantResult,substitute} from '@/lib/sim/engine';
import ManagementConsole from './management';
import Intelligence from './product/intelligence8';
import ManagerInbox from './inbox';
import {CoachingCentre} from './coaching';
import {syncContracts} from '@/lib/world/engine';
import MatchdayLive from './matchday-live';
import Selection25 from './selection25';
import RugbyWorkbench,{LiveRugby} from './rugby-workbench';
import {Scoreboard} from './ui';
import PlayerStars from './stars';
import {PlayingPlans} from './squad-controls';
import type {SimUniverse} from '@/lib/sim/types';
import {League} from './product/league';
import {Combine} from './product/combine';
import SchoolTrial from './world-school-trial';
import XVAnnouncement from './world-xv-announcement';
import SquadPlanning from './world-squad-planning';
import DevelopmentReports,{PlayerDevelopmentReport} from './world-development-report';
import WorldYouth from './world-youth';
import WorldDashboard,{WorldStats} from './world-dashboard';
import ProvincialContracts from './world-provincial-contracts';
import WorldMatchday from './world-matchday';
import {PenaltySettings,PenaltyPrompt,PreMatchIntelligence,LiveIntelligence} from './match-intelligence';
import {advanceDay,nextCalendarEvent,calendarDate,matchDue} from '@/lib/world/calendar';
import './world.css';
import './world-refresh.css';
import './product/product.css';
import './product/season.css';
import {Dynasty} from './product/dynasty';
import './product/dynasty.css';
import {League11} from './product/press11';
import './product/press11.css';
import ProductHome from './product/home';
import SquadTable from './product/squad-table';
import {SectionNav} from './product/primitives';
import {kitStyle} from './team-kit';
import ScoutingCentre from './scouting';
import {CareerHQ,SelectionPulse,PlayerPulse,CareerInbox,ClubPulse,MatchPulse} from './career-pulse';
import {ensurePulse,pulseDay,migratePulse} from '@/lib/world/pulse';

import {dutyDescription} from '@/lib/world/representative';
import WorldPathway from './world-pathway';
import {WorkspaceNavigation,WorkspaceTitle,ManagerDesk} from './world-workspace';
import FitnessCentre,{ConditionMeter,ReadinessBadge} from './world-fitness';
import WorldPlayerProfile from './world-player-profile';
import {playerReadiness} from '@/lib/world/readiness';
export default function WorldClient({local=false}:{local?:boolean}={}){
 const [leaving,setLeaving]=useState(false)
 const [editManager,showManager]=useState(false)
 const [s,setS]=useState<Season|null>(null),[loaded,setLoaded]=useState(false),[error,setError]=useState(''),[saveStatus,setSaveStatus]=useState(''),[tab,setTabState]=useState('Home'),[kind,setKind]=useState('SR'),[team,setTeam]=useState('1'),[profile,setProfileState]=useState<string|null>(null),[club,setClub]=useState(''),[report,setReport]=useState<GameMatch|null>(null),[query,setQuery]=usePreference('squad-query',''),[busy,setBusy]=useState(false),[conflict,setConflict]=useState(false);const ref=useRef(s);ref.current=s;const saved=useRef<Season|null>(null),writing=useRef(false);
 const inboxMemory=useRef<Record<string,{selected:string|null;filter:string;query:string;scroll:number}>>({});
 const [search,setSearch]=useState(''),[recent,setRecent]=usePreference<string[]>('recent-players',[]),[recentClubs,setRecentClubs]=usePreference<string[]>('recent-clubs',[]);const contentRef=useRef<HTMLElement>(null);const backStack=useRef<string[]>([]),scrolls=useRef<Record<string,number>>({});
 const forward=useRef<string[]>([]);
 useEffect(()=>{const keys=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&s&&!document.querySelector('[role=dialog]')){e.preventDefault();document.querySelector<HTMLInputElement>('.pulse-search input')?.focus()}};window.addEventListener('keydown',keys);return()=>window.removeEventListener('keydown',keys)},[s]);
 function setTab(next:string){if(next==='Development'&&s?.world?.primary==='SR')next='NPC Watch';if(next!==tab){if(tab==='Player')setProfileState(null);scrolls.current[tab]=contentRef.current?.scrollTop??0;forward.current=[];if(tab!=="Player")backStack.current.push(tab);setTabState(next);requestAnimationFrame(()=>contentRef.current?.scrollTo(0,scrolls.current[next]??0));}}
 function setProfile(id:string|null){setProfileState(id);if(id)setRecent(prev=>[id,...prev.filter(x=>x!==id)].slice(0,6));}
 function openClub(id:string){setRecentClubs(prev=>[id,...prev.filter(x=>x!==id)].slice(0,3));setProfile(null);setClub(id);setTab('Club');setSearch('');}

 useEffect(()=>{let live=true;loadCareer().then(v=>{const next=v?migrateWorld(v,legacy as unknown as SimUniverse):null;if(v&&!next)throw Error('This save needs recovery. Import a backup; your stored career has not been replaced.');if(live){setS(next);saved.current=v&&(v as Season).version===6?next:null;setLoaded(true);}}).catch(e=>{if(live){setError(e.message);setLoaded(true);}});return()=>{live=false}},[]);
 async function persist(verify=false){const current=ref.current;if(!current||writing.current||conflict)return;writing.current=true;try{if(!validSave(current,legacy as unknown as SimUniverse))throw Error('Save validation failed. Download this session before reloading.');setSaveStatus('Saving…');await saveCareer(current);if(verify)await verifyCareer(current);saved.current=current;setSaveStatus(verify?'Saved and verified':'Saved');return true;}catch(e){setError((e as Error).message);setSaveStatus('Save needs attention');if(e instanceof SaveConflictError)setConflict(true);}finally{writing.current=false;}}
 useEffect(()=>{if(!s)return;const timer=setTimeout(()=>void persist(),1200);return()=>clearTimeout(timer)},[s]);
 useEffect(()=>{const timer=setInterval(()=>{if(ref.current&&ref.current!==saved.current)void persist()},15000);return()=>clearInterval(timer)},[conflict]);
 useEffect(()=>{const warn=(e:BeforeUnloadEvent)=>{if(ref.current&&ref.current!==saved.current){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn)},[]);
 function mutate(fn:(n:Season)=>void){if(!ref.current)return;try{const n=structuredClone(ref.current);fn(n);syncContracts(n);migratePulse(n);if(ref.current.teamId!==n.teamId){setClub(n.teamId);setTabState('Manager');setProfileState(null);setReport(null);backStack.current=[];forward.current=[];scrolls.current={};inboxMemory.current={};contentRef.current?.scrollTo(0,0)}ref.current=n;setS(n);setError('');}catch(e){setError((e as Error).message);}}
 async function exitCareer(){
  if(leaving||!ref.current||busy||conflict)return
  setLeaving(true)
  try{
   while(writing.current)await new Promise(done=>setTimeout(done,80))
   const verified=await persist(true)
   if(verified&&ref.current===saved.current)window.location.assign('/play')
  }finally{setLeaving(false)}
 }
 useEffect(()=>{
  function keys(e:KeyboardEvent){
   if(!s||e.repeat||document.querySelector('[role=dialog],dialog[open]'))return
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();void persist(true);return}
   if(e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,[contenteditable]'))return
   if(!e.altKey||e.ctrlKey||e.metaKey)return
   const page=['Home','Squad','Tactics','Recruitment','Development','Coaching','Table','Club'][Number(e.key)-1]
   if(page){e.preventDefault();setTab(page);setReport(null)}
  }
  window.addEventListener('keydown',keys);return()=>window.removeEventListener('keydown',keys)
 })
 async function next(){if(!s||busy)return;if(matchDue(s)&&!s.activeMatch?.finished){setTab(s.activeMatch?'Match':'Matchday');return;}setBusy(true);await new Promise(r=>setTimeout(r,25));mutate(advanceDay);setBusy(false);}
 const data=useMemo(()=>s?projected(s):null,[s]),w=s?.world,all=useMemo(()=>s?worldPlayers(s):[],[s]),p=all.find(p=>p.id===profile),teamName=(id:string|undefined)=>catalog.teams.find(t=>t.id===id)?.name??'Unregistered',playerName=(id:string)=>all.find(p=>p.id===id)?.name??id;
 function list(ids:string[],extra=false){return <div className="world-table-wrap"><table className="world-table"><thead><tr><th>Player</th><th>Pos / age</th><th>Ability</th><th>Fitness / sharpness</th><th>Readiness</th><th>{extra?'NPC form / minutes':'Affiliations'}</th></tr></thead><tbody>{ids.filter(id=>playerName(id).toLowerCase().includes(query.toLowerCase())).map(id=>{const p=all.find(p=>p.id===id)!,r=ledger(s!,'NPC',id),status=availability(s!,id);return <tr key={id}><td><button onClick={()=>setProfile(id)}>{p.name}</button>{w!.interest[id]?.length?<small>★ Super Rugby interest</small>:null}</td><td>{positionLabel(p.position)}<small>{worldAge(s!,p)??'Unverified'} years</small></td><td><PlayerStars s={s!} id={id}/></td><td><ConditionMeter value={playerReadiness(s!,id).fitness} label="Fitness"/><ConditionMeter value={playerReadiness(s!,id).sharpness} label="Match sharpness"/></td><td><ReadinessBadge s={s!} id={id} level={w!.primary}/><small><span className={status==='AVAILABLE'?'world-good':'world-warning'}>{status.replaceAll('_',' ')}</span></small><small>{dutyDescription(s!,id)}</small>{s!.condition[id].injuryWeeks>0&&<small>{s!.condition[id].injuryName} · {s!.condition[id].injuryWeeks} weeks</small>}</td><td>{extra?<>{r?.apps??0} matches · {Math.round(r?.minutes??0)} min<small>{r?.apps?(r.ratings/r.apps).toFixed(2):'—'} rating</small></>:<>{teamName(registration(s!,id,'SR')?.teamId)}<small>{teamName(registration(s!,id,'NPC')?.teamId)}</small></>}</td></tr>})}</tbody></table></div>}
 if(!loaded)return <main className="world-loading">Loading your rugby world…</main>;
 if(!s&&local&&new URLSearchParams(location.search).has('resume'))return <main className="world-loading"><section><h2>Career unavailable</h2><p>{error||'This career is empty.'}</p><a href="/play">Back to careers and recovery</a></section></main>;
 if(!s)return <CareerSetup error={error} onImport={async file=>{try{const raw=JSON.parse(await file.text());const next=migrateWorld(raw?.career??raw,legacy as unknown as SimUniverse);if(!next)throw Error('Invalid career backup.');ref.current=next;setS(next);setError('');setTab('Home');}catch(e){setError((e as Error).message)}}} onBegin={n=>{pulseDay(n);ref.current=n;setS(n);setTab('Home');setError('');requestAnimationFrame(()=>window.scrollTo(0,0));}}/>;
 const own=data!.players.filter(p=>p.squad_id===s.teamId).map(p=>p.player_id),fixture=s.fixtures.find(f=>f.round===s.round&&(f.home===s.teamId||f.away===s.teamId)),selectedSquad=w!.announcement!==null?w!.squads[w!.announcement]:null;
 return <div className="world-app" style={kitStyle(s.teamId)}><aside className="world-nav"><WorkspaceNavigation s={s} tab={tab} navigate={t=>{setTab(t);setReport(null)}}/> {local&&<button className="library14" disabled={leaving||busy||conflict} onClick={()=>void exitCareer()}>{leaving?'Saving…':'Save & exit to careers'}</button>}<details className="workspace-save"><summary>Career & save options</summary><small>{typeof window!=='undefined'&&window.location.hostname==='127.0.0.1'?'Local career · autosave on':'Account career'}</small><button onClick={()=>void persist(true)}>Save & verify</button><button onClick={()=>downloadCareer(s)}>Download career</button>{typeof window!=='undefined'&&window.location.hostname==='127.0.0.1'&&<>{['previous','older'].map(key=><button key={key} onClick={async()=>{try{const r=await fetch(careerURL('snapshot='+key));const saved=await r.json() as Season|null;if(!r.ok||!saved?.world){window.alert('No '+key+' recovery copy available.');return}downloadCareer(saved)}catch{window.alert('Could not read this backup.')}}}>Export {key} backup</button>)}</>} {local?<><button onClick={()=>window.dispatchEvent(new Event('rm-settings'))}>Display & shortcuts</button>{s.careerIdentity&&<button onClick={()=>showManager(true)}>Edit manager profile</button>}</>:<><button onClick={()=>{if(window.confirm('Start another career? A backup of this career will download first.')){downloadCareer(s);setS(null);setTab('Home');}}}>New career</button><label className="world-import">Import backup<input type="file" accept=".json" onChange={async e=>{try{const file=e.target.files?.[0];if(!file)return;const next=migrateWorld(await file.text().then(text=>{const raw=JSON.parse(text);return raw?.career??raw}),legacy as unknown as SimUniverse);if(!next)throw Error('Invalid career backup.');downloadCareer(s);setS(next);}catch(e){setError((e as Error).message)}}}/></label></>}</details>{editManager&&<Manager14 s={s} close={()=>showManager(false)} mutate={mutate}/>}<small className={`workspace-save-status ${saveStatus.includes('attention')?'needs-attention':''}`} aria-live="polite">{saveStatus||'Career loaded'}</small></aside><div className="world-main"><header className="world-top"><WorkspaceTitle s={s} tab={tab} navigate={setTab}/><button className="secondary" disabled={!backStack.current.length} onClick={()=>{const prev=backStack.current.pop();if(prev){scrolls.current[tab]=contentRef.current?.scrollTop??0;if(tab!=='Player')forward.current.push(tab);if(tab==='Player')setProfileState(null);setTabState(prev);requestAnimationFrame(()=>contentRef.current?.scrollTo(0,scrolls.current[prev]??0));}}}>← Back</button><button className="secondary" aria-label="Forward" disabled={!forward.current.length} onClick={()=>{const dest=forward.current.pop();if(dest){scrolls.current[tab]=contentRef.current?.scrollTop??0;backStack.current.push(tab);setTabState(dest);requestAnimationFrame(()=>contentRef.current?.scrollTo(0,scrolls.current[dest]??0))}}}>→</button><div className="pulse-search"><input aria-label="Search players and clubs" placeholder="Find player or club   ·   Ctrl K" value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')setSearch('')}}/>{search.trim().length>1&&<div className="pulse-search-results">{all.filter(p=>p.name.toLowerCase().includes(search.toLowerCase())).slice(0,8).map(p=><button key={p.id} onClick={()=>{setProfile(p.id);setSearch('')}}>{p.name}<small>{positionLabel(p.position)}</small></button>)}{catalog.teams.filter(t=>t.name.toLowerCase().includes(search.toLowerCase())).slice(0,5).map(t=><button key={t.id} onClick={()=>openClub(t.id)}>{t.name}<small>{t.competition}</small></button>)}{!all.some(p=>p.name.toLowerCase().includes(search.toLowerCase()))&&!catalog.teams.some(t=>t.name.toLowerCase().includes(search.toLowerCase()))&&<p>No players or clubs found.</p>}</div>}</div>{s.activeMatch&&tab!=='Match'&&<button className="secondary" onClick={()=>setTab('Match')}>Resume match</button>}<button className="primary" disabled={busy||!!s.activeMatch&&!s.activeMatch.finished} onClick={()=>void next()}>{busy?'Continuing…':matchDue(s)&&!s.activeMatch?.finished?'Matchday →':w!.phase==='offseason'&&(s.market?.windowDay??0)>=42?'Next season →':'Next day →'}</button><button className="secondary" disabled={busy||!!s.activeMatch} onClick={()=>{if(matchDue(s)){setTab('Matchday');return;}mutate(nextCalendarEvent)}}>Next event</button></header><SectionNav tab={tab} navigate={setTab}/>{error&&<div role="alert" className={`world-error ${error.includes('Sign in')?'world-save-notice':''}`}>{error.includes('Sign in')?<><span>Account saving is unavailable in this session. Download a career backup before closing.</span><button onClick={()=>downloadCareer(s)}>Download backup</button></>:error}{conflict&&<><button onClick={()=>downloadCareer(s)}>Download session</button><button onClick={async()=>{try{const remote=await inspectAccountSave();if(!window.confirm('Replace the account save with this downloaded session?'))return;downloadCareer(s);await keepSession(s,remote.revision);saved.current=s;setConflict(false);setError('');}catch(e){setError((e as Error).message)}}}>Keep this session</button></>}</div>}
 {(recent.length>0||recentClubs.length>0)&&<div className="pulse-recent"><span>Recently viewed</span>{recent.filter(id=>all.some(p=>p.id===id)).map(id=><button key={id} onClick={()=>setProfile(id)}>{playerName(id)}</button>)}{recentClubs.map(id=><button key={id} onClick={()=>openClub(id)}>{teamName(id)}</button>)}</div>}
 <main ref={contentRef} className={`career-content screen-${tab.replaceAll(" ","-").toLowerCase()}`}>
 {(tab==='Legacy'||tab==='Depth')&&<Dynasty s={s} legacy={tab==='Legacy'} open={setProfile} go={setTab}/>}
 {tab==='Manager'?<Manager10 s={s} mutate={mutate} go={setTab}/>:tab!=='Home'&&<CoachNotice s={s} tab={tab} go={setTab}/>}
 {tab==='Home'&&<Lead report={m=>{setReport(m);setTab('Schedule')}} s={s} mutate={mutate} go={setTab} open={setProfile}/>}
 {tab==='Home'&&<ProductHome s={s} navigate={setTab} onPlayer={setProfile}/>}
 {tab==='Fitness'&&<FitnessCentre s={s} mutate={mutate} onPlayer={setProfile}/>}
 {tab==='Matchday'&&(s.activeMatch?<section className="panel"><h2>{s.activeMatch.teams[0].name} v {s.activeMatch.teams[1].name}</h2><p>{s.activeMatch.teams[0].stats.score}–{s.activeMatch.teams[1].stats.score} · {s.activeMatch.minute} minutes</p><button className="primary" onClick={()=>setTab('Match')}>Resume current match →</button></section>:<><MatchPulse s={s} onPlayer={setProfile} onClub={openClub}/><WorldMatchday s={s} mutate={mutate} onPlayer={setProfile} onSelection={()=>setTab('Selection')} onPlay={()=>{mutate(start);setTab('Match')}} onQuick={()=>{mutate(quickSim);setTab('Match')}}/></>)}
 {tab==='Squad'&&<><SquadTable s={s} onPlayer={setProfile}/><details className="panel"><summary>Squad planning & playing plans</summary><SquadPlanning s={s} mutate={mutate} onPlayer={setProfile} onContracts={()=>setTab('Contracts')} onSelection={()=>setTab('Selection')} onDevelopment={()=>setTab(w!.primary==='SR'?'NPC Watch':'Development')}/><PlayingPlans s={s} data={data!} mutate={mutate}/></details></>}
 {tab==='Plans'&&<PlanningTabs squad={<SquadPlanning s={s} mutate={mutate} onPlayer={setProfile} onContracts={()=>setTab('Contracts')} onSelection={()=>setTab('Selection')} onDevelopment={()=>setTab('Development')}/>} individual={<PlayingPlans s={s} data={data!} mutate={mutate}/>}/>}
 {tab==='Dynamics'&&<SquadDynamics s={s} mutate={mutate} onPlayer={setProfile}/>}
 {tab==='Recruitment'&&<Switch13 key={tab} labels={['Player search', 'Market intelligence']}><RecruitmentWorkspace s={s} data={data!} mutate={mutate} onPlayer={setProfile} onInbox={()=>setTab('RecruitInbox')}/><Market13 s={s} onPlayer={setProfile} onClub={openClub}/></Switch13>}
 {tab==='Contracts'&&<><ProvincialContracts s={s} mutate={mutate} onPlayer={setProfile}/><ManagementConsole key={tab} remembered={{page:'squad'}} onWorldPlayer={setProfile} s={s} data={data!} mutate={mutate} onInbox={()=>setTab('RecruitInbox')} onDevelopment={()=>setTab('Development')} onClub={openClub}/></>}
 {tab==='Scouting'&&<ScoutingCentre s={s} data={data!} mutate={mutate} onPlayer={setProfile}/>}
 {tab==='RecruitInbox'&&<ManagerInbox memory={inboxMemory.current} onContinue={next} scope="market" s={s} data={data!} mutate={mutate} navigate={t=>setTab(({manager:'Manager',management:'Recruitment',development:'Development',tactics:'Tactics',coaching:'Projects',staff:'Staff',representative:'All Blacks',preparation:'Preparation',scouting:'Scouting',dynamics:'Dynamics'} as Record<string,string>)[t]??'Recruitment')} onReport={m=>{setReport(m);setTab('Schedule')}} onPlayer={setProfile}/>}
 {tab==='Programme'&&<ClubProgramme s={s} data={data!} mutate={mutate}/>}
 {tab==='Staff'&&<StaffOffice s={s} mutate={mutate}/>}
 {tab==='Projects'&&<AcademyProjects s={s} data={data!} mutate={mutate}/>}
 {tab==='Coaching'&&<Switch13 key={tab} labels={['Training', 'Workload & duty']}><CoachingCentre s={s} data={data!} mutate={mutate}/><Workload s={s} open={setProfile}/></Switch13>}
 {tab==='Selection'&&<><Switch13 labels={['Selection battle','Team sheet & roles','Matchday instructions']}><><Battle s={s} mutate={mutate} go={setTab} open={setProfile}/><Instructions13 s={s} mutate={mutate}/><div className="inline-actions"><button disabled={!fixture||!!fixture.result||w!.phase!==w!.primary} className="primary" onClick={()=>setTab('Matchday')}>Review matchday →</button></div></><><RoomPlans s={s} go={()=>setTab('Dynamics')}/><SelectionRoles s={s} data={data!}/><details className="panel selection-leadership"><summary>Leadership, bench instructions & previous selection</summary><SelectionPulse s={s} mutate={mutate} onPlayer={setProfile}/></details><div className="inline-actions"><button className="secondary" disabled={!!s.activeMatch} onClick={()=>mutate(pick)}>Assistant: select 23</button><button className="primary" disabled={w!.phase!==w!.primary||!fixture||!!fixture.result} onClick={()=>setTab('Matchday')}>Review matchday →</button></div><Selection25 s={s} data={data!} mutate={mutate} onPlayer={setProfile}/></><><Instructions13 s={s} mutate={mutate} expanded/><RoomPlans s={s} go={()=>setTab('Dynamics')}/></></Switch13></>}
 {tab==='Preparation'&&<WeeklyPreparation s={s} mutate={mutate} onPlayer={setProfile}/>}
 {tab==='Combinations'&&<ClubTactics key={s.activeMatch?.id??s.teamId} s={s} data={data!} mutate={mutate} onRecruit={()=>setTab('Recruitment')}/>}
 {tab==='Intelligence'&&<Intelligence s={s} mutate={mutate} open={setProfile}/>}
 {tab==='Tactics'&&<><RugbyWorkbench s={s} data={data!} mutate={mutate}/>{!s.activeMatch&&<PreMatchIntelligence s={s} onPlayer={setProfile}/>}</>}
 {tab==='Match'&&(s.activeMatch?<MatchdayLive s={s} mutate={mutate} onPlayer={setProfile} onTactics={()=>setTab('Tactics')} onFinish={()=>{void next();setTab('Home')}}/>:<p>No active match. Open Selection or Schedule.</p>)}
 {tab==='Schedule'&&<><div hidden={!!report}><Calendar s={s} open={openClub} report={setReport} play={()=>setTab(s.activeMatch?'Match':'Selection')}/></div>{report&&<PastMatch s={s} m={report} onPlayer={setProfile} onClub={openClub} back={()=>setReport(null)}/>}</>}
 {tab==='World'&&<Switch13 key={tab} labels={['Rival watch', 'League directory']}><Network s={s} mutate={mutate} go={setTab} open={setProfile}/><League s={s} mutate={mutate} open={setProfile} go={setTab}/></Switch13>}
 {tab==='Table'&&<League11 s={s} open={openClub}/>}
 {tab==='Stats'&&<Stats13 s={s} onPlayer={setProfile} onClub={openClub}/>}
 {['NPC Watch','Development'].includes(tab)&&<WorldPathway s={s} mutate={mutate} onPlayer={setProfile} onNavigate={setTab}/>}
 {tab==='Progress'&&<DevelopmentReports s={s} onPlayer={setProfile} onPlan={()=>setTab('Plans')}/>}
 {tab==='Youth'&&<WorldYouth s={s} mutate={mutate} onPlayer={setProfile}/>}
 {tab==='Intake'&&<Combine key={s.teamId+s.year} s={s} mutate={mutate} open={setProfile} go={setTab}/>}
 {tab==='Intake'&&(w!.primary==='NPC'?<SchoolTrial s={s} mutate={mutate} onPlayer={setProfile}/>:<section className="panel"><h2>Club development intake</h2><p>Australian and Pacific clubs receive a fictional annual development cohort. New Zealand franchises recruit through their provincial connections. Players earn development minutes through the Development matches screen.</p>{list(w!.memberships.filter(m=>m.teamId===s.teamId&&m.active&&m.type==='ACADEMY').map(m=>m.playerId))}<button className="secondary" onClick={()=>setTab('Development')}>Open pathway register →</button></section>)}
 {tab==='All Blacks'&&<Switch13 key={tab} labels={['Representative watch', 'Club duty']}><Representative s={s} onPlayer={setProfile} mutate={mutate}/><Workload s={s} open={setProfile}/></Switch13>}
 {tab==='Inbox'&&<ManagerInbox memory={inboxMemory.current} onContinue={next} s={s} data={data!} mutate={mutate} navigate={t=>setTab(({manager:'Manager',management:'Recruitment',development:'Development',tactics:'Tactics',coaching:'Coaching',staff:'Staff',representative:'All Blacks',preparation:'Preparation',scouting:'Scouting',dynamics:'Dynamics',selection:'Selection',intelligence:'Intelligence',medical:'Fitness',club:'Club'} as Record<string,string>)[t]??'Inbox')} onReport={m=>{setReport(m);setTab('Schedule')}} onPlayer={setProfile}/>}
 {['Club','Union'].includes(tab)&&<><select aria-label="Choose club" value={club||s.teamId} onChange={e=>setClub(e.target.value)}>{catalog.teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select><ClubPulse s={s} id={club||s.teamId} mutate={mutate} onPlayer={setProfile} onClub={openClub}/><details><summary>Registered players</summary>{list(w!.memberships.filter(m=>m.teamId===(club||s.teamId)&&m.active).map(m=>m.playerId))}</details></>}
 {tab==='History'&&<History s={s} onPlayer={setProfile} onClub={openClub} plan={()=>setTab('Squad')}/>}
 {p&&tab==='Player'&&<section className="player-full-page world-profile"><button className="secondary" onClick={()=>{setProfile(null);setTab('Squad')}}>← Back to squad</button><Follow s={s} id={p.id} mutate={mutate}/><WorldPlayerProfile key={p.id} s={s} id={p.id} mutate={mutate} onPlayer={setProfile} onClub={openClub} onPlan={()=>{setProfile(null);setTab('Plans')}} onContract={()=>{setProfile(null);setTab('Contracts')}}/></section>}
 </main></div><XVAnnouncement s={s} mutate={mutate} onPlayer={setProfile}/>{p&&tab!=='Player'&&<Dialog open={!!p} onOpenChange={open=>{if(!open)setProfile(null)}}><DialogContent key={p.id} className="world-profile"><DialogTitle className="sr-only">{p.name} profile</DialogTitle><DialogDescription className="sr-only">Attributes, career and development</DialogDescription><button className="world-close" onClick={()=>setProfile(null)}>Close ×</button><button className="secondary" onClick={()=>setTab('Player')}>Open full profile →</button><Follow s={s} id={p.id} mutate={mutate}/><WorldPlayerProfile key={p.id} s={s} id={p.id} mutate={mutate} onPlayer={setProfile} onClub={openClub} onPlan={()=>{setProfile(null);setTab('Plans')}} onContract={()=>{setProfile(null);setTab('Contracts')}}/></DialogContent></Dialog>}
 {selectedSquad&&<Dialog open={!!selectedSquad} onOpenChange={open=>{if(!open)mutate(n=>{n.world!.announcement=null})}}><DialogContent className="world-profile world-announcement"><DialogTitle className="sr-only">All Blacks squad announcement</DialogTitle><DialogDescription className="sr-only">Selections by position, first selections, recalls and omissions</DialogDescription><button className="world-close" onClick={()=>mutate(n=>{n.world!.announcement=null})}>Continue to career →</button><span className="eyebrow">{selectedSquad.year} · SELECTION DAY</span><h1>ALL BLACKS<br/>SQUAD ANNOUNCEMENT</h1>{['prop','hooker','lock','loose_forward','scrum_half','fly_half','center','outside_back'].map(pos=><section key={pos}><h2>{pos.replaceAll('_',' ').toUpperCase()}</h2><div className="world-grid">{selectedSquad.ids.filter(id=>all.find(p=>p.id===id)?.position===pos).map(id=><article key={id}><b>{playerName(id)}</b><p>{teamName(registration(s,id,'SR')?.teamId)}</p>{selectedSquad.newCaps.includes(id)&&<span className="world-good">★ FIRST SELECTION</span>}</article>)}</div></section>)}<h2>NEW CAPS</h2>{selectedSquad.newCaps.map(id=><p key={id}><b>{playerName(id)}</b><small>{selectedSquad.reasons[id]}</small></p>)}<h2>RECALLS</h2>{selectedSquad.recalls.map(id=><p key={id}>{playerName(id)}<small>{selectedSquad.reasons[id]}</small></p>)}<h2>MAJOR OMISSIONS</h2>{selectedSquad.omissions.map(x=><p key={x.id}>{playerName(x.id)}<small>{x.reason}</small></p>)}</DialogContent></Dialog>}</div>;
}
