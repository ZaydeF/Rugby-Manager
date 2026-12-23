import {newWorld,prepare} from '../lib/world/engine.ts'
import {instantResult} from '../lib/sim/engine.ts'
import {catalog} from '../lib/world/catalog.ts'
import {templates,modelPlan} from '../lib/sim/models143.ts'
for(const team of catalog.teams.filter(t=>t.competition==='SR')){
 const s=newWorld(team.id,173),plan=s.rugbyPlan
 for(const model of [null,...templates]){
  s.rugbyPlan=model?modelPlan(plan,model):plan
  let pf=0,pa=0,n=0,wins=0
  for(const f of s.fixtures.filter(f=>[f.home,f.away].includes(team.id))){
   const m=prepare(s,f,'SR',true)
   for(let i=1;i<=Number(process.argv[2]??1);i++){
    const a=structuredClone(m)
    a.rng=(a.rng+2654435761*i)>>>0
    instantResult(a)
    const [us,them]=a.teams[0].id===team.id?a.teams:[...a.teams].reverse()
    pf+=us.stats.score;pa+=them.stats.score;wins+=Number(us.stats.score>them.stats.score);n++
   }
  }
  console.log(JSON.stringify({team:team.name,model:model?.label??'Base',n,pf,pa,wins}))
 }
}
