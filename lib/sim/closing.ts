import type {GameMatch} from './types.ts';
import type {RugbyPlan} from './rugby.ts';
export const finishes=['Hold current plan','Play the corners','Chase a try','Take three','Squeeze inside'] as const;
export type Finish=typeof finishes[number];
export const closingOptions:Record<Finish,{detail:string;patch:Partial<RugbyPlan>}>={
 'Hold current plan':{detail:'Leave the existing instructions in place.',patch:{}},
 'Play the corners':{detail:'Long exits and a measured tempo. Surrender possession for territory.',patch:{attack:'Kick pressure',kicking:'Territorial',exit:'Long exits',tempo:0,risk:0,backfield:'Deep cover'}},
 'Chase a try':{detail:'Play wide, counterattack and kick penalties to the corner. More handling risk.',patch:{attack:'Wide shape',zone:'Edges',tempo:2,risk:2,penalty:'Corner',receipt:'Counterattack',lineoutUse:'Launch'}},
 'Take three':{detail:'Prefer posts and look for a drop goal in range. Fewer attacking lineouts.',patch:{penalty:'Posts',dropGoal:'When in range',attack:'Balanced phase play',tempo:1}},
 'Squeeze inside':{detail:'Use the tight five and heavy cleanouts. Expect a higher workload.',patch:{attack:'Forward power',carriers:'Tight five',zone:'Middle',ruck:'Heavy',tempo:1}}
};
export function closingDecision(m:GameMatch,i:number){
 const side=m.teams[i],rules=side.clubSystem?.plan.closing;
 if(!rules||side.tacticalLog?.closing_checked||m.minute<rules.minute||m.finished||m.pendingPenalty)return;
 const margin=side.stats.score-m.teams[1-i].stats.score;
 const state=margin>0?'ahead':margin<0?'behind':'level';
 const choice=rules[state];
 return {choice,patch:closingOptions[choice].patch,reason:'Closing plan · '+state+' at '+side.stats.score+'–'+m.teams[1-i].stats.score+' · '+choice};
}
