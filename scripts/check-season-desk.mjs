import assert from 'node:assert/strict';
import {selectionErrors} from '../lib/sim/selection.ts';
import {projected} from '../lib/world/catalog.ts';
import {newWorld,quickSim,pick} from '../lib/world/engine.ts';
import {advanceDay,matchDue} from '../lib/world/calendar.ts';
import {setClubSystem,eligibleProjects,addProject} from '../lib/club/identity.ts';
import {seniorOptions,bookSenior} from '../lib/club/opportunity.ts';
import {validSave} from '../lib/sim/validation.ts';
const team=process.argv[2]??'4',seed=173,s=newWorld(team,seed),rows=[];
for(let day=0;day<390&&s.year===2026;day++){
 if(s.world.announcement!=null)s.world.announcement=null;
 if(s.world.representative?.xvAnnouncement!=null)s.world.representative.xvAnnouncement=null;
 const f=matchDue(s);if(f){
  const faults=selectionErrors(s.selection,projected(s).players.filter(p=>p.squad_id===s.teamId),s.condition,s.benchSplit);
  if(faults.length)pick(s);
  if(!rows.length){
   for(const p of eligibleProjects(s).filter(p=>!s.selection.includes(p.id))){
    const trial=structuredClone(s);addProject(trial,p.id,'Distribution','Senior opportunity');
    if(seniorOptions(trial,p.id).some(o=>o.slot>=15)){addProject(s,p.id,'Distribution','Senior opportunity');break;}
   }
  }
  const id=s.clubIdentity?.projects[0]?.id,slot=id&&seniorOptions(s,id).find(o=>o.slot>=15);
  if(slot)bookSenior(s,id,slot.slot,slot.old);
  const x=s.selection;setClubSystem(s,{shape:'Two distributors',first:x[9],runner:x[12],second:x[11],chase:x[10],cover:x[14],succession:{first:'position',runner:'position',second:'position'},closing:{minute:60,ahead:'Play the corners',level:'Take three',behind:'Chase a try'}});
  quickSim(s);const m=s.activeMatch,t=m.teams.find(t=>t.id===team);
  const changes=m.events.filter(e=>e.text.includes('Closing plan'));assert.equal(changes.length,1);assert(validSave(s,{}));
  rows.push({fixture:f.id,repairs:faults.length,decision:changes[0].text,prospect:id??null,booked:!!slot,minutes:t.players[id]?.stats.minutes??0});
 }
 advanceDay(s);
 if(rows.length&&s.champion&&s.world.phase!==s.world.primary)break;
}
assert(rows.length>=10&&validSave(s,{}));console.log(JSON.stringify({team,seed,rows},null,2));
