import test from 'node:test';
import assert from 'node:assert/strict';
import {newWorld,prepare,nextYear,quickSim} from '../lib/world/engine.ts';
import {catalog,registration,worldPlayers} from '../lib/world/catalog.ts';
import {staffDay,ensureOffice,setResponsibility,hireOffice,employee} from '../lib/club/staff.ts';
import {setPathwayPlan,pathwayCandidates,pathwayLink,decidePathway} from '../lib/world/pathway.ts';
import {runWorldYouth,youthPlan} from '../lib/world/youth.ts';
import {migrateWorld} from '../lib/world/migrate.ts';
import {validSave} from '../lib/sim/validation.ts';
import {playbackSegment,advancePlayback,resumePlayback,liveNeeds,acknowledgeNoReplacement} from '../lib/sim/playback.ts';
import {instantResult,resolvePenalty,substitute} from '../lib/sim/engine.ts';
import {canCover} from '../lib/sim/selection.ts';
import {positionLabel,ratingTone,readinessTone} from '../lib/product/display.ts';
const snapshot=x=>JSON.parse(JSON.stringify(x));
function ready(team='1',seed=173){const s=newWorld(team,seed),f=s.fixtures.find(f=>[f.home,f.away].includes(team));s.round=f.round;s.world.phase=s.world.primary;s.world.date=f.date.slice(0,10);s.activeMatch=prepare(s,f,s.world.primary,true);s.activeFixtureId=f.id;return s;}
function resume(m){if(m.pendingPenalty)resolvePenalty(m,'Game plan');for(const p of liveNeeds(m)){const t=m.teams[m.live.side],id=t.bench.find(id=>{const q=t.players[id];return !q.injured&&!q.left&&!q.sentOff&&q.cardUntil<=m.minute&&canCover(q,p)});if(id)assert.equal(substitute(m,m.live.side,p.id,id),null);else acknowledgeNoReplacement(m,p.id);}resumePlayback(m);}
test('highlight batching and every detail option preserve the same engine result and decision stops',()=>{for(const detail of ['Full match','Extended','Key moments','Commentary']){const s=ready(),base=structuredClone(s.activeMatch);let a=base,b=structuredClone(base);for(let n=0;!a.finished&&n<2000;n++){resume(a);advancePlayback(a);}for(let n=0;!b.finished&&n<2000;n++){resume(b);const before=JSON.stringify(b),segment=playbackSegment(b,detail);assert.equal(JSON.stringify(b),before);assert.ok(segment.from.minute<=segment.next.minute);b=segment.next;}assert.ok(a.finished&&b.finished);assert.deepEqual(b,a);}});
test('full delegation finishes home and away matches from a user decision, clears pauses and preserves saved control',()=>{for(const team of ['1','npc-1']){const s=ready(team),m=s.activeMatch,control=structuredClone(m.penaltyControl);m.live.pause='Half-time';m.live.clock=0;instantResult(m);assert.ok(m.finished);assert.equal(m.pendingPenalty,undefined);assert.deepEqual(m.penaltyControl,control);assert.ok(!m.live.pause);assert.ok(validSave(s,{}));assert.deepEqual(migrateWorld(snapshot(s),{}).activeMatch,m);}});
test('every club has a pathway; Australian/Pacific prospects use club registration and actual development evidence',()=>{for(const t of catalog.teams){const s=newWorld(t.id,44),rows=pathwayCandidates(s);assert.ok(pathwayLink(s));assert.ok(rows.length>0,t.id);assert.equal(s.world.pathway.seniorTeamId,t.id);assert.ok(validSave(s,{}));}
 for(const team of ['10','3','4','9','5','6']){const s=newWorld(team,44),intake=s.world.generated.filter(p=>p.id.startsWith(`intake-${team}-${s.year}-`));assert.equal(intake.length,4);for(const p of intake){assert.equal(registration(s,p.id,'SR').teamId,team);assert.equal(registration(s,p.id,'NPC'),undefined);assert.ok(p.ageSource.startsWith('Fictional'));assert.ok(!p.schoolUnion);}
 const p=intake[0];setPathwayPlan(s,p.id,'regular-minutes');assert.equal(youthPlan(s,p.id),'Priority minutes');const f=s.fixtures.find(f=>[f.home,f.away].includes(team));runWorldYouth(s,{competition:'SR',round:f.round,fixtures:[f],standings:[]});const row=pathwayCandidates(s).find(x=>x.player.id===p.id);assert.ok(row.apps>0);assert.ok(row.minutes>0);assert.equal(Math.round(s.world.stats['2026-SR-U21'][p.id].minutes),row.minutes);const matches=JSON.stringify(s.world.youth.matches);runWorldYouth(s,{competition:'SR',round:f.round,fixtures:[f],standings:[]});assert.equal(JSON.stringify(s.world.youth.matches),matches);assert.equal(decidePathway(s,p.id,'call-up'),'development');assert.equal(youthPlan(s,p.id),'Senior only');assert.equal(s.management.players[p.id].clubId,team);assert.ok(validSave(s,{}));assert.deepEqual(migrateWorld(snapshot(s),{}),s);nextYear(s);assert.equal(s.world.generated.filter(p=>p.id.startsWith(`intake-${team}-2027-`)).length,4);assert.ok(validSave(s,{}));}
});
test('funded staff process recovery, playing plans and wages once per date; insolvency pauses support',()=>{const s=newWorld('5',31);s.world.date='2026-01-30';const office=ensureOffice(s).clubs['5'],id=s.selection[0],p=s.management.players[id],before=JSON.stringify(p),q=s.condition[id];q.fatigue=50;q.fitness=70;setResponsibility(s,'playingPlans',true);setResponsibility(s,'fitness',true);setResponsibility(s,'training',true);assert.ok(s.coaching.plans[id].delegated);staffDay(s);assert.ok(q.fatigue<50);assert.ok(q.fitness>70);assert.ok(office.paid>0);assert.ok(s.managerPlans.players[id]);assert.equal(s.world.readiness[id].plan,'Recovery');assert.equal(JSON.stringify(p),before);const once=JSON.stringify(s);staffDay(s);assert.equal(JSON.stringify(s),once);assert.ok(validSave(s,{}));const unpaid=newWorld('5',31);unpaid.world.date='2026-01-30';const a=unpaid.selection[0];unpaid.condition[a].fatigue=50;unpaid.condition[a].fitness=70;unpaid.management.finances['5'].cash=0;staffDay(unpaid);assert.equal(unpaid.staffOffice.clubs['5'].funded,false);assert.equal(unpaid.staffOffice.clubs['5'].paid,0);assert.equal(unpaid.condition[a].fatigue,50);assert.equal(unpaid.condition[a].fitness,70);});
test('appointments have actual costs, bounds and save validation; migration is not a free recovery day',()=>{const s=newWorld('6',55),id=s.selection[0],old=JSON.stringify({condition:s.condition,finances:s.management.finances,players:s.management.players});delete s.staffOffice;const loaded=migrateWorld(snapshot(s),{});assert.equal(JSON.stringify({condition:loaded.condition,finances:loaded.management.finances,players:loaded.management.players}),old);const candidate=employee(s,'6','Physiotherapist',0),cash=s.management.finances['6'].cash;hireOffice(s,'Physiotherapist',candidate.id);assert.equal(s.management.finances['6'].cash,cash-Math.ceil(candidate.salary/12));assert.throws(()=>hireOffice(s,'Physiotherapist',candidate.id));s.activeMatch=ready('6').activeMatch;assert.throws(()=>setResponsibility(s,'training',true));s.activeMatch=null;s.staffOffice.clubs['6'].staff[0].quality=21;assert.equal(validSave(s,{}),false);});
test('position labels and colour bands use explicit common names and boundaries',()=>{assert.equal(positionLabel('scrum_half'),'Scrum Half');assert.equal(positionLabel('center'),'Centre');assert.equal(positionLabel('outside_back'),'Outside Back');assert.deepEqual([7,6.3,6.2].map(ratingTone),['good','amber','bad']);assert.deepEqual([75,60,59].map(readinessTone),['good','amber','bad']);});
test('scouting and preparation delegation performs actual bounded work; a better scout reduces new observation error',async()=>{const {startScouting}=await import('../lib/scouting.ts');const s=newWorld('5',62);s.world.date='2026-02-02';setResponsibility(s,'scouting',true);setResponsibility(s,'preparation',true);const own=worldPlayers(s).find(p=>registration(s,p.id,'SR')?.teamId==='5');s.condition[own.id].fatigue=50;staffDay(s);assert.equal(s.weekly.clubs['5'].emphasis,'Recovery');assert.equal(Object.keys(s.scouting.reports).length,3);assert.ok(Object.values(s.scouting.reports).every(r=>r.completed===null));s.world.date='2026-02-03';staffDay(s);assert.equal(Object.keys(s.scouting.reports).length,3);const a=newWorld('5',62),b=structuredClone(a),id=worldPlayers(a).find(p=>registration(a,p.id,'SR')?.teamId!=='5'&&!a.world.memberships.some(m=>m.active&&m.teamId==='5'&&m.playerId===p.id)).id;a.staffOffice.clubs['5'].staff.find(p=>p.role==='Head Scout').quality=10;b.staffOffice.clubs['5'].staff.find(p=>p.role==='Head Scout').quality=20;startScouting(a,id,'Prospect');startScouting(b,id,'Prospect');const truth=a.management.players[id].ability;assert.ok(Math.abs(b.scouting.reports[id].current-truth)<=Math.abs(a.scouting.reports[id].current-truth));assert.ok(validSave(s,{}));});

test('Quick sim repairs an unavailable named squad, retains a legal manager selection and always finishes',()=>{for(const team of ['1','npc-9']){const s=newWorld(team,73);s.world.phase=s.world.primary;const f=s.fixtures.find(f=>[f.home,f.away].includes(team));s.round=f.round;s.world.date=f.date.slice(0,10);const before=[...s.selection];quickSim(s);assert.ok(s.activeMatch.finished);assert.deepEqual(s.selection,before);const b=newWorld(team,73);b.world.phase=b.world.primary;b.round=f.round;b.world.date=f.date.slice(0,10);const injured=b.selection[0];b.condition[injured].injuryWeeks=3;quickSim(b);assert.ok(b.activeMatch.finished);assert.ok(!b.selection.includes(injured));assert.equal(new Set(b.selection).size,23);assert.ok(validSave(b,{}));}});

import {triggers} from '../lib/sim/interventions.ts';
test('SimCast: every Super Rugby club and Otago finish identically to phase playback across seeds',()=>{
 let stops=0;
 for(const [index,team] of [...Array.from({length:11},(_,i)=>String(i+1)),'npc-9'].entries()){
 const base=ready(team,173+index).activeMatch;
 let a=structuredClone(base),b=structuredClone(base);
 for(let i=0;i<1500&&!a.finished;i++){resume(a);advancePlayback(a);}
 for(let i=0;i<1500&&!b.finished;i++){
 resume(b);b=playbackSegment(b,'SimCast',triggers).next;
 if(b.live?.pause?.includes('·'))stops++;
 }
 assert(a.finished&&b.finished);assert.deepEqual(b,a);
 }
 assert(stops>0);
});
import {approveRenewals} from '../lib/club/staff.ts';
import {assistantRenewals} from '../lib/market/engine.ts';
import {projected as dynastyData} from '../lib/world/catalog.ts';
test('assistant renewals respect consent, salary ceiling and planned releases',()=>{
 const s=newWorld('1',173),id=s.selection[0],c=s.management.players[id];c.contractEnd=s.year;
 assert.equal(assistantRenewals(s,dynastyData(s),[id]),1);
 const t=s.market.threads.at(-1);t.stage='agreed';t.terms.salary=c.salary;
 setResponsibility(s,'renewals',true);approveRenewals(s);assert.equal(t.stage,'agreed');
 setResponsibility(s,'confirmRenewals',true);t.terms.salary=Math.ceil(c.salary*1.2);approveRenewals(s);assert.equal(t.stage,'agreed');
 t.terms.salary=c.salary;
 s.managerPlans??={approach:'Balanced',players:{},preferred:{},assistantSelection:true,assistantSubs:true,releaseAtExpiry:[]};
 s.managerPlans.releaseAtExpiry.push(id);approveRenewals(s);assert.equal(t.stage,'agreed');
 s.managerPlans.releaseAtExpiry=[];approveRenewals(s);assert.equal(t.stage,'decision');
});
