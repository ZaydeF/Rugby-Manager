import type {Season} from '../sim/types.ts';
import {selectionErrors} from '../sim/selection.ts';
import {slotSuitability} from '../sim/positions.ts';
import {projected,availability} from '../world/catalog.ts';
import {playerReadiness} from '../world/readiness.ts';
import {nextClubFixture,matchInstructions} from '../management/advice.ts';
import {registered,setProjectRoute} from './identity.ts';
import {addStory} from '../world/pulse.ts';

export function seniorOptions(s:Season,id:string){
 if(s.activeMatch||!nextClubFixture(s)||s.world?.phase!==s.world?.primary||!registered(s,id)||
 !s.clubIdentity?.projects.some(p=>p.id===id&&p.opened===s.year)||availability(s,id)!=='AVAILABLE')return [];
 const squad=projected(s).players.filter(p=>p.squad_id===s.teamId),player=squad.find(p=>p.player_id===id);
 const cap=playerReadiness(s,id).maxMinutes,orders=matchInstructions(s);
 if(!player||cap<20||orders[id]==='rest')return [];
 return s.selection.flatMap((old,slot)=>{
  if(slot<15&&(cap<55||orders[id]==='bench')||slot>=15&&orders[id]==='start')return [];
  if(slotSuitability(player.position,slot,s.benchSplit).factor!==1)return [];
  const prev=s.selection.indexOf(id);
  if(old!==id&&(orders[old]==='start'||orders[old]==='bench'||old===s.kicker||old===s.tacticalKicker))return [];
  if(prev>=0&&prev!==slot)return [];
  const next=s.selection.slice();next[slot]=id;
  if(selectionErrors(next,squad,s.condition,s.benchSplit).length)return [];
  return [{slot,old,name:squad.find(p=>p.player_id===old)?.name??old,cap}];
 }).sort((a,b)=>Number(b.slot>=15)-Number(a.slot>=15));
}
export function bookSenior(s:Season,id:string,slot:number,out:string){
 const option=seniorOptions(s,id).find(o=>o.slot===slot&&o.old===out);
 if(!option)throw Error('The team changed. Review availability, kicking duties and protected selections.');
 const f=nextClubFixture(s)!;
 setProjectRoute(s,id,'Senior opportunity');
 s.selection[slot]=id;
 const p=s.clubIdentity!.projects.find(p=>p.id===id)!;p.booking=f.id;
 const name=projected(s).players.find(p=>p.player_id===id)!.name;
 addStory(s,{id:'opportunity-'+f.id+'-'+id,category:'Selection',title:name+': senior opportunity',text:'Named at #'+(slot+1)+(out!==id?' in place of '+option.name:'')+'. Review after the match against 20 minutes. Later selection changes take precedence.',players:[id],clubs:[s.teamId],important:false});
}
