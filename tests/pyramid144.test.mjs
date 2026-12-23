import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newWorld,primaryState} from '../lib/world/engine.ts'
import {validSave} from '../lib/sim/validation.ts'
import {enableRegions,regionalRound,requestFile,followLocal,regionalPool} from '../lib/world/pyramid144.ts'

function run(s,round){regionalRound(s,{...primaryState(s),round})}
test('referrals retain a unique identity and club record without awarding a contract',()=>{
 const s=newWorld('1',173)
 enableRegions(s,'Small')
 const db=s.world.regional
 assert.equal(Object.keys(db.locals).length,260)
 assert.throws(()=>requestFile(s,Object.keys(db.locals)[0]))
 for(let i=5;i<=8;i++)run(s,i)
 const snapshot=structuredClone(db)
 run(s,8)
 assert.deepEqual(db,snapshot)
 const keys=Object.keys(db.locals).filter(k=>db.history[k]?.[0].apps>=3)
 followLocal(s,keys[0])
 for(const k of keys.slice(0,3)){
  requestFile(s,k)
  assert.ok(!db.locals[k]&&!s.management.players[k].clubId)
  assert.equal(s.world.generated.filter(p=>p.id===k).length,1)
  assert.deepEqual(db.history[k],snapshot.history[k])
  assert.ok(s.market.shortlist.includes(k))
 }
 assert.throws(()=>requestFile(s,keys[3]))
 run(s,9)
 assert.equal(db.breakouts.length,5)
 const copy=JSON.parse(JSON.stringify(s))
 assert.ok(validSave(copy,{}))
 copy.world.regional.following.push(keys[0])
 assert.ok(!validSave(copy,{}))
 db.history[keys[0]][0].minutes=9999
 assert.ok(!validSave(s,{}))
})

test('mid-season expansion never backfills rounds or fields registered or injured players',()=>{
 const s=newWorld('1',173),w=s.world
 w.phase='SR';s.round=10
 enableRegions(s,'Small')
 const db=w.regional
 assert.throws(()=>enableRegions(s,'Large'))
 run(s,9)
 assert.deepEqual(db.history,{})
 const npc=w.memberships.find(m=>m.active&&m.competition==='NPC'&&w.memberships.some(r=>r.active&&r.competition==='SR'&&r.playerId===m.playerId))
 const id=npc.playerId
 db.regions[id]='Otago'
 s.management.players[id].clubId=null
 delete w.provincialContracts[id]
 for(const m of w.memberships)if(m.playerId===id&&m.competition==='SR')m.active=false
 const listed=()=>regionalPool(s).some(x=>x.id===id)
 assert.ok(!listed())
 npc.active=false
 assert.ok(listed())
 s.condition[id].injuryWeeks=4
 for(let i=10;i<=14;i++)run(s,i)
 assert.ok(!db.history[id])
 assert.ok(Object.values(db.history).every(rows=>rows[0].apps<=5))
})
