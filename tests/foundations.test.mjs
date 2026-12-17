import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newWorld,prepare} from '../lib/world/engine.ts';
import {catalog} from '../lib/world/catalog.ts';
import {opponentPlan,recruitmentFit} from '../lib/world/philosophy.ts';
import {preferredRoles,specialist} from '../lib/sim/positions.ts';
import {instantResult} from '../lib/sim/engine.ts';

test('club approaches are distinct, stable on reload and respond to sustained defeats',()=>{
 const s=newWorld('1',173),attack=new Set(),defence=new Set();
 for(const {id} of catalog.teams.filter(t=>t.competition==='SR'&&t.id!==s.teamId)){
  const f=s.fixtures.find(f=>[f.home,f.away].includes(id));
  const side=prepare(s,f,'SR').teams.find(t=>t.id===id);
  attack.add(side.rugby.attack);defence.add(side.rugby.defence);
  const xv=side.lineup.map(pid=>side.players[pid]);
  const reloaded=JSON.parse(JSON.stringify(s));
  assert.deepEqual(side.rugby,prepare(reloaded,f,'SR').teams.find(t=>t.id===id).rugby);
  assert.notEqual(side.rugby.attack,opponentPlan(id,s.seed,xv,[-6,-2,-1]).attack);
 }
 assert.ok(attack.size>=4);assert.ok(defence.size>=3);
});
test('aerial fit and finishing can point to different roles and buyers',()=>{
 const p={position:'outside_back',rich:{pace:80,aerial:95,tactical_kicking:95,decision_making:90,finishing:65,evasion:61,acceleration:70}};
 assert.deepEqual(preferredRoles(p),['Fullback']);
 assert.ok(specialist(p,14).bonus>specialist(p,10).bonus);
 assert.ok(recruitmentFit('1',17,p.rich)>recruitmentFit('5',17,p.rich));
 assert.equal(specialist(p,0),null);
});
test('contested front row contributions persist through the match and stay with the player',()=>{
 const s=newWorld('1',173),f=s.fixtures.find(f=>[f.home,f.away].includes('1'));
 const m=instantResult(prepare(s,f,'SR'));
 const keys=m.teams.flatMap(t=>Object.keys(t.tacticalLog).filter(k=>/^(held|lost|stolen)_scrums_/.test(k)));
 assert.ok(keys.length);
 for(const t of m.teams)for(const p of Object.values(t.players)){
  if(p.position!=='prop'&&p.position!=='hooker')assert.equal(t.tacticalLog['held_scrums_'+p.shirtNumber],undefined);
 }
});
