import test from 'node:test'
import assert from 'node:assert/strict'
import {newWorld,nextYear} from '../lib/world/engine.ts'
import {living,incumbent} from '../lib/world/living.ts'
import {enrol,manageRound,speak,apply,accept,mustChoose,appointNational,prioritise} from '../lib/world/manager.ts'
import {watch,selectInternationals} from '../lib/world/international.ts'
import {ensurePulse} from '../lib/world/pulse.ts'
import {validSave} from '../lib/sim/validation.ts'

function coach(){
 const s=newWorld('1',173)
 enrol(s,'Recruitment','Performance')
 return s
}
function vacancy(s,id){
 living(s).posts.push({...incumbent(s,id),year:s.year,vacant:true})
}
test('An ultimatum has consequences and a dismissed coach can always get an NPC offer',()=>{
 const s=coach(),m=s.world.manager
 ensurePulse(s).objectives[s.year].target=2
 for(const r of s.standings){r.played=8;r.points=r.id===s.teamId?0:20}
 speak(s,'Promise a top finish')
 assert.throws(()=>speak(s,'Make room for youth'))
 manageRound(s,8,false)
 assert.ok(m.warning)
 manageRound(s,19,true)
 manageRound(s,19,true)
 assert.equal(m.history.length,1)
 assert.equal(m.press[0].outcome,'Broken')
 assert.equal(m.dismissed,true)
 s.world.phase='offseason'
 assert.ok(mustChoose(s))
 assert.throws(()=>nextYear(s))
 assert.throws(()=>accept(s,s.teamId,'Security'))
 vacancy(s,'npc-10')
 s.careerIdentity.reputation=0
 apply(s,'npc-10','Security')
 accept(s,'npc-10','Security')
 assert.equal(mustChoose(s),false)
 assert.equal(s.teamId,'1')
 nextYear(s)
 assert.equal(s.teamId,'npc-10')
 assert.equal(s.world.primary,'NPC')
 assert.equal(m.authority,50)
 assert.equal(m.history[0].club,'1')
 assert.ok(validSave(s,{}))
})
test('A rejected application cannot be retried; expiry permits renewal with different terms',()=>{
 const s=coach(),m=s.world.manager
 s.world.phase='offseason'
 vacancy(s,'2')
 s.careerIdentity.reputation=40
 apply(s,'2','Performance')
 assert.equal(m.applications[0].result,'Declined')
 assert.throws(()=>apply(s,'2','Standard'))
 assert.throws(()=>accept(s,'2','Performance'))
 accept(s,'1','Security')
 assert.equal(m.next.end,s.year+3)
 assert.throws(()=>accept(s,'1','Standard'))
 m.next.club='invalid'
 assert.equal(validSave(s,{}),false)
})
test('A low-ranked nominee makes the NZ squad but an injured player cannot be nominated',()=>{
 const s=coach()
 assert.throws(()=>appointNational(s))
 s.champion=s.teamId
 s.careerIdentity.reputation=90
 manageRound(s,19,true)
 appointNational(s)
 const pool=watch(s).filter(x=>x.p.position==='prop'&&!x.injured)
 const id=pool.at(-1).p.id
 assert.ok(pool.length>6)
 s.condition[id].injuryWeeks=2
 assert.throws(()=>prioritise(s,id))
 s.condition[id].injuryWeeks=0
 prioritise(s,id)
 selectInternationals(s)
 assert.ok(s.world.squads.find(x=>x.nation==='New Zealand').ids.includes(id))
 assert.throws(()=>prioritise(s,id))
})
