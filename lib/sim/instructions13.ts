import {z} from 'zod';
import type {GameMatch} from './types.ts';
import {canCover} from './selection.ts';

export const triggers = ['Finish','Protect','Scrum','Defend','Reserve'] as const;
const trigger=z.enum(triggers);
const id=z.string().min(1).max(160);
const fields={
 kind:trigger, into:id, out:z.string().max(160),
 minute:z.number().int().min(1).max(80),
 threshold:z.number().int().min(1).max(20)
};
export const instructionSchema=z.object(fields).strict().refine(x=>
 (x.kind==='Reserve'?x.out==='':!!x.out&&x.minute<80&&x.out!==x.into)
 &&(x.kind!=='Scrum'||x.threshold<=5));
export type Instruction=z.infer<typeof instructionSchema>;
function unique(rows:Instruction[]){
 const ids=rows.flatMap(r=>r.out?[r.out,r.into]:[r.into]);
 return new Set(ids).size===ids.length;
}
export const planSchema=z.object({team:id,year:z.number().int(),fixture:id,
 rows:z.array(instructionSchema).max(8).refine(unique)}).strict();
export const matchInstructions=z.object({side:z.union([z.literal(0),z.literal(1)]),
 rows:z.array(z.object({...fields,result:z.string().max(300).optional(),blocked:z.string().max(150).optional()})
 .strict().refine(({result,blocked,...row})=>instructionSchema.safeParse(row).success)).max(8).refine(unique)}).strict();
export type MatchInstructions=z.infer<typeof matchInstructions>;
type Row=MatchInstructions['rows'][number];
type Swap=(m:GameMatch,side:number,out:string,into:string)=>string|null;

export function triggerLabel(o:Instruction){
 switch(o.kind){
 case 'Finish':return 'On from '+o.minute+'′';
 case 'Protect':return 'Off after '+o.minute+' minutes played';
 case 'Scrum':return 'From '+o.minute+'′ · '+o.threshold+'+ own scrums lost';
 case 'Defend':return 'From '+o.minute+'′ · leading by 1–'+o.threshold;
 case 'Reserve':return o.minute===80?'Emergency cover only':'Hold until '+o.minute+'′ unless needed';
 }
}
function rows(m:GameMatch,side:number){
 return m.instructions13?.side===side?m.instructions13.rows:undefined;
}
export function held(m:GameMatch,side:number,id:string){
 return !!rows(m,side)?.some(r=>!r.result&&(r.into===id||r.out===id));
}
function log(m:GameMatch,side:number,r:Row,reason:string){
 const t=m.teams[side],name=(id:string)=>t.players[id]?.name??'Unavailable player';
 r.result=Math.floor(m.minute)+'′ · '+reason;
 delete r.blocked;
 m.events.push({id:m.nextEventId++,minute:Math.floor(m.minute),kind:'instruction',side,
  text:r.kind+' · '+name(r.into)+(r.out?' for '+name(r.out):'')+' — '+reason+'.',
  score:[m.teams[0].stats.score,m.teams[1].stats.score],field:m.field});
}
export function cancelInstruction(m:GameMatch,side:number,index:number){
 const r=rows(m,side)?.[index];
 if(r&&!r.result&&!m.finished)log(m,side,r,'Cancelled by manager');
}
export function supersede(m:GameMatch,side:number,out:string,into:string){
 const t=m.teams[side],p=t.players[out];
 for(const r of rows(m,side)??[]){
  if(r.result||r.into!==into&&r.out!==out)continue;
  const why=p.injured?'injury':(t.minuteLimits?.[out]??Infinity)<=p.stats.minutes?'medical limit':'another substitution';
  log(m,side,r,(r.kind==='Reserve'?'Cover used':'Superseded')+' · '+why+' for '+p.name);
 }
}
export function closeInstructions(m:GameMatch,reason?:string){
 const plan=m.instructions13;
 if(!plan)return;
 for(const r of plan.rows)if(!r.result)log(m,plan.side,r,reason??r.blocked??(
   r.kind==='Reserve'?'Held in reserve':r.kind==='Defend'?'No qualifying lead':
   r.kind==='Scrum'?'Scrum threshold not reached':'Playing window ended'));
}

export function runInstructions(m:GameMatch,side:number,swap:Swap){
 const list=rows(m,side);
 if(!list||m.finished||m.pendingPenalty)return;
 const t=m.teams[side],lead=t.stats.score-m.teams[1-side].stats.score;
 for(const r of list){
  if(r.result)continue;
  const q=t.players[r.into],p=t.players[r.out];
  if(!q||!t.bench.includes(r.into)||q.injured||q.entered||q.sentOff){
   log(m,side,r,'Replacement unavailable or selection changed');continue;
  }
  if(r.kind==='Reserve'){
   if(r.minute<80&&m.minute>=r.minute)log(m,side,r,'Released to normal rotation');
   continue;
  }
  if(!p||!t.lineup.includes(r.out)||p.sentOff||p.left||!canCover(q,p)
    ||r.kind==='Scrum'&&!['hooker','prop'].includes(p.playingPosition??p.position)){
   log(m,side,r,'Starter unavailable or positional cover changed');continue;
  }
  if(m.minute>=80)continue;
  if(r.kind==='Protect'?p.stats.minutes<r.minute:m.minute<r.minute)continue;
  if(r.kind==='Scrum'&&t.stats.scrumsLost<r.threshold)continue;
  if(r.kind==='Defend'&&(lead<1||lead>r.threshold))continue;
  if(p.cardUntil>m.minute||q.cardUntil>m.minute){r.blocked='Card prevented the change';continue}
  if(p.injured||(t.minuteLimits?.[p.id]??Infinity)<=p.stats.minutes){r.blocked='Medical decision took priority';continue}
  if((t.minuteLimits?.[q.id]??Infinity)<80-m.minute){r.blocked='Replacement minutes restricted';continue}
  // Leave the last compatible replacement available for an outstanding forced change.
  if(t.lineup.some(id=>{
   const a=t.players[id];
   if(!a||a.sentOff||a.cardUntil>m.minute||!canCover(q,a)||!a.injured&&(t.minuteLimits?.[id]??Infinity)>a.stats.minutes)return false;
   return !t.bench.some(b=>b!==q.id&&!t.players[b].injured&&!t.players[b].sentOff&&canCover(t.players[b],a));
  })){r.blocked='Needed for medical cover';continue}
  const detail=r.kind==='Defend'?'lead of '+lead:r.kind==='Scrum'?t.stats.scrumsLost+' own scrums lost':
   r.kind==='Protect'?Math.floor(p.stats.minutes)+' minutes played':'planned finish';
  // The common swap handler marks other pending instructions superseded.
  r.result='Executing';
  const error=swap(m,side,p.id,q.id);
  if(error){log(m,side,r,error);continue}
  delete r.blocked;
  r.result=Math.floor(m.minute)+'′ · Played · '+detail;
  m.events[m.events.length-1].text+=' '+r.kind+' instruction: '+detail+'.';
 }
}
