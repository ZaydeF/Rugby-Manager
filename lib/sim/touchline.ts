import type {GameMatch,Standing} from './types.ts';
import {F} from './fieldbook.ts';
import {ranked} from '../world/schedule.ts';

export function award(m:GameMatch,i:number,npc:boolean){
 const a=m.teams[i].stats,b=m.teams[1-i].stats,d=a.score-b.score;
 const attack=npc?a.tries>=4:a.tries-b.tries>=3,loss=d<0&&d>=-7;
 return {attack,loss,points:(d>0?4:d===0?2:0)+Number(attack)+Number(loss)};
}
export function project(rows:Standing[],m:GameMatch,npc:boolean){
 return ranked(rows.map(r=>{
  const i=m.teams.findIndex(t=>t.id===r.id);
  if(i<0||m.knockout)return {...r};
  const a=m.teams[i].stats,b=m.teams[1-i].stats,g=award(m,i,npc);
  return {...r,points:r.points+g.points,bonus:r.bonus+Number(g.attack)+Number(g.loss),played:r.played+1,
   wins:r.wins+Number(a.score>b.score),draws:r.draws+Number(a.score===b.score),losses:r.losses+Number(a.score<b.score),
   for:r.for+a.score,against:r.against+b.score,triesFor:r.triesFor+a.tries,triesAgainst:r.triesAgainst+b.tries};
 }));
}
export function windows(m:GameMatch,side:number){
 return Array.from({length:m.extraTime?10:8},(_,i)=>{
  const rows=(m.trace??[]).filter(r=>Math.min(Math.floor(r[1]/10),m.extraTime?9:7)===i);
  const counts=(s:number)=>{
   const a=rows.filter(r=>r[0]===s),flag=(f:number)=>a.filter(r=>r[11]&f).length;
   return {phases:a.length,pressure:a.filter(r=>r[2]>=60).length,entries:flag(F.entry),quick:flag(F.quick),loss:flag(F.loss),breaks:flag(F.break)};
  };
  return {start:i*10,own:counts(side),opp:counts(1-side)};
 });
}
