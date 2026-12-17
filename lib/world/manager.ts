import {z} from 'zod';
import type {Season} from '../sim/types.ts';
import {catalog,ledger,worldPlayers} from './catalog.ts';
import {boardReport,ensurePulse,ownIds,addStory,objective} from './pulse.ts';
import {incumbent,living,nameOf} from './living.ts';
import {clamp,news} from './development.ts';
import {ensureIdentity} from '../career-setup/state.ts';


export const specialities=['Player development','Man management','Recruitment'] as const;
export const statements=['Back the captain','Promise a top finish','Make room for youth'] as const;
export const terms=['Security','Standard','Performance'] as const;
const grade=z.number().min(0).max(100),year=z.number().int();
const deal=z.object({club:z.string(),salary:z.number().positive(),end:year,terms:z.enum(terms)});
export const managerSchema=z.object({
 deal,authority:grade,skill:z.enum(specialities),appointed:year,
 history:z.array(z.object({year,club:z.string(),rank:year,target:year,wins:year,played:year,title:z.boolean(),rep:grade,change:z.number(),note:z.string(),confidence:grade,salary:z.number(),minutes:z.number()})),
 press:z.array(z.object({year,club:z.string(),round:year,message:z.enum(statements),captain:z.string(),baseline:z.number(),outcome:z.string().optional()})),
 applications:z.array(z.object({year,club:z.string(),terms:z.enum(terms),result:z.string()})),
 next:deal.optional(),warning:z.string().optional(),dismissed:z.boolean(),
 national:z.object({end:year,priorities:z.array(z.string()).max(3)}).optional(),
 delegatePress:z.boolean(),delegateCaptain:z.boolean(),reviews:z.array(z.string())
});
export type Manager=z.infer<typeof managerSchema>;
export type Term=typeof terms[number];
const score=(x:number)=>clamp(Math.round(x),0,100);
function memo(s:Season,key:string,title:string,text:string){
 const id='coach-'+s.year+'-'+key;
 news(s,id,title,text);addStory(s,{id,category:'Club',title,text,clubs:[s.teamId],players:[],important:true});
}
export function contract(s:Season,club:string,term:Term,start=s.year+1){
 const sr=catalog.teams.find(x=>x.id===club)?.competition==='SR';
 const salary=Math.round((sr?165:80)*(1+(s.careerIdentity?.reputation??40)/100)*(term==='Security'?.85:term==='Performance'?1.25:1))*1000;
 return {club,salary,end:start+(term==='Security'?2:term==='Standard'?1:0),terms:term};
}
export function enrol(s:Season,skill:Manager['skill'],term:Term){
 const w=s.world!;
 if(w.manager||s.activeMatch||w.phase==='offseason'||s.champion||!specialities.includes(skill)||!terms.includes(term))throw Error('Sign before your competition ends.');
 const identity=ensureIdentity(s);identity.reputation=score(identity.reputation);objective(s);
 w.manager={deal:contract(s,s.teamId,term,s.year),skill,authority:55,appointed:s.year,history:[],press:[],applications:[],dismissed:false,delegatePress:false,delegateCaptain:false,reviews:[]};
 memo(s,'signed','Head coach agreement signed',nameOf(s.teamId)+' · '+term+' through '+w.manager.deal.end+'. Review performance under Manager & career.');
}
export function target(s:Season){
 const raw=objective(s).target;
 return Math.max(1,Math.min(s.standings.length,raw+(s.world!.manager?.deal.terms==='Performance'?-2:s.world!.manager?.deal.terms==='Security'?1:0)));
}
export function brief(s:Season){
 const b=boardReport(s),m=s.world!.manager!,rep=s.careerIdentity!.reputation;
 const games=s.fixtures.filter(f=>f.result&&[f.home,f.away].includes(s.teamId)),wins=games.filter(f=>f.result!.winner===(f.home===s.teamId?0:1)).length;
 const gap=target(s)-b.rank;
 const confidence=score(b.confidence*.5+m.authority*.2+.3*(b.played?clamp(60+gap*12,0,100):60));
 return {...b,wins,games:games.length,rep,confidence,gap,goal:target(s)};
}
export function speak(s:Season,message:typeof statements[number]){
 const w=s.world!,m=w.manager!,p=ensurePulse(s);
 if(!m||s.activeMatch||w.phase==='offseason'||s.champion||m.press.some(x=>x.year===s.year)||!statements.includes(message))throw Error('One public commitment before season review.');
 if(message==='Back the captain'&&(!p.captain||!ownIds(s).includes(p.captain)))throw Error('Appoint your captain first.');
 const b=brief(s);
 const baseline=message==='Make room for youth'?Math.round(b.minutes)+320:message==='Back the captain'?b.played:Math.min(b.goal,w.primary==='SR'?6:8);
 m.press.push({year:s.year,club:s.teamId,round:s.round,message,captain:p.captain,baseline});
 if(message==='Back the captain')s.condition[p.captain].morale=score(s.condition[p.captain].morale+4);
 memo(s,'media',message,message==='Make room for youth'?baseline+' U23 minutes required.':message==='Back the captain'?'Keep the same captain through the review and aim for at least 65% squad morale.':'Finish in the top '+baseline+'.');
}
export function manageRound(s:Season,round:number,done:boolean){
 const w=s.world!,m=w.manager;
 if(!m||m.history.some(h=>h.year===s.year))return;
 const key=s.year+':'+round;
 if(m.reviews.includes(key))return;
 m.reviews.push(key);
 const p=ensurePulse(s),team=ownIds(s);
 if(m.delegateCaptain&&(!team.includes(p.captain)||s.condition[p.captain]?.injuryWeeks>=5)){
  const leader=team.filter(id=>!s.condition[id].injuryWeeks&&id!==p.vice).sort((a,b)=>s.condition[b].morale+w.players[b].reputation-s.condition[a].morale-w.players[a].reputation)[0];
  if(leader){p.captain=leader;p.captainHistory.push({year:s.year,date:w.date??s.year+'-01-30',id:leader,role:'captain'})}
 }
 if(!done&&m.delegatePress&&!m.press.some(x=>x.year===s.year))speak(s,team.includes(p.captain)?'Back the captain':'Make room for youth');
 const b=brief(s),half=w.primary==='SR'?8:5;
 if(round===half&&!done){
  const danger=b.gap<=-3||b.confidence<49;
  if(danger){m.warning='Finish within two places of the target and restore board confidence to 48%.';memo(s,'warning','Board ultimatum',m.warning)}
 }
 if(!done)return;
 const q=m.press.find(x=>x.year===s.year);
 let media=0;
 if(q){
  const kept=q.message==='Make room for youth'?b.minutes>=q.baseline:q.message==='Back the captain'?p.captain===q.captain&&team.includes(q.captain)&&b.scores[1].score>=65:b.rank<=q.baseline;
  q.outcome=kept?'Kept':'Broken';media=kept?6:-8;
 }
 const title=s.champion===s.teamId,academy=w.classes?.filter(c=>c.year===s.year-1).flatMap(c=>c.picks.map(id=>c.journeys?.[id]?.verdict))??[];
 const delivered=academy.filter(x=>x==='Delivered').length-academy.filter(x=>x==='Missed').length;
 const recruits=s.management!.transfers.filter(t=>t.to===s.teamId&&t.kind==='Signing'&&t.year===s.year&&(ledger(s,w.primary,t.playerId)?.minutes??0)>=240).length;
 const development=b.target>0&&b.minutes>=b.target;
 const bonus=m.skill==='Player development'&&development||m.skill==='Man management'&&b.scores[1].score>=72||m.skill==='Recruitment'&&recruits>0;
 m.authority=score(m.authority+media+delivered*3+clamp(b.gap,-4,4)+(b.scores[1].score-65)/6+(m.skill==='Man management'?2:0));
 const gain=clamp(b.gap*2,-10,8)+(title?10:0)+(development?2:0)+Math.min(3,recruits)+delivered+media/2+(bonus?2:0)+(b.confidence-60)/7;
 const rep=score(b.rep+gain);s.careerIdentity!.reputation=rep;
 const dismissed=!title&&(!!m.warning&&(b.gap< -2||b.confidence<48)||b.confidence<38||m.deal.end<=s.year&&b.gap< -3);
 m.dismissed=dismissed;
 const note=[dismissed?'Dismissed':title?'Champions':m.deal.end<=s.year?'Renewal due':'Retained',q?.outcome&&'Media: '+q.outcome,recruits+' established signings',development?'Youth target met':''].filter(Boolean).join(' · ');
 m.history.push({year:s.year,club:s.teamId,rank:b.rank,target:b.goal,wins:b.wins,played:b.games,title,rep,change:rep-b.rep,note,confidence:b.confidence,salary:m.deal.salary,minutes:Math.round(b.minutes)});
 memo(s,'verdict',nameOf(s.teamId)+' · season review',note+'. Reputation '+rep+'. Review vacancies before rollover.');
}

export function jobs(s:Season){
 const w=s.world!,m=w.manager;
 if(!m||w.phase!=='offseason'||m.next)return [];
 const rep=s.careerIdentity!.reputation;
 return catalog.teams.filter(t=>t.id!==s.teamId&&incumbent(s,t.id).vacant).map(t=>{
  const post=incumbent(s,t.id),tier=t.competition==='SR'?54:25;
  const fit=(post.style==='Build locally'&&m.skill==='Player development'||post.style==='Value first'&&m.skill==='Recruitment'||post.style==='Win now'&&m.skill==='Man management')?5:0;
  const required=t.competition==='NPC'&&m.dismissed?0:tier;
  return {team:t,post,required,fit,eligible:rep+fit>=required};
 });
}
export function apply(s:Season,club:string,term:Term){
 const m=s.world!.manager!,x=jobs(s).find(j=>j.team.id===club);
 if(s.activeMatch||!x||!terms.includes(term)||m.applications.some(a=>a.club===club&&a.year===s.year))throw Error('Choose an open vacancy once per season.');
 const ask=x.required===0?0:x.required+(term==='Performance'?4:term==='Security'?2:0);
 const result=s.careerIdentity!.reputation+x.fit>=ask?'Offered':'Declined';
 m.applications.push({year:s.year,club,terms:term,result});
 memo(s,'apply-'+club,nameOf(club)+' · '+result,result==='Offered'?'Accept before rollover to take charge next season.':'The panel wanted a stronger track record for those terms.');
}
export function accept(s:Season,club:string,term:Term){
 const w=s.world!,m=w.manager!;
 if(!m||m.next||w.phase!=='offseason'||s.activeMatch||!terms.includes(term))throw Error('No open decision.');
 if(club===s.teamId){
  if(m.dismissed||m.deal.end>s.year)throw Error('No renewal available.');
 }else if(!jobs(s).some(j=>j.team.id===club)||!m.applications.some(a=>a.year===s.year&&a.club===club&&a.terms===term&&a.result==='Offered'))throw Error('Apply and secure an offer first.');
 m.next=contract(s,club,term);
 memo(s,'deal','Agreement signed · '+nameOf(club),'Effective next season through '+m.next.end+'.');
}
export function mustChoose(s:Season){
 const m=s.world?.manager;return !!m&&s.world?.phase==='offseason'&&!m.next&&(m.dismissed||m.deal.end<=s.year);
}
export function handover(s:Season){
 const w=s.world!,m=w.manager;if(!m)return;
 if(mustChoose(s))throw Error('Open Home → Manager & career to accept a contract before rollover.');
 delete m.warning;m.reviews=[];if(m.national)m.national.priorities=[];
 if(!m.next)return;
 const old=s.teamId,deal=m.next,t=catalog.teams.find(x=>x.id===deal.club)!;
 m.deal=deal;delete m.next;m.dismissed=false;
 if(old===t.id)return;
 const l=living(s);
 l.posts.push({year:s.year,club:old,coach:[s.careerIdentity!.setup.manager.firstName,s.careerIdentity!.setup.manager.lastName].join(' '),style:'Value first',vacant:true,record:'Manager departed'});
 l.posts.push({year:s.year+1,club:t.id,coach:'You',style:incumbent(s,t.id).style,vacant:false,record:'Appointed'});
 l.protect=false;
 (w.academies??={})[old]=w.classes??[];w.classes=w.academies[t.id]??[];delete w.academies[t.id];
 s.teamId=t.id;w.primary=t.competition;m.authority=50;m.appointed=s.year+1;
 const ci=s.careerIdentity!;ci.setup.teamId=t.id;ci.setup.captain='';ci.setup.vice='';ci.focuses=[];
 const p=ensurePulse(s);p.captain='';p.vice='';p.watchlist=[];p.notes={};p.returns={};p.bench='Balanced';
 delete w.pathway;delete s.clubIdentity;delete s.scouting;delete s.rugbyPreparation;delete s.dynamics;
 if(w.youth)w.youth.plans={};
 if(s.market){s.market.shortlist=[];s.market.bulletins=[]}
 s.managerPlans={assistantSelection:ci.setup.assistantSelection,assistantSubs:ci.setup.assistantSubs,players:{},releaseAtExpiry:[],preferred:{},approach:'Balanced'};
 s.news=[];m.delegateCaptain=false;m.delegatePress=false;
}
export function nationalEligible(s:Season){
 const m=s.world?.manager;
 return !!m&&m.history.some(h=>h.club&&!h.club.startsWith('npc-')&&(h.title||h.rank<=4))&&(s.careerIdentity?.reputation??0)>=70;
}
export function appointNational(s:Season){
 const m=s.world!.manager!;
 if(!nationalEligible(s)||s.activeMatch||m.national&&m.national.end>=s.year||s.world!.squads.some(x=>x.year===s.year&&x.nation==='New Zealand'))throw Error('The international selection window is closed.');
 m.national={end:s.year+1,priorities:[]};memo(s,'nz','New Zealand selection appointment','Two campaigns. Choose up to three eligible priority call-ups before each squad announcement.');
}
export function prioritise(s:Season,id:string){
 const w=s.world!,post=w.manager?.national;
 if(!post||post.end<s.year||s.activeMatch||w.squads.some(x=>x.year===s.year&&x.nation==='New Zealand'))throw Error('Selection closed.');
 if(post.priorities.includes(id)){post.priorities=post.priorities.filter(x=>x!==id);return}
 if(post.priorities.length>=3||!worldPlayers(s).some(p=>p.id===id&&p.nation==='New Zealand'&&p.position!=='unknown')||w.players[id].retired||s.condition[id].injuryWeeks)throw Error('Choose up to three available players.');
 post.priorities.push(id);
}
