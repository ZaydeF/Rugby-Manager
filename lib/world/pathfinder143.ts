import type {Season} from '../sim/types.ts'
import {worldAge,worldPlayers,catalog,ledger} from './catalog.ts'
import {active} from '../market/state.ts'

export function outsideSquads(s:Season){
 const w=s.world!,other=w.primary==='NPC'?'SR':'NPC'
 const registered=new Map(w.memberships.filter(x=>x.active&&x.season===s.year).map(x=>[x.competition+x.playerId,x.teamId]))
 const talks=new Set(s.market?.threads.filter(active).map(t=>t.playerId))
 const names=new Map(catalog.teams.map(t=>[t.id,t.name]))
 return worldPlayers(s).flatMap(p=>{
  const id=p.id,c=s.management?.players[id]
  if(!c||w.players[id]?.retired||registered.has(w.primary+id))return []
  const club=registered.get(other+id)
  const status=club?other+' only':c.clubId||w.provincialContracts?.[id]?'Contracted':'Unattached'
  const evidence=[s.year,s.year-1].flatMap(year=>
   ([other,w.primary,'NPC-U21','SR-U21'] as const).map(comp=>({year,comp,line:ledger(s,comp,id,year)}))
  ).find(x=>x.line?.apps)
  return [{id,name:p.name,position:p.position,age:worldAge(s,p),club:names.get(club??'')??names.get(c.clubId??''),status,talking:talks.has(id),evidence}]
 })
}
