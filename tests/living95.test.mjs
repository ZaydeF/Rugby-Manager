import test from 'node:test';
import assert from 'node:assert/strict';
import {newWorld,makeOffers} from '../lib/world/engine.ts';
import {prospects} from '../lib/world/combine.ts';
import {catalog,registration,projected} from '../lib/world/catalog.ts';
import {succession,living,retain,incumbent,closeCompetition,appointments,demand,leaders,rivalries,roundup} from '../lib/world/living.ts';
import {pathwaySeat} from '../lib/world/selection.ts';
import {validSave} from '../lib/sim/validation.ts';
import {payroll} from '../lib/management/state.ts';
import {autoSelect,selectionErrors} from '../lib/sim/selection.ts';

test('Cover extension is opt-in, excludes planned exits, fits budget and is idempotent',()=>{
 const s=newWorld('1',173),team=s.teamId,m=s.management,ids=Object.keys(m.players).filter(id=>m.players[id].clubId===team);
 for(const id of ids)m.players[id].contractEnd=s.year;
 const [release,listed]=ids;s.managerPlans.releaseAtExpiry.push(release);m.players[listed].listed=true;
 retain(s);assert.equal(living(s).moves.length,0);
 living(s).protect=true;m.finances[team].payrollCap=payroll(s,team)+25000;retain(s);
 const count=living(s).moves.length;assert.ok(count>0);assert.ok(payroll(s,team)<=m.finances[team].payrollCap);
 assert.equal(m.players[release].contractEnd,s.year);assert.equal(m.players[listed].contractEnd,s.year);
 retain(s);assert.equal(living(s).moves.length,count);assert.ok(validSave(s,{}));
});
test('Local placement adds a separate contract without moving the primary agreement',()=>{
 for(const club of ['1','4','5','6']){
 const s=newWorld(club,173),ids=prospects(s).slice(0,2).map(x=>x.player.id);
 makeOffers(s,ids,['Senior rotation','Senior rotation']);
 const group=s.world.classes[0];s.world.reviews.push({year:s.year,competition:'SR',champion:'2',table:[],breakout:null,improved:null});
 closeCompetition(s,'SR');closeCompetition(s,'SR');
 for(const id of group.picks){
 assert.equal(registration(s,id,'SR').teamId,club);
 assert.equal(s.management.players[id].clubId,club);
 assert.equal(!!registration(s,id,'NPC'),club==='1');
 assert.equal(s.world.living.moves.filter(r=>r.id===id).length,club==='1'?1:0);
 }
 assert.ok(validSave(s,{}));
 }
});
test('A proven U21 earns one legal seat, not a finals place or a medical override',()=>{
 const s=newWorld('1',173),squad=projected(s).players.filter(p=>p.squad_id==='1'),base=autoSelect(squad,s.condition);
 const p=squad.find(q=>!base.includes(q.player_id)&&base.slice(15).some(id=>squad.find(x=>x.player_id===id).position===q.position));
 const id=p.player_id,slot=base.findIndex((x,i)=>i>=15&&squad.find(y=>y.player_id===x).position===p.position);
 const incumbent=squad.find(x=>x.player_id===base[slot]);
 Object.assign(p,{overall:incumbent.overall-4,rich:incumbent.rich,unavailable:false,readinessPenalty:0});s.management.players[id].birthDate='2006-01-01';
 s.world.stats['2026-SR-U21']={[id]:{apps:8,minutes:640,recent:[7.5]}};
 const choose=r=>pathwaySeat(s,squad,s.condition,[...base],r);
 assert.ok(choose(8).includes(id));assert.deepEqual(selectionErrors(choose(8),squad,s.condition),[]);
 assert.deepEqual(choose(17),base);s.condition[id].injuryWeeks=1;assert.deepEqual(choose(8),base);
});
test('Poor results produce a vacancy and a new brief; competing demand is bounded',()=>{
 const s=newWorld('1',11),w=s.world;
 const table=s.standings.map(x=>({...x,played:14,wins:3})),club=table.at(-1).id,old=incumbent(s,club);
 w.reviews.push({year:s.year,competition:'SR',champion:table[0].id,table,breakout:null,improved:null});
 closeCompetition(s,'SR');assert.equal(incumbent(s,club).vacant,true);
 s.year++;appointments(s);assert.notEqual(incumbent(s,club).style,old.style);assert.ok(!incumbent(s,club).vacant);
 const id=s.selection[1];w.interest[id]=Array(15).fill('1');assert.equal(demand(s,id),1.3);
});
test('Records exclude youth and other competitions; rivalry uses actual results',()=>{
 const s=newWorld('1',12),id=s.selection[0],w=s.world;
 const row={apps:4,tries:3,minutes:260,ratings:28};for(const k of ['2026-SR','2026-NPC','2026-SR-U21'])w.stats[k]={[id]:row};
 assert.equal(leaders(s,'SR')[0].tries,3);
 w.pulse.matches=[{home:'1',away:'2',competition:'SR',round:2,year:2026,score:[20,18]},{home:'2',away:'1',competition:'SR',round:17,year:2026,score:[21,10]}];
 const derby=rivalries(s,'SR')[0];assert.deepEqual([derby.wins,derby.defeats,derby.close,derby.knockouts],[1,1,1,1]);
 roundup(s,'SR',4);roundup(s,'SR',4);assert.equal(w.pulse.stories.filter(x=>x.id==='roundup-2026SR4').length,1);
});
test('AI reviews only expiring surplus, protects regulars and never breaks dual registration',()=>{
 const s=newWorld('1',173),w=s.world;
 const teams=catalog.teams.filter(t=>t.competition==='SR'&&t.id!=='1').map(t=>w.memberships.filter(r=>r.active&&r.teamId===t.id)).sort((a,b)=>b.length-a.length);
 const squad=teams[0],team=squad[0].teamId;
 assert.ok(squad.length>42);
 const regular=squad[0].playerId;w.stats['2026-SR']={[regular]:{apps:10,starts:9,minutes:650,tries:0,tackles:70,metres:175,turnovers:2,ratings:70,recent:[7],injuryWeeks:0}};
 for(const r of squad)s.management.players[r.playerId].contractEnd=s.year;
 for(const c of Object.values(w.provincialContracts))c.endYear=s.year+2;
 succession(s);
 const releases=living(s).moves.filter(x=>x.club===team&&x.kind==='Released');
 assert.ok(releases.length>0);assert.ok(squad.filter(r=>r.active).length>=42);assert.ok(registration(s,regular,'SR'));
 for(const x of releases){
  assert.equal(registration(s,x.id,'SR'),undefined);
  assert.equal(s.management.players[x.id].clubId,registration(s,x.id,'NPC')?.teamId??null);
 }
 const n=living(s).moves.length;succession(s);assert.equal(living(s).moves.length,n);
 assert.ok(validSave(s,{}));living(s).moves[0].id='bad-id';assert.equal(validSave(s,{}),false);
});
