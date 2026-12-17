import {aiRugby,personnel,type RugbyPlan} from '../sim/rugby.ts';
import {identity} from '../sim/tactics25.ts';
import type {SimPlayer} from '../sim/types.ts';
import {roll} from './development.ts';

type Style=[RugbyPlan['attack'],RugbyPlan['defence'],RugbyPlan['backfield'],string];
// Starting design preferences, not historical claims about real clubs.
const styles:Record<string,Style>={
 '1':['Kick pressure','Drift','Deep cover','Long exits and an organised chase'],
 '2':['Balanced phase play','Aggressive line speed','Balanced','Sustain pressure through the set piece'],
 '3':['Wide shape','Blitz','Balanced','Attack space early and pressure the passer'],
 '4':['Forward power','Aggressive line speed','Chase pressure','Quick carries off a physical platform'],
 '5':['Counterattack','Drift','Deep cover','Run back loose kicks'],
 '6':['Forward power','Blitz','Balanced','Heavy traffic around the ruck'],
 '7':['Forward power','Protect edges','Chase pressure','Win collisions and defend the touchlines'],
 '8':['Balanced phase play','Drift','Balanced','Play through the midfield'],
 '9':['Kick pressure','Protect edges','Deep cover','Contest territory and keep width in defence'],
 '10':['Balanced phase play','Drift','Chase pressure','Maul from touch and attack the scrum'],
 '11':['Wide shape','Aggressive line speed','Balanced','Move quick ball to the edges'],
};
export function philosophy(id:string,seed:number){
 return styles[id]??Object.values(styles)[Math.floor(roll(seed,'philosophy:'+id)*11)];
}
export function opponentPlan(id:string,seed:number,xv:SimPlayer[],recent:number[]=[]){
 const [attack,defence,backfield]=philosophy(id,seed),u=personnel(xv);
 const base=aiRugby(xv);
 // Retain the club's style until a clear personnel mismatch or a sustained slump.
 const mismatch=attack==='Forward power'?u.handling-u.carrying:
 attack==='Kick pressure'?u.handling-(u.kicking+u.aerial)/2:
 attack==='Wide shape'||attack==='Counterattack'?u.carrying-u.handling:0;
 const reset=recent.length>=3&&recent.slice(-3).every(m=>m<0);
 const alternate=base.attack===attack?(attack==='Balanced phase play'?'Counterattack':'Balanced phase play'):base.attack;
 const p=identity(base,reset||mismatch>13?alternate:attack);
 p.defence=reset&&defence!=='Drift'?'Drift':defence;
 p.backfield=backfield;
 if(id==='10'||id==='2'){p.scrum='Attack for penalty';p.lineoutUse='Maul'}
 if(id==='1'||id==='9')p.exit='Long exits';
 if(id==='6')p.zone='Middle';
 if(id==='8')p.carriers='Centres';
 if(id==='4')p.scrum='Quick release';
 if(id==='11')p.lineoutBall='Quick';
 return p;
}

// A small preference between comparable targets; squad shortages still dominate.
export function recruitmentFit(id:string,seed:number,rich?:Record<string,number>){
 if(!rich)return 0;
 const [attack,defence]=philosophy(id,seed);
 const keys=attack==='Wide shape'?['passing','handling']:
 attack==='Counterattack'?['pace','evasion']:
 attack==='Forward power'?['power','carrying']:
 attack==='Kick pressure'?['aerial','tactical_kicking']:['work_rate','decision_making'];
 keys.push(defence==='Blitz'?'acceleration':defence==='Drift'?'decision_making':'tackling');
 return Math.min(3,Math.max(-3,(keys.reduce((a,k)=>a+(rich[k]??70),0)/keys.length-70)/5));
}
