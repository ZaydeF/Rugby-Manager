import {addPlayer} from './register144.ts'
import {heartRound} from './heartland144.ts'
import {provincialTargets,regionalRound,regionalRollover,regionalNames,rememberRegions} from './pyramid144.ts'
import {rehearse,fillVacancies} from './architect142.ts';
import {medicalEntry,reviewFiles} from './careers141.ts';
import {checkRoom,closeRoom,resetRoom} from './room12.ts';
import {manageRound,handover,mustChoose} from './manager.ts';
import {namingDesk} from './player-names.ts';
import {reviewGeneration,type Route} from './generations.ts';
import {commitClass,negotiate} from './combine.ts';
import {attachSystem,reviewProjects,assistantProgramme} from '../club/identity.ts';
import {ensureOffice} from '../club/staff.ts';
import {ensureWeekly,applyWeeklyMatch} from '../product/weekly.ts';
import {ensureIdentity} from '../career-setup/state.ts';
import {ensurePulse,pulseDay,compactPulse,captureMatch,roundAwards,seasonAwards,seasonCheckpoint,applyPulseMatch,addStory} from './pulse.ts';
import {checkpoint,remember} from '../sim/intelligence.ts';
import {opponentPlan} from './philosophy.ts';
import {closeCompetition,appointments,retain,roundup,succession} from './living.ts';
import {worldAISelection,aiBenchSplit,pathwaySeat,meetingSeat} from './selection.ts';
import {ensureProvincialContracts,provincialReplies,provincialRollover,retainAfterSRExpiry} from './provincial-contracts.ts';
import {ensureRepresentative,representativeDay} from './representative.ts';
import {ensureShield,recordShield} from './shield.ts';
import schools from '../../data/packs/world/schools.json' with {type:'json'};
import {runWorldYouth} from './youth.ts';
import {plannedSelection} from '../management/plans.ts';
import {initMarket} from '../market/state.ts';
import {startOffer,suggestedTerms,processReplies,marketDay,closeWindow} from '../market/engine.ts';
import {initCoaching,recordTraining} from '../management/coaching.ts';
import type {Season,Fixture,GameMatch} from '../sim/types.ts';
import type {Competition,CompetitionState,WorldPlayer} from './types.ts';
import {catalog,projected,worldPlayers,registration,availability,ledger,worldAge} from './catalog.ts';
import {schedule,finals,ranked} from './schedule.ts';
import {roll,develop,news,clamp} from './development.ts';
import {selectInternationals,internationalAppearances} from './international.ts';
import {selectionErrors,autoSelect,makeSide,kickers} from '../sim/selection.ts';
import {DEFAULT_TACTICS,SLOTS} from '../sim/config.ts';
import {createMatch,instantResult} from '../sim/engine.ts';
import {plan} from '../sim/rugby.ts';
import {canonicalTactics} from '../sim/tactics25.ts';
import {ensurePathway,syncPathway} from './pathway.ts';
import {ensureReadiness,recordExposure,recordLayoff,applyReadiness,readinessWeeks} from './readiness.ts';
export function newWorld(teamId:string,seed:number,year=2026):Season{const team=catalog.teams.find(t=>t.id===teamId);if(!team)throw Error('Choose a franchise or union.');const primary=team.competition,c=schedule(primary,year,seed);const s:Season={version:6,modelVersion:catalog.version,year,teamId,seed,round:1,fixtures:c.fixtures,standings:c.standings,tactics:{...DEFAULT_TACTICS},selection:Array(23).fill(''),kicker:'',secondaryKicker:'',tacticalKicker:'',activeMatch:null,activeFixtureId:null,champion:null,finalSeeds:[],news:[],history:[],condition:{},tacticalVersion:25,rugbyPlan:plan(),management:{version:1,sequence:0,originYear:year,phase:'inSeason',offseasonWeek:0,developedYear:null,players:{},finances:{},negotiations:[],transfers:[],concerns:[]},managerPlans:{approach:'Balanced',assistantSelection:true,assistantSubs:true,players:{},preferred:{},releaseAtExpiry:[]},world:{version:1,originYear:year,primary,phase:'preseason',background:schedule(primary==='SR'?'NPC':'SR',year,seed),memberships:catalog.memberships.map(m=>({...m,season:year})),players:{},generated:[],stats:{},squads:[],duty:{},processed:[],reviews:[],interest:{},sequence:0,announcement:null}};
 for(const p of catalog.players){
  addPlayer(s,p);
  // Fictional, seeded terms for new signings in the opening database only.
  s.management!.players[p.id].contractEnd=year+1+Math.floor(roll(seed,'contract:'+p.id)*3);
 }for(const t of catalog.teams)s.management!.finances[t.id]={cash:t.competition==='SR'?3000000:500000,annualAllowance:t.competition==='SR'?3000000:500000,payrollCap:t.competition==='SR'?15000000:3000000};s.future={version:1,generated:{},intakes:[],u21:{year:s.year,matches:[],finishedRounds:[]},history:[],retired:{}};initMarket(s);initCoaching(s);franchiseIntake(s);ensureRepresentative(s);ensureShield(s);ensureDepth(s);pick(s);ensurePulse(s);ensurePathway(s);ensureReadiness(s);ensureIdentity(s);ensureWeekly(s);ensureOffice(s);news(s,'welcome','A connected rugby world',primary==='NPC'?'Your season is built around availability and opportunity. Super Rugby runs before your NPC campaign.':'Your franchise competes in Super Rugby; provincial rugby develops players later in the year.');return s;}
export function makeOffers(s:Season,ids:string[],routes:Route[]){
 const picks=negotiate(s,ids,routes);
 commitClass(s,picks,picks[0],addPlayer,{ids,routes});
}
export function signScholarships(s:Season,picks:string[],focus:string){commitClass(s,picks,focus,addPlayer);}

export function ensureDepth(s:Season){const nameFor=namingDesk(s.seed,regionalNames(s));const w=s.world!,projections={SR:projected(s,'SR'),NPC:projected(s,'NPC')};for(const t of catalog.teams){const data=projections[t.competition],squad=data.players.filter(p=>p.squad_id===t.id);const needed=autoSelect(squad,s.condition);for(let i=0;i<23;i++)if(!needed[i]){const position=SLOTS[i][1].split('|')[0],id=`club-${s.year}-${++w.sequence}`,ca=48+Math.floor(roll(s.seed,id)*13),name=nameFor(id,t.id==='5'?'Fiji':t.id==='6'?'Samoa':['3','4','9','10'].includes(t.id)?'Australia':'New Zealand');const template=catalog.players.find(p=>p.position===position&&p.ca<70)!;const rich=Object.fromEntries(Object.entries(template.rich).map(([k,v])=>[k,clamp(v+ca-template.ca,20,90)]));const p:WorldPlayer={...template,id,name,position,dob:`${s.year-19}-04-01`,age:19,ageSource:'Fictional club-depth player',ca,paCentre:ca+13,paMin:ca+6,paMax:ca+22,rich,nation:t.competition==='NPC'?'New Zealand':null,eligibilityEvidence:[],reputation:10,sourceOrigin:'generated_club_depth'};w.generated.push(p);w.memberships.push({playerId:id,teamId:t.id,competition:t.competition,season:s.year,type:'SHORT_TERM',active:true,priority:1});addPlayer(s,p);needed[i]=id;}}
}
export function pick(s:Season){ensureDepth(s);const squad=projected(s).players.filter(p=>p.squad_id===s.teamId);s.selection=autoSelect(squad,s.condition,s.benchSplit);
 const original=s.selection.slice();
 if(s.world!.primary==='SR')pathwaySeat(s,squad,s.condition,s.selection,s.round,s.benchSplit);
 if(s.world!.phase===s.world!.primary)meetingSeat(s,squad,s.selection,s.selection.filter(id=>!original.includes(id)));
 const abilities=squad.map(p=>p.overall).sort((a,b)=>b-a).slice(0,23);s.starBenchmark={year:s.year,value:clamp(abilities[Math.floor(abilities.length/2)]??65,25,99)};const k=kickers(squad.filter(p=>s.selection.slice(0,15).includes(p.player_id)));s.kicker=k[0]?.player_id??'';s.secondaryKicker=k[1]?.player_id??s.kicker;s.tacticalKicker=s.selection[9];}
export function primaryState(s:Season):CompetitionState{return {competition:s.world!.primary,fixtures:s.fixtures,round:s.round,standings:s.standings,seeds:s.finalSeeds,champion:s.champion,done:!!s.champion};}
function sync(s:Season,c:CompetitionState){if(c.competition!==s.world!.primary)return;s.fixtures=c.fixtures;s.round=c.round;s.standings=c.standings;s.finalSeeds=c.seeds;s.champion=c.champion;}
export function prepare(s:Season,f:Fixture,comp:Competition,interactive=false){const data=projected(s,comp),conditions=Object.fromEntries(Object.entries(s.condition).map(([id,c])=>{const r=ledger(s,comp,id),recent=r?.recent??[];return [id,{...c,form:recent.length?clamp((recent.reduce((a,b)=>a+b,0)/recent.length-6.5)*1.4,-4,4):0}]}));const sides=[f.home,f.away].map(id=>{const squad=data.players.filter(p=>p.squad_id===id),own=id===s.teamId&&comp===s.world!.primary,ids=own?(interactive||s.managerPlans?.assistantSelection===false?s.selection:plannedSelection(s,data,f.home===id?f.away:f.home)):worldAISelection(s,squad,conditions,comp,f.round),side=makeSide(id,catalog.teams.find(t=>t.id===id)!.name,squad,ids,conditions,{...DEFAULT_TACTICS},!own||!interactive||s.managerPlans?.assistantSubs!==false,own?s.benchSplit:aiBenchSplit(squad,conditions));side.approach=own?s.managerPlans?.approach:'Balanced';side.developmentIds=own?Object.entries(s.managerPlans?.players??{}).filter(([,p])=>p.role==='Developing prospect').map(([id])=>id):ids.filter(id=>{const p=worldPlayers(s).find(p=>p.id===id);return p&&(worldAge(s,p)??99)<24&&p.paCentre>=80;});side.autoHalfTime=!own;side.rugby=own?structuredClone(plan(s.rugbyPlan)):opponentPlan(id,s.seed,ids.slice(0,15).map(pid=>side.players[pid]),(s.matchMemory??[]).filter(r=>r.competition===comp&&r.teams.some(t=>t.id===id)&&r.date<f.date).sort((a,b)=>a.date.localeCompare(b.date)).slice(-3).map(r=>r.teams.find(t=>t.id===id)!.score-r.teams.find(t=>t.id!==id)!.score));side.tactics=canonicalTactics(side.rugby);if(own){
 const booked=s.clubIdentity?.projects.filter(p=>p.opened===s.year&&p.booking===f.id&&p.route==='Senior opportunity'&&side.bench.includes(p.id)).map(p=>p.id);
 if(booked?.length)side.opportunities=booked;
 attachSystem(s,side,f);applyPulseMatch(s,side);side.kicker=ids.slice(0,15).includes(s.kicker)?s.kicker:side.kicker;side.tacticalKicker=ids.slice(0,15).includes(s.tacticalKicker)?s.tacticalKicker:side.tacticalKicker;}if(comp==='SR'&&f.round<=16){
 const prospects=side.bench.filter(id=>id.startsWith('trial-')&&(ledger(s,'SR',id)?.minutes??0)<160);
 if(prospects.length)side.opportunities=[...new Set([...(side.opportunities??[]),...prospects])];
 }
 if(own&&side.autoManage&&s.world!.room&&f.round<=(comp==='SR'?16:10)&&s.managerPlans?.approach!=='Strongest result'){
  const promised=side.bench.find(id=>s.world!.room!.people[id]?.plan);
  if(promised)side.opportunities=[...new Set([...(side.opportunities??[]),promised])].slice(0,2);
 }
 applyWeeklyMatch(s,side);applyReadiness(s,side,comp);return side;});const m=createMatch(f.id,Math.floor(roll(s.seed,f.id)*4294967295),sides[0],sides[1],f.round>(comp==='NPC'?10:16));for(const [i,side] of m.teams.entries()){
 (side.tacticalLog??={}).throwLedger=1;
 const p=side.clubSystem?.plan;if(p){const who=(id:string)=>side.players[id]?.name??'outside matchday 23';m.events.push({id:m.nextEventId++,side:i,minute:0,kind:'club_system_open',text:p.shape+' · first: '+who(p.first)+' · runner: '+who(p.runner)+(p.shape==='Two distributors'?' · second: '+who(p.second):''),score:[0,0],field:m.field});}
 }m.trace=[];m.cohesionVersion=1;m.tacticalVersion=25;m.rugbyVersion=2;m.intelligence={version:1,samples:[[],[]],changes:[]};checkpoint(m);if(interactive){const side=sides.findIndex(t=>t.id===s.teamId);m.penaltyControl={side,mode:s.penaltyMode??'key'};m.live={side,review60:true};}attachInstructions(s,m);return m;}
export function start(s:Season){if(s.world!.phase!==s.world!.primary)throw Error('Your competition is not currently playing.');if(s.activeMatch)return;const f=s.fixtures.find(f=>f.round===s.round&&!f.result&&(f.home===s.teamId||f.away===s.teamId));if(!f)throw Error('No match this round. Advance the rugby week.');assistantProgramme(s);s.activeMatch=prepare(s,f,s.world!.primary,true);s.activeFixtureId=f.id;}
// Delegating the full match also repairs an invalid named 23. Legal manager
// selections stay intact; watched matches continue to require explicit selection.
export function quickSim(s:Season){
 if(!s.activeMatch){if(s.world!.phase!==s.world!.primary)throw Error('Your competition is not currently playing.');const f=s.fixtures.find(f=>f.round===s.round&&!f.result&&[f.home,f.away].includes(s.teamId));if(!f)throw Error('No match this round. Advance the rugby week.');let data=projected(s);if(selectionErrors(s.selection,data.players.filter(p=>p.squad_id===s.teamId),s.condition,s.benchSplit).length){ensureDepth(s);data=projected(s);s.selection=plannedSelection(s,data,f.home===s.teamId?f.away:f.home);}start(s);}
 if(s.activeMatch&&!s.activeMatch.finished)instantResult(s.activeMatch);
}

import {noteMatch} from './return13.ts';
import {attachInstructions} from './instructions13.ts';
import {award} from '../sim/touchline.ts';
function record(s:Season,c:CompetitionState,f:Fixture,m:GameMatch){if(f.result)return;if(c.competition===s.world!.primary)checkRoom(s,f,m);f.result=m;remember(s,m,f.date,c.competition);if(c.competition==='NPC')recordShield(s,f,m);const stats=s.world!.stats[`${s.year}-${c.competition}`]??={};for(let i=0;i<2;i++){const t=m.teams[i],op=m.teams[1-i];if(f.round<=(c.competition==='NPC'?10:16)){const row=c.standings.find(r=>r.id===t.id)!;const won=t.stats.score>op.stats.score,draw=t.stats.score===op.stats.score;row.played++;row.wins+=+won;row.draws+=+draw;row.losses+=+(!won&&!draw);row.for+=t.stats.score;row.against+=op.stats.score;row.triesFor+=t.stats.tries;row.triesAgainst+=op.stats.tries;const g=award(m,i,c.competition==='NPC');row.bonus+=Number(g.attack)+Number(g.loss);row.points+=g.points;row.form=[...row.form,won?'W':draw?'D':'L'].slice(-16) as typeof row.form;}
 for(const p of Object.values(t.players)){if(!p.stats.minutes)continue;const r=stats[p.id]??={apps:0,starts:0,minutes:0,tries:0,tackles:0,metres:0,turnovers:0,ratings:0,recent:[],injuryWeeks:0};r.teamId=t.id;r.apps++;r.clubApps??={};r.clubApps[t.id]=(r.clubApps[t.id]??0)+1;r.points=(r.points??0)+p.stats.tries*5+p.stats.conversions*2+p.stats.penaltyGoals*3+(p.stats.dropGoals??0)*3;r.starts+=+!m.events.some(e=>e.kind==='substitution'&&e.playerId===p.id);for(const k of ['minutes','tries','tackles','metres','turnovers'] as const)r[k]+=p.stats[k];r.ratings+=p.stats.rating;r.recent=[...r.recent,p.stats.rating].slice(-5);const q=s.condition[p.id];q.fatigue=p.condition.fatigue;q.fitness=p.condition.fitness;q.form=clamp((p.stats.rating-6.5)*1.4,-4,4);recordExposure(s,p.id,f.id,f.date,p.stats.minutes,c.competition);if(p.injured){medicalEntry(s,p,f.date,c.competition);recordLayoff(s,p.id);q.injuryWeeks=p.injuryWeeks;q.injuryName=p.injuryName;r.injuryWeeks+=p.injuryWeeks;}}
 }
 captureMatch(s,f,c.competition,m);noteMatch(s,f,m);
 if([f.home,f.away].includes(s.teamId))news(s,f.id,`${m.teams[0].name} ${m.teams[0].stats.score}–${m.teams[1].stats.score} ${m.teams[1].name}`,'Match report available in Schedule.');}
function recover(s:Season,weeks=1){readinessWeeks(s,weeks);}
export function advanceCompetition(s:Season,c:CompetitionState){const userFixture=c.competition===s.world!.primary?c.fixtures.find(f=>f.round===c.round&&(f.home===s.teamId||f.away===s.teamId)):undefined;if(userFixture)assistantProgramme(s);if(c.competition===s.world!.primary)recordTraining(s,projected(s));ensureDepth(s);for(const f of c.fixtures.filter(f=>f.round===c.round&&!f.result)){const active=s.activeMatch?.id===f.id?s.activeMatch:null;if(active&&!active.finished)throw Error('Finish the live match first.');record(s,c,f,active??instantResult(prepare(s,f,c.competition)));}roundAwards(s,c.competition,c.round);roundup(s,c.competition,c.round);runWorldYouth(s,c);if(s.world!.regional){
 const cupDone=heartRound(s,c)
 const due=c.competition==='SR'&&c.round===14&&s.world!.regional.through<14
 regionalRound(s,c)
 if(due||cupDone){
  s.activeMatch=null;s.activeFixtureId=null
  const data=projected(s,'NPC'),buyers=new Set<string>(),players=new Set<string>()
  for(const {id,buyer} of provincialTargets(s,cupDone)){
   if(buyers.size===(cupDone?2:4))break
   if(buyers.has(buyer)||players.has(id))continue
   const terms=suggestedTerms(s,data,id,buyer)
   try{startOffer(s,data,id,terms,buyer)}
   catch(error){if(error instanceof Error&&/exceeds available funds|Talks have cooled/.test(error.message))continue;throw error}
   buyers.add(buyer);players.add(id)
  }
 }
}if(userFixture){rehearse(s);reviewProjects(s,userFixture.id);}s.activeMatch=null;s.activeFixtureId=null;const completedRound=c.round;finals(c,s.year);sync(s,c);seasonCheckpoint(s,c.competition,completedRound,c.seeds);if(!s.world!.date)recover(s);sync(s,c);if(c.competition===s.world!.primary){if(c.done)closeRoom(s);manageRound(s,completedRound,c.done);}if(c.round===(c.competition==='NPC'?6:9))develop(s,c.competition,'mid');if(c.competition==='NPC'&&[5,9].includes(c.round)){const candidates=worldPlayers(s).filter(p=>(worldAge(s,p)??40)<25).filter(p=>{const r=ledger(s,'NPC',p.id);return r&&r.minutes>200&&r.ratings/r.apps>7.1;}).sort((a,b)=>{const ra=ledger(s,'NPC',a.id)!,rb=ledger(s,'NPC',b.id)!;return rb.ratings/rb.apps-ra.ratings/ra.apps;}).slice(0,3);for(const p of candidates){if(!registration(s,p.id,'SR'))s.world!.interest[p.id]=catalog.teams.filter(t=>t.competition==='SR').sort((a,b)=>roll(s.seed,a.id+p.id)-roll(s.seed,b.id+p.id)).slice(0,3).map(t=>t.id);news(s,`watch-${s.year}-${p.id}`,`${p.name} emerges in NPC`,`${ledger(s,'NPC',p.id)!.apps} appearances and a ${(ledger(s,'NPC',p.id)!.ratings/ledger(s,'NPC',p.id)!.apps).toFixed(2)} average rating are drawing attention. ${s.world!.interest[p.id]?.length?'Super Rugby franchises are monitoring his progress.':'His franchise has fresh senior performance evidence.'}`);}}syncPathway(s,completedRound);if(c.done){seasonAwards(s,c.competition);if(c.competition==='SR')develop(s,c.competition);const rows=Object.entries(s.world!.stats[`${s.year}-${c.competition}`]??{}).filter(([,r])=>r.minutes>300).sort((a,b)=>b[1].ratings/b[1].apps-a[1].ratings/a[1].apps);const improved=worldPlayers(s).sort((a,b)=>{const delta=(id:string)=>{const d=s.world!.players[id].development.at(-1);return d&&d.year===s.year?d.after-d.before:0};return delta(b.id)-delta(a.id)})[0]?.id??null;s.world!.reviews.push({year:s.year,competition:c.competition,champion:c.champion!,table:ranked(c.standings),breakout:rows.find(([id])=>(worldAge(s,worldPlayers(s).find(p=>p.id===id)!)??40)<24)?.[0]??null,improved});closeCompetition(s,c.competition);news(s,`review-${s.year}-${c.competition}`,`${catalog.teams.find(t=>t.id===c.champion)!.name} win ${c.competition}`,`Season review is available in Club. Player development and competition records have been retained.`);}}
export function advanceWorld(s:Season){const w=s.world!;if(w.phase==='preseason'){w.phase='SR';return;}if(w.phase==='international'){selectInternationals(s);internationalAppearances(s);w.phase='NPC';ensureDepth(s);pick(s);return;}if(w.phase==='offseason'){if((s.market?.windowDay??0)<42){marketDay(s,projected(s));syncContracts(s);return;}nextYear(s);return;}const c=w.phase===w.primary?primaryState(s):w.background;advanceCompetition(s,c);if(c.done){w.phase=c.competition==='SR'?'international':'offseason';if(w.phase==='offseason'){s.management!.phase='offseason';s.market!.windowDay=0;}}else{if(s.market)s.market.day++;processReplies(s,projected(s));syncContracts(s);}if(!s.activeMatch)pick(s);}
export function nextYear(s:Season){const w=s.world!;const old=s.year;if(mustChoose(s))throw Error('Accept a contract in Manager & career before the new season.');rememberRegions(s);develop(s,'NPC');reviewGeneration(s);reviewFiles(s);retain(s);provincialRollover(s);succession(s);for(const [id,c] of Object.entries(s.management!.players)){if(c.clubId&&c.contractEnd<=old){if(c.clubId===s.teamId){const club=c.clubId;c.clubId=null;for(const r of w.memberships)if(r.playerId===id&&r.teamId===club)r.active=false;retainAfterSRExpiry(s,id);news(s,`expiry-${old}-${id}`,`${worldPlayers(s).find(p=>p.id===id)?.name??'Player'} leaves at contract expiry`,'The contract ended without a renewal. The player remains in the shared rugby world.');}else c.contractEnd=old+2;}}for(const p of worldPlayers(s)){const age=worldAge(s,p);if(age!==null&&age>34&&roll(s.seed,`retire-${old}-${p.id}`)<clamp((age-33)*.10,0,.8)){addStory(s,{id:`retirement-${old}-${p.id}`,category:'Milestones',title:`${p.name} retires`,text:`${age} years old. His career records and achievements remain available.`,players:[p.id],clubs:w.memberships.filter(m=>m.playerId===p.id&&m.active).map(m=>m.teamId),important:false});w.players[p.id].retired=true;s.management!.players[p.id].clubId=null;w.players[p.id].milestones.push(`${old}: retired`);for(const m of w.memberships)if(m.playerId===p.id)m.active=false;}}
 // Keep compact, competition-specific ledgers and reviews indefinitely; discard detailed old match events.
 handover(s);resetRoom(s);w.memberships=w.memberships.filter(m=>m.active).map(m=>({...m,season:old+1}));s.year++;appointments(s);
 // World careers bypass the single-league offseason. Credit each operating grant once.
 for(const f of Object.values(s.management!.finances))f.cash=Math.min(100000000,f.cash+f.annualAllowance);
 compactPulse(s);if(w.youth)w.youth.matches=[];annualIntake(s);franchiseIntake(s);s.management!.phase='inSeason';if(s.market){closeWindow(s);s.market.windowDay=0;}fillVacancies(s);regionalRollover(s);const c=schedule(w.primary,s.year,s.seed+s.year);w.background=schedule(w.primary==='SR'?'NPC':'SR',s.year,s.seed+s.year);sync(s,c);s.champion=null;w.phase='preseason';ensurePathway(s);w.duty={};w.announcement=null;recover(s,10);for(const q of Object.values(s.condition))q.form=0;ensureDepth(s);pick(s);news(s,`year-${s.year}`,`${s.year}: a new chapter`,'Squad development, retirements and career milestones carry into the new season.');}

export function syncContracts(s:Season){const w=s.world!;ensureProvincialContracts(s);provincialReplies(s);for(const [id,c] of Object.entries(s.management!.players)){if(!c.clubId||w.players[id]?.retired)continue;const team=catalog.teams.find(t=>t.id===c.clubId);if(!team)continue;let r=w.memberships.find(m=>m.playerId===id&&m.competition===team.competition&&m.active);if(r)r.teamId=c.clubId;else w.memberships.push({playerId:id,teamId:c.clubId,competition:team.competition,season:s.year,type:team.competition==='SR'?'SUPER_RUGBY_CONTRACT':'NPC_CONTRACT',active:true,priority:1});}}

function varyIntake(s:Season,p:WorldPlayer){
 const keys=Object.keys(p.rich);
 for(const k of keys)p.rich[k]=clamp(p.rich[k]+(roll(s.seed,p.id+':skill:'+k)-.5)*12,20,97);
 const month=1+Math.floor(roll(s.seed,p.id+'month')*12),day=1+Math.floor(roll(s.seed,p.id+'day')*28);
 p.dob=(s.year-18)+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
}
function annualIntake(s:Season){const nameFor=namingDesk(s.seed,regionalNames(s));const w=s.world!;for(const t of catalog.teams.filter(t=>t.competition==='NPC')){const trial=t.id===s.teamId&&w.primary==='NPC'?{year:s.year,clubId:t.id,ids:[] as string[]}:null;if(trial)(w.schoolTrials??=[]).push(trial);for(let i=0;i<(trial?6:4);i++){const id=`academy-${s.year}-${++w.sequence}`,r=roll(s.seed,id),position=s.coaching?.clubs[t.id]?.brief.mode==='Position priority'&&i===0?s.coaching.clubs[t.id].brief.position:SLOTS[[0,1,3,5,8,9,11,14][Math.floor(roll(s.seed,id+'pos')*8)]][1],template=catalog.players.find(p=>p.position===position&&p.ca<70)!;const pa=r>.985?91+roll(s.seed,id+'elite')*6:r>.85?82+roll(s.seed,id+'good')*8:65+roll(s.seed,id+'normal')*18,ca=Math.min(pa-5,r>.997?78+roll(s.seed,id+'ready')*3:48+roll(s.seed,id+'ca')*22+(pa>85?5:0));const name=nameFor(id,'New Zealand');const p:WorldPlayer={...template,id,name,position,dob:`${s.year-18}-07-01`,age:18,ageSource:'Fictional academy intake',ca,paCentre:pa,paMin:Math.max(ca,pa-7),paMax:Math.min(98,pa+4),rich:Object.fromEntries(Object.entries(template.rich).map(([k,v])=>[k,clamp(v+ca-template.ca,20,95)])),nation:'New Zealand',eligibilityEvidence:[],reputation:10,sourceOrigin:'generated_academy'};const options=schools.filter(q=>q.union.replaceAll('’',"'").replaceAll("'",'')===t.name.replaceAll('’',"'").replaceAll("'",''));let draw=roll(s.seed,id+'school')*options.reduce((n,q)=>n+q.weight,0);const school=options.find(q=>(draw-=q.weight)<0);p.school=school?.name??'Local school programme';p.schoolUnion=school?.homeUnion??t.name;varyIntake(s,p);w.generated.push(p);if(trial)trial.ids.push(id);else w.memberships.push({playerId:id,teamId:t.id,competition:'NPC',season:s.year,type:'ACADEMY',active:true,priority:1});addPlayer(s,p);}if(t.id===s.teamId)news(s,`intake-${s.year}-${t.id}`,'Six school leavers arrive for academy assessment',w.generated.filter(p=>trial?.ids.includes(p.id)).map(p=>`${p.name} — ${p.school}`).join('; ')+' · Open Development, review the trial and choose four academy places before 1 June.');}}

// Fictional club prospects use the shared canonical player model and actual SR
// development fixtures. No Australian/Pacific player is assigned an NPC union.
function franchiseIntake(s:Season){const nameFor=namingDesk(s.seed,regionalNames(s));const w=s.world!;for(const team of catalog.teams.filter(t=>['10','5','6','3','4','9'].includes(t.id))){if(w.generated.some(p=>p.id.startsWith(`intake-${team.id}-${s.year}-`)))continue;const island=team.id==='5',pacific=team.id==='6';for(let i=0;i<4;i++){const id=`intake-${team.id}-${s.year}-${i}`,position=['prop','hooker','lock','loose_forward','scrum_half','fly_half','center','outside_back'][(s.year+i*2+Number(team.id))%8],template=catalog.players.find(p=>p.position===position&&p.ca<70)!,r=roll(s.seed,id),ca=48+roll(s.seed,id+'ca')*18,pa=65+r*24+(r>.98?5:0);const name=nameFor(id,island?'Fiji':pacific?(i%2?'Samoa':'Tonga'):'Australia');const p:WorldPlayer={...template,id,name,position,dob:`${s.year-18}-07-01`,age:18,ageSource:'Fictional club development intake',ca,paCentre:pa,paMin:Math.max(ca,pa-7),paMax:Math.min(98,pa+4),rich:Object.fromEntries(Object.entries(template.rich).map(([k,v])=>[k,clamp(v+ca-template.ca,20,95)])),nation:island?'Fiji':pacific?(i%2?'Samoa':'Tonga'):'Australia',eligibilityEvidence:[],reputation:10,sourceOrigin:'generated_academy',};delete p.school;delete p.schoolUnion;varyIntake(s,p);w.generated.push(p);w.memberships.push({playerId:id,teamId:team.id,competition:'SR',season:s.year,type:'ACADEMY',active:true,priority:1});addPlayer(s,p);s.management!.players[id].salary=18000;}}}
