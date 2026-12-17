import {newWorld,prepare,advanceWorld,quickSim} from '../lib/world/engine.ts';
import {instantResult} from '../lib/sim/engine.ts';
import {sample,signals,totals} from '../lib/sim/analysis8.ts';
import {emptyBook} from '../lib/sim/fieldbook.ts';
import {plan} from '../lib/sim/rugby.ts';
import {nextClubFixture} from '../lib/management/advice.ts';
const s=newWorld('1',173),book=emptyBook();
book.rules[3]='Clear';book.rules[7]='Carry tight';book.formation='1-3-3-1';
s.rugbyPlan={...plan(s.rugbyPlan),book};
for(let i=0;i<30&&s.round<7;i++){
 if(s.world.phase===s.world.primary&&nextClubFixture(s)?.round===s.round)quickSim(s);
 advanceWorld(s);
}
const f=nextClubFixture(s),other=f.home===s.teamId?f.away:f.home;
const idea=signals(sample(s.fixtures,other,5).against)[0];
console.log('Opponent',other,idea.call,idea.t.gains,idea.t.carries);
for(const call of ['Base plan',idea.call]){
 book.rules[5]=book.rules[6]=call;
 s.rugbyPlan={...plan(s.rugbyPlan),book};
 const base=prepare(s,f,'SR'),i=base.teams.findIndex(t=>t.id===s.teamId);
 const row={wins:0,margin:0,breaks:0,errors:0,called:0};
 for(let j=0;j<100;j++){
  const m=structuredClone(base);m.rng=m.seed=54967*(j+1);instantResult(m);
  const a=sample([{...f,result:m}],s.teamId,1).attack.filter(({r})=>r[2]>=40&&r[2]<78);
  const t=totals(a),margin=m.teams[i].stats.score-m.teams[1-i].stats.score;
  row.wins+=+(margin>0);row.margin+=margin;row.breaks+=t.breaks;row.errors+=t.errors;row.called+=a.filter(({r})=>r[7]!==0).length;
 }
 console.log(call,row);
}
