import {POSITION_TARGET,MANAGEMENT} from '../management/config.ts'
import {cups,validCup,unions} from './cups144.ts'
import {z} from 'zod'
import type {Season} from '../sim/types.ts'
import type {CompetitionState,WorldPlayer} from './types.ts'
import {availability,catalog,worldAge,worldPlayers} from './catalog.ts'
import {clamp,news,roll} from './development.ts'
import {namingDesk} from './player-names.ts'
import {addPlayer} from './register144.ts'
import {ensureReadiness,recordExposure,recordLayoff} from './readiness.ts'
import {active,bulletin} from '../market/state.ts'

export const districts=[
 'Auckland','Bay of Plenty','Canterbury','Counties Manukau','Hawke’s Bay','Manawatū','North Harbour','Northland','Otago','Southland','Taranaki','Tasman','Waikato','Wellington',
 ...unions
] as const
const positions=['prop','hooker','lock','loose_forward','scrum_half','fly_half','center','outside_back'] as const
const slots=[0,1,2,3,4,5,6,7,0,3,7,2,6,0,7,3,1,4,5,2]
const count=z.number().int().nonnegative()
const id=z.string().min(1).max(150)
const district=z.enum(districts)
const form=z.object({
 year:count,region:district,apps:count.max(10),minutes:count.max(800),tries:count.max(30),
 tackles:count.max(300),metres:count.max(3000),ratings:count.max(1000)
})
const local=z.object({
 name:id,position:z.enum(positions),born:count,region:district,skill:count.max(95),ceiling:count.max(99),
 cover:z.boolean().optional(),injured:count.max(6),joined:count
})
const schema=z.object({
 heart:z.array(cups).max(100).optional(),version:z.literal(1),size:z.enum(['Small','Standard','Large']),year:count,through:count.max(14),sequence:count,
 locals:z.record(id,local),regions:z.record(id,district),history:z.record(id,z.array(form).max(100)),
 following:z.array(id).max(30),reports:z.array(id).max(3),breakouts:z.array(id).max(12)
})
export type Pyramid=z.infer<typeof schema>
export type Region=typeof districts[number]
export type Line=z.infer<typeof form>

const quota={Small:10,Standard:20,Large:30}

export function validPyramid(s:Season,known:Set<string>){
 const db=s.world!.regional
 if(db===undefined)return true
 if(!schema.safeParse(db).success||db.year!==s.year)return false
 const ids=new Set(known)
 for(const [key,p] of Object.entries(db.locals)){
  if(ids.has(key)||!/^local-\d+-\d+$/.test(key)||p.skill>p.ceiling||p.joined>db.year||db.year-p.born<18||db.year-p.born>40)return false
  ids.add(key)
 }
 if(Object.values(db.locals).filter(p=>!p.cover).length>quota[db.size]*districts.length||Object.keys(db.locals).length>2000||Object.keys(db.regions).some(k=>!known.has(k)))return false
 for(const list of [db.following,db.reports,db.breakouts])if(new Set(list).size!==list.length||list.some(k=>!ids.has(k)))return false
 const seasons=db.heart??[]
 if(seasons.some((h,i)=>h.year>s.year||(i>0&&h.year<=seasons[i-1].year)||!validCup(h,h.year===s.year?ids:new Set(Object.keys(h.players)),s.seed)))return false
 return Object.entries(db.history).every(([key,rows])=>ids.has(key)&&rows.every((r,i)=>
  r.year<=s.year&&r.year>=s.world!.originYear&&(!i||rows[i-1].year<r.year)&&r.minutes<=80*r.apps&&r.ratings<=100*r.apps))
}

export function regionalNames(s:Season){
 return [...worldPlayers(s),...Object.values(s.world!.regional?.locals??{})]
}
function stock(s:Season,db:Pyramid){
 const name=namingDesk(s.seed,regionalNames(s))
 for(const region of districts){
  const existing=Object.values(db.locals).filter(x=>x.region===region)
  const vacancies=Array.from({length:quota[db.size]},(_,i)=>positions[slots[i%slots.length]])
  for(const p of existing.filter(p=>!p.cover)){const i=vacancies.indexOf(p.position);if(i>=0)vacancies.splice(i,1)}
  for(const position of vacancies){
   const key='local-'+s.year+'-'+(++db.sequence),r=(salt:string)=>roll(s.seed,key+salt)
   const age=18+Math.floor(r('age')*(existing.length?6:14))
   const skill=Math.round(39+13*r('base')+14*r('experience')+(age>23?4:0))
   const ceiling=Math.min(89,skill+Math.floor(r('headroom')*(age<=22?22:10))+(r('rare')<.025?8:0))
   db.locals[key]={name:name(key,'New Zealand'),born:s.year-age,region,position,skill,ceiling,injured:0,joined:s.year}
  }
 }
}
export function enableRegions(s:Season,size:Pyramid['size']){
 const w=s.world!
 if(w.regional||s.activeMatch)throw Error('Regional expansion needs an unexpanded career between matches.')
 const sr=w.primary==='SR'?s:w.background
 const db:Pyramid={version:1,year:s.year,size,through:w.phase==='preseason'?0:w.phase==='SR'?Math.min(14,sr.round-1):14,sequence:0,locals:{},regions:{},history:{},following:[],reports:[],breakouts:[]}
 w.regional=db
 stock(s,db)
}

// Preserve the last domestic home before inactive registrations are discarded.
export function rememberRegions(s:Season){
 const w=s.world!,db=w.regional
 if(!db)return
 for(const m of w.memberships)if(m.competition==='NPC'&&m.active){
  const region=districts[Number(m.teamId.slice(4))-1]
  if(region)db.regions[m.playerId]=region
 }
}
export function regionalRollover(s:Season){
 const w=s.world!,db=w.regional
 if(!db||db.year===s.year)return
 db.year=s.year;db.through=0;db.reports=[];db.breakouts=[]
 for(const [key,p] of Object.entries(db.locals)){
  const age=s.year-p.born,row=db.history[key]?.at(-1)
  const r=roll(s.seed,key+':age:'+s.year)
  if(age>36||age>=31&&r<(age-30)*.105){
   if(db.following.includes(key)){
    discover(s,key)
    w.players[key].retired=true
    w.players[key].milestones.push(s.year+' · Retired from regional rugby')
    bulletin(s,'regional-retire-'+key,p.name+' retires','Your tracked player ended his club career at '+age+'. His record is archived.','market',key)
    continue
   }
   delete db.locals[key];delete db.history[key]
   db.following=db.following.filter(x=>x!==key)
   continue
  }
  const gameTime=(row?.year===s.year-1?row.minutes:0)+(db.heart?.at(-1)?.year===s.year-1?db.heart.at(-1)!.players[key]?.minutes??0:0)
  const growth=age<=24&&gameTime>=240?Math.floor(1+2*r):age>=30?-Math.floor(3*r):0
  p.skill=clamp(p.skill+growth,30,p.ceiling)
  p.injured=0
 }
 stock(s,db)
 db.following=db.following.filter(k=>!w.players[k]?.retired)
}

function unplaced(s:Season){
 const w=s.world!,busy=new Set(s.market?.threads.filter(active).map(t=>t.playerId))
 const assigned=new Set(w.memberships.filter(x=>x.active).map(x=>x.playerId))
 return worldPlayers(s).filter(p=>!assigned.has(p.id)&&!w.players[p.id].retired&&!busy.has(p.id)&&
  !s.management!.players[p.id].clubId&&!w.provincialContracts?.[p.id]&&
  (w.regional!.regions[p.id]||p.nation==='New Zealand')&&(worldAge(s,p)??0)>=18)
}
export function currentLine(db:Pyramid,key:string){
 const line=db.history[key]?.at(-1)
 return line?.year===db.year?line:undefined
}
export function regionFor(s:Season,p:WorldPlayer):Region{
 return s.world!.regional!.regions[p.id]??districts[Math.floor(roll(s.seed,'district:'+p.id)*districts.length)]
}
export function regionalPool(s:Season){
 const db=s.world!.regional!
 const rows=Object.entries(db.locals).map(([key,p])=>({id:key,name:p.name,position:p.position as string,region:p.region,age:s.year-p.born,injured:p.injured,local:true}))
 for(const p of unplaced(s))rows.push({id:p.id,name:p.name,position:p.position,region:regionFor(s,p),age:worldAge(s,p)!,injured:s.condition[p.id].injuryWeeks,local:false})
 return rows
}

// Move a compact local record into the normal contract market, preserving the
// exact ID and the separate regional ledger. No contract or ability bonus.
export function discover(s:Season,key:string){
 const w=s.world!,db=w.regional!,p=db.locals[key]
 if(!p||Object.hasOwn(w.players,key))throw Error('This player is already on the senior register.')
 const template=catalog.players.find(x=>x.position===p.position&&x.ca<70)!
 const r=(tag:string)=>roll(s.seed,key+':profile:'+tag)
 const dob=p.born+'-'+String(1+Math.floor(r('month')*12)).padStart(2,'0')+'-'+String(1+Math.floor(r('day')*28)).padStart(2,'0')
 const player:WorldPlayer={
  id:key,name:p.name,position:p.position,nation:'New Zealand',eligibilityEvidence:[],
  dob,age:s.year-p.born,ageSource:'Fictional regional player',sourceOrigin:'regional_club',
  ca:p.skill,paCentre:p.ceiling,paMin:Math.max(p.skill,p.ceiling-4),paMax:Math.min(95,p.ceiling+4),
  volatility:.35,boom:.06,bust:.08,reputation:12,
  rich:Object.fromEntries(Object.entries(template.rich).map(([k,value])=>[k,clamp(value+p.skill-template.ca+10*r(k)-5,20,92)]))
 }
 w.generated.push(player)
 addPlayer(s,player)
 const c=s.management!.players[key]
 c.salary=0;c.contractEnd=s.year
 const condition=s.condition[key]
 condition.sharpness=Math.min(78,40+evidence(db,key)*4)
 if(p.injured){
  condition.injuryWeeks=p.injured;condition.injuryName='Club rugby injury'
  recordLayoff(s,key)
 }
 ensureReadiness(s)
 w.players[key].milestones.push(s.year+' · Scouted in '+p.region+' club rugby')
 db.regions[key]=p.region
 delete db.locals[key]
}
export function followLocal(s:Season,key:string){
 const db=s.world!.regional!
 if(db.following.includes(key)){db.following=db.following.filter(k=>k!==key);return}
 if(db.following.length>=30||(!db.breakouts.includes(key)&&!db.reports.includes(key)&&!regionalPool(s).some(x=>x.id===key)))throw Error('Check the player and your 30 watch places.')
 db.following.push(key)
}
export function evidence(db:Pyramid,key:string){
 const h=db.heart?.at(-1)
 return (currentLine(db,key)?.apps??0)+(h?.year===db.year?h.players[key]?.apps??0:0)
}
export function requestFile(s:Season,key:string){
 const db=s.world!.regional!
 if(s.activeMatch||!db.locals[key]||db.reports.length>=3||evidence(db,key)<3)
  throw Error('A regional referral needs three appearances and a free assessment place.')
 discover(s,key)
 db.reports.push(key)
 const list=s.market!.shortlist
 if(!list.includes(key)&&list.length<1000)list.push(key)
 bulletin(s,'local-'+key,'Regional referral · '+worldPlayers(s).find(p=>p.id===key)!.name,
  'A full player file is available. Scout before making an offer. The player is available to rivals too.','market',key)
}

function appearance(s:Season,key:string,region:Region,position:string,ability:number,round:number,date:string){
 const db=s.world!.regional!,local=db.locals[key],q=s.condition[key]
 const r=(label:string)=>roll(s.seed,[s.year,round,key,label].join(':'))
 const previous=db.history[key]?.at(-1)
 if(local?.injured){local.injured--;return}
 if(!local){
  const recent=s.world!.readiness?.[key]?.matches??[]
  if(!q||availability(s,key)!=='AVAILABLE'||recent.some(x=>Math.abs(Date.parse(date)-Date.parse(x.date))<6*86400000))return
 }
 if(r('pick')>clamp(.74+(ability-54)*.012,.52,.96))return
 const starts=r('start')<clamp(.63+(ability-54)*.025,.35,.96)
 const minutes=starts?52+Math.floor(29*r('mins')):10+Math.floor(25*r('mins'))
 const fraction=minutes/80,forward=['prop','hooker','lock','loose_forward'].includes(position)
 const tries=Number(r('try')<(forward?.17:.33)*fraction)+Number(r('double')<.045*fraction)
 const tackles=Math.round(fraction*(forward?5+14*r('def'):1+9*r('def')))
 const metres=Math.round(fraction*(forward?4+42*r('attack'):10+96*r('attack')))
 const rating=clamp(Math.round(64+(ability-54)*.55+(r('day')-.5)*18+tries*5+tackles*.22+metres*.025),42,98)
 const line=previous?.year===s.year?previous:{year:s.year,region,apps:0,minutes:0,tries:0,tackles:0,metres:0,ratings:0}
 if(line!==previous)(db.history[key]??=[]).push(line)
 line.apps++;line.minutes+=minutes;line.tries+=tries;line.metres+=metres;line.tackles+=tackles;line.ratings+=rating
 if(!local){
  recordExposure(s,key,'club-'+s.year+'-'+round,date,minutes,'Club')
  q.fatigue=clamp(q.fatigue+12*fraction,0,100)
 }
 if(r('injury')<.024*fraction){
  const weeks=1+Math.floor(r('layoff')*5)
  if(local)local.injured=weeks
  else{q.injuryWeeks=weeks;q.injuryName='Club rugby injury';recordLayoff(s,key)}
 }
}

export function regionalRound(s:Season,c:CompetitionState){
 const db=s.world!.regional,round=c.round
 if(!db||c.competition!=='SR'||round<=db.through||round>14)return
 const date=c.fixtures.find(f=>f.round===round)?.date.slice(0,10)
 if(!date)return
 db.through=round
 if(round<5)return
 for(const [key,p] of Object.entries(db.locals))appearance(s,key,p.region,p.position,p.skill,round,date)
 for(const p of unplaced(s))appearance(s,p.id,regionFor(s,p),p.position,s.management!.players[p.id].ability,round,date)
 if(round!==9&&round!==14)return
 // Equal access: the best supported performances are discoverable by every
 // recruiter. Neither PA nor a human watchlist contributes to the ranking.
 const rank=Object.keys(db.locals).flatMap(key=>{
  const row=currentLine(db,key)
  return row&&row.apps>=3&&row.minutes>=150?[{key,score:(row.ratings+130)/(row.apps+2)}]:[]
 }).sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key))
 const names:string[]=[]
 for(const {key} of rank.slice(0,5)){
  const p=db.locals[key]
  names.push(p.name+' ('+p.region+')')
  discover(s,key)
  db.breakouts.push(key)
 }
 if(names.length){
  const text=names.join(', ')+'. View their regional record under Recruitment → Regional rugby.'
  news(s,'regional-'+s.year+'-'+round,'Regional scouting round-up',text)
  bulletin(s,'regional-'+s.year+'-'+round,'Regional discoveries · '+s.year,text,'market')
 }
}

// Invite bids for proven club performers ahead of the provincial season.
// The normal market owns negotiations, rival bids and completion checks.
export function provincialTargets(s:Season,heart=false){
 const db=s.world!.regional!,w=s.world!,m=s.management!
 const targets:{id:string;buyer:string;score:number}[]=[]
 const positions=new Map(worldPlayers(s).map(p=>[p.id,p.position]))
 const line=(id:string)=>heart?db.heart?.at(-1)?.players[id]:currentLine(db,id)
 const candidates=unplaced(s).filter(p=>{
  const row=line(p.id)
  return row&&row.minutes>=240&&row.ratings/row.apps>=69&&m.players[p.id].ability>=54&&
   !s.condition[p.id].injuryWeeks&&!s.market?.retirementNotices[p.id]&&
   s.market?.windowMoves?.[p.id]!==s.year
 })
 for(const team of catalog.teams.filter(t=>t.competition==='NPC'&&t.id!==s.teamId)){
  const squad=w.memberships.filter(r=>r.teamId===team.id&&r.active)
  if(squad.length>=MANAGEMENT.maxSquad)continue
  for(const p of candidates){
   const row=line(p.id)!
   const depth=squad.filter(x=>positions.get(x.playerId)===p.position&&m.players[x.playerId].ability>=58).length
   const deficit=POSITION_TARGET[p.position]-depth
   if(deficit<=0)continue
   const home=regionFor(s,p)===districts[Number(team.id.slice(4))-1]
   const score=deficit*2+(home?6:0)+row.ratings/row.apps+(worldAge(s,p)!<24?3:0)
   targets.push({id:p.id,buyer:team.id,score})
  }
 }
 return targets.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id))
}
