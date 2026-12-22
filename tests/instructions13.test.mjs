import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newWorld,prepare,quickSim} from '../lib/world/engine.ts';
import {instructionFixture,addInstruction,planFinish,plannedInstructions} from '../lib/world/instructions13.ts';
import {runInstructions,cancelInstruction} from '../lib/sim/instructions13.ts';
import {advancePhase,instantResult,substitute} from '../lib/sim/engine.ts';
import {queue} from '../lib/sim/bench.ts';
import {validSave} from '../lib/sim/validation.ts';

function setup(team='1'){
 const s=newWorld(team,173),f=instructionFixture(s);
 s.round=f.round;s.world.phase=s.world.primary;s.world.date=f.date.slice(0,10);
 return {s,f,out:s.selection[1],into:s.selection[15]};
}
function scenario(kind,minute=55,threshold=2){
 const {s,f,out,into}=setup();
 assert.equal(addInstruction(s,{kind,minute,threshold,into,out:kind==='Reserve'?'':out}),null);
 s.activeFixtureId=f.id;
 const m=s.activeMatch=prepare(s,f,s.world.primary,true),side=m.live.side,t=m.teams[side],r=m.instructions13.rows[0];
 return {s,m,side,t,r,p:t.players[out],q:t.players[into],step:()=>runInstructions(m,side,substitute)};
}

test('A named finish follows the player in live and instant games without touching the season template',()=>{
 for(const club of ['1','npc-10']){
  const {s,f,out,into}=setup(club);
  assert.equal(planFinish(s,into,55,out),null);
  const live=prepare(s,f,s.world.primary,true);
  live.minute=54.9;live.halftime=true;
  advancePhase(live);
  assert.match(live.instructions13.rows[0].result,/Played/);
  quickSim(s);
  assert.ok(s.activeMatch.finished);
  assert.match(s.activeMatch.instructions13.rows[0].result,/Played/);
  assert.equal(plannedInstructions(s)[0].result,undefined);
  assert.ok(validSave(s,{}));
 }
});
test('Protection uses actual playing time and respects temporary cards and replacement caps',()=>{
 const {m,r,p,t,q,step}=scenario('Protect',40);
 m.minute=50;p.stats.minutes=39;step();assert.equal(r.result,undefined);
 p.stats.minutes=40;p.cardUntil=52;step();assert.match(r.blocked,/Card/);
 m.minute=52;t.minuteLimits={[q.id]:20};step();assert.match(r.blocked,/restricted/);
 m.minute=60;step();step();assert.match(r.result,/Played/);assert.deepEqual(t.used,[p.id]);
});
test('Only own lost scrums count and the defence window excludes a draw and a large lead',()=>{
 for(const kind of ['Scrum','Defend']){
  const {m,r,t,side,step}=scenario(kind,50,2);
  m.minute=49;t.stats.scrumsLost=2;t.stats.score=2;step();assert.equal(r.result,undefined);
  m.minute=51;t.stats.scrumsLost=1;m.teams[1-side].stats.scrumsLost=4;t.stats.score=0;step();
  t.stats.score=3;step();assert.equal(r.result,undefined);
  t.stats.score=1;t.stats.scrumsLost=2;step();assert.match(r.result,/Played/);
 }
});
test('Emergency cover survives tactical rotation, but not a forced injury substitution',()=>{
 const {m,r,p,t,q}=scenario('Reserve',80);
 m.minute=68;m.halftime=true;t.autoManage=true;p.condition.fatigue=65;
 advancePhase(m);assert.ok(t.bench.includes(q.id));
 p.injured=true;delete m.live;advancePhase(m);
 assert.match(r.result,/injury/);assert.ok(t.lineup.includes(q.id));
});
test('Manual override, cancellation and live orders cannot consume a replacement twice',()=>{
 const {m,side,r,p,q,s}=scenario('Finish');
 const order={side,out:p.id,into:q.id,score:'Leading',condition:100,from:40,until:65};
 assert.match(queue(m,order),/Cancel/);
 const copy=structuredClone(m);
 cancelInstruction(copy,side,0);assert.equal(queue(copy,order),undefined);
 assert.equal(substitute(m,side,p.id,q.id),null);assert.match(r.result,/Superseded/);
 assert.ok(validSave(s,{}));r.minute=-5;assert.equal(validSave(s,{}),false);
});
test('Illegal or stale instructions cannot take effect; untriggered plans leave an explanation',()=>{
 const {s,into,out,f}=setup();
 assert.ok(planFinish(s,into,55,s.selection[9]));
 assert.equal(planFinish(s,into,55,out),null);assert.ok(planFinish(s,into,60,out));
 s.instructions13.fixture='previous';assert.equal(prepare(s,f,s.world.primary,true).instructions13,undefined);
 const {m,r}=scenario('Scrum',79,5);m.minute=79.95;m.halftime=true;instantResult(m);
 assert.match(r.result,/threshold/);assert.ok(m.events.some(e=>e.kind==='instruction'));
});
