import type {GameMatch,Season} from '../sim/types.ts';
import {instructionSchema, type Instruction} from '../sim/instructions13.ts';
import {SLOTS} from '../sim/config.ts';
import {suitability} from '../sim/positions.ts';
import {worldPlayers,availability} from './catalog.ts';

export function instructionFixture(s:Season){
 return s.fixtures.filter(f=>!f.result&&f.round>=s.round&&[f.home,f.away].includes(s.teamId))
  .sort((a,b)=>a.round-b.round||a.date.localeCompare(b.date))[0];
}
export function plannedInstructions(s:Season){
 const p=s.instructions13;
 return p&&p.year===s.year&&p.team===s.teamId&&p.fixture===instructionFixture(s)?.id?p.rows:[];
}
export function targets(s:Season,into:string,scrum=false){
 const player=worldPlayers(s).find(p=>p.id===into);
 if(!player)return [];
 return s.selection.slice(0,15).map((id,i)=>({id,i,fit:suitability(player.position,SLOTS[i][1])}))
  .filter(x=>x.id&&x.fit.allowed&&(!scrum||x.i<3)).sort((a,b)=>b.fit.factor-a.fit.factor);
}
export function addInstruction(s:Season,r:Instruction):string|null{
 const f=instructionFixture(s);
 if(!f||s.activeMatch)return 'Choose a fixture before kick-off.';
 if(!instructionSchema.safeParse(r).success)return 'Check the minute, threshold and replacement.';
 if(!s.selection.slice(15,23).includes(r.into)||availability(s,r.into,f.round)!=='AVAILABLE')return 'Choose an available player on the named bench.';
 if(r.out&&!targets(s,r.into,r.kind==='Scrum').some(t=>t.id===r.out))return 'Choose a starter this replacement can cover.';
 const rows=plannedInstructions(s);
 if(rows.length>=8||rows.some(x=>[x.into,x.out].includes(r.into)||r.out&&[x.into,x.out].includes(r.out)))return 'Remove the conflicting instruction first.';
 s.instructions13={year:s.year,fixture:f.id,team:s.teamId,rows:[...rows,{...r}]};
 return null;
}
export function planFinish(s:Season,intoId:string,minute=55,outId?:string):string|null{
 const out=outId??targets(s,intoId).find(t=>!plannedInstructions(s).some(r=>r.out===t.id))?.id;
 if(!out)return 'No free starter this player can legally replace.';
 return addInstruction(s,{kind:'Finish',minute,into:intoId,out,threshold:1});
}
export function attachInstructions(s:Season,m:GameMatch){
 const p=s.instructions13;
 if(!p||p.team!==s.teamId||p.year!==s.year||p.fixture!==m.id||!p.rows.length||m.instructions13)return;
 const side=m.teams[0].id===s.teamId?0:m.teams[1].id===s.teamId?1:null;
 if(side!==null)m.instructions13={side,rows:p.rows.map(r=>({...r}))};
}
