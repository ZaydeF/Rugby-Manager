// node scripts/living-world.mjs 1 protect 4 173
// No database or save writes. One line per year, measured after the rollover.
import {newWorld,advanceWorld,quickSim,makeOffers} from '../lib/world/engine.ts';
import {prospects,visit} from '../lib/world/combine.ts';
import {validSave} from '../lib/sim/validation.ts';
import {living} from '../lib/world/living.ts';
import {squadIds} from '../lib/management/state.ts';
import {catalog} from '../lib/world/catalog.ts';
const [club='1',policy='manual',count='3',seed='173']=process.argv.slice(2);
if(!['protect','manual'].includes(policy)||!Number.isInteger(+count)||+count<1||!Number.isInteger(+seed))throw Error('Use club, protect|manual, positive number of seasons, integer seed.');
const s=newWorld(club,+seed),w=s.world;
living(s).protect=policy==='protect';
const final=s.year+Number(count);
while(s.year<final){
 const year=s.year;
 const ids=prospects(s).sort((a,b)=>b.rank-a.rank).slice(0,2).map(x=>x.player.id);
 visit(s,ids[0]);
 makeOffers(s,ids,['Development squad','Senior rotation']);
 let steps=0;
 while(s.year===year){
  if(++steps>110)throw Error('No rollover in '+year);
  if(w.phase===w.primary&&s.fixtures.some(f=>f.round===s.round&&[f.home,f.away].includes(club)&&!f.result))quickSim(s);
  advanceWorld(s);
 }
 if(!validSave(s,{}))throw Error('Invalid save after '+year);
 const cohort=w.classes.flatMap(b=>Object.values(b.journeys));
 const moves=living(s).moves;
 console.log(JSON.stringify({year,club,policy,seed:+seed,
  contracts:Object.values(s.management.players).filter(p=>p.clubId===club).length,
  registrations:squadIds(s,club).length,largestSquad:Math.max(...catalog.teams.map(t=>squadIds(s,t.id).length)),
  tracked:cohort.length,senior:cohort.filter(j=>j.reviews.some(r=>r.senior>0)).length,
  kept:cohort.filter(j=>j.verdict==='Delivered').length,due:cohort.filter(j=>j.verdict).length,
  extensions:moves.filter(r=>r.kind==='Extension').length,releases:moves.filter(r=>r.kind==='Released').length,
  placements:moves.filter(r=>r.kind==='Provincial placement').length}));
}
