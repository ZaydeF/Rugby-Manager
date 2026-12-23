import type {Season} from '../sim/types.ts'
import {catalog,worldPlayers,worldAge} from './catalog.ts'
import {payroll} from '../management/state.ts'
import {POSITION_TARGET} from '../management/config.ts'
import {active,bulletin} from '../market/state.ts'
import {STRIKES,type Strike,plan} from '../sim/rugby.ts'

export function rehearse(s:Season){
 const prep=s.rugbyPreparation??={familiarity:{}}
 const key=s.year+'-'+s.round
 if(prep.appliedKey===key)return
 const plays=plan(s.rugbyPlan).plays,load=s.managerPlans?.training?.load
 for(const strike of Object.keys(STRIKES) as Strike[]){
  const i=plays.indexOf(strike),old=prep.familiarity[strike]??50
  prep.familiarity[strike]=Math.max(25,Math.min(95,old+(i<0?-4:(load==='Recovery'?4:load==='Intensive'?9:6)+(i===0?3:0))))
 }
 prep.appliedKey=key
}

// Only after the window closes. Never poach a registered or negotiating player.
export function fillVacancies(s:Season){
 const w=s.world!,m=s.management!,assigned=new Set(w.memberships.filter(x=>x.active).map(x=>x.playerId))
 const busy=new Set(s.market?.threads.filter(active).map(t=>t.playerId))
 const players=worldPlayers(s),pos=new Map(players.map(p=>[p.id,p.position]))
 const pool=players.filter(p=>!w.players[p.id].retired&&!assigned.has(p.id)&&!busy.has(p.id)&&!m.players[p.id].clubId&&!w.provincialContracts?.[p.id]&&(worldAge(s,p)??40)<=32&&m.players[p.id].ability>=64)
 const clubs=catalog.teams.filter(t=>t.competition==='SR'&&(t.id!==s.teamId||s.delegateDepth)).map(t=>({id:t.id,squad:w.memberships.filter(x=>x.teamId===t.id&&x.active),budget:m.finances[t.id].payrollCap-payroll(s,t.id)})).sort((a,b)=>a.squad.length-b.squad.length)
 for(let round=0;round<3;round++)for(const club of clubs){
 if(club.squad.length>=39)continue
 const shortages=Object.entries(POSITION_TARGET).map(([key,num])=>({key,ratio:club.squad.filter(x=>pos.get(x.playerId)===key).length/num})).sort((a,b)=>a.ratio-b.ratio)
 for(const {key,ratio} of shortages){
 if(ratio>=1.12)break
 const wage=(id:string)=>Math.max(44000,Math.round((m.players[id].ability-57)**2*240/1000)*1000)
 const p=pool.filter(p=>p.position===key&&!assigned.has(p.id)&&wage(p.id)<=club.budget).sort((a,b)=>m.players[b.id].ability-m.players[a.id].ability)[0]
 if(!p)continue
 const c=m.players[p.id];c.clubId=club.id;c.salary=wage(p.id);c.contractEnd=s.year+1;c.listed=false
 if(club.id===s.teamId)bulletin(s,'depth-'+s.year+'-'+p.id,'Assistant signed '+p.name,'Added cover at '+key.replaceAll('_',' ')+' for $'+c.salary.toLocaleString('en-NZ')+' per season through '+c.contractEnd+'.','market',p.id)
 club.budget-=c.salary
 assigned.add(p.id)
 const r={teamId:club.id,playerId:p.id,active:true,competition:'SR' as const,season:s.year,priority:1,type:'SENIOR'}
 w.memberships.push(r);club.squad.push(r)
 w.players[p.id].milestones.push(s.year+' · Signed by '+catalog.teams.find(x=>x.id===club.id)?.name)
 break
 }
 }
}
