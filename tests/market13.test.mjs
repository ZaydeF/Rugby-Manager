import test from 'node:test';
import assert from 'node:assert/strict';
import {newWorld} from '../lib/world/engine.ts';
import {catalog,worldPlayers} from '../lib/world/catalog.ts';
import {initMarket} from '../lib/market/state.ts';
import {formerPlayers13,intelligence13,replacements13,roleStarts} from '../lib/market/intelligence13.ts';

function setup(team='1'){
  const s=newWorld(team,173);
  const market=initMarket(s);
  const own=s.world.memberships.find(r=>r.teamId===team&&r.active).playerId;
  const p=worldPlayers(s).find(p=>p.id===own);
  function deal(id,buyer,stage,day,text,playerId=own){
    const t={id,playerId,buyer,seller:s.management.players[playerId].clubId,year:s.year,stage,
      terms:{role:'Important',salary:120000,fee:0,years:2},messages:[{day,text,sender:'Recruitment lead',terms:null}],expires:day+4};
    market.threads.push(t);return t;
  }
  return {s,market,own,p,deal};
}

test('Demand comes from registered depth and actual bids; monitoring is deduplicated, not promoted to an offer',()=>{
  const {s,own,p,deal}=setup();
  s.world.interest[own]=['1','2','2'];
  s.world.room={people:{[own]:{rival:'2'}}};
  const before=intelligence13(s);
  assert.deepEqual(before.interest.filter(t=>t.id===own).map(t=>t.source),['Monitoring']);
  deal('live','2','incoming',1,'Bid');
  const snapshot=JSON.stringify(s);
  const b=intelligence13(s);
  const n=b.needs.find(n=>n.club==='2'&&n.position===p.position);
  assert.equal(n.bids[0].playerId,own);
  assert.equal(roleStarts(n.bids[0].terms.role),3);
  assert.equal(n.label,'Active bid');
  assert.deepEqual(b.interest.filter(t=>t.id===own).map(t=>[t.scope,t.source]),[['Squad','Offer']]);
  assert.ok(!replacements13(s,b,p.position).some(l=>l.id===own));
  assert.equal(JSON.stringify(s),snapshot);
});

test('Unsuccessful approaches distinguish refusal, user withdrawal and rival signature; no retrospective destination guessing',()=>{
  const {s,deal,market}=setup();
  const id=s.world.memberships.find(r=>r.teamId==='2').playerId;
  const sign=(key,to,day)=>{
    deal(key,to,'completed',day,'Signing completed',id);
    s.management.transfers.push({year:s.year,kind:'Signing',id:key,to,from:'2',playerId:id});
  };
  sign('prior','3',2);
  deal('a','1','rejected',3,'The selling club needs this player to retain positional cover.',id);
  deal('b','1','rejected',4,'The player does not believe this role offers a realistic route to regular rugby.',id);
  deal('c','1','rejected',5,'You ended this negotiation.',id);
  assert.ok(intelligence13(s).history.every(h=>!h.destination));
  deal('d','1','withdrawn',6,'The player has committed to another club.',id);
  sign('lost','4',6);
  sign('later','5',12);
  s.management.players[id].clubId='5';
  market.shortlist.push(id);
  const b=intelligence13(s);
  assert.deepEqual(b.history.map(t=>t.result),['Signed elsewhere','Ended by you','Player declined','Club refused']);
  assert.equal(b.history[0].destination.to,'4');
  assert.equal(b.history[0].now,'5');
  assert.equal(b.moves[0].watched,true);
  assert.equal(b.interest.length,0);
});

test('Former players respect dual contracts, count only senior club appearances and link the next scheduled reunion',()=>{
  const {s}=setup('npc-10');
  const dual=s.world.memberships.find(r=>r.teamId===s.teamId&&catalog.teams.some(c=>c.id===s.management.players[r.playerId].clubId&&c.competition==='SR'));
  const id=dual.playerId;
  const opponent=s.fixtures.find(f=>[f.home,f.away].includes(s.teamId));
  const other=opponent.home===s.teamId?opponent.away:opponent.home;
  s.world.stats[s.year+'-NPC']={[id]:{apps:9,clubApps:{[s.teamId]:4,[other]:5},teamId:other}};
  s.world.stats[s.year+'-NPC-U21']={[id]:{apps:20,teamId:s.teamId}};
  s.management.transfers.push({playerId:id,from:s.teamId,to:s.management.players[id].clubId,year:s.year,kind:'Signing'});
  assert.equal(formerPlayers13(s).some(f=>f.id===id),false);
  dual.teamId=other;
  delete s.world.provincialContracts[id];
  const f=formerPlayers13(s).find(f=>f.id===id);
  assert.equal(f.apps,4);
  assert.equal(f.now,other);
  assert.equal(f.next.id,opponent.id);
  s.world.players[id].retired=true;
  assert.equal(formerPlayers13(s).find(f=>f.id===id).now,null);
});

test('A depth gap can exist without a bid; cover respects competition, retirement and actual minutes',()=>{
  const {s,p,market}=setup('npc-10');
  const pos=new Map(worldPlayers(s).map(x=>[x.id,x.position]));
  for(const r of s.world.memberships)if(r.teamId==='npc-11'&&pos.get(r.playerId)===p.position)r.active=false;
  const b=intelligence13(s),n=b.needs.find(t=>t.club==='npc-11'&&t.position===p.position);
  assert.equal(n.label,'Below minimum');
  assert.equal(n.route,'Starting vacancy');
  assert.equal(n.bids.length,0);
  const leads=replacements13(s,b,p.position);
  assert.ok(leads.length);
  assert.ok(leads.every(l=>l.competition==='NPC'&&l.rating===null));
  market.retirementNotices[leads[0].id]=s.year;
  assert.ok(!replacements13(s,b,p.position).some(l=>l.id===leads[0].id));
});
