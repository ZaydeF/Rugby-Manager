import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newWorld,prepare,start} from '../lib/world/engine.ts';
import {advancePhase,instantResult,resolvePenalty} from '../lib/sim/engine.ts';
import {plan} from '../lib/sim/rugby.ts';
import {F,emptyBook,situation} from '../lib/sim/fieldbook.ts';
import {sample,totals,percentile,xp,signals} from '../lib/sim/analysis8.ts';
import {validSave} from '../lib/sim/validation.ts';
import {model} from '../lib/sim/possession-model.ts';

function fixture(){
 const s=newWorld('1',173),f=s.fixtures.find(f=>[f.home,f.away].includes('1'));
 const book=emptyBook();book.rules[3]='Clear';book.rules[5]='Play wide';book.rules[7]='Carry tight';
 book.rules[0]='Recycle';book.rules[1]='Play wide';book.rules[2]='Short side';
 s.rugbyPlan={...plan(s.rugbyPlan),book};return {s,f};
}
test('zone boundaries and overrides apply in order without carrying over to the standing plan',()=>{
 const {s,f}=fixture(),m=prepare(s,f,'SR',true);
 m.possession=m.live.side;const a=m.teams[m.possession],d=m.teams[1-m.possession];
 for(const [x,i] of [[21,3],[22,4],[40,5],[60,6],[78,7]]){m.field=x;assert.equal(situation(m),i)}
 a.transition=true;assert.equal(situation(m),2);
 d.players[d.lineup[1]].sentOff=true;assert.equal(situation(m),1);
 m.minute=71;m.halftime=true;a.stats.score=3;assert.equal(situation(m),0);
 const before=structuredClone(a.rugby);advancePhase(m);assert.equal(m.trace[0][7],7);assert.deepEqual(a.rugby,before);
});
test('phase ledger reconciles tries, points, breakdowns and carries on both sides across matches',()=>{
 const {s}=fixture();
 for(const f of s.fixtures.filter(f=>[f.home,f.away].includes('1')).slice(0,4)){
  const m=f.result=instantResult(prepare(s,f,'SR'));
  for(const t of m.teams){
   const {attack}=sample([f],t.id,1),a=totals(attack);
   assert.equal(a.pointsFor,t.stats.score);
   assert.equal(a.tries,t.stats.tries);
   assert.equal(a.carries,t.tacticalLog.carry_attempts);
   assert.equal(a.gains,t.tacticalLog.positive_carries??0);
   assert.equal(a.breaks,t.stats.linebreaks);
   assert.equal(a.regains,t.tacticalLog.kick_regains??0);
   assert.equal(a.pressure,t.tacticalLog.forced_clearances??0);
   assert.equal(a.lost,attack.filter(x=>x.r[11]&F.loss).length);
   assert.ok(a.entries>=a.tries);
   assert.ok(attack.every(x=>xp(x.r)>=0&&xp(x.r)<=7));
   assert.deepEqual(signals(attack),[]);
  }
 }
 assert.ok(signals(sample(s.fixtures,'1',5).against).length);
});
test('pending penalties suspend telemetry and survive a JSON save without losing points',()=>{
 const {s,f}=fixture();s.round=f.round;s.world.phase='SR';s.penaltyMode='all';start(s);
 const m=s.activeMatch;while(!m.pendingPenalty&&!m.finished)advancePhase(m);
 assert.ok(m.pendingPenalty);assert.ok(validSave(s,{}));
 const copy=JSON.parse(JSON.stringify(m));advancePhase(m);assert.deepEqual(m,copy);
 resolvePenalty(m,'Posts');resolvePenalty(copy,'Posts');
 instantResult(m);instantResult(copy);assert.deepEqual(m,copy);
 for(const t of m.teams)assert.equal(totals(sample([{...f,result:m}],t.id,1).attack).pointsFor,t.stats.score);
 s.rugbyPlan.book.rules[0]='Invalid';assert.equal(validSave(s,{}),false);
});
test('small samples are not ranked; percentile direction reverses for losses; model outperforms mean',()=>{
 assert.equal(percentile(1,[2,null],true),null);
 assert.equal(percentile(1,[2,3,4],true),100);assert.equal(percentile(1,[2,3,4],false),0);
 assert.ok(model.field<model.baseline);
});
