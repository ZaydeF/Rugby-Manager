import type {Season} from '../sim/types.ts'
import type {WorldPlayer} from './types.ts'
import {aggregate,registration} from './catalog.ts'
import {initialSkills} from './development.ts'
import {freshCondition} from '../sim/selection.ts'

export function addPlayer(s:Season,p:WorldPlayer){const w=s.world!,v=initialSkills(p,s.seed);w.players[p.id]=v;s.condition[p.id]=freshCondition();s.management!.players[p.id]={clubId:registration(s,p.id,'SR')?.teamId??registration(s,p.id,'NPC')?.teamId??null,ability:p.ca,attributes:aggregate(v.rich),potential:p.paCentre,birthDate:p.dob,birthSource:p.ageSource,salary:Math.round(Math.max(18000,(p.ca-40)**2*220*(registration(s,p.id,'SR')?1:.22))),contractEnd:s.year+2,role:p.ca>85?'Star':p.ca>75?'Regular':'Development',focus:'Balanced',development:[],lastConcernYear:0,listed:false};}
