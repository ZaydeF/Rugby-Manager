import test from 'node:test';
import assert from 'node:assert/strict';
import {newWorld} from '../lib/world/engine.ts';
import {race} from '../lib/world/race11.ts';
import {nextClubFixture} from '../lib/management/advice.ts';

for(const [id,cut] of [['1',6],['npc-10',8]])test(id+' race follows the actual schedule and regular season cutoff',()=>{
 const s=newWorld(id,173);
 s.fixtures.sort((a,b)=>b.round-a.round);
 const a=race(s);
 assert.equal(a.started,false);
 assert.equal(a.games[0].id,nextClubFixture(s).id);
 assert.equal(a.cut,cut);
 s.standings.forEach((r,i)=>{r.played=5;r.points=24-i});
 const last=s.standings[cut-1],chaser=s.standings[cut];
 assert.match(race(s,last.id).status,/1 pt clear/);
 assert.match(race(s,chaser.id).status,/1 pt behind/);
 chaser.points=last.points;chaser.wins=3;
 assert.equal(race(s,chaser.id).inside,true);
 assert.match(race(s,last.id).status,/Outside on tiebreak/);
 s.finalSeeds=race(s).rows.slice(0,cut).map(x=>x.id);
 assert.equal(race(s,chaser.id).status,'Qualified for finals');
 s.champion=chaser.id;
 assert.equal(race(s,chaser.id).status,'Champions');
})
