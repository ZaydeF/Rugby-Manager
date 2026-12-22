import {z} from 'zod';
import type {GameMatch} from './types.ts';
import {held} from './instructions13.ts';
import {canCover} from './selection.ts';
export const orderSchema=z.object({
 side:z.number().int().min(0).max(1),out:z.string().min(1),into:z.string().min(1),
 from:z.number().int().min(0).max(99),until:z.number().int().min(1).max(100),
 score:z.enum(['Any score','Leading','Trailing','Within seven']),condition:z.number().int().min(0).max(100),
 result:z.string().max(200).optional()
}).strict().refine(x=>x.from<x.until);
export type Order=z.infer<typeof orderSchema>;
export function queue(m:GameMatch,o:Order){
 const t=m.teams[o.side],orders=m.orders??=[];
 if(!orderSchema.safeParse(o).success||o.result!==undefined||o.side!==m.live?.side||m.finished||o.until<=m.minute||o.until>(m.extraTime?100:80))return 'Choose a remaining window in this period.';
 if(held(m,o.side,o.out)||held(m,o.side,o.into))return 'Cancel the matchday instruction for this player first.';
 if(orders.length>=24||orders.some(x=>!x.result&&(o.out===x.out||o.into===x.into)))return 'Remove the existing instruction for this player first.';
 if(!t.lineup.includes(o.out)||!t.bench.includes(o.into)||!canCover(t.players[o.into],t.players[o.out]))return 'Select a legal replacement.';
 orders.push({...o});
}
export function runOrders(m:GameMatch,side:number,sub:(m:GameMatch,side:number,out:string,into:string)=>string|null){
 const t=m.teams[side],margin=t.stats.score-m.teams[1-side].stats.score;
 for(const o of m.orders??[]){
  if(o.side!==side||o.result)continue;
  const p=t.players[o.out],q=t.players[o.into];
  if(!p||!q||!t.lineup.includes(o.out)||!t.bench.includes(o.into)||p.sentOff||q.injured||q.sentOff||!canCover(q,p)){o.result='Unavailable or cover changed';continue}
  if(m.minute>=o.until||m.finished){o.result='Window closed';continue}
  if(m.minute<o.from||p.injured||p.cardUntil>m.minute||q.cardUntil>m.minute||100-p.condition.fatigue>o.condition)continue;
  if(o.score==='Leading'&&margin<=0||o.score==='Trailing'&&margin>=0||o.score==='Within seven'&&Math.abs(margin)>7)continue;
  if((t.minuteLimits?.[q.id]??100)<(m.extraTime?100:80)-m.minute)continue;
  const err=sub(m,side,o.out,o.into);
  o.result=err??'Played at '+Math.floor(m.minute)+'′';
  if(!err)m.events[m.events.length-1].text+=' Bench instruction: '+o.score.toLowerCase()+', '+Math.round(100-p.condition.fatigue)+'% condition.';
 }
}
