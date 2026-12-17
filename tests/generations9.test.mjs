import test from 'node:test';
import assert from 'node:assert/strict';
import {newWorld,makeOffers,nextYear} from '../lib/world/engine.ts';
import {prospects,visit,board} from '../lib/world/combine.ts';
import {offer,standing,reviewGeneration,conversion,progress} from '../lib/world/generations.ts';
import {registration,projected} from '../lib/world/catalog.ts';
import {validSave} from '../lib/sim/validation.ts';
import {payroll} from '../lib/management/state.ts';
function pair(s){
 const rows=prospects(s),ids=[rows[5].player.id,rows[7].player.id];
 ids.forEach(id=>visit(s,id));makeOffers(s,ids,['Senior rotation','Development squad']);
 assert.deepEqual(board(s).picks,ids);return ids;
}
test('Contested offers can fail; reserve fills the place and payroll remains exact',()=>{
 const s=newWorld('1',173),rows=prospects(s);
 const lost=rows.find(x=>!offer(s,x.player,x.cover,x.rival,false,'Open competition',false).accept);
 assert.ok(lost);
 const pick=rows.find(x=>x!==lost).player.id,before=payroll(s,s.teamId);
 makeOffers(s,[pick,lost.player.id],['Senior rotation','Open competition']);
 const b=board(s);assert.equal(b.picks.length,2);assert.ok(!b.picks.includes(lost.player.id));
 assert.equal(registration(s,lost.player.id,'SR').teamId,lost.rival);
 assert.equal(payroll(s,s.teamId)-before,36000);
 assert.ok(validSave(JSON.parse(JSON.stringify(s)),{}));
 assert.throws(()=>makeOffers(s,b.picks,['Open competition','Open competition']));
});
test('A promise cannot be satisfied with the wrong minutes; trust and ceilings move once',()=>{
 const s=newWorld('1',173),[a,b]=pair(s),group=board(s);
 s.world.stats['2026-SR-U21']={[a]:{minutes:550},[b]:{minutes:320}};
 assert.equal(progress(s,a,2026,'Senior rotation'),0);
 s.year++;s.world.memberships.forEach(x=>x.season++);
 const ceiling=s.world.players[a].savePA;
 reviewGeneration(s);assert.equal(group.journeys[a].verdict,'Missed');assert.equal(group.journeys[b].verdict,'Delivered');
 assert.ok(s.world.players[a].savePA<ceiling);
 assert.equal(standing(s).trust,0);assert.ok(s.world.interest[a].includes(group.journeys[a].rival));
 const snapshot=structuredClone(group);reviewGeneration(s);assert.deepEqual(snapshot,group);
});
test('Position conversion counts only new minutes, changes projected team and survives rollover',()=>{
 const s=newWorld('1',173),[a,b]=pair(s),group=board(s);
 s.world.stats['2026-SR']={[a]:{minutes:300},[b]:{minutes:300}};
 conversion(s,a);conversion(s,b);s.world.stats['2026-SR'][a].minutes+=240;
 s.world.stats['2026-SR'][b].minutes+=239;
 reviewGeneration(s);
 assert.equal(projected(s).players.find(p=>p.player_id===a).position,'center');
 assert.equal(projected(s).players.find(p=>p.player_id===b).position,'outside_back');
 assert.match(group.journeys[b].reviews[0].reason,/deferred/);
 delete s.world.stats['2026-SR'];nextYear(s);assert.ok(validSave(s,{}));
 assert.throws(()=>conversion(s,a));
});
test('Local cohorts retain identities after trial and rebuild across Australia, Fiji, Moana and Otago',()=>{
 for(const club of ['4','5','6','npc-9']){
  const s=newWorld(club,63),before=prospects(s);visit(s,before[0].player.id);
  const after=prospects(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(after.map(r=>r.player),before.map(r=>r.player));
  assert.ok(after[0].confidence>before[0].confidence);
  assert.equal(new Set(after.map(x=>x.rival)).size,8);
  assert.ok(after.every(x=>x.origin.town&&x.origin.source));
 }
});
