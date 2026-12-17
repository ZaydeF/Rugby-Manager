// For a paired run, use the same team and seed for each policy.
// Copy this script to the 11.0 scripts folder and run "ignore" for a baseline.
import {newWorld,advanceWorld,quickSim} from '../lib/world/engine.ts'
import {ownIds} from '../lib/world/pulse.ts'
import {validSave} from '../lib/sim/validation.ts'
const [policy='ignore',team='1',seed='173']=process.argv.slice(2)
if(!['ignore','answer','promise'].includes(policy))throw Error('Expected ignore, answer or promise')
const s=newWorld(team,Number(seed))
const people=policy==='ignore'?null:await import('../lib/world/room12.ts')
for(let year=2026;year<=2027;year++){
 let steps=0
 while(s.world.phase!=='offseason'){
  if(++steps>110)throw Error('Competition did not finish')
  if(s.world.phase===s.world.primary&&s.fixtures.some(f=>f.round===s.round&&[f.home,f.away].includes(s.teamId)&&!f.result))quickSim(s)
  advanceWorld(s)
  if(people)for(const [id,r] of Object.entries(s.world.room?.people??{})){
   if(r.ask)people.reply(s,id,policy==='promise'?'Promise 40 minutes':'Explain selection')
  }
 }
 const ids=ownIds(s),row=s.standings.find(x=>x.id===team)
 if(!validSave(s,{}))throw Error('Invalid save')
 const events=(s.world.room?.log??[]).filter(x=>x.year===year).map(x=>x.kind)
 console.log({policy,team,seed,year,wins:row.wins,scored:row.for,allowed:row.against,meanMorale:ids.reduce((sum,id)=>sum+s.condition[id].morale,0)/ids.length,events})
 if(year===2026)while(s.year===year){
  if(++steps>180)throw Error('Season did not roll over')
  advanceWorld(s)
 }
}
