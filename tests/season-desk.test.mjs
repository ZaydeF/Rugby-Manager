import test from 'node:test';
import assert from 'node:assert/strict';
import {newWorld,prepare,quickSim} from '../lib/world/engine.ts';
import {nextClubFixture} from '../lib/management/advice.ts';
import {addProject,eligibleProjects,setClubSystem} from '../lib/club/identity.ts';
import {seniorOptions,bookSenior} from '../lib/club/opportunity.ts';
import {advancePhase,instantResult} from '../lib/sim/engine.ts';
import {validSave} from '../lib/sim/validation.ts';
function setup(team='5'){
 const s=newWorld(team,173),f=nextClubFixture(s);s.world.phase=s.world.primary;s.world.date=f.date.slice(0,10);s.round=f.round;
 const x=s.selection;setClubSystem(s,{first:x[9],second:x[11],runner:x[12],cover:x[14],chase:x[10],shape:'Two distributors',closing:{minute:60,ahead:'Play the corners',level:'Take three',behind:'Chase a try'}});
 return {s,f};
}
test('late score rules fire once, respect the actual margin and survive reload',()=>{
 const {s,f}=setup(),source=prepare(s,f,'SR',true),i=source.teams.findIndex(t=>t.id===s.teamId);
 delete source.penaltyControl;delete source.live;
 while(source.minute<60)advancePhase(source);
 for(const [delta,key,value] of [[1,'exit','Long exits'],[0,'penalty','Posts'],[-1,'attack','Wide shape']]){
  const m=structuredClone(source);m.teams[i].stats.score=20+delta;m.teams[1-i].stats.score=20;
  advancePhase(m);assert.equal(m.teams[i].rugby[key],value);
  const saved=JSON.parse(JSON.stringify(m));instantResult(saved);instantResult(m);assert.deepEqual(saved,m);
  assert.equal(m.events.filter(e=>e.text.includes('Closing plan')).length,1);
 }
});
test('a booked prospect replaces a real bench player; stale and unavailable swaps fail before mutation',()=>{
 const {s}=setup('4');let option,id;
 for(const p of eligibleProjects(s).filter(p=>!s.selection.includes(p.id))){
 const trial=structuredClone(s);addProject(trial,p.id,'Distribution','Senior opportunity');
 option=seniorOptions(trial,p.id).find(o=>o.slot>=15);if(option){id=p.id;break;}
 }
 assert.ok(option);addProject(s,id,'Distribution','Senior opportunity');
 assert.throws(()=>bookSenior(s,id,option.slot,'stale'));s.condition[id].injuryWeeks=1;assert.equal(seniorOptions(s,id).length,0);s.condition[id].injuryWeeks=0;
 bookSenior(s,id,option.slot,option.old);assert.equal(s.selection[option.slot],id);assert.ok(validSave(s,{}));quickSim(s);
 const t=s.activeMatch.teams.find(t=>t.id===s.teamId);assert.ok(t.opportunities.includes(id));assert.ok(t.players[id].stats.minutes>=20);assert.ok(validSave(s,{}));
});
