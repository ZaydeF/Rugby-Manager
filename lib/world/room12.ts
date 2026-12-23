import {z} from 'zod';
import type {Season,GameMatch,Fixture} from '../sim/types.ts';
import {catalog,ledger,worldPlayers,availability,worldAge} from './catalog.ts';
import {ownIds,addStory,dateOf} from './pulse.ts';
import {clamp,roll} from './development.ts';
import {incumbent,nameOf} from './living.ts';

export const replies=['Explain selection','Promise 40 minutes','Challenge for a place'] as const;
type Answer=typeof replies[number];
const count=z.number().int().nonnegative(),mark=z.number().min(0).max(100);
const person=z.object({
 mentor:z.string().optional(),sessions:count.max(6).optional(),meeting:count.optional(),
 trust:mark,respect:mark,window:z.array(z.number().min(0).max(120)).max(4),
 praised:count.optional(),asked:count,ask:z.string().optional(),wait:count,
 plan:z.object({target:z.enum(['Minutes','Form']),games:count.max(3),chance:z.boolean().optional(),minutes:z.number().nonnegative()}).optional(),
 rival:z.string().optional(),last:z.string(),recovered:z.boolean()
});
export const roomSchema=z.object({
 club:z.string(),year:count,lastAsk:count,games:z.array(z.string()).max(30),people:z.record(person),
 log:z.array(z.object({year:count,club:z.string(),id:z.string(),kind:z.string(),text:z.string(),date:z.string()})).max(100)
});
export type Room=z.infer<typeof roomSchema>;
type Person=z.infer<typeof person>;
const fresh=():Person=>({trust:60,respect:60,window:[],asked:0,wait:0,last:'',recovered:false});
export function traits(s:Season,id:string){
 const grade=(key:string)=>Math.round(30+roll(s.seed,key+':'+id)*60);
 return {Ambition:grade('ambition'),Loyalty:grade('loyalty'),Professionalism:Math.round(s.world!.players[id].traits.professionalism*70),
 Adaptability:grade('adapt'),Resilience:grade('resilience')};
}
export function standing(s:Season,id:string){
 const p=s.world!.pulse;
 return p?.captain===id?'Captain':p?.vice===id?'Vice-captain':s.world!.players[id].rich.leadership>=78?'Senior voice':'Squad';
}
export function links(s:Season,id:string){
 const p=s.world!.pulse,ids=new Set(ownIds(s)),counts=new Map<string,number>();
 for(const m of (p?.matches??[]).filter(x=>x.competition===s.world!.primary&&[x.home,x.away].includes(s.teamId)).slice(-8)){
  const team=m.players.filter(x=>x.team===s.teamId&&x.stats.minutes>=20);
  if(team.some(x=>x.id===id))for(const x of team)if(x.id!==id&&ids.has(x.id))counts.set(x.id,(counts.get(x.id)??0)+1);
 }
 return [...counts].filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,2);
}
export function roomOf(s:Season){
 const w=s.world!;
 if(!w.room||w.room.club!==s.teamId)w.room={club:s.teamId,year:s.year,lastAsk:0,games:[],people:{},log:w.room?.log??[]};
 return w.room;
}
function change(s:Season,id:string,r:Person,trust:number,respect:number,mood:number){
 r.trust=clamp(r.trust+trust,20,90);r.respect=clamp(r.respect+respect,20,90);
 const c=s.condition[id];c.morale=clamp(c.morale+mood,0,100);
}
function note(s:Season,id:string,kind:string,text:string,date=dateOf(s),publish=true){
 const room=roomOf(s),r=room.people[id],name=worldPlayers(s).find(p=>p.id===id)!.name;
 r.last=text;room.log.unshift({club:s.teamId,id,year:s.year,kind,text,date});room.log.length=Math.min(100,room.log.length);
 if(publish)addStory(s,{id:['room',s.teamId,s.year,id,kind,room.games.length].join('-'),title:name+' · '+kind,text,date,clubs:[s.teamId],category:'Club',important:false,players:[id]});
}
export function canPraise(s:Season,id:string){
 const w=s.world!,r=w.room?.people[id],last=ledger(s,w.primary,id)?.recent.at(-1);
 return !!r&&!r.ask&&!r.plan&&r.praised!==s.year&&w.phase===w.primary&&!s.activeMatch&&
  (r.window.at(-1)??0)>=30&&last!=null&&last>=7.5&&ownIds(s).includes(id);
}
export function praise(s:Season,id:string){
 if(!canPraise(s,id))throw Error('Praise needs a recent 7.5 appearance of at least 30 minutes. Once per season.');
 const r=s.world!.room!.people[id];r.praised=s.year;
 change(s,id,r,1,1,1);
 note(s,id,'Praise',traits(s,id).Ambition>65?'“I appreciate it. Now I want to make that shirt mine.”':'“Thanks, coach. I’ll keep working.”',undefined,false);
}
export function reply(s:Season,id:string,choice:Answer){
 const w=s.world!,r=w.room?.people[id];
 if(!r?.ask||!ownIds(s).includes(id)||w.room?.club!==s.teamId||w.room.year!==s.year||!replies.includes(choice)||s.activeMatch||s.champion)throw Error('That conversation is no longer available.');
 const t=traits(s,id);delete r.ask;r.wait=0;
 if(choice==='Explain selection'){
  const accepts=t.Adaptability+t.Loyalty>=t.Ambition+45;
  change(s,id,r,accepts?1:-2,1,accepts?0:-1);
  note(s,id,'Selection explained',accepts?'“I can work with rotation. Thanks for being straight with me.”':'“I hear you, but I still think I deserve more time.”',undefined,false);
 }else{
  r.plan={target:choice==='Promise 40 minutes'?'Minutes':'Form',games:0,minutes:0};
  note(s,id,choice,r.plan.target==='Minutes'?'“Forty minutes in my next three available matches. I’ll hold you to that.”':
   '“Give me at least twenty minutes to earn a 7.0. Judge me on that.”',undefined,false);
 }
}
function settle(s:Season,id:string,r:Person,outcome:'Kept'|'Broken'|'Proved'|'Short'|'Paused',date:string){
 delete r.plan;
 const t=traits(s,id),leader=standing(s,id)!=='Squad';
 let text='';
 if(outcome==='Paused'){note(s,id,'Window incomplete','Season ended before three available games. No penalty.',date,false);return}
 if(outcome==='Short'){
  change(s,id,r,0,t.Professionalism>=65?1:0,t.Resilience>=55?0:-1);
  note(s,id,'Challenge missed','Given a chance but fell short of a 7.0. No broken promise.',date);return;
 }
 const success=outcome!=='Broken';
 if(success){
  change(s,id,r,outcome==='Proved'?2:4,2,2);
  text=outcome==='Proved'?'Earned a 7.0 or better in a qualifying appearance.':'Received the promised minutes.';
 }else{
  change(s,id,r,t.Ambition>=70?-8:-6,-4,t.Resilience>=65?-2:-3);
  text='The agreed opportunity never came.';
  const p=worldPlayers(s).find(x=>x.id===id)!;
  const age=worldAge(s,p),contract=s.management!.players[id];
  const rival=catalog.teams.filter(c=>c.id!==s.teamId&&c.competition===s.world!.primary).map(c=>incumbent(s,c.id))
   .filter(c=>!c.vacant&&(c.style==='Build locally'?age!=null&&age<=23:c.style==='Win now'?contract.ability>=78:contract.contractEnd<=s.year))
   .sort((a,b)=>roll(s.seed,id+a.club)-roll(s.seed,id+b.club))[0];
  if(rival&&contract.clubId===s.teamId&&t.Loyalty<75){
   r.rival=rival.club;text+=' '+rival.coach+' at '+nameOf(rival.club)+' is monitoring the situation ('+rival.style+'). No bid yet.';
  }
 }
 if(leader){
  const peers=links(s,id);
  for(const [peer] of peers){const q=s.condition[peer];q.morale=clamp(q.morale+(success?1:-1),0,100)}
  if(peers.length)text+=' '+peers.length+' close teammate'+(peers.length===1?'':'s')+' '+(success?'encouraged.':'disappointed.');
 }
 note(s,id,success?outcome==='Kept'?'Promise kept':'Challenge met':'Broken commitment',text,date);
}

// Called before the match's fatigue and injury changes are written to the save.
export function checkRoom(s:Season,f:Fixture,m:GameMatch){
 const w=s.world!,side=m.teams.find(x=>x.id===s.teamId);
 if(!side||![f.home,f.away].includes(s.teamId))return;
 const room=roomOf(s),date=f.date.slice(0,10);
 if(room.games.includes(f.id))return;
 room.games.push(f.id);
 const ids=ownIds(s),pending:{id:string;gap:number;mins:number;leader:boolean}[]=[];
 for(const id of Object.keys(room.people))if(!ids.includes(id))delete room.people[id];
 for(const id of ids){
  const r=room.people[id]??=fresh(),p=side.players[id],minutes=p?.stats.minutes??0;
  const plan=w.pulse?.returns[id];
  if(availability(s,id,f.round)!=='AVAILABLE'||p?.injured&&minutes<20||
   plan&&plan.until>=date&&(plan.mode==='Extra recovery'||plan.minutes<20))continue;
  r.window.push(Math.round(minutes));if(r.window.length>4)r.window.shift();
  if(r.mentor&&ids.includes(r.mentor)&&availability(s,r.mentor,f.round)==='AVAILABLE'&&(r.sessions??0)<6){
    const shared=minutes>=15&&(side.players[r.mentor]?.stats.minutes??0)>=15
    r.sessions=Math.min(6,(r.sessions??0)+(shared?2:1))
    if(r.sessions===6)note(s,id,'Mentoring completed','Six credits earned. The next development review will weigh the work with '+worldPlayers(s).find(x=>x.id===r.mentor)?.name+'.',date)
  }
  if(r.plan){
   const q=r.plan;q.games++;q.minutes+=minutes;if(minutes>=20)q.chance=true;
   if(q.target==='Minutes'&&q.minutes>=40)settle(s,id,r,'Kept',date);
   else if(q.target==='Form'&&minutes>=20&&p.stats.rating>=7)settle(s,id,r,'Proved',date);
   else if(q.games===3)settle(s,id,r,q.target==='Form'&&r.plan.chance?'Short':'Broken',date);
   continue;
  }
  if(r.ask){
   if(minutes>=40){delete r.ask;note(s,id,'Back in the side','A meaningful appearance settled the concern.',date,false)}
   else if(++r.wait>=3){
    delete r.ask;change(s,id,r,-3,-1,-1);
    note(s,id,'Conversation lapsed','Three available games passed without an answer or a 40-minute appearance.',date,false);
   }
   continue;
  }
  if(r.trust<60&&!r.recovered&&minutes>=40&&p.stats.rating>=7){
   r.recovered=true;change(s,id,r,2,1,1);delete r.rival;
   note(s,id,'Back in favour','A strong return eased the tension. Rival monitoring ended.',date);continue;
  }
  if(r.window.length<4||r.asked===s.year)continue;
  const role=s.management!.players[id].role,leader=['Captain','Vice-captain'].includes(standing(s,id));
  const floor=leader?95:({Star:100,Important:75,Regular:35,Rotation:0,Development:0})[role];
  if(!floor)continue;
  const t=traits(s,id),mins=r.window.reduce((n,x)=>n+x,0);
  const gap=floor+Math.round((t.Ambition-t.Adaptability)/4)-mins;
  if(gap>0)pending.push({id,gap,mins,leader});
 }
 const count=Object.values(room.people).filter(r=>r.asked===s.year).length;
 const open=Object.values(room.people).filter(r=>r.ask||r.plan).length;
 const left=s.fixtures.filter(x=>x.round>f.round&&(x.home===s.teamId||x.away===s.teamId)).length;
 if(pending.length&&left>=3&&count<3&&open<2&&room.games.length-room.lastAsk>=2){
  const {id,mins,leader}=pending.sort((a,b)=>b.gap-a.gap||a.id.localeCompare(b.id))[0],r=room.people[id];
  room.lastAsk=room.games.length;r.asked=s.year;r.ask=mins+' minutes across my last four available matches. '+(leader?'Am I still part of your leadership plans?':traits(s,id).Ambition>=65?'I want a proper chance to compete for a place.':'Can we talk about where I fit?');
  note(s,id,'Private meeting requested',r.ask,date);
 }
}
export function closeRoom(s:Season){
 const room=s.world!.room;if(!room)return;
 for(const [id,r] of Object.entries(room.people)){
  if(r.plan)settle(s,id,r,'Paused',dateOf(s));
  if(r.ask){delete r.ask;note(s,id,'Season closed','Not enough available matches to review. No penalty.',dateOf(s),false)}
 }
}
export function resetRoom(s:Season){
 if(!s.world!.room)return;
 const room=roomOf(s);room.year=s.year+1;room.lastAsk=0;room.games=[];
 for(const [id,r] of Object.entries(room.people)){
  if(!ownIds(s).includes(id)){delete room.people[id];continue}
  r.trust=Math.round(60+(r.trust-60)*.65);r.respect=Math.round(60+(r.respect-60)*.65);
  delete r.mentor;delete r.sessions;delete r.meeting;
  r.window=[];r.wait=0;r.recovered=false;delete r.rival;delete r.ask;delete r.plan;
 }
}
export function renewal12(s:Season,id:string,club:string){
 const room=s.world?.room,r=room?.people[id];
 if(!r||room?.club!==club||club!==s.teamId||s.management?.players[id]?.clubId!==club)return 1;
 const weight=(60-r.trust)*.003+(60-r.respect)*.001;
 return 1+clamp(weight*(1+(60-traits(s,id).Loyalty)/150),-.025,.04);
}

export function mentors(s:Season,id:string){
 const ids=new Set(ownIds(s)),all=worldPlayers(s),player=all.find(x=>x.id===id),w=s.world!,room=w.room
 if(!player||!ids.has(id)||w.players[id].retired||(worldAge(s,player)??99)>24)return []
 const taken=new Set(Object.values(room?.people??{}).map(p=>p.mentor).filter(Boolean))
 return all.filter(p=>ids.has(p.id)&&p.id!==id&&!taken.has(p.id)&&!w.players[p.id].retired&&(worldAge(s,p)??0)>=27&&
 (p.position===player.position||standing(s,p.id)!=='Squad')).sort((a,b)=>Number(b.position===player.position)-Number(a.position===player.position)||a.name.localeCompare(b.name))
}
export function pair(s:Season,id:string,mentor:string){
 const w=s.world!,room=roomOf(s),choice=mentors(s,id).find(p=>p.id===mentor)
 if(!choice||s.activeMatch||w.phase!==w.primary||s.champion||room.people[id]?.mentor||Object.values(room.people).filter(p=>p.mentor).length>=3)throw Error('Choose an available mentor and one of three open places.')
 const r=room.people[id]??=fresh()
 r.mentor=mentor;r.sessions=0
 note(s,id,'Mentoring',choice.name+' will work with me until the season ends. We progress faster when we both play.')
}
export const meetings=['Discuss ambitions','Set a performance target','Offer 40 minutes'] as const
export function talk(s:Season,id:string,action:typeof meetings[number]){
 const w=s.world!,room=roomOf(s)
 if(!meetings.includes(action)||!ownIds(s).includes(id)||s.activeMatch||w.phase!==w.primary||s.champion||w.players[id].retired)throw Error('Meetings are available during your competition.')
 const r=room.people[id]??=fresh()
 if(r.ask||r.plan||r.meeting===s.year)throw Error('Complete the existing conversation first. One proactive meeting per season.')
 const t=traits(s,id)
 if(action!=='Discuss ambitions'){
  if(Object.values(room.people).filter(x=>x.ask||x.plan).length>=2)throw Error('Resolve an open promise first.')
  r.plan={target:action==='Offer 40 minutes'?'Minutes':'Form',games:0,minutes:0}
  note(s,id,action,r.plan.target==='Minutes'?'I’ll count on 40 minutes over my next three available games.':'Give me 20 minutes in a game and I’ll aim for a 7.0 rating. Three available games to do it.')
 }else{
  const restless=t.Ambition>65&&(r.window.reduce((n,v)=>n+v,0)<100)
  change(s,id,r,restless?0:1,restless?1:0,0)
  note(s,id,action,restless?'I need a bigger role. If there’s no path here, I’ll listen to other clubs.':t.Loyalty>65?'I’d like to build a career here. Keep me in the loop about selection.':'I want honest feedback. Judge me on what I do when I play.')
 }
 r.meeting=s.year
}
