import {z} from 'zod';
import type {GameMatch} from './types.ts';
import type {RugbyPlan} from './rugby.ts';
import {canonicalTactics} from './tactics25.ts';

export const triggers=['Lead after 70','Man advantage','Turnover ball','Own 22','Exit zone','Midfield','Attack zone','Their 22'] as const;
export const calls=['Base plan','Clear','Carry tight','Play wide','Short side','Second receiver','Contest kick','Recycle'] as const;
export const formations=['Base','1-3-3-1','2-4-2','1-3-2-2'] as const;
export const guards=['Base','Drift','Blitz','Protect edges','Aggressive line speed'] as const;
export const bookSchema=z.object({
 fold:z.enum(["Hold","Wrap","Anchor"]).optional(),sequence:z.array(z.enum(calls)).length(3).optional(),formation:z.enum(formations),rules:z.array(z.enum(calls)).length(8),
 defence:z.enum(guards),goal:z.enum(guards),back:z.enum(['Base','Deep cover','Chase pressure','Balanced'])
}).strict();
export type Book=z.infer<typeof bookSchema>;
export function emptyBook():Book{return {formation:'Base',rules:triggers.map(()=> 'Base plan'),defence:'Base',goal:'Base',back:'Base'}}
export function band(x:number){return x<22?0:x<40?1:x<60?2:x<78?3:4}
export const bands=['Own 22','22–40','40–60','60–78','Their 22'];
export const lanes=['Middle','Edges','Blindside','Balanced'] as const;
const int=(max:number)=>z.number().int().min(0).max(max);
// Side, minute, start m, phase, incoming quality +1, disrupted, rule, call,
// intended channel, carrier shirt, metres, flags, kick landing +1, points, end m, shape.
export const playSchema=z.tuple([int(1),int(100),int(100),int(1500),int(2),int(1),int(8),int(7),int(3),int(23),int(100),int(65535),int(101),int(7),int(100),int(3)]);
export type Play=z.infer<typeof playSchema>;
export const F={gain:1,quick:2,slow:4,loss:8,error:16,break:32,regain:64,try:128,end:256,penalty:512,forced:1024,held:2048,carry:4096,entry:8192,retained:16384,exit:32768};
export function situation(m:GameMatch){
 const side=m.possession,a=m.teams[side],d=m.teams[1-side],book=a.rugby?.book;
 const available=(t:typeof a)=>t.lineup.filter(id=>{const p=t.players[id];return p&&!p.injured&&!p.sentOff&&p.cardUntil<=m.minute}).length;
 const i=book?[m.minute>=70&&a.stats.score>d.stats.score,available(a)>available(d),!!a.transition].findIndex((ok,k)=>ok&&book.rules[k]!=='Base plan'):-1;
 return i>=0?i:3+band(m.field);
}
export function runPlay(m:GameMatch,next:()=>GameMatch){
 if(!m.trace)return next();
 const side=m.possession,a=m.teams[side],d=m.teams[1-side],base=a.rugby!,guard=d.rugby!,book=base.book,db=guard.book;
 const i=situation(m),rule=book?.rules[i]??'Base plan',call=rule==='Base plan'&&i>=3&&m.phase<3?book?.sequence?.[m.phase]??rule:rule,shape=book?.formation??'Base';
 const p:Partial<RugbyPlan>={};
 if(shape==='1-3-3-1')Object.assign(p,{carriers:'Balanced',ruck:'Balanced'});
 if(shape==='2-4-2')Object.assign(p,{carriers:'Loose forwards',ruck:'Heavy'});
 if(shape==='1-3-2-2')Object.assign(p,{carriers:'Centres',ruck:'Light'});
 if(call==='Clear')Object.assign(p,{exit:'Long exits',kicking:'Territorial',box:'Rare',risk:0});
 if(call==='Carry tight')Object.assign(p,{attack:'Forward power',zone:'Middle',carriers:'Tight five',ruck:'Heavy',tempo:1,risk:0});
 if(call==='Play wide')Object.assign(p,{attack:'Wide shape',zone:'Edges',carriers:'Back three',tempo:2,risk:2});
 if(call==='Short side')Object.assign(p,{attack:'Balanced phase play',zone:'Blindside',carriers:'Loose forwards'});
 if(call==='Second receiver')Object.assign(p,{attack:'Out the back',carriers:'Centres',zone:'Edges',risk:2});
 if(call==='Contest kick')Object.assign(p,{attack:'Kick pressure',box:'Frequent',kicking:'Contestable',exit:'Balanced'});
 if(call==='Recycle')Object.assign(p,{attack:'Balanced phase play',zone:'Middle',ruck:'Heavy',risk:0,tempo:0,box:'Rare'});
 const cover=m.field>=78&&db?.goal!=='Base'?db?.goal:db?.defence;
 const apply=(t:typeof a,patch:Partial<RugbyPlan>)=>{
  const r=t.rugby,old=t.tactics;
  if(!Object.keys(patch).length)return ()=>{};
  const temp=t.rugby={...r!,...patch};t.tactics=canonicalTactics(temp,old);
  return ()=>{if(t.rugby===temp){t.rugby=r;t.tactics=old}};
 };
 const restore=apply(a,p),reset=apply(d,{...(cover&&cover!=='Base'?{defence:cover}:{}),...(db&&db.back!=='Base'?{backfield:db.back}:{})});
 const start=a.stats.score,otherStart=d.stats.score,from=m.events.length;
 const row:Play=[side,Math.floor(m.minute),Math.floor(m.field),m.phase,1+(a.ballQuality??0),+(!!a.disrupted||!!a.transition),i,calls.indexOf(call),lanes.indexOf(a.rugby!.zone),0,0,0,0,0,0,formations.indexOf(shape)];
 m.trace.push(row);
 try{return next()}finally{
  restore();reset();
  const events=m.events.slice(from),has=(kind:string)=>events.some(e=>e.kind===kind);
  if(has('halftime')||has('extra_time')||has('fulltime')||has('abandoned')){
   m.trace.pop();const prev=m.trace.at(-1);if(prev)prev[11]|=F.end;
  }else{
   row[13]=a.stats.score-start;
   row[14]=Math.floor(side===m.possession?m.field:100-m.field);
   if(has('turnover'))row[11]|=F.loss;
   if(has('error')||has('strike_error'))row[11]|=F.error;
   if(has('linebreak'))row[11]|=F.break;
   if(has('kick_regain'))row[11]|=F.regain;
   if(has('try'))row[11]|=F.try;
   if(has('held_up'))row[11]|=F.held;
   if(has('penalty_choice')||has('penalty_wait'))row[11]|=F.penalty;
   if(side!==m.possession||has('held_up')||has('return_kick')||has('turnover')||has('error')||has('strike_error'))row[11]|=F.end;
   if(row[2]>=78||has('try')||has('held_up')||(!(row[11]&F.end)&&row[14]>=78))row[11]|=F.entry;
   if(row[12]&&row[2]<22&&row[14]>=22)row[11]|=F.exit;
   // An error can hand the opposition a scrum AND a penalty in this action.
   // Give their kick its own possession, including when awaiting a live choice.
   if(events.some(e=>e.kind==='scrum_penalty'&&e.side!==side)){
    const other=1-side,at=100-row[2],end=Math.floor(other===m.possession?m.field:100-m.field)
    row[11]=(row[11]&~F.penalty)|F.end
    row[14]=row[2]
    const flags=F.penalty|(other!==m.possession?F.end:0)|(at>=78||other===m.possession&&end>=78?F.entry:0)
    m.trace.push([other,Math.floor(m.minute),at,0,1,0,3+band(at),0,3,0,0,flags,0,d.stats.score-otherStart,end,0])
   }
  }
 }
}
