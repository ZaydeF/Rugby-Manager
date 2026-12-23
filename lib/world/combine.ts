import {book} from './careers141.ts';
import {namingDesk} from './player-names.ts';
import type {Season} from '../sim/types.ts';
import type {WorldPlayer} from './types.ts';
import {catalog,KEY,worldPlayers} from './catalog.ts';
import {roll,clamp,initialSkills} from './development.ts';
import {staffQuality} from '../club/staff.ts';
import {addStory} from './pulse.ts';
import {payroll} from '../management/state.ts';
import {reserved} from '../market/engine.ts';
import {ensureProvincialContracts} from './provincial-contracts.ts';

import {roots,offer,routes,type Route,type Journey} from './generations.ts';
export type ClassBoard={circuit?:string;journeys?:Record<string,Journey>;shortlist?:string[];year:number;visits:string[];picks:string[];clubs:Record<string,string>;focus?:string};
export const roles=['prop','hooker','lock','loose_forward','scrum_half','fly_half','center','outside_back'];
export function board(s:Season){return s.world!.classes?.find(x=>x.year===s.year)}
export function prospects(s:Season){
 const comp=s.world!.primary,team=s.teamId,region=team==='5'?2:team==='6'?3:comp==='SR'&&['3','4','9','10'].includes(team)?1:0;
 const registered=new Set(s.world!.memberships.filter(m=>m.active&&m.teamId===team&&m.type!=='ACADEMY').map(m=>m.playerId));
 const opponents=catalog.teams.filter(t=>t.competition===comp&&t.id!==team&&payroll(s,t.id)+reserved(s,t.id).salary+18000<=s.management!.finances[t.id].payrollCap);
 const positions=new Map(worldPlayers(s).map(q=>[q.id,q.position]));
 const rivals=new Set<string>();
 const nameFor=namingDesk(s.seed,worldPlayers(s));
 return roles.map((position,i)=>{
  const id='trial-'+team+'-'+s.year+'-'+i,r=(k:string)=>roll(s.seed,id+':'+k);
  const nation=region===3?(r('nation')>.5?'Samoa':'Tonga'):['New Zealand','Australia','Fiji'][region];
  const name=nameFor(id,nation);
  const age=18+Math.floor(r('age')*3),upside=r('upside');
  const ca=Math.round(48+(age-18)*3+r('now')*15+(upside>.96?5:0));
  const pa=Math.max(ca+2,Math.round(61+upside*26+(upside>.96?7:0)));
  const templates=catalog.players.filter(p=>p.position===position&&p.ca<76);
  const template=templates[Math.floor(r('style')*templates.length)];
  const keys=KEY[position],profile=keys.slice().sort((x,y)=>r('key'+x)-r('key'+y));
  const rich=Object.fromEntries(Object.entries(template.rich).map(([k,v])=>[k,clamp(v+ca-template.ca+(r('skill'+k)-.5)*10+(k===profile[0]?11:k===profile[1]?5:k===profile.at(-1)?-10:0),20,96)]));
  const dob=(s.year-age)+'-'+String(1+Math.floor(r('month')*12)).padStart(2,'0')+'-'+String(1+Math.floor(r('day')*28)).padStart(2,'0');
  const player:WorldPlayer={...template,id,name,position,age,dob,ageSource:'Fictional scholarship intake',ca,paCentre:pa,paMin:Math.max(ca,pa-10),paMax:Math.min(99,pa+7),rich,reputation:8,eligibilityEvidence:[],sourceOrigin:'generated_scholarship',nation};
  delete player.school;delete player.schoolUnion;
  const skills=initialSkills(player,s.seed),strength=keys.slice().sort((a,b)=>rich[b]-rich[a]);
  const traits=skills.traits,temperament=traits.drive>1?'Driven':traits.professionalism>1?'Meticulous':traits.adaptability>1?'Versatile':traits.consistency<.88?'Mercurial':'Steady';
  const labels:Record<string,string>={scrum:'Scrum anchor',throwing:'Lineout technician',pace:'Open-field sprinter',aerial:'High-ball specialist',tactical_kicking:'Territorial kicker',goal_kicking:'Points kicker',carrying:'Gain-line carrier',passing:'Distributor',finishing:'Finisher',breakdown:'Ball hunter',tackling:'Defensive stopper',evasion:'Footwork specialist',decision_making:'Playmaker',power:'Power runner',support_play:'Support runner',lineout:'Lineout target'};
  const style=labels[strength[0]]??'Strong '+strength[0].replaceAll('_',' ');
  const unit=worldPlayers(s).filter(q=>q.position===position&&registered.has(q.id)&&!s.world!.players[q.id].retired);
  const cover=unit.length,ending=unit.filter(q=>(comp==='NPC'?s.world!.provincialContracts?.[q.id]?.endYear??s.management!.players[q.id].contractEnd:s.management!.players[q.id].contractEnd)<=s.year+1).length;
  const origin=roots(s,player,team),scouted=board(s)?.circuit===origin.source;
  const tested=board(s)?.visits.includes(id)??false;
  const judging=s.coaching?.clubs[team]?.staff.find(c=>c.role==='Head of Youth Development')?.judging??10;
  const noise=(r('estimate')-.5)*(tested?scouted?7:9:scouted?16:26)*(1.2-(judging+staffQuality(s,'Head Scout'))/65);
  const estimate=clamp(Math.round((skills.savePA+noise-(comp==='SR'?52:43))/4.4)/2,.5,5);
  // Each repetition is an observation, not an attribute reveal or a growth bonus.
  const trials=strength.map(k=>({skill:k,success:Array.from({length:10},(_,n)=>r(k+'-rep-'+n)<rich[k]/100).filter(Boolean).length}));
  const need=(club:string)=>s.world!.memberships.filter(m=>m.active&&m.teamId===club&&positions.get(m.playerId)===position&&!s.world!.players[m.playerId]?.retired).length+roll(s.seed,id+club)*2;
  const rival=opponents.filter(t=>!rivals.has(t.id)).map(t=>({id:t.id,value:need(t.id)})).sort((a,b)=>a.value-b.value)[0]?.id??'';
  if(rival)rivals.add(rival);

  const confidence=clamp(Math.round((tested?scouted?70:64:scouted?47:28)+(judging+staffQuality(s,'Head Scout'))*.65),15,95);
  return {player,origin,scouted,rival,confidence,style,cover,ending,estimate,temperament,tested,trials,strong:strength[0],weak:strength.at(-1)!,ready:ca>=(comp==='SR'?67:61),rank:(ca+noise)*.38+(estimate*8)*.62+Math.max(0,[6,3,4,5,3,3,3,5][i]-cover+ending)*1.6};
 });
}
function editable(s:Season){
 if(s.activeMatch)throw Error('Finish the match before making academy decisions.');
 if(board(s)?.picks.length)throw Error('This class has already signed.');
}
function saveBoard(s:Season){
 const w=s.world!,x=board(s)??{year:s.year,visits:[],picks:[],clubs:{}};
 if(!board(s))(w.classes??=[]).push(x);
 return x as ClassBoard;
}
export function scoutCircuit(s:Season,source:string){
 editable(s)
 if(board(s)?.circuit||!prospects(s).some(x=>x.origin.source===source))throw Error('Choose one available scouting circuit each season.')
 saveBoard(s).circuit=source
 const reports=prospects(s).filter(x=>x.scouted)
 addStory(s,{id:'circuit-'+s.teamId+'-'+s.year,category:'Development',important:false,clubs:[s.teamId],players:[],title:source+' · scout debrief',text:reports.map(x=>x.player.name+' ('+x.origin.town+'): '+x.style+', '+x.confidence+'% confidence').join(' · ')+'. Review the updated scholarship board before offering a trial.'})
}
export function visit(s:Season,id:string){
 editable(s);
 if(!prospects(s).some(x=>x.player.id===id)||board(s)?.visits.includes(id)||(board(s)?.visits.length??0)>=3)throw Error('Choose an unassessed prospect. Three sessions per year.');
 saveBoard(s).visits.push(id);
}
export function negotiate(s:Season,ids:string[],promises:Route[]){
 const rows=prospects(s);
 if(ids.length!==2||new Set(ids).size!==2||promises.length!==2||promises.some(x=>!routes.includes(x)))throw Error('Choose two distinct offers.');
 const bids=ids.map((id,i)=>{
  const x=rows.find(r=>r.player.id===id);if(!x)throw Error('Unknown candidate.');
  return {id,...offer(s,x.player,x.cover,x.rival,!i,promises[i],x.tested)};
 });
 const signed=bids.filter(b=>b.accept).map(b=>b.id);
 const reserve=rows.filter(r=>!ids.includes(r.player.id)).sort((a,b)=>b.rank-a.rank).slice(0,2-signed.length);
 return [...signed,...reserve.map(x=>x.player.id)];
}
export function commitClass(s:Season,picks:string[],focus:string,register:(s:Season,p:WorldPlayer)=>void,bids?:{ids:string[];routes:Route[]}){
 editable(s);
 const rows=prospects(s),team=s.teamId,w=s.world!,f=s.management!.finances[team];
 if(picks.length!==2||new Set(picks).size!==2||!picks.includes(focus)||!picks.every(id=>rows.some(x=>x.player.id===id)))throw Error('Choose two prospects and one lead scholarship.');
 if(payroll(s,team)+reserved(s,team).salary+36000>f.payrollCap)throw Error('Leave $36,000 in annual payroll for the two scholarship contracts.');
 const others=catalog.teams.filter(t=>t.competition===w.primary&&t.id!==team);
 const allocated=new Set<string>(),destinations:Record<string,string>={};
 for(const {player:p} of rows){
  if(w.players[p.id])throw Error('Duplicate intake id.');
  if(bids&&!picks.includes(p.id))continue;
  if(picks.includes(p.id)){destinations[p.id]=team;continue}
  const depth=(club:string)=>w.memberships.filter(r=>r.active&&r.teamId===club&&r.competition===w.primary&&r.type==='ACADEMY'&&w.players[r.playerId]&&!w.players[r.playerId].retired&&positions.get(r.playerId)===p.position).length;
  const positions=new Map(worldPlayers(s).map(q=>[q.id,q.position]));
  const score=(club:string)=>depth(club)+roll(s.seed,p.id+club);
  const options=others.filter(t=>!allocated.has(t.id)&&payroll(s,t.id)+reserved(s,t.id).salary+18000<=s.management!.finances[t.id].payrollCap).sort((a,b)=>score(a.id)-score(b.id));
  const destination=options[0]?.id;
  if(destination){destinations[p.id]=destination;allocated.add(destination)}
 }
 const record=saveBoard(s);
 if(bids){
  record.shortlist=[...bids.ids];record.journeys={};

  for(const x of rows){
   const id=x.player.id,i=bids.ids.indexOf(id),route=i<0?'Open competition':bids.routes[i];
   record.journeys[id]={rival:x.rival,route,pledged:picks.includes(id)&&i>=0&&route!=='Open competition',reviews:[]};
   if(!picks.includes(id)&&x.rival){destinations[id]=x.rival}
  }
  for(const x of rows)if(!picks.includes(x.player.id)&&!x.rival)delete destinations[x.player.id];
 }
 const files=book(s).files;
 for(const x of rows)if(!picks.includes(x.player.id)&&(x.scouted||x.tested||bids?.ids.includes(x.player.id))){
 files.unshift({year:s.year,club:s.teamId,id:x.player.id,pick:picks[0]??'',stars:x.estimate,confidence:x.confidence,style:x.style,signed:destinations[x.player.id]??'',shortlisted:!!bids?.ids.includes(x.player.id)})
 }
 files.splice(120);
 record.picks=[...picks];record.focus=focus;record.clubs=destinations;
 for(const {player:p} of rows){
  const club=destinations[p.id];w.generated.push(p);
  if(club)w.memberships.push({playerId:p.id,teamId:club,competition:w.primary,season:s.year,type:'ACADEMY',active:true,priority:1});
  register(s,p);const c=s.management!.players[p.id];c.salary=18000;c.contractEnd=s.year+2;
  w.players[p.id].milestones.push(s.year+' scholarship class · '+(club?catalog.teams.find(t=>t.id===club)?.name:'Unattached'));
 }
 ensureProvincialContracts(s);
 addStory(s,{id:'scholarship-'+s.year,category:'Development',important:false,clubs:[team],players:[...picks],title:'Scholarship class of '+s.year,text:rows.filter(x=>picks.includes(x.player.id)).map(x=>x.player.name).join(' and ')+' have joined. Review their minutes alongside the rest of the class in Academy intake.'});
}
