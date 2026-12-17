// Paired fixture sensitivity, not real-world calibration. No calendar advancement.
import {newWorld,prepare} from '../lib/world/engine.ts';
import {identity,IDENTITIES} from '../lib/sim/tactics25.ts';
import {plan} from '../lib/sim/rugby.ts';
import {instantResult} from '../lib/sim/engine.ts';
const repetitions=Number(process.argv[2]??12);
const results={},opponents={};
for(const club of ['1','5','4']){
 const s=newWorld(club,173);
 for(const f of s.fixtures.filter(f=>[f.home,f.away].includes(club)).slice(0,4)){
  const side=+(f.away===club);
  for(const [,attack] of IDENTITIES){
   s.rugbyPlan=identity(plan(),attack);
   const base=prepare(s,f,'SR'),opp=base.teams[1-side].rugby;
   opponents[base.teams[1-side].name]=[opp.attack,opp.defence];
   const row=results[attack]??={n:0,wins:0,margin:0,errors:0,tries:0,breaks:0,kicks:0,regains:0};
   for(let i=0;i<repetitions;i++){
    const m=structuredClone(base);m.seed=m.rng=3571*(1+i+f.round*50);instantResult(m);
    const t=m.teams[side],st=t.stats,margin=st.score-m.teams[1-side].stats.score;
    row.n++;row.wins+=+(margin>0);row.margin+=margin;row.errors+=st.errors;
    row.tries+=st.tries;row.breaks+=st.linebreaks;
    row.kicks+=t.tacticalLog.contestable_attempts??0;row.regains+=t.tacticalLog.kick_regains??0;
   }
  }
 }
}
for(const row of Object.values(results))for(const k in row)if(k!=='n')row[k]=+(row[k]/row.n).toFixed(4);
console.log(JSON.stringify({results,opponents},null,2));
