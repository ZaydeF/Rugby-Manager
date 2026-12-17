import {slotSuitability,type BenchSplit} from '../sim/positions.ts';
import type {Season,Condition} from '../sim/types.ts';
import type {Player} from '../types.ts';
import type {Competition} from './types.ts';
import {autoSelect,fits,selectionErrors,selectionScore} from '../sim/selection.ts';
import {dateOf} from './pulse.ts';
import {availability,worldPlayers,worldAge,ledger} from './catalog.ts';
import {roll} from './development.ts';
// Small, bounded opportunities. Coaches use the scouting estimate, never save PA.
export function worldAISelection(s:Season,squad:Player[],conditions:Record<string,Condition>,comp:Competition,round:number,split:BenchSplit=aiBenchSplit(squad,conditions)){const ids=autoSelect(squad,conditions,split),all=new Map(worldPlayers(s).map(p=>[p.id,p]));if(round>(comp==='NPC'?10:16))return ids;const prospects=squad.filter(p=>{const a=all.get(p.player_id);return a&&(worldAge(s,a)??99)<=23&&a.paCentre>=80&&!p.unavailable&&!conditions[p.player_id].injuryWeeks;});let opportunities=0;for(let slot=15;slot<23&&opportunities<2;slot++){const current=squad.find(p=>p.player_id===ids[slot]);if(!current)continue;const candidates=prospects.filter(p=>!ids.includes(p.player_id)&&fits(p,slot,split)&&slotSuitability(p.position,slot,split).factor===1&&(ledger(s,comp,p.player_id)?.minutes??0)<round*35&&selectionScore(current,conditions[current.player_id])-selectionScore(p,conditions[p.player_id])<=(comp==='NPC'?6:3)).sort((a,b)=>selectionScore(b,conditions[b.player_id])-selectionScore(a,conditions[a.player_id]));if(candidates[0]){ids[slot]=candidates[0].player_id;opportunities++;}}
 if(comp==='NPC')for(const id of ids.slice(15)){const p=prospects.find(p=>p.player_id===id);if(!p||(ledger(s,comp,id)?.starts??0)>=Math.ceil(round/3)||roll(s.seed,`${s.year}-${round}-${id}-start`)>.3)continue;const slot=ids.slice(0,15).findIndex((starter,i)=>fits(p,i,split)&&slotSuitability(p.position,i,split).factor===1&&selectionScore(squad.find(p=>p.player_id===starter)!,conditions[starter])-selectionScore(p,conditions[id])<=8);if(slot>=0){const bench=ids.indexOf(id);if(fits(squad.find(p=>p.player_id===ids[slot])!,bench,split)){[ids[slot],ids[bench]]=[id,ids[slot]];break;}}}
 return comp==='SR'?pathwaySeat(s,squad,conditions,ids,round,split):ids;
}

export function aiBenchSplit(squad:Player[],conditions:Record<string,Condition>):BenchSplit{const six=autoSelect(squad,conditions,'6-2');if(six.some(id=>!id))return '5-3';const score=(ids:string[])=>ids.reduce((n,id)=>{const p=squad.find(p=>p.player_id===id)!;return n+selectionScore(p,conditions[id])},0)/ids.length;return score(six.slice(18,21))>score(six.slice(21))+5?'6-2':'5-3';}

// A single development seat, earned on the field. Never rewrite the named 23.
export function pathwaySeat(s:Season,squad:Player[],conditions:Record<string,Condition>,ids:string[],round:number,split:BenchSplit='5-3'){
 const w=s.world!,club=squad[0]?.squad_id;
 if(!club||round>16||ids.some(id=>!id)||!ids.length)return ids;
 const own=club===s.teamId,plans=s.managerPlans;
 if(own&&(!plans?.assistantSelection||plans.approach==='Strongest result'||plans.nextMatch))return ids;
 const players=new Map(squad.map(p=>[p.player_id,p]));
 let best:{id:string;slot:number;score:number}|undefined;
 for(const p of squad){
  const id=p.player_id,c=conditions[id];
  if(ids.includes(id)||!c||c.injuryWeeks||p.unavailable||c.fatigue>30||c.sharpness<50||p.overall<59||w.youth?.plans[id]==='Rest')continue;
  const born=s.management!.players[id]?.birthDate;
  if(!born||s.year-Number(born.slice(0,4))>23)continue;
  const sr=ledger(s,'SR',id),npc=ledger(s,'NPC',id,s.year-1);
  const reps=[ledger(s,'SR-U21',id),ledger(s,'SR-U21',id,s.year-1)];
  const youth=reps.reduce((n,r)=>n+(r?.minutes??0),0);
  const promised=own&&w.classes?.some(b=>b.year>=s.year-1&&b.picks.includes(id)&&b.journeys?.[id]?.route==='Senior rotation'&&!b.journeys[id].verdict);
  if((sr?.minutes??0)>=(promised?170:100)||(!promised&&youth<220&&(npc?.minutes??0)<160))continue;
  const form=npc?.apps?npc.ratings/npc.apps:reps.find(x=>x?.apps)?.recent?.at(-1)??6.5;
  const evidence=Math.min(5,youth/160)+Math.min(6,(npc?.minutes??0)/90)+Math.max(-2,Math.min(2,form-6.5));
  const allowance=Math.min(16,5+evidence+(promised?5:0)+(own&&plans?.approach==='Development'?2:0));
  for(let slot=15;slot<23;slot++){
   const q=players.get(ids[slot]);if(!q||p.position!==q.position||slotSuitability(p.position,slot,split).factor!==1)continue;
   const gap=selectionScore(q,conditions[q.player_id])-selectionScore(p,c);
   const score=allowance-gap-(sr?.minutes??0)/35;
   if(gap<=allowance&&(!best||score>best.score))best={id,slot,score};
  }
 }
 if(best)ids[best.slot]=best.id;
 return ids;
}

// One close bench decision, only while the assistant is picking a regular-season team.
export function meetingSeat(s:Season,squad:Player[],ids:string[],protectedIds:string[]=[]){
 const w=s.world!,plans=s.managerPlans;
 if(!w.room||!plans?.assistantSelection||plans.nextMatch||plans.approach==='Strongest result'||
  s.round>(w.primary==='SR'?16:10)||s.champion)return;
 const promises=Object.entries(w.room.people).filter(([,r])=>r.plan).sort((a,b)=>b[1].plan!.games-a[1].plan!.games);
 const reserved=new Set([...protectedIds,...Object.values(plans.preferred).map(x=>x.backup),
  ...s.clubIdentity?.projects.filter(x=>x.opened===s.year).map(x=>x.id)??[]]);
 for(const [id,r] of promises){
  if(ids.includes(id))continue;
  const p=squad.find(x=>x.player_id===id),c=s.condition[id];
  if(!p||p.unavailable||!c||c.injuryWeeks||c.fatigue>30||c.sharpness<55||availability(s,id)!=='AVAILABLE'||
    w.youth?.plans[id]==='Rest'||['Rest','U21 priority'].includes(s.coaching?.plans[id]?.pathway??'')||w.pulse?.returns[id]&&w.pulse.returns[id].until>=dateOf(s))continue;
  for(let i=22;i>=15;i--){
   const q=squad.find(x=>x.player_id===ids[i]);
   if(!q||reserved.has(ids[i])||w.room.people[ids[i]]?.plan||ids[i].startsWith('trial-')||
    p.position!==q.position||slotSuitability(p.position,i,s.benchSplit).factor!==1)continue;
   if(selectionScore(q,s.condition[ids[i]])-selectionScore(p,c)>4+r.plan!.games)continue;
   const next=ids.slice();next[i]=id;
   if(!selectionErrors(next,squad,s.condition,s.benchSplit).length){ids[i]=id;return}
  }
 }
}
