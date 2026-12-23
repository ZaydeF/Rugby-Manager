import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newWorld,prepare} from '../lib/world/engine.ts'
import {instructionFixture} from '../lib/world/instructions13.ts'
import {rehearse,fillVacancies} from '../lib/world/architect142.ts'
import {toNPC} from '../lib/world/calendar.ts'
import {plan} from '../lib/sim/rugby.ts'
import {runPlay,emptyBook} from '../lib/sim/fieldbook.ts'
import {validSave} from '../lib/sim/validation.ts'
import {payroll} from '../lib/management/state.ts'
test('opening phases yield to zone overrides and leave the standing plan intact',()=>{
 const s=newWorld('1',173),book=emptyBook()
 book.sequence=['Carry tight','Play wide','Short side']
 s.rugbyPlan={...plan(s.rugbyPlan),book}
 const m=prepare(s,instructionFixture(s),'SR',true)
 m.possession=m.live.side;m.field=50
 const team=m.teams[m.possession],base=team.rugby
 function zone(i){
 m.phase=i
 let v
 runPlay(m,()=>{v=team.rugby.zone;return m})
 assert.deepEqual(team.rugby,base)
 return v
 }
 assert.deepEqual([0,1,2,3].map(zone),['Middle','Edges','Blindside',base.zone])
 base.book.rules[5]='Play wide'
 assert.equal(zone(0),'Edges')
})
test('rehearsal applies once per round, keeps reserve plays and survives a reload',()=>{
 const s=newWorld('1',173)
 s.rugbyPlan={...plan(s.rugbyPlan),plays:['screen','tip']}
 rehearse(s);rehearse(s)
 const copy=JSON.parse(JSON.stringify(s))
 assert.ok(validSave(copy,{}))
 const m=prepare(copy,instructionFixture(copy),'SR',true),v=m.teams[m.live.side].familiarity
 assert.equal(v.screen,v.tip+1.5)
 assert.equal(v.power,(65+46)/2)
 copy.weekly.clubs['1'].familiarity.attack=75
 const next=prepare(copy,instructionFixture(copy),'SR',true)
 assert.equal(next.teams[next.live.side].familiarity.screen,v.screen+5)
 assert.equal(next.teams[next.live.side].familiarity.power,v.power)
})
test('NPC calendar can be cancelled or advance to the week before the opener without playing it',async()=>{
 const s=newWorld('npc-9',173)
 assert.equal(await toNPC(s,async()=>false),false)
 assert.ok(await toNPC(s,async()=>true))
 assert.equal(s.world.phase,'NPC')
 assert.ok(s.world.background.done)
 assert.equal(s.fixtures.filter(f=>f.result&&[f.home,f.away].includes(s.teamId)).length,0)
 assert.ok(s.world.announcement!=null)
 assert.ok(validSave(s,{}))
})
test('depth signings honour the cap, require delegation and leave contracted players alone',()=>{
 const s=newWorld('1',173),w=s.world,fin=s.management.finances['1']
 const count=()=>w.memberships.filter(x=>x.teamId==='1'&&x.active).length
 for(const x of w.memberships.filter(x=>x.teamId==='1'&&x.active).slice(0,18)){
 x.active=false
 const c=s.management.players[x.playerId]
 c.clubId=null;c.salary=0
 delete w.provincialContracts[x.playerId]
 for(const y of w.memberships.filter(y=>y.playerId===x.playerId))y.active=false
 }
 const n=count()
 fillVacancies(s)
 assert.equal(count(),n)
 s.delegateDepth=true
 fin.payrollCap=payroll(s,'1')
 fillVacancies(s)
 assert.equal(count(),n)
 fin.payrollCap+=500000
 fillVacancies(s)
 assert.ok(count()>n&&count()<=n+3)
 assert.ok(payroll(s,'1')<=fin.payrollCap)
})
