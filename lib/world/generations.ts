import {z} from 'zod';
import type {Season} from '../sim/types.ts';
import type {WorldPlayer} from './types.ts';
import {catalog,ledger,registration,worldAge,worldPlayers} from './catalog.ts';
import {roll,clamp,news} from './development.ts';
import {addStory} from './pulse.ts';

export const routes=['Open competition','Development squad','Senior rotation'] as const;
export type Route=typeof routes[number];
export const journeySchema=z.object({
 route:z.enum(routes),rival:z.string(),pledged:z.boolean(),verdict:z.enum(['Delivered','Missed']).optional(),
 pivot:z.enum(['loose_forward','lock','fly_half','center','outside_back']).optional(),converted:z.enum(['lock','loose_forward','scrum_half','fly_half','center','outside_back']).optional(),before:z.number().nonnegative().optional(),
 reviews:z.array(z.object({year:z.number().int(),reason:z.string(),senior:z.number().nonnegative(),youth:z.number().nonnegative()}))
}).strict();
export type Journey=z.infer<typeof journeySchema>;
const districts:Record<string,string[]>={
 '1':['Dunedin','Invercargill','Ōamaru','Balclutha','Wānaka','Mosgiel'],
 '2':['Christchurch','Nelson','Blenheim','Timaru'],'7':['Auckland','Whangārei','Albany'],
 '8':['Hamilton','Rotorua','Tauranga','New Plymouth'],'11':['Napier','Wellington','Palmerston North','Gisborne'],
 '3':['Sydney','Newcastle','Wollongong'],'4':['Brisbane','Cairns','Toowoomba','Gold Coast'],
 '9':['Perth','Fremantle','Bunbury'],'10':['Canberra','Queanbeyan','Wagga Wagga'],
 '5':['Suva','Lautoka','Nadi','Sigatoka','Labasa'],'npc-1':['Mt Albert','Ponsonby','Ōtāhuhu'],'npc-2':['Rotorua','Tauranga','Whakatāne'],'npc-3':['Christchurch','Rangiora'],'npc-4':['Pukekohe','Papakura'],'npc-5':['Napier','Hastings','Wairoa'],'npc-6':['Feilding','Palmerston North'],'npc-7':['Albany','Takapuna'],'npc-8':['Whangārei','Kerikeri','Kaitaia'],'npc-10':['Gore','Winton','Invercargill'],'npc-11':['Hāwera','New Plymouth'],'npc-12':['Blenheim','Nelson','Motueka'],'npc-13':['Hamilton','Cambridge','Te Awamutu'],'npc-14':['Lower Hutt','Porirua','Wellington'],'npc-9':['Dunedin','Cromwell','Balclutha','Milton','Alexandra']
};
export function roots(s:Season,p:WorldPlayer,club:string){
 const places=club==='6'?(p.nation==='Samoa'?['Apia','Salelologa','South Auckland']:['Nukuʻalofa','Neiafu','South Auckland']):districts[club]??[catalog.teams.find(t=>t.id===club)?.name??'Local district'];
 const r=(k:string)=>roll(s.seed,p.id+':origin:'+k);
 const source=['Club colts','School first XV','Regional sevens','Community rugby'][Math.floor(r('source')*4)];
 const priority=['Opportunity','Stability','Coaching'][Math.floor(r('priority')*3)];
 return {town:places[Math.floor(r('town')*places.length)],source,priority,loyalty:r('loyalty'),ambition:r('ambition')};
}
export function standing(s:Season){
 const records=(s.world!.classes??[]).filter(b=>b.year>=s.year-4).flatMap(b=>b.picks.map(id=>b.journeys?.[id]?.verdict));
 const delivered=records.filter(x=>x==='Delivered').length,missed=records.filter(x=>x==='Missed').length;
 return {delivered,missed,trust:clamp((delivered-missed)*3,-9,9)};
}
export function offer(s:Season,p:WorldPlayer,cover:number,rival:string,lead:boolean,route:Route,tested:boolean){
 const {priority,loyalty,ambition}=roots(s,p,s.teamId);
 const competing=!!rival&&roll(s.seed,p.id+'pursuit')<.58;
 const track=route==='Senior rotation'?22+ambition*8:route==='Development squad'?priority==='Stability'?23:14:0;
 const appeal=52+standing(s).trust+loyalty*15+track+(tested?7:0)+(lead?(priority==='Coaching'?20:12):0)-Math.min(15,cover*2);
 const hurdle=44+roll(s.seed,p.id+'decision')*31;
 const gap=appeal-hurdle;
 return {competing,accept:!competing||gap>=0,interest:!competing?'Unopposed':gap>=9?'Favourable':gap>=-6?'Close call':'Rival leads'};
}
export const targets:Record<Route,number>={'Open competition':0,'Development squad':320,'Senior rotation':160};
export function minutes(s:Season,id:string,year:number){
 const c=s.world!.primary;
 return {senior:ledger(s,c,id,year)?.minutes??0,youth:ledger(s,c==='SR'?'SR-U21':'NPC-U21',id,year)?.minutes??0};
}
export function progress(s:Season,id:string,year:number,route:Route){
 const a=minutes(s,id,year),b=minutes(s,id,year+1);
 return a.senior+b.senior+(route==='Development squad'?a.youth+b.youth:0);
}
export const pivots:Record<string,NonNullable<Journey['pivot']>>={lock:'loose_forward',loose_forward:'lock',scrum_half:'fly_half',fly_half:'center',center:'outside_back',outside_back:'center'};
export function conversion(s:Season,id:string){
 const b=s.world!.classes?.find(x=>x.picks.includes(id)),j=b?.journeys?.[id],p=s.world!.generated.find(x=>x.id===id);
 if(!b||!j||!p||s.activeMatch||s.world!.players[id].retired||registration(s,id,s.world!.primary)?.teamId!==s.teamId||!pivots[p.position]||j.converted||s.year>b.year+2)throw Error('Choose an eligible academy player.');
 if(j.pivot){delete j.pivot;delete j.before;return}
 const {senior,youth}=minutes(s,id,s.year);
 j.pivot=pivots[p.position];j.before=senior+youth;
}
export function reviewGeneration(s:Season){
 const w=s.world!,roster=new Map(worldPlayers(s).map(p=>[p.id,p]));
 for(const b of w.classes??[])for(const [id,j] of Object.entries(b.journeys??{})){
  const p=roster.get(id),v=w.players[id],c=s.management!.players[id];
  if(!p||v.retired||j.reviews.some(x=>x.year===s.year)||s.year>b.year+6)continue;
  const own=b.picks.includes(id),here=registration(s,id,w.primary)?.teamId===s.teamId;
  const {senior,youth}=minutes(s,id,s.year),r=ledger(s,w.primary,id),rating=r?.apps?r.ratings/r.apps:0;
  const age=worldAge(s,p)??26,load=senior+.55*youth,injury=r?.injuryWeeks??0;
  const {ambition,loyalty}=roots(s,p,s.teamId);
  let shift=0;
  const notes:string[]=[];
  if(j.pledged&&!j.verdict&&s.year===b.year+1){
   const met=progress(s,id,b.year,j.route)>=targets[j.route]&&here;
   j.verdict=met?'Delivered':'Missed';
   notes.push(j.verdict+' · '+j.route);
   shift+=met?.6+loyalty*.4:-.6-ambition*.65;
   if(!met&&j.rival)w.interest[id]=[...new Set([j.rival,...w.interest[id]??[]])];
  }
  if(j.pivot){
   if(here&&senior+youth-(j.before??0)>=240){
    const old=p.position;p.position=j.pivot;j.converted=old as Journey['converted'];
    notes.push('Converted from '+old.replaceAll('_',' ')+' to '+p.position.replaceAll('_',' '));
   }else notes.push('Conversion deferred · 240 new minutes required');
   delete j.pivot;delete j.before;
  }
  if(age<=25){
   if(injury>=10){shift-=.45;notes.push('Injury interrupted development')}
   else if(senior>=320&&rating>=6.8){shift+=.8+v.traits.drive*.45;notes.push('Senior breakthrough')}
   else if(load>=240){shift+=.4*v.traits.professionalism;notes.push('Consistent game time')}
   else if(load<80&&s.year>b.year){shift-=.4+ambition*.5;notes.push('Pathway stalled')}
  }
  const next=clamp(v.savePA+shift,Math.max(c.ability,p.paMin-2),Math.min(99,p.paMax+2));
  v.savePA=Math.max(c.ability,next);
  if(!notes.length)notes.push('Holding steady');
  const reason=notes.join(' · ');
  j.reviews.push({year:s.year,senior,youth,reason});
  if(notes[0]==='Holding steady')continue;
  v.milestones.push(s.year+': '+reason);
  const text=reason+'. '+Math.round(senior)+' senior minutes, '+Math.round(youth)+' U21 minutes.';
  if(own||senior>=320){
   const key='class-review-'+s.year+'-'+id,title=p.name+' · '+(own?'pathway review':'one you passed on');
   addStory(s,{id:key,title,text,category:'Development',important:false,clubs:[b.clubs[id]??s.teamId],players:[id]});
   if(own)news(s,key,title,text);
  }
 }
}
