import {model} from './possession-model.ts';
import {F,band,type Play,type Book} from './fieldbook.ts';
import type {Fixture,GameMatch} from './types.ts';

export function xp(r:Play){
 const idx=[Math.min(9,Math.floor(r[2]/10)),Math.min(2,Math.floor(r[3]/3)),r[4],r[5]];
 return Math.max(0,Math.min(7,idx.slice(0,model.dimensions).reduce((v,k,i)=>v+model.terms[i][k],model.base)));
}
export type Sample={m:GameMatch,r:Play,chain:Play[],date:string};
export function sample(fixtures:Fixture[],club:string,n:number){
 const games=fixtures.filter(f=>f.result?.trace?.length&&[f.home,f.away].includes(club)).sort((a,b)=>a.date.localeCompare(b.date)).slice(-n);
 const attack:Sample[]=[],against:Sample[]=[];
 for(const f of games){
  const m=f.result!;let chain:Play[]=[];
  for(const r of m.trace!){
   if(chain.length&&chain[0][0]!==r[0])chain=[];
   chain.push(r);
   (m.teams[r[0]].id===club?attack:against).push({m,r,chain,date:f.date});
   if(r[11]&F.end)chain=[];
  }
 }
 return {games,attack,against};
}
export const ratio=(x:number,n:number)=>n?x/n:null;
export function totals(rows:Sample[]){
 let carries=0,gains=0,ball=0,quick=0,slow=0,lost=0,errors=0,breaks=0,tries=0,kicks=0,regains=0,pressure=0,metres=0,exits=0,out=0,net=0;
 const chains=new Set<Play[]>();
 for(const {r,chain} of rows){
  const f=r[11];chains.add(chain);
  if(f&F.carry)carries++;
  if(f&F.gain)gains++;
  if(f&F.retained)ball++;
  if(f&F.quick)quick++;
  if(f&F.slow)slow++;
  if(f&F.loss)lost++;
  if(f&F.error)errors++;
  if(f&F.break)breaks++;
  if(f&F.try)tries++;
  metres+=r[10];
  if(r[12]){kicks++;net+=r[14]-r[2];if(r[2]<22)exits++}
  if(f&F.exit)out++;
  if(f&F.regain)regains++;
  if(f&F.forced)pressure++;
 }
 const visits=[...chains].filter(c=>c.some(r=>r[11]&F.entry));
 const points=(c:Play[])=>c.reduce((sum,r)=>sum+r[13],0);
 const inside=visits.reduce((v,c)=>v+points(c),0);
 const expected=[...chains].reduce((v,c)=>v+xp(c[0]),0);
 const pointsFor=[...chains].reduce((v,c)=>v+points(c),0);
 return {carries,gains,ball,quick,slow,lost,errors,breaks,tries,kicks,regains,pressure,metres,exits,out,net,possessions:chains.size,expected,pointsFor,entries:visits.length,inside,
  ppe:ratio(inside,visits.length),gain:ratio(gains,carries),fast:ratio(quick,ball),loss:ratio(lost,carries),error:ratio(errors,carries),line:ratio(breaks,carries),exit:ratio(out,exits),distance:ratio(net,kicks),regain:ratio(regains,kicks),conversion:ratio(visits.filter(c=>c.some(r=>r[11]&F.try)).length,visits.length)};
}
export type Measure='ppe'|'gain'|'fast'|'loss'|'error'|'line'|'distance'|'exit'|'regain'|'conversion';
export const measures:[Measure,string,string][]=[
 ['ppe','Points per 22 visit','Points on possessions reaching the 22, including conversions'],
 ['conversion','22 visits ending in tries','One visit per possession, even if it crosses the line twice'],
 ['gain','Gain-line success','Carries gaining at least 3 m / attempts'],
 ['fast','Quick ball','Quick recycling / completed carries'],
 ['line','Line-break rate','Breaks / carry attempts'],
 ['loss','Breakdown losses','Ball lost at contact / attempts'],
 ['error','Handling errors','Handling and strike errors / carry attempts'],
 ['distance','Net metres per kick','Field change after the immediate return or touch outcome'],
 ['regain','Direct regains','Reclaimed kicks / all in-play kicks'],
 ['exit','Successful exits','Own-22 kicks ending outside the 22 after immediate return']
];
export function percentile(value:number|null,peers:(number|null)[],lower:boolean){
 const xs=peers.filter((v):v is number=>v!==null);
 if(value===null||xs.length<3)return null;
 return Math.round(100*xs.reduce((a,x)=>a+(x===value?.5:lower?+(x>value):+(x<value)),0)/xs.length);
}
export function signals(against:Sample[]){
 const options:[number,string,Book['rules'][number]][]=[[0,'middle','Carry tight'],[1,'edges','Play wide'],[2,'short side','Short side']];
 return options.flatMap(([i,label,call])=>{
  const rows=against.filter(({r})=>r[8]===i&&[2,3].includes(band(r[2]))),t=totals(rows);
  if(t.carries<15||new Set(rows.map(x=>x.m.id)).size<2)return [];
  return [{i,label,call,t,score:(t.gains+2*t.breaks-t.errors-t.lost)/(t.carries+12)}];
 }).sort((a,b)=>b.score-a.score);
}
