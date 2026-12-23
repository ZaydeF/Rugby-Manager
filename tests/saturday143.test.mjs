import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newWorld,prepare} from '../lib/world/engine.ts'
import {defaults,installSetup} from '../lib/career-setup/state.ts'
import {validSave} from '../lib/sim/validation.ts'
import {instructionFixture} from '../lib/world/instructions13.ts'
import {outsideSquads} from '../lib/world/pathfinder143.ts'
import {broadcast,readAttack} from '../lib/sim/broadcast143.ts'
import {aiDecision} from '../lib/sim/intelligence.ts'
import {F} from '../lib/sim/fieldbook.ts'
import {updateRugby} from '../lib/sim/engine.ts'

test('advanced setup reaches training, the staff office and the opening fixture after reload',()=>{
 const s=newWorld('1',173,2027)
 installSetup(s,{...defaults('1',173),mode:'Advanced',split:'6-2',model:'Stretch',weekly:'Skills',penalties:'all',duties:['fitness','scouting']})
 const n=JSON.parse(JSON.stringify(s))
 assert.ok(validSave(n,{}))
 assert.equal(n.staffOffice.clubs['1'].delegation.fitness,true)
 assert.equal(n.staffOffice.clubs['1'].delegation.renewals,false)
 assert.equal(n.weekly.clubs['1'].emphasis,'Skills')
 assert.equal(n.benchSplit,'6-2')
 const m=prepare(n,instructionFixture(n),'SR',true)
 assert.equal(m.teams[m.live.side].rugby.book.fold,'Wrap')
 assert.equal(m.penaltyControl.mode,'all')
})
test('observed edge gains invite a counter only with enough recent evidence; the graph never changes play',()=>{
 const s=newWorld('1',173),m=prepare(s,instructionFixture(s),'SR',true)
 const side=m.live.side,op=1-side
 m.minute=34
 m.trace=Array.from({length:7},()=>[op,33,57,1,1,0,5,3,1,11,6,F.carry|F.gain,0,0,63,1])
 m.trace[0][1]=10
 assert.equal(readAttack(m,side),null)
 m.trace[0][1]=32
 const before=JSON.stringify(m),view=broadcast(m,side)
 assert.equal(view.recent[op].metres,42)
 assert.equal(view.recent[side].carries,0)
 assert.equal(before,JSON.stringify(m))
 const advice=aiDecision(m,side)
 assert.equal(advice.patch.book.fold,'Wrap')
 updateRugby(m,side,{...m.teams[side].rugby,...advice.patch},advice.reason)
 assert.equal(aiDecision(m,side),null)
 assert.equal(readAttack(m,side),null)
 m.minute=76
 m.teams[op].stats.score=7
 assert.match(broadcast(m,side).headline,/draws it level/)
})
test('a provincial registration survives a missed Super contract and retirement removes the player from discovery',()=>{
 const s=newWorld('1',173),w=s.world
 const first=outsideSquads(s)
 assert.ok(first.some(x=>x.status==='NPC only'))
 assert.ok(first.every(x=>x.status!=='Unattached'))
 const id=first.find(x=>x.status==='NPC only').id
 w.players[id].retired=true
 assert.ok(!outsideSquads(s).some(x=>x.id===id))
 const reg=w.memberships.find(r=>r.active&&r.competition==='SR'&&w.memberships.some(y=>y.playerId===r.playerId&&y.active&&y.competition==='NPC'))
 reg.active=false
 assert.equal(outsideSquads(s).find(x=>x.id===reg.playerId).status,'NPC only')
})
