import test from 'node:test';
import assert from 'node:assert/strict';
import {newWorld,start,advanceCompetition,primaryState} from '../lib/world/engine.ts';
import {queue,runOrders} from '../lib/sim/bench.ts';
import {project,award,windows} from '../lib/sim/touchline.ts';
import {instantResult,advancePhase,substitute} from '../lib/sim/engine.ts';
import {validSave} from '../lib/sim/validation.ts';
import {canCover} from '../lib/sim/selection.ts';
import {intervention} from '../lib/sim/interventions.ts';

function setup(team='1',seed=173){
 const s=newWorld(team,seed),f=s.fixtures.find(f=>[f.home,f.away].includes(team));
 s.round=f.round;s.world.phase=s.world.primary;start(s);
 const m=s.activeMatch,side=m.live.side,t=m.teams[side],into=t.bench[0],out=t.lineup.find(id=>canCover(t.players[into],t.players[id]));
 return {s,m,side,t,o:{side,into,out,from:55,until:70,score:'Leading',condition:80}};
}
test('Orders survive reload and require simultaneous timing, margin, condition and clearance',()=>{
 const {s,m,t,o,side}=setup();
 assert.equal(queue(m,o),undefined);assert.ok(queue(m,o));assert.ok(validSave(JSON.parse(JSON.stringify(s)),{}));
 m.minute=54;t.stats.score=3;t.players[o.out].condition.fatigue=25;
 const check=()=>runOrders(m,side,substitute);
 check();m.minute=56;t.stats.score=0;check();t.stats.score=3;t.players[o.out].condition.fatigue=10;check();
 t.players[o.out].condition.fatigue=25;t.minuteLimits={[o.into]:10};check();assert.ok(t.bench.includes(o.into));
 t.minuteLimits={};const before=structuredClone(m);check();check();
 assert.match(intervention(before,m,['Bench order']),/completed/);assert.ok(t.lineup.includes(o.into));assert.equal(t.used.length,1);
 m.orders[0].until=1;assert.equal(validSave(s,{}),false);
});
test('Manual overrides and expired instructions cannot trigger twice',()=>{
 const {m,o,side,t}=setup();queue(m,o);m.minute=70;runOrders(m,side,substitute);assert.equal(m.orders[0].result,'Window closed');
 queue(m,{...o,from:70,until:80});substitute(m,side,o.out,o.into);assert.match(m.orders[1].result,/Superseded/);assert.equal(t.used.length,1);
});
test('Delegation respects reservations and matches the phase engine including ratings',()=>{
 for(const team of ['1','npc-9']){
 const {m,o}=setup(team);queue(m,{...o,score:'Any score',condition:100,from:62,until:79});
 const b=structuredClone(m);delete b.live;delete b.penaltyControl;for(const t of b.teams)t.autoManage=t.autoHalfTime=true;
 while(!b.finished)advancePhase(b);
 instantResult(m);assert.deepEqual(m.teams,b.teams);assert.deepEqual(m.events,b.events);assert.equal(m.rng,b.rng);assert.match(m.orders[0].result,/Played at 62/);
 assert.equal(windows(m,0).reduce((n,x)=>n+x.own.phases+x.opp.phases,0),m.trace.length);
 }
});
test('Bonus boundaries and projections agree with round settlement in both competitions',()=>{
 for(const team of ['1','npc-9']){
 const {m,s}=setup(team);instantResult(m);
 Object.assign(m.teams[0].stats,{score:24,tries:4});Object.assign(m.teams[1].stats,{score:31,tries:5});
 const npc=team==='npc-9';assert.equal(award(m,0,npc).points,npc?2:1);
 m.teams[1].stats.score++;assert.equal(award(m,0,npc).points,npc?1:0);
 m.teams[1].stats.tries=1;assert.equal(award(m,0,npc).points,1);
 const saved=structuredClone(s.standings),rows=project(s.standings,m,npc);assert.deepEqual(saved,s.standings);
 advanceCompetition(s,primaryState(s));for(const t of m.teams)for(const k of ['points','played','for','against','bonus','triesFor','wins'])assert.equal(rows.find(r=>r.id===t.id)[k],s.standings.find(r=>r.id===t.id)[k]);
 }
});
