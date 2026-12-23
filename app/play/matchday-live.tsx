'use client';
import {Broadcast,MatchPlayers} from './product/broadcast143';
import {LiveInstructions} from './product/instructions13';
import {Bench,Ladder,Pressure,Changes} from './product/touchline';
import {MatchWindows} from './product/week';
import {positionLabel} from '@/lib/product/display';

import DelegateMatch from './product/delegate-match';
import {LiveTeam,LiveStatistics} from './product/live-overview';
import MatchReview from './product/match-review';
import {useEffect,useRef,useState} from 'react';
import {Play,Pause,SkipForward,SlidersHorizontal} from 'lucide-react';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {Sheet,SheetContent,SheetHeader,SheetTitle,SheetDescription} from '@/components/ui/sheet';
import type {Season,GameMatch,SimPlayer} from '@/lib/sim/types';
import {advancePlayback,playbackSegment,resumePlayback,liveNeeds,acknowledgeNoReplacement,KEY_EVENTS} from '@/lib/sim/playback';
import {substitute,swapFieldPlayers,instantResult} from '@/lib/sim/engine';
import {systemRoles,roleNames} from '@/lib/sim/club-system';
import {canCover} from '@/lib/sim/selection';
import {suitability} from '@/lib/sim/positions';
import {SLOTS} from '@/lib/sim/config';
import {PenaltyPrompt,PenaltySettings,LiveIntelligence} from './match-intelligence';
import {LiveRugby} from './rugby-workbench';
import {MatchReport} from './ui';
import {Jersey,kitStyle,clash} from './team-kit';
import {triggers} from '@/lib/sim/interventions';
import {ScoreTrace} from './product/score-trace';
import {usePreference} from './use-preference';
import './matchday-live.css';
import Match3D from './match3d';
import type {PlaybackScene} from '@/lib/sim/scene3d';
type Mutate=(f:(s:Season)=>void)=>void;
const time=(minute:number)=>`${Math.floor(minute)}:${String(Math.floor(minute%1*60)).padStart(2,'0')}`;
const fresh=(p:SimPlayer)=>Math.round(100-p.condition.fatigue);
import {Touchline11} from './product/press11';
export default function MatchdayLive({s,mutate,onPlayer,onFinish,onTactics}:{s:Season;mutate:Mutate;onPlayer:(id:string)=>void;onFinish:()=>void;onTactics:()=>void}){
 const m=s.activeMatch!,side=m.teams.findIndex(t=>t.id===s.teamId),own=m.teams[side],away=clash(m.teams[0].id,m.teams[1].id);
 const [focus,setFocus]=useState(false),[view,setView]=usePreference('match-view','3D'),[teamSheets,setTeamSheets]=useState(false),[analysisTab,setAnalysisTab]=useState('Teams');
 const scenePlayback=useRef<PlaybackScene>({from:m,to:m,progress:1,running:false});
 const lastHighlight=useRef<PlaybackScene|null>(null),replayScene=useRef<PlaybackScene>({from:m,to:m,progress:1,running:false});
 const [scrub,setScrub]=useState<number|null>(null);
 const [handoff,setHandoff]=useState<'plan'|'inherit'|'simple'|'vacant'>('plan');
 const [highlight,setHighlight]=useState(false),[running,setRunning]=useState(false),[clock,setClock]=useState(m.live?.clock??m.minute),[speed,setSpeed]=usePreference('live-speed',2),[mode,setMode]=usePreference('live-mode-v2','Key moments'),[drawer,setDrawer]=useState(false),[picked,setPicked]=useState(''),[proposal,setProposal]=useState<[string,string]|null>(null),[message,setMessage]=useState('');
 const [change142,setChange142]=useState<string|null>(null)
 const [fastSubs,setFastSubs]=usePreference('fast-subs',false,true);
 const [alerts,setAlerts]=usePreference<string[]>('dynasty-alerts',['Close finish','Two tries conceded'],true);
 const clips=useRef<PlaybackScene[]>([]);
 function remember(scene:PlaybackScene){
  lastHighlight.current=scene;
  clips.current=[scene,...clips.current.filter(c=>c.to.id===scene.to.id&&c.to.nextEventId!==scene.to.nextEventId)].slice(0,10);
 }
 const reviewing=scrub!==null&&lastHighlight.current?.to.id===m.id&&!running;
 if(reviewing)replayScene.current={...lastHighlight.current!,progress:scrub!,running:false};
 const display=useRef(clock),mutateRef=useRef(mutate);mutateRef.current=mutate;const runningRef=useRef(false);runningRef.current=running;
 useEffect(()=>{if(!m.live)mutateRef.current(n=>{n.activeMatch!.live={side,review60:true}})},[m.id,m.live,side]);
 // Preview one phase without mutating the career. Reveal it only when its clock is reached.
 // Changing speed/controls never consumes random numbers from the saved match.
 useEffect(()=>{
  if(!running||!m.live||m.live.pause||m.pendingPenalty||m.finished){display.current=m.live?.clock??m.minute;setClock(display.current);
   if(display.current>m.minute&&!m.live?.pause&&!m.pendingPenalty&&!m.finished){const preview=structuredClone(m);advancePlayback(preview);scenePlayback.current={from:m,to:preview,progress:Math.min(1,(display.current-m.minute)/Math.max(.001,preview.minute-m.minute)),running:false};}else scenePlayback.current={from:m,to:m,progress:1,running:false};return;}
  const segment=playbackSegment(m,mode,mode==='SimCast'?alerts:[]),next=segment.next;delete next.live!.clock;setHighlight(segment.highlight);
  const noteworthy=next.events.some(e=>e.id>=m.nextEventId&&KEY_EVENTS.has(e.kind));
  const compression=1;
  const sceneStart=segment.highlight?segment.from.minute:m.minute,start=segment.highlight?sceneStart:Math.min(next.minute,Math.max(m.minute,display.current)),duration=mode==='Full match'?Math.max(80,(next.minute-start)*60000/(12*speed)):segment.highlight?Math.max(900,4000/speed):Math.max(90,300/speed);
  scenePlayback.current={from:segment.highlight?segment.from:m,to:next,progress:Math.min(1,(start-sceneStart)/Math.max(.001,next.minute-sceneStart)),running:true};
  const began=performance.now();let frame=0,cancelled=false,lastClock=0;
  const tick=(now:number)=>{if(cancelled)return;const progress=Math.max(0,Math.min(1,(now-began)/duration));display.current=start+(next.minute-start)*progress;scenePlayback.current.progress=Math.min(1,(display.current-sceneStart)/Math.max(.001,next.minute-sceneStart));if(now-lastClock>=80||progress===1){setClock(display.current);lastClock=now;}if(progress<1)frame=requestAnimationFrame(tick);else{if(noteworthy&&next.events.some(e=>e.id>=segment.from.nextEventId&&KEY_EVENTS.has(e.kind)&&!['halftime','fulltime'].includes(e.kind)))remember({from:segment.from,to:next,progress:1,running:false});mutateRef.current(n=>{if(n.activeMatch?.rng===m.rng&&n.activeMatch.minute===m.minute)n.activeMatch=next});if(next.finished||next.minute===40)setAnalysisTab('Overview');if(next.pendingPenalty||next.live?.pause||next.finished)setRunning(false);}};
  frame=requestAnimationFrame(tick);return()=>{cancelled=true;cancelAnimationFrame(frame)};
 },[m,running,speed,mode,alerts]);
 function pause(){scenePlayback.current.running=false;setRunning(false);mutateRef.current(n=>{if(n.activeMatch?.live)n.activeMatch.live.clock=display.current});}
 useEffect(()=>{const hidden=()=>{if(document.hidden&&runningRef.current)pause()};document.addEventListener('visibilitychange',hidden);return()=>document.removeEventListener('visibilitychange',hidden)},[]);
 function play(){setScrub(null);mutate(n=>resumePlayback(n.activeMatch!));if(!liveNeeds(m).length)setRunning(true);}
 function choose(id:string){pause();if(!picked){setPicked(id);return;}if(id===picked){setPicked('');return;}propose(picked,id);}
 function propose(a:string,b:string){pause();setPicked('');if(a===b)return;const onA=own.lineup.includes(a),onB=own.lineup.includes(b);if(!onA&&!onB){setMessage('Choose a player on the field to replace.');return;}const out=onA?a:b,inc=onA?b:a;
  if(onA&&onB){if(!canCover(own.players[a],own.players[b])||!canCover(own.players[b],own.players[a])){setMessage('Both players must be able to cover their new positions.');return;}}
  else if(!canCover(own.players[inc],own.players[out])){setMessage('This player cannot cover that position. Front-row positions require a specialist.');return;}
  if([a,b].some(id=>own.players[id].sentOff||own.players[id].cardUntil>m.minute)){setMessage('A carded player is unavailable for this change.');return;}
  if(fastSubs&&own.bench.includes(inc)){
   mutate(n=>{const error=substitute(n.activeMatch!,side,out,inc);if(error)throw Error(error);});
   setMessage(own.players[inc].name+' replaces '+own.players[out].name+' · saved cover plan.');return;
  }
  setMessage('');setProposal([out,inc]);
 }
 function card(p:SimPlayer,slot:number,teamSide:number,bench=false){const t=m.teams[teamSide],editable=teamSide===side&&!m.finished,unavailable=p.injured||p.sentOff||p.cardUntil>m.minute,fit=suitability(p.position,p.playingPosition??p.position);return <article key={p.id} className={`md-player ${picked===p.id?'picked':''} ${unavailable?'unavailable':''}`} draggable={editable} onDragStart={e=>{pause();setPicked(p.id);e.dataTransfer.setData('text/plain',p.id)}} onDragEnd={()=>setPicked('')} onDragOver={e=>{if(editable)e.preventDefault()}} onDrop={e=>{e.preventDefault();if(editable)propose(e.dataTransfer.getData('text/plain'),p.id)}}>
  <button className="md-player-pick" disabled={!editable} onClick={()=>choose(p.id)} aria-label={`${bench?'Bring on':'Change'} ${p.name}`}><Jersey team={t.id} number={p.shirtNumber??slot+1} away={teamSide===1&&away}/></button><div><button className="md-player-name" onClick={()=>{pause();onPlayer(p.id)}}>{p.name}</button><small>{bench?positionLabel(p.position):SLOTS[slot][0]}{fit.factor<1&&!bench?` · ${fit.label}`:''}</small><span className="md-fitness"><i style={{width:`${fresh(p)}%`}}/></span></div><div className="md-player-state"><strong className={p.stats.rating>=7.5?'good':''}>{p.stats.minutes?p.stats.rating.toFixed(1):'—'}</strong><small>{p.sentOff?'RED':p.cardUntil>m.minute?`YC ${Math.ceil(p.cardUntil-m.minute)}′`:p.injured?'INJ':`${fresh(p)}%`}</small></div></article>}
 const total=m.teams.reduce((n,t)=>n+t.stats.possessionSeconds,0)||1,events=m.events.filter(e=>mode==='Key moments'?KEY_EVENTS.has(e.kind)||e.kind==='substitution':true).slice(-10).reverse();

 const needs=liveNeeds(m),out=proposal?own.players[proposal[0]]:null,inc=proposal?own.players[proposal[1]]:null;
 const is3D=view==='3D'&&mode!=='SimCast'&&mode!=='Commentary';
 return <div className={`md-live md-workspace ${focus?'md-focus':''}`}>
  <header className="md-scorebar">{[0,1].map(ts=><div key={ts} className="md-score-team" style={kitStyle(m.teams[ts].id,ts===1&&away)}><Jersey team={m.teams[ts].id} away={ts===1&&away}/><div><small>{ts?'AWAY':'HOME'} · {m.teams[ts].stats.tries} TRIES</small><strong>{m.teams[ts].name}</strong></div><b>{m.teams[ts].stats.score}</b></div>)}<div className="md-clock"><span>{m.finished?'FULL TIME':m.pendingPenalty?'DECISION':m.live?.pause?'PAUSED':running?highlight?'HIGHLIGHT':'SIMULATING':m.minute>0?'PAUSED':'READY'}</span><strong>{time(clock)}</strong></div></header>
  <div className="md-controls"><button disabled={m.finished||!!m.pendingPenalty||!own.bench.length} onClick={()=>{pause();setChange142(needs.find(p=>own.lineup.includes(p.id))?.id??own.lineup.slice().sort((a,b)=>fresh(own.players[a])-fresh(own.players[b]))[0])}}>Substitutions</button><button className="primary" disabled={m.finished||!!m.pendingPenalty||needs.length>0} onClick={()=>running?pause():play()}>{running?<Pause size={16}/>:<Play size={16}/>} {running?'Pause':m.minute===40?'Start second half':'Play'}</button><button className="secondary" disabled={m.finished||!!m.pendingPenalty||needs.length>0} onClick={()=>{setScrub(null);pause();const next=structuredClone(m);resumePlayback(next);delete next.live?.clock;
 let from=next;
 for(let i=0;i<1500&&!next.finished&&!next.pendingPenalty&&!next.live?.pause;i++){
  from=structuredClone(next);advancePlayback(next);
  if(next.events.some(e=>e.id>=from.nextEventId&&KEY_EVENTS.has(e.kind))){
   if(!next.finished&&next.minute!==40)remember({from,to:next,progress:1,running:false});
   break;
  }
 }
 setAnalysisTab('Overview');mutate(n=>{n.activeMatch=next})}}>Next highlight</button><label title="Apply bench changes immediately using the saved tactical cover plan"><input type="checkbox" checked={fastSubs} onChange={()=>setFastSubs(!fastSubs)}/> Quick subs</label><label>Speed<select aria-label="Playback speed" value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{[1,2,4,8].map(v=><option key={v} value={v}>{v}×</option>)}</select></label><label>Mode<select aria-label="Highlight detail" value={mode} onChange={e=>{pause();setMode(e.target.value)}}>{['SimCast','Full match','Extended','Key moments','Commentary'].map(v=><option key={v}>{v}</option>)}</select></label><label hidden={mode==="SimCast"}>View<select aria-label="Match view" value={view} onChange={e=>{pause();setView(e.target.value)}}><option value="3D">3D highlights</option><option value="2D">Statistics</option></select></label><button className="secondary" onClick={()=>setFocus(!focus)}>{focus?"Exit focus":"Focus"}</button><button className="secondary" onClick={()=>{pause();setDrawer(true)}}>Touchline</button><DelegateMatch label="Assistant takes over" disabled={m.finished} onDelegate={()=>{pause();setAnalysisTab('Overview');setScrub(null);mutate(n=>instantResult(n.activeMatch!));}}/>{m.finished&&<button className="primary" onClick={onFinish}>Continue to recovery →</button>}</div>
  {mode==='SimCast'&&<div className="d-alerts"><strong>Pause on</strong>{triggers.map(x=><label key={x}><input type="checkbox" checked={alerts.includes(x)} onChange={()=>setAlerts(alerts.includes(x)?alerts.filter(a=>a!==x):[...alerts,x])}/>{x}</label>)}</div>}
  {m.pendingPenalty&&<div className="md-decision"><PenaltyPrompt m={m} mutate={fn=>{mutate(n=>{fn(n);if(n.activeMatch?.live)delete n.activeMatch.live.clock;});setRunning(true)}}/></div>}
  {m.live?.pause&&!m.pendingPenalty&&<div className="live-pause-strip" role="status"><strong>{m.live.pause}</strong>{needs.map(p=><span key={p.id}>{p.name} · use the Sub menu beside his row. {(!p.injured||!own.bench.some(id=>canCover(own.players[id],p)))&&<button className="secondary" onClick={()=>mutate(n=>acknowledgeNoReplacement(n.activeMatch!,p.id))}>{p.injured?'Continue a player short':'Allow extra minutes'}</button>}</span>)}</div>}
  {own.opportunities?.some(id=>own.bench.includes(id))&&m.minute>=50&&!m.finished&&<p className="live-feedback">Senior opportunity · {own.opportunities.filter(id=>own.bench.includes(id)).map(id=>own.players[id].name).join(', ')} still waiting. Review cover before 60′ for 20 minutes.</p>}
  {message&&<p className="live-feedback" role="status">{message}</p>}
  <div className="live-match-workspace"><LiveTeam m={m} side={side} editable onPlayer={id=>{pause();onPlayer(id)}} onChange={propose}/><section className="live-match-main"><nav className="inbox-filter-tabs" aria-label="Match information">{['Overview','Players','Bench','Pressure','Table','Opposition','Events','Report'].map(t=><button key={t} aria-current={analysisTab===t||analysisTab==='Teams'&&t==='Overview'?'page':undefined} onClick={e=>{if(t==="Bench")pause();setScrub(null);setAnalysisTab(t);e.currentTarget.closest("section")?.scrollTo(0,0)}}>{t}</button>)}</nav>
  {['Teams','Overview'].includes(analysisTab)&&<><Touchline11 m={m} side={side} bench={()=>{pause();setScrub(null);setAnalysisTab('Bench')}}/>{!reviewing&&(m.finished||m.minute===40)&&<div className="rail85"><header><b>{m.finished?'Impact review':'Interval'} · {own.bench.length} unused</b><button onClick={()=>setAnalysisTab('Pressure')}>Review pressure</button><button onClick={()=>setAnalysisTab('Bench')}>Bench · {m.orders?.filter(o=>!o.result).length??0} pending</button></header>{m.finished?<Changes m={m} side={side}/>:own.lineup.map(id=>own.players[id]).filter(p=>!p.sentOff).sort((a,b)=>b.condition.fatigue-a.condition.fatigue).slice(0,3).map(p=><small key={p.id}>{p.name} · {fresh(p)}% condition · {p.stats.rating.toFixed(1)} rating</small>)}</div>}
  {!reviewing&&m.finished&&<LiveInstructions m={m} side={side}/>}{!reviewing&&(m.finished||m.minute===40)?<MatchReview m={m} side={side} onPlayer={id=>{pause();onPlayer(id)}}/>:null}{!running&&lastHighlight.current?.to.id===m.id&&<div className="live-replay"><select aria-label="Replay history" value={lastHighlight.current.to.nextEventId} onChange={e=>{lastHighlight.current=clips.current.find(c=>c.to.nextEventId===Number(e.target.value))!;setScrub(scrub===0?0.001:0)}}>{clips.current.map(c=><option key={c.to.nextEventId} value={c.to.nextEventId}>{Math.floor(c.to.minute)}′ · {c.to.events.find(e=>e.id>=c.from.nextEventId&&KEY_EVENTS.has(e.kind))?.text}</option>)}</select><button className="secondary" onClick={()=>setScrub(reviewing?null:0)}>{reviewing?'Back to live match':'Review highlight'}</button>{reviewing&&<label>Replay · {Math.floor(lastHighlight.current.to.minute)}′ <input aria-label="Scrub last highlight" type="range" min={0} max={100} value={Math.round(scrub!*100)} onChange={e=>setScrub(Number(e.target.value)/100)}/></label>}</div>}{(reviewing||is3D&&(mode==='Full match'||highlight&&running))?<Match3D match={reviewing?lastHighlight.current!.to:m} playback={reviewing?replayScene:scenePlayback} onPlayer={id=>{pause();onPlayer(id)}} onError={pause} onFallback={()=>{pause();setScrub(null);setView('2D')}}/>:<><Broadcast key={m.id} m={m} side={side} mutate={mutate} pause={pause} open={onPlayer}/><div className="live-simulation-state"><span className={running?'is-live':''}/><strong>{m.finished?'Fulltime':m.pendingPenalty?'Penalty decision':running?mode==='SimCast'?'SimCast · live':'Simulating — waiting for the next highlight':'Match paused'}</strong><small>{mode==='Full match'?'Continuous match view':'Statistics update between highlights'}</small></div><ScoreTrace m={m}/><LiveStatistics m={m}/><MatchWindows m={m} side={side}/></>}</>}
  {analysisTab==='Bench'&&<><LiveInstructions m={m} side={side} mutate={reviewing?undefined:mutate}/><Bench m={m} side={side} mutate={mutate}/></>}
  {analysisTab==='Players'&&<MatchPlayers m={m} side={side} open={id=>{pause();onPlayer(id)}}/>}
  {analysisTab==='Pressure'&&<Pressure m={m} side={side} adjust={()=>{pause();setDrawer(true)}}/>}
  {analysisTab==='Table'&&<Ladder s={s} side={side}/>}
  {analysisTab==='Opposition'&&<Changes m={m} side={1-side}/>}
  {analysisTab==='Opposition'&&<LiveTeam m={m} side={1-side} onPlayer={id=>{pause();onPlayer(id)}} onChange={()=>{}}/>}
  {analysisTab==='Events'&&<div className="live-event-list">{m.events.slice(-100).reverse().map(e=><p key={e.id}><time>{e.minute}′</time>{e.text}</p>)}</div>}
  {analysisTab==='Report'&&<div className="live-full-report"><MatchReport m={m}/></div>}
  </section></div>
  <Sheet open={drawer} onOpenChange={value=>{setDrawer(value);if(value)pause()}}><SheetContent side="right" className="md-touchline"><SheetHeader><SheetTitle>Touchline</SheetTitle><SheetDescription>Match paused. Changes apply to the next passage of play.</SheetDescription></SheetHeader><label className="md-review"><input type="checkbox" checked={m.live?.review60??true} onChange={e=>mutate(n=>{if(n.activeMatch!.live)n.activeMatch!.live!.review60=e.target.checked})}/> Pause for a 60-minute review</label><PenaltySettings s={s} mutate={mutate}/><LiveIntelligence m={m} side={side} mutate={mutate}/><LiveRugby m={m} side={side} mutate={mutate} onDetails={()=>{setDrawer(false);onTactics()}}/></SheetContent></Sheet>
  <Dialog open={change142!==null} onOpenChange={v=>{if(!v)setChange142(null)}}><DialogContent className="sub142 translate-x-0 translate-y-0">
 <DialogTitle>Substitutions · {m.minute}′</DialogTitle>
 <DialogDescription>Choose who comes off, then select cover. {fastSubs?'Quick subs are on. Changes apply immediately.':'Review the handover before confirming.'}</DialogDescription>
 {change142&&<div>{[own.lineup,own.bench.slice().sort((a,b)=>fresh(own.players[b])-fresh(own.players[a]))].map((list,i)=><section key={i}>
 <header><b>{i?'Bench':'On field'}</b><span>Cond.</span><span>Sharp</span><span>Rating</span></header>
 {list.map(id=>{
 const p=own.players[id],fit=!i||canCover(p,own.players[change142]),reason=p.sentOff||p.cardUntil>m.minute?'Card':p.left?'Off':i&&p.injured?'Injured':!fit?'No cover':''
 return <button key={id} aria-pressed={id===change142} disabled={!!reason} onClick={()=>{if(!i)return setChange142(id);setChange142(null);propose(change142,id)}}>
 <b>{p.shirtNumber} · {p.name} <small>{reason||(p.injured?'Injured':positionLabel(p.playingPosition??p.position))}</small></b>
 {[fresh(p),Math.round(p.condition.sharpness),p.stats.rating].map((v,j)=><span key={j} style={{color:i&&j===2?'inherit':v>=(j===2?7:80)?'#81dfc2':v<(j===2?6:60)?'#ff938d':'#f8cb7f'}}>{j===2?i?'–':v.toFixed(1):v+'%'}</span>)}</button>
 })}
 {i===1&&<p>Replacing {own.players[change142].name} · {positionLabel(own.players[change142].playingPosition??own.players[change142].position)}</p>}
 </section>)}</div>}
 </DialogContent></Dialog>
 <Dialog open={!!proposal} onOpenChange={value=>{if(!value){setProposal(null);setHandoff('plan');}}}><DialogContent className="md-change-dialog translate-x-0 translate-y-0"><DialogTitle>{proposal&&own.lineup.includes(proposal[1])?'Swap positions':'Confirm replacement'}</DialogTitle><DialogDescription>Review cover and freshness before making this change.</DialogDescription>{out&&inc&&<><div className="md-change-pair">{[out,inc].map((p,i)=><div key={p.id}><small>{i?'ON / NEW ROLE':'OFF / CURRENT ROLE'}</small><h3>{p.name}</h3><p>{fresh(p)}% fresh · {positionLabel(p.position)}</p><p>Passing {Math.round(p.rich?.passing??p.attributes.attack??0)} · Tackling {Math.round(p.rich?.tackling??p.attributes.defence??0)}</p></div>)}</div><p>{suitability(inc.position,out.playingPosition??out.position).label} at {positionLabel(out.playingPosition??out.position)}.{suitability(inc.position,out.playingPosition??out.position).factor<1?' Unfamiliar positioning reduces execution.':''}</p>{!own.lineup.includes(inc.id)&&own.clubSystem&&<label>Outgoing jobs: {systemRoles.filter(role=>own.clubSystem?.plan[role]===out.id).map(r=>roleNames[r]).join(', ')||'none'}<br/>Tactical jobs on replacement<select value={handoff} onChange={e=>setHandoff(e.target.value as typeof handoff)}><option value="plan">Use saved cover plan</option><option value="inherit">Replacement inherits</option><option value="simple">Inherit and switch to carry first</option><option value="vacant">Leave outgoing jobs vacant</option></select></label>}<button className="primary" onClick={()=>{mutate(n=>{const match=n.activeMatch!,error=own.lineup.includes(inc.id)?swapFieldPlayers(match,side,out.id,inc.id):substitute(match,side,out.id,inc.id,handoff==='plan'?undefined:handoff);if(error)throw Error(error);setProposal(null);setHandoff('plan');setMessage(`${inc.name} replaces ${out.name}.`);});}}>Confirm change</button></>}</DialogContent></Dialog>
 </div>
}
