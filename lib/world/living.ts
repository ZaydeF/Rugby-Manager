import {z} from 'zod';
import type {Season} from '../sim/types.ts';
import type {Competition} from './types.ts';
import {catalog,ledger,registration,worldPlayers,worldAge} from './catalog.ts';
import {news,roll,clamp} from './development.ts';
import {payroll} from '../management/state.ts';
import {POSITION_TARGET} from '../management/config.ts';
import {active} from '../market/state.ts';
import {ensureProvincialContracts,provincialDemand} from './provincial-contracts.ts';
import {addStory} from './pulse.ts';

const styles=['Build locally','Win now','Value first'] as const;
const post=z.object({club:z.string(),year:z.number().int(),coach:z.string(),style:z.enum(styles),vacant:z.boolean(),record:z.string()});
const intent=z.object({fixture:z.string(),club:z.string(),id:z.string(),other:z.string(),choice:z.enum(['Start','Finish','Hold','Delegate']),minute:z.number().int().min(0).max(80),reason:z.string()})
export const livingSchema=z.object({
 decisions:z.array(intent.extend({date:z.string(),actual:z.string(),effect:z.string(),rating:z.number().nullable(),minutes:z.number(),score:z.string()})).max(100).optional(),
 pending:intent.optional(),follow:z.array(z.string()).max(25).optional(),quiet:z.boolean().optional(),dismissed:z.string().optional(),
 tenures:z.record(z.array(z.string()).length(2)).optional(),
 protect:z.boolean(),posts:z.array(post),moves:z.array(z.object({year:z.number().int(),club:z.string(),id:z.string(),kind:z.enum(['Extension','Provincial placement','Released']),salary:z.number().nonnegative()}))});
export type Living=z.infer<typeof livingSchema>;
export function living(s:Season):Living{return s.world!.living??={protect:false,posts:[],moves:[]}}
export const nameOf=(club:string)=>catalog.teams.find(x=>x.id===club)?.name??club;
export function incumbent(s:Season,club:string){
 const last=s.world?.living?.posts.findLast(p=>p.club===club);
 if(last)return last;
 return coach(s,club,s.world!.originYear);
}
function coach(s:Season,club:string,year:number){
 const r=roll(s.seed,'post:'+club+':'+year),n=Math.floor(r*10000);
 const coach=['Finn','Rangi','Peter','Noah','Tama','Patrick','Michael','Levi','Sione','Luke','Sam','Will'][n%12]+' '+['Harris','Mason','Tuitama','Rogers','Foster','Walker','Davis','Reid','Norton','Tamati','Fraser','Ross','Martin'][Math.floor(n/12)%13];
 return {club,coach,year,style:styles[Math.floor(r*3)],vacant:false,record:'Appointed'};
}
export function closeCompetition(s:Season,comp:Competition){
 const w=s.world!,l=living(s),review=w.reviews.find(r=>r.year===s.year&&r.competition===comp);
 if(!review||w.processed.includes('posts-'+s.year+comp))return;
 w.processed.push('posts-'+s.year+comp);
 for(const [i,r] of review.table.entries()){
  if(r.id===s.teamId||r.id===review.champion||i<review.table.length-2||r.played<6)continue;
  const current=incumbent(s,r.id);
  if(current.vacant)continue;
  const record=r.wins+' wins in '+r.played;
  l.posts.push({...current,record,year:s.year,vacant:true});
  addStory(s,{id:'exit-'+s.year+r.id,title:nameOf(r.id)+' seek a head coach',text:current.coach+' leaves after '+record+'. A new appointment is due at rollover.',category:'Club',clubs:[r.id],players:[],important:false});
 }
 if(comp==='SR')place(s);
}
export function appointments(s:Season){
 const l=living(s);
 for(const t of catalog.teams){
  const old=incumbent(s,t.id);if(!old.vacant)continue;
  const next=coach(s,t.id,s.year);
  if(next.style===old.style)next.style=styles[(styles.indexOf(old.style)+1)%3];
  l.posts.push(next);
  addStory(s,{id:'appointment-'+s.year+t.id,title:nameOf(t.id)+' appoint '+next.coach,text:next.style+' · recruitment priorities have changed.',category:'Club',clubs:[t.id],players:[],important:false});
 }
}
const network:Record<string,string[]>={'1':['npc-9','npc-10'],'2':['npc-3','npc-12'],'7':['npc-1','npc-7','npc-8'],'8':['npc-13','npc-2','npc-4','npc-11'],'11':['npc-14','npc-6','npc-5']};
function place(s:Season){
 const w=s.world!,l=living(s),contracts=ensureProvincialContracts(s),players=worldPlayers(s);
 const positions=new Map(players.map(p=>[p.id,p.position]));
 for(const p of players){
  if(p.sourceOrigin!=='generated_scholarship'||p.nation!=='New Zealand'||w.players[p.id].retired||(worldAge(s,p)??99)>23||registration(s,p.id,'NPC'))continue;
  const sr=registration(s,p.id,'SR')?.teamId;
  if(!sr||!network[sr]||(ledger(s,'SR',p.id)?.minutes??0)>320)continue;
  const salary=provincialDemand(s,p.id);
  const depth=(id:string)=>w.memberships.filter(r=>r.active&&r.teamId===id&&positions.get(r.playerId)===p.position).length;
  const club=network[sr].filter(id=>id!==s.teamId&&payroll(s,id)+salary<=s.management!.finances[id].payrollCap).sort((a,b)=>depth(a)-depth(b))[0];
  if(!club)continue;
  contracts[p.id]={clubId:club,salary,endYear:s.year+1};
  w.memberships.push({playerId:p.id,teamId:club,competition:'NPC',season:s.year,type:'ACADEMY',active:true,priority:1});
  l.moves.push({year:s.year,id:p.id,club,kind:'Provincial placement',salary});
  if(sr===s.teamId)news(s,'placement-'+s.year+p.id,p.name+' joins '+nameOf(club),'NPC registration alongside your Super Rugby agreement. Senior promises still require Super Rugby minutes.');
 }
}
export function retain(s:Season){
 const w=s.world!,m=s.management!,l=living(s);
 if(!l.protect||w.processed.includes('retain-'+s.year))return;
 w.processed.push('retain-'+s.year);
 const club=s.teamId,contracts=ensureProvincialContracts(s),positions=new Map(worldPlayers(s).map(p=>[p.id,p.position]));
 const squad=w.memberships.filter(r=>r.active&&r.teamId===club&&!w.players[r.playerId].retired).map(r=>r.playerId);
 const deal=(id:string)=>m.players[id].clubId===club?m.players[id]:contracts[id];
 const end=(id:string)=>{const d=deal(id);return d?('contractEnd' in d?d.contractEnd:d.endYear):0};
 let room=m.finances[club].payrollCap-payroll(s,club),count=0;
 for(const id of squad.sort((a,b)=>m.players[b].ability-m.players[a].ability)){
  const d=deal(id),pos=positions.get(id)!;
  if(!d||end(id)>s.year||s.managerPlans?.releaseAtExpiry.includes(id)||contracts[id]?.release||m.players[id].listed||s.market?.retirementNotices[id]||s.market?.threads.some(t=>t.playerId===id&&active(t))||w.provincialOffers?.some(o=>o.playerId===id&&['pending','agreed','counter'].includes(o.status)))continue;
  if(squad.filter(q=>positions.get(q)===pos&&end(q)>s.year).length>=POSITION_TARGET[pos])continue;
  const raise=Math.ceil(d.salary*.04/100)*100;
  if(raise>room)continue;
  d.salary+=raise;room-=raise;
  if('contractEnd' in d)d.contractEnd=s.year+1;else d.endYear=s.year+1;
  l.moves.push({year:s.year,id,club,kind:'Extension',salary:d.salary});count++;
 }
 news(s,'retain-'+s.year,'Cover review · '+count+' extensions','One-year extensions where positions lacked cover. Listed players, planned departures and open discussions were excluded.');
}
export function demand(s:Season,id:string){
 const w=s.world;if(!w)return 1;
 const r=ledger(s,'SR',id)??ledger(s,'NPC',id),heat=w.interest[id]?.length??0;
 return clamp(1+heat*.035+(r&&r.minutes>=160&&r.apps?(r.ratings/r.apps-6.5)*.12:0),.85,1.3);
}

export function rivalries(s:Season,comp:Competition){
 const pairs=new Map<string,{a:string;b:string;games:number;close:number;knockouts:number;wins:number;defeats:number;heat:number;last:string}>();
 for(const f of s.world!.pulse?.matches??[]){
  if(f.competition!==comp||f.year<s.year-3)continue;
  const [a,b]=[f.home,f.away].sort(),key=a+':'+b;
  const row=pairs.get(key)??{a,b,games:0,close:0,knockouts:0,wins:0,defeats:0,heat:0,last:''};
  const margin=(f.score[0]-f.score[1])*(f.home===a?1:-1),tight=Math.abs(margin)<=7,final=f.round>(comp==='SR'?16:10);
  row.games++;row.close+=Number(tight);row.knockouts+=Number(final);row.wins+=Number(margin>0);row.defeats+=Number(margin<0);
  row.heat+=Math.round((4+Number(tight)*10+Number(final)*15)*(.8**(s.year-f.year)));
  row.last=f.date+' · '+nameOf(f.home)+' '+f.score.join('–')+' '+nameOf(f.away);
  pairs.set(key,row);
 }
 return [...pairs.values()].filter(x=>x.games>=2).sort((a,b)=>b.heat-a.heat);
}
export function leaders(s:Season,comp:Competition,year?:number){
 const roster=new Map(worldPlayers(s).map(p=>[p.id,p])),map=new Map<string,{id:string;name:string;apps:number;minutes:number;tries:number;tackles:number;metres:number;ratings:number;age:number}>();
 for(const [key,rows] of Object.entries(s.world!.stats)){
  const [y,code,extra]=key.split('-');if(extra||code!==comp||year&&Number(y)!==year)continue;
  for(const [id,r] of Object.entries(rows)){
   const p=roster.get(id);if(!p||!r.apps)continue;
   const a=map.get(id)??{id,name:p.name,apps:0,minutes:0,tries:0,tackles:0,metres:0,ratings:0,age:(worldAge(s,p)??100)-(s.year-Number(y))};
   for(const k of ['apps','minutes','tries','tackles','metres','ratings'] as const)a[k]+=r[k]??0;
   map.set(id,a);
  }
 }
 return [...map.values()].map(x=>({...x,rating:x.ratings/x.apps}));
}
export function roundup(s:Season,comp:Competition,round:number){
 if(round%4!==0||round>(comp==='SR'?16:10))return;
 const key='roundup-'+s.year+comp+round,w=s.world!;
 if(w.processed.includes(key))return;
 w.processed.push(key);
 const star=leaders(s,comp,s.year).filter(p=>p.age<=23&&p.minutes>=160).sort((a,b)=>b.rating-a.rating)[0];
 const derby=rivalries(s,comp)[0];
 if(!star&&!derby)return;
 addStory(s,{id:key,category:'Results',important:false,clubs:[s.teamId],players:star?[star.id]:[],
 title:comp+' · Round '+round+' across the league',text:[star?star.name+' ('+star.age+') leads the under-24s on '+star.rating.toFixed(2)+' across '+star.apps+' games (160+ minutes).':'',derby?nameOf(derby.a)+' and '+nameOf(derby.b)+': '+derby.close+' close finishes in '+derby.games+' meetings.':''].join(' ').trim()});
}

// Review contracts only at natural expiry. Never strip a separate provincial agreement.
export function succession(s:Season){
 const w=s.world!,m=s.management!,l=living(s),all=new Map(worldPlayers(s).map(p=>[p.id,p]));
 const key='succession-'+s.year;
 if(w.processed.includes(key))return;
 w.processed.push(key);
 for(const t of catalog.teams){
  if(t.id===s.teamId)continue;
  const squad=w.memberships.filter(r=>r.active&&r.teamId===t.id&&!w.players[r.playerId].retired);
  const style=incumbent(s,t.id).style;
  const merit=(id:string)=>{
   const c=m.players[id],age=worldAge(s,all.get(id)!)??27;
   const minutes=ledger(s,t.competition,id)?.minutes??0;
   return c.ability+Math.min(8,minutes/90)+(age<23?(style==='Build locally'?10:4):0)-(style==='Value first'?c.salary/80000:0);
  };
  const due=squad.filter(r=>m.players[r.playerId].clubId===t.id&&m.players[r.playerId].contractEnd<=s.year).sort((a,b)=>merit(a.playerId)-merit(b.playerId));
  let size=squad.length;
  for(const r of due){
   const id=r.playerId,pos=all.get(id)!.position;
   if(size<=42)break;
   if(squad.filter(q=>q.active&&all.get(q.playerId)?.position===pos).length<=POSITION_TARGET[pos])continue;
   if((ledger(s,t.competition,id)?.minutes??0)>=480)continue;
   r.active=false;size--;
   const c=m.players[id];c.clubId=null;c.listed=false;
   if(t.competition==='NPC')delete w.provincialContracts?.[id];
   else{
    const p=w.provincialContracts?.[id];
    if(p&&p.endYear>s.year&&!p.release&&registration(s,id,'NPC')){
     c.clubId=p.clubId;c.contractEnd=p.endYear;c.salary=p.salary;
    }
   }
   l.moves.push({year:s.year,kind:'Released',club:t.id,id,salary:0});
  }
 }
}
