import test from 'node:test'
import assert from 'node:assert/strict'
import {newWorld} from '../lib/world/engine.ts'
import {ownIds,ensurePulse} from '../lib/world/pulse.ts'
import {checkRoom,reply,renewal12,closeRoom,resetRoom,links,traits,praise} from '../lib/world/room12.ts'
import {validSave} from '../lib/sim/validation.ts'

function setup(team='1'){
 const s=newWorld(team,173),w=s.world
 w.phase=w.primary
 const ids=ownIds(s),id=ids.find(x=>s.management.players[x].clubId===team&&traits(s,x).Loyalty<75)
 for(const x of ids)s.management.players[x].role='Development'
 s.management.players[id].role='Star'
 s.management.players[id].contractEnd=s.year
 const fixtures=s.fixtures.filter(f=>[f.home,f.away].includes(team)).sort((a,b)=>a.round-b.round)
 let i=0
 const play=(minutes=0,rating=6.5)=>{
  const f=fixtures[i++]
  const m={teams:[{id:team,players:minutes?{[id]:{stats:{minutes,rating}}}:{}}]}
  checkRoom(s,f,m);checkRoom(s,f,m)
 }
 return {s,w,id,ids,play}
}
for(const team of ['1','npc-10'])test(team+' rotation, bye and injury protections; fair promise and no repeat reward',()=>{
 const {s,w,id,play}=setup(team)
 play(70);play();play(55);play()
 const r=w.room.people[id]
 assert.equal(r.ask,undefined)
 assert.equal(w.room.games.length,4)
 play();play();play()
 assert.ok(r.ask)
 reply(s,id,'Promise 40 minutes')
 assert.throws(()=>reply(s,id,'Promise 40 minutes'))
 s.condition[id].injuryWeeks=3;play()
 assert.equal(r.plan.games,0)
 s.condition[id].injuryWeeks=0;play(20);play(20)
 assert.equal(r.plan,undefined)
 assert.equal(r.trust,64)
 assert.equal(s.condition[id].morale,72)
 assert.equal(w.room.log.filter(x=>x.kind==='Promise kept').length,1)
 assert.ok(renewal12(s,id,team)<1)
 assert.ok(validSave(s,{}))
})
test('A broken promise affects only two established connections and has a bounded renewal cost',()=>{
 const {s,w,id,ids,play}=setup()
 const p=ensurePulse(s);p.captain=id
 const players=ids.slice(0,6).concat(id).filter((x,i,a)=>a.indexOf(x)===i).map(id=>({id,team:s.teamId,stats:{minutes:50}}))
 p.matches=[1,2].map(()=>({competition:'SR',home:s.teamId,away:'2',players}))
 for(let i=0;i<4;i++)play()
 const r=w.room.people[id];reply(s,id,'Promise 40 minutes')
 for(let i=0;i<3;i++)play()
 const peers=links(s,id).map(([x])=>x)
 assert.equal(peers.length,2)
 for(const x of ids.filter(x=>x!==id))assert.equal(s.condition[x].morale,peers.includes(x)?69:70)
 assert.ok(r.trust<=54)
 assert.ok(renewal12(s,id,s.teamId)>1&&renewal12(s,id,s.teamId)<=1.04)
 assert.ok(r.rival)
 const before=r.trust
 play(60,7.5)
 assert.equal(r.rival,undefined)
 assert.equal(r.trust,before+2)
 resetRoom(s)
 assert.ok(r.trust>before+2&&r.trust<60)
})
test('A challenging target is fair if given minutes; season closure and invalid saves',()=>{
 const {s,w,id,play}=setup()
 for(let i=0;i<4;i++)play()
 const r=w.room.people[id]
 reply(s,id,'Challenge for a place')
 play(20,6.4);play();play()
 assert.equal(w.room.log[0].kind,'Challenge missed')
 assert.equal(r.trust,60)
 assert.ok(validSave(s,{}))
 r.plan={games:1,target:'Minutes',minutes:0}
 closeRoom(s)
 assert.equal(r.trust,60);assert.equal(r.plan,undefined)
 r.trust=101;assert.equal(validSave(s,{}),false)
})
test('Praise needs performance evidence and cannot be repeated',()=>{
 const {s,w,id,play}=setup()
 play(60,8)
 assert.throws(()=>praise(s,id))
 w.stats[s.year+'-SR']={[id]:{recent:[8]}}
 praise(s,id)
 assert.equal(w.room.people[id].trust,61)
 assert.throws(()=>praise(s,id))
})
test('Assistant can break a bench tie but never override medical cover or the strongest-team instruction',async()=>{
 const {meetingSeat}=await import('../lib/world/selection.ts')
 const {projected}=await import('../lib/world/catalog.ts')
 const {selectionErrors}=await import('../lib/sim/selection.ts')
 const {s,w,play}=setup()
 play()
 const squad=projected(s).players.filter(x=>x.squad_id===s.teamId)
 const bench=squad.find(x=>x.player_id===s.selection[15])
 const candidate=squad.find(x=>!s.selection.includes(x.player_id)&&x.position===bench.position&&!x.unavailable)
 assert.ok(candidate)
 const id=candidate.player_id
 Object.assign(candidate,{overall:bench.overall,rich:bench.rich,readinessPenalty:bench.readinessPenalty})
 w.room.people[id].plan={games:1,target:'Minutes',minutes:0}
 const tryPick=()=>{const copy=s.selection.slice();meetingSeat(s,squad,copy);return copy}
 s.condition[id].injuryWeeks=1
 assert.deepEqual(tryPick(),s.selection)
 s.condition[id].injuryWeeks=0
 s.managerPlans.approach='Strongest result'
 assert.deepEqual(tryPick(),s.selection)
 s.managerPlans.approach='Balanced'
 const picked=tryPick()
 assert.ok(picked.indexOf(id)>=15)
 assert.deepEqual(picked.slice(0,15),s.selection.slice(0,15))
 assert.deepEqual(selectionErrors(picked,squad,s.condition,s.benchSplit),[])
})
