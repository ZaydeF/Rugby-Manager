import {z} from 'zod';
import type {Season} from '../sim/types.ts';
import {stable,bound} from '../management/config.ts';
import {catalog,worldPlayers,registration,projected,worldAge} from '../world/catalog.ts';
import {getPathway,initCoaching} from '../management/coaching.ts';
import {plans,type PlayingPlan} from '../management/plans.ts';
import {setFitnessPlan} from '../world/readiness.ts';
import {startScouting} from '../scouting.ts';
import {assistantRenewals,respond,affordable} from '../market/engine.ts';
import {bulletin} from '../market/state.ts';
export const OFFICE_ROLES=['Assistant Manager','Performance Coach','Physiotherapist','Head Scout','Opposition Analyst','Set Piece Coach','Pathway Coordinator'] as const;
export const TASKS=['playingPlans','training','preparation','fitness','scouting','renewals','confirmRenewals'] as const;
export type OfficeRole=typeof OFFICE_ROLES[number];
export const TASK_LABELS:Record<typeof TASKS[number],string>={playingPlans:'Season playing plans and minutes targets',training:'Individual training and development focus',preparation:'Weekly team preparation',fitness:'Fitness plans and workload protection',scouting:'Commission scouting assignments',confirmRenewals:'Approve assistant renewals up to +15% salary (requires proposals)',renewals:'Propose expiring-contract renewals'};
const employeeSchema=z.object({id:z.string().max(120),name:z.string().max(80),role:z.enum(OFFICE_ROLES),quality:z.number().int().min(1).max(20),salary:z.number().int().min(0).max(300000)});
export const officeSchema=z.object({version:z.literal(1),clubs:z.record(z.object({staff:z.array(employeeSchema).min(5).max(7),delegation:z.object({playingPlans:z.boolean(),training:z.boolean(),preparation:z.boolean(),fitness:z.boolean(),scouting:z.boolean(),renewals:z.boolean(),confirmRenewals:z.boolean().optional()}),lastDay:z.string(),lastWeek:z.string(),year:z.number().int(),paid:z.number().nonnegative(),funded:z.boolean(),appointments:z.record(z.number()),issue:z.string()}))});
export type StaffOffice=z.infer<typeof officeSchema>;
export const ROLE_IMPACT:Record<OfficeRole,string>={
 'Set Piece Coach':'Improves the quality of a funded starter or replacement lineout rehearsal.',
 'Pathway Coordinator':'Adds specialist coaching exposure when a funded prospect trains; the player still needs real match minutes.',
 'Assistant Manager':'Maintains delegated season roles and minutes targets; keeps explicit next-match instructions under your control.',
 'Performance Coach':'Adds bounded daily fatigue recovery for your registered players when the department is funded.',
 'Physiotherapist':'Limits fitness loss during injury and supports fitness rebuilding; never bypasses medical availability.',
 'Head Scout':'Improves the accuracy of new scouting observations and can commission assignments when delegated.',
 'Opposition Analyst':'Supports tactical familiarity gains and the weekly preparation recommendation from recorded match evidence.'
};
export function employee(s:Season,club:string,role:OfficeRole,index=-1){const key=`office-${club}-${role}-${index<0?'initial':s.year+'-'+index}`,r=(x:string)=>stable(s.seed,key+x),quality=index<0?10+Math.floor(r('q')*5):10+Math.floor(r('q')*10),factor=club.startsWith('npc-')?.45:1;return {id:key,name:['Alex','Jamie','Morgan','Casey','Jordan','Robin'][Math.floor(r('name')*6)]+' '+['Taylor','Mercer','Bennett','Walker','Reid','Dawson'][Math.floor(r('last')*6)],role,quality,salary:Math.round((35000+quality*3500)*factor/1000)*1000};}
export function ensureOffice(s:Season):StaffOffice{if(s.staffOffice)return s.staffOffice;return s.staffOffice={version:1,clubs:Object.fromEntries(catalog.teams.map(t=>[t.id,{staff:OFFICE_ROLES.slice(0,5).map(r=>employee(s,t.id,r)),delegation:{playingPlans:false,training:false,preparation:false,fitness:false,scouting:false,renewals:false},lastDay:'',lastWeek:'',year:s.year,paid:0,funded:true,appointments:{},issue:''}]))};}
export function validOffice(s:Season){return !s?.staffOffice||officeSchema.safeParse(s.staffOffice).success&&Object.keys(s.staffOffice.clubs).length===catalog.teams.length&&Object.entries(s.staffOffice.clubs).every(([id,c])=>catalog.teams.some(t=>t.id===id)&&c.staff.slice(0,5).every((p,i)=>p.role===OFFICE_ROLES[i])&&new Set(c.staff.map(p=>p.role)).size===c.staff.length);}
export function staffQuality(s:Season,role:OfficeRole,club=s.teamId){const c=s.staffOffice?.clubs[club];return c?.funded?c.staff.find(p=>p.role===role)?.quality??0:0;}
export function setResponsibility(s:Season,task:typeof TASKS[number],delegate:boolean){if(s.activeMatch)throw Error('Finish the match before changing staff responsibilities.');if(!TASKS.includes(task))throw Error('Choose a staff responsibility.');ensureOffice(s).clubs[s.teamId].delegation[task]=delegate;if(task==='training')for(const p of ownPlayers(s))initCoaching(s).plans[p.id]={...getPathway(s,p.id),delegated:delegate};}
function ownPlayers(s:Season){return worldPlayers(s).filter(p=>registration(s,p.id,s.world!.primary)?.teamId===s.teamId&&!s.world!.players[p.id].retired);}
export function recommendPlayingPlans(s:Season){
 const cfg=plans(s),players=ownPlayers(s);
 const games=s.fixtures.filter(f=>[f.home,f.away].includes(s.teamId)&&f.round<=(s.world!.primary==='SR'?16:10)).length||1;
 const slots:Record<string,number>={prop:2,hooker:1,lock:2,loose_forward:3,scrum_half:1,fly_half:1,center:2,outside_back:3};
 const output:Record<string,PlayingPlan>={};
 for(const [position,places] of Object.entries(slots)){
  const score=(p:typeof players[number])=>s.management!.players[p.id].ability+((worldAge(s,p)??99)<23&&cfg.approach==='Development'?5:0);
  const unit=players.filter(p=>p.position===position).sort((a,b)=>score(b)-score(a));
  const weights=unit.map((p,i)=>i<places?1:i<places*2?.44:(worldAge(s,p)??99)<23&&cfg.approach==='Development'?.35:.11);
  const total=weights.reduce<number>((n,v)=>n+v,0);
  unit.forEach((p,i)=>{
   const young=(worldAge(s,p)??99)<23,role=i<places?'Key starter':i<places*2?'Rotation':young?'Developing prospect':'Depth';
   output[p.id]={role,position,minutes:Math.floor(Math.min(games*80,games*80*places*weights[i]/total)),usage:role==='Rotation'?'Regular bench':role==='Developing prospect'?'Start easier fixtures':'Balanced'};
  });
 }
 return output;
}
export function applyPlayingPlans(s:Season){if(s.activeMatch)throw Error('Finish the match before changing playing plans.');Object.assign(plans(s).players,recommendPlayingPlans(s));}
export function hireOffice(s:Season,role:OfficeRole,id:string){if(s.activeMatch)throw Error('Finish the match before changing staff.');const c=ensureOffice(s).clubs[s.teamId],candidate=[0,1,2].map(i=>employee(s,s.teamId,role,i)).find(p=>p.id===id);if(!candidate||c.appointments[role]===s.year)throw Error('Choose an available candidate; one appointment per role per season.');const fee=Math.ceil(candidate.salary/12),f=s.management!.finances[s.teamId],reserved=s.market?.threads.filter(t=>t.buyer===s.teamId&&!['completed','withdrawn','expired','rejected'].includes(t.stage)).reduce((n,t)=>n+t.terms.fee,0)??0;if(f.cash-reserved<fee+candidate.salary/52)throw Error('Keep enough cash for the appointment, live transfer offers and the next wage instalment.');f.cash-=fee;c.paid+=fee;c.staff=c.staff.some(p=>p.role===role)?c.staff.map(p=>p.role===role?candidate:p):[...c.staff,candidate];c.appointments[role]=s.year;}
export function approveRenewals(s:Season){
 const delegation=s.staffOffice?.clubs[s.teamId]?.delegation;
 if(!delegation?.renewals||!delegation.confirmRenewals||!s.market)return;
 const data=projected(s);
 for(const t of s.market.threads){
  if(t.buyer!==s.teamId||t.seller!==s.teamId||!['player_counter','agreed'].includes(t.stage))continue;
  const c=s.management!.players[t.playerId];
  if(!c||c.clubId!==s.teamId||t.terms.fee||t.terms.salary>c.salary*1.15||s.managerPlans?.releaseAtExpiry.includes(t.playerId))continue;
  const origin=t.messages.findIndex(m=>m.sender==='Assistant manager');
  if(origin<0||t.messages.slice(origin+1).some(m=>m.sender==='You'))continue;
  if(!affordable(s,t)||s.market.day>t.expires)continue;
  respond(s,data,t.id,'accept');
  const receipt=t.messages.at(-1);if(receipt)receipt.sender='Assistant manager';
 }
}
export function staffDay(s:Season){const office=ensureOffice(s),date=s.world!.date;if(!date)return;const week=String(Math.floor((Date.parse(date)/86400000+3)/7)),updated=new Set<string>();
 for(const [club,c] of Object.entries(office.clubs)){if(c.lastDay===date)continue;c.lastDay=date;updated.add(club);if(c.year!==s.year){c.year=s.year;c.paid=0;}if(c.lastWeek!==week){const due=Math.ceil(c.staff.reduce((n,p)=>n+p.salary,0)/52),f=s.management!.finances[club],reserved=s.market?.threads.filter(t=>t.buyer===club&&!['completed','withdrawn','expired','rejected'].includes(t.stage)).reduce((n,t)=>n+t.terms.fee,0)??0;c.funded=f.cash-reserved>=due;if(c.funded){f.cash-=due;c.paid+=due;}c.lastWeek=week;}
 }
 const all=worldPlayers(s);for(const p of all){if(s.world!.players[p.id].retired)continue;const club=registration(s,p.id,s.world!.phase==='NPC'?'NPC':'SR')?.teamId??registration(s,p.id,s.world!.phase==='NPC'?'SR':'NPC')?.teamId;if(!club||!updated.has(club))continue;const c=office.clubs[club];if(!c.funded)continue;const q=s.condition[p.id];q.fatigue=bound(q.fatigue-staffQuality(s,'Performance Coach',club)*.015,0,100);q.fitness=bound(q.fitness+staffQuality(s,'Physiotherapist',club)*(q.injuryWeeks?.004:.008),0,100);}
 const c=office.clubs[s.teamId];if(!c.funded||!updated.has(s.teamId))return;
 try{if(c.delegation.playingPlans)applyPlayingPlans(s);if(c.delegation.fitness)for(const p of ownPlayers(s)){const q=s.condition[p.id],r=s.world!.readiness?.[p.id];if(!q.injuryWeeks&&q.fatigue>45)setFitnessPlan(s,p.id,'Recovery');else if(r?.plan==='Recovery'&&q.fatigue<15)setFitnessPlan(s,p.id,'Balanced');}
 if(c.delegation.preparation&&s.weekly){const last=s.world!.pulse?.matches.filter(m=>[m.home,m.away].includes(s.teamId)).at(-1),players=last?.players.filter(p=>p.team===s.teamId)??[],sum=(key:'errors'|'penalties')=>players.reduce((n,p)=>n+p.stats[key],0),own=ownPlayers(s);s.weekly.clubs[s.teamId].emphasis=own.some(p=>s.condition[p.id].fatigue>45)?'Recovery':sum('penalties')>=10?'Defence':sum('errors')>=8?'Skills':'Balanced';}
 if(c.delegation.scouting){const data=projected(s),own=new Set(s.world!.memberships.filter(m=>m.active&&m.teamId===s.teamId).map(m=>m.playerId));
 const performances=s.world!.stats[s.year+'-'+s.world!.primary]??{},rank=(id:string)=>{const row=performances[id];return (row?Math.min(5,row.apps)*.4+row.ratings/Math.max(1,row.apps):0)+(s.world?.pathway?.watchlist.includes(id)?12:0)+stable(s.seed,'scout-discovery-'+id);};const candidates=data.players.filter(p=>!own.has(p.player_id)&&p.squad_id!==s.teamId&&!s.scouting?.reports[p.player_id]&&!s.world!.players[p.player_id].retired).sort((a,b)=>rank(b.player_id)-rank(a.player_id));for(const p of candidates.slice(0,Math.max(0,3-Object.values(s.scouting?.reports??{}).filter(r=>r.completed===null).length)))startScouting(s,p.player_id,p.name);}
 if(c.delegation.renewals&&!s.activeMatch&&!s.representative?.years.some(y=>y.active)){
 if(c.delegation.confirmRenewals)approveRenewals(s);
 const ids=ownPlayers(s).filter(p=>s.management!.players[p.id].clubId===s.teamId&&s.management!.players[p.id].contractEnd<=s.year+1&&!s.market?.threads.some(t=>t.playerId===p.id&&(c.delegation.confirmRenewals&&t.buyer===s.teamId&&t.year===s.year||!['completed','withdrawn','rejected','expired'].includes(t.stage)))).map(p=>p.id);if(ids.length)assistantRenewals(s,projected(s),ids);}
 c.issue='';}catch(e){const message=(e as Error).message;if(c.issue!==message)bulletin(s,'staff-'+date,'Your assistant needs a decision',message,'development');c.issue=message;}
}
