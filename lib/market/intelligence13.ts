import type {Season} from '../sim/types.ts';
import type {Thread} from './types.ts';
import type {SquadRole} from '../management/types.ts';
import {catalog, worldPlayers} from '../world/catalog.ts';
import {incumbent} from '../world/living.ts';
import {isSeniorAvailable} from '../future/catalog.ts';
import {POSITION_TARGET, POSITION_MIN, EXPECTED_STARTS, MANAGEMENT} from '../management/config.ts';
import {active} from './state.ts';
import {movedInWindow} from './reputation.ts';

const teams = new Map(catalog.teams.map(t=>[t.id,t]));
const seats:Record<string,number>={prop:2, hooker:1, lock:2, loose_forward:3, scrum_half:1, fly_half:1, center:2, outside_back:3};
export const roleStarts=(role:SquadRole)=>EXPECTED_STARTS[role];
const lastDay=(t:Thread)=>t.messages.at(-1)?.day ?? -1;

function outcome(t:Thread){
  const reason=t.messages.at(-1)?.text ?? '';
  if(reason==='You ended this negotiation.') return 'Ended by you';
  if(t.stage==='expired') return 'Expired';
  if(t.stage==='withdrawn') return reason.includes('has committed to')?'Signed elsewhere':'Withdrawn';
  if(/selling club/i.test(reason)) return 'Club refused';
  if(/player.*(role|expectations)/i.test(reason)) return 'Player declined';
  return 'Rejected';
}

// Use appearances rather than last teamId for split seasons. No inferred club
// history from names, academy origin or real-life affiliations.
export function formerPlayers13(s:Season, club=s.teamId){
  const w=s.world!, comp=teams.get(club)?.competition;
  const past=new Map<string,{apps:number;year:number}>();
  function add(id:string,year:number,apps=0){
    const row=past.get(id);
    past.set(id,{apps:(row?.apps??0)+apps,year:Math.max(year,row?.year??0)});
  }
  for(const [key,stats] of Object.entries(w.stats)){
    const [year,competition,extra]=key.split('-');
    if(competition!==comp||extra||+year>s.year) continue;
    for(const [id,line] of Object.entries(stats)){
      const apps=line.clubApps?.[club]??(!line.clubApps&&line.teamId===club?line.apps:0);
      if(apps>0) add(id,+year,apps);
    }
  }
  for(const t of s.management!.transfers) if(t.from===club&&t.to!==club) add(t.playerId,t.year);
  for(const m of w.living?.moves??[]) if(m.club===club&&m.kind==='Released') add(m.id,m.year);
  const current=new Map(w.memberships.filter(r=>r.active&&r.season===s.year&&r.competition===comp).map(r=>[r.playerId,r.teamId]));
  const games=s.fixtures.filter(f=>!f.result&&(f.home===club||f.away===club)).sort((a,b)=>a.round-b.round);
  return [...past].flatMap(([id,history])=>{
    const contract=s.management!.players[id]?.clubId;
    const registered=current.get(id);
    if(registered===club||contract===club||w.provincialContracts?.[id]?.clubId===club&&w.provincialContracts[id].endYear>s.year) return [];
    const retired=!!(w.players[id]?.retired||s.future?.retired[id]);
    const now=retired?null:registered??contract??null;
    const next=games.find(f=>f.home===now||f.away===now);
    return [{id,...history,now,retired,next}];
  }).sort((a,b)=>(a.next?.round??Infinity)-(b.next?.round??Infinity)||b.apps-a.apps||b.year-a.year);
}

export function intelligence13(s:Season){
  const w=s.world!, m=s.management!, market=s.market;
  const players=new Map(worldPlayers(s).map(({id,name,position})=>[id,{id,name,position}]));
  const threads=market?.threads??[], live=threads.filter(active);
  const own=new Set<string>(), roster=new Map<string,Set<string>>();
  const depth=new Map<string,string[]>();
  const key=(club:string,pos:string)=>club+':'+pos;
  const retired=(id:string)=>!!(w.players[id]?.retired||s.future?.retired[id]);
  for(const r of w.memberships){
    if(!r.active||r.season!==s.year||retired(r.playerId)) continue;
    const ids=roster.get(r.teamId)??new Set<string>();
    if(ids.has(r.playerId)) continue;
    ids.add(r.playerId);roster.set(r.teamId,ids);
    if(r.teamId===s.teamId) own.add(r.playerId);
    const k=key(r.teamId,players.get(r.playerId)?.position??'');
    const group=depth.get(k)??[];group.push(r.playerId);depth.set(k,group);
  }
  const group=(club:string,pos:string)=>depth.get(key(club,pos))??[];
  const end=(id:string,club:string)=>{
    const c=m.players[id],p=w.provincialContracts?.[id];
    return c?.clubId===club?c.contractEnd:p?.clubId===club?p.endYear:undefined;
  };
  const exiting=(id:string,club:string)=>!!market?.retirementNotices[id]||
    (club===s.teamId&&!!s.managerPlans?.releaseAtExpiry.includes(id))||
    (w.provincialContracts?.[id]?.clubId===club&&!!w.provincialContracts[id].release);
  const offers=live.filter(t=>t.buyer!==t.seller);
  const needs=catalog.teams.flatMap(team=>{
    const club=team.id,coach=incumbent(s,club);
    const size=roster.get(club)?.size??0;
    const signed=m.transfers.filter(t=>t.kind==='Signing'&&t.year===s.year&&t.to===club).length;
    return Object.entries(POSITION_TARGET).map(([position,target])=>{
      const ids=group(club,position),count=ids.length;
      const bids=offers.filter(t=>t.buyer===club&&players.get(t.playerId)?.position===position);
      const incumbents=ids.map(id=>{
        const expiry=end(id,club), line=w.stats[s.year+'-'+team.competition]?.[id];
        const starts=line?.teamId===club&&(!line.clubApps||line.clubApps[club]===line.apps)?line.starts:0;
        return {id,expiry,starts,leaving:exiting(id,club),risk:(expiry??Infinity)<=s.year||exiting(id,club)};
      }).sort((a,b)=>b.starts-a.starts);
      const risk=incumbents.filter(p=>p.risk).length;
      const starters=incumbents.slice(0,seats[position]).filter(p=>p.starts>0&&p.risk).length;
      const gap=Math.max(0,target-count),projected=Math.max(0,target-count+risk);
      const short=count<POSITION_MIN[position];
      const label=bids.length?'Active bid':short?'Below minimum':gap?'Cover gap':starters?'Starter at risk':projected?'Renewal risk':'Covered';
      const route=count<seats[position]?'Starting vacancy':starters?'Potential starts':gap?'Rotation cover':projected?'Depth if unsigned':'Competition';
      return {club,position,target,count,risk,starters,projected,gap,short,label,route,bids,incumbents,
        style:coach.vacant?'Coach vacancy':coach.style,full:size>=MANAGEMENT.maxSquad,
        limit:club!==s.teamId&&signed>=3};
    });
  }).sort((a,b)=>b.bids.length-a.bids.length||Number(b.short)-Number(a.short)||b.gap-a.gap||b.starters-a.starters||b.projected-a.projected);

  const tracked=new Set([...market?.shortlist??[],...threads.filter(t=>t.buyer===s.teamId&&active(t)).map(t=>t.playerId)]);
  type Signal={id:string;club:string;scope:'Squad'|'Target'|'League';source:'Offer'|'Monitoring'|'Recorded interest';bid?:Thread;ourRole?:SquadRole};
  const myRoles=new Map(live.filter(t=>t.buyer===s.teamId).map(t=>[t.playerId,t.terms.role]));
  const signals=new Map<string,Signal>();
  function signal(id:string,club:string,source:Signal['source'],bid?:Thread){
    if(!teams.has(club)||club===s.teamId||retired(id)||!players.has(id)||roster.get(club)?.has(id)||m.players[id]?.clubId===club) return;
    if(!bid&&(movedInWindow(s,id)||market?.retirementNotices[id]))return;
    signals.set(key(club,id),{id,club,scope:own.has(id)?'Squad':tracked.has(id)?'Target':'League',source,bid,ourRole:myRoles.get(id)});
  }
  for(const [id,clubs] of Object.entries(w.interest)) for(const club of clubs)signal(id,club,'Recorded interest');
  for(const [id,person] of Object.entries(w.room?.people??{})) if(person.rival&&own.has(id))signal(id,person.rival,'Monitoring');
  for(const t of offers)signal(t.playerId,t.buyer,'Offer',t);
  const rank={Squad:0,Target:1,League:2};
  const interest=[...signals.values()].sort((a,b)=>rank[a.scope]-rank[b.scope]||Number(!!b.bid)-Number(!!a.bid)||(a.bid?.expires??Infinity)-(b.bid?.expires??Infinity));
  const completed=new Map(threads.filter(t=>t.stage==='completed').map(t=>[t.id,t]));
  const moves=m.transfers.filter(t=>t.kind==='Signing').map(t=>({
    ...t,role:completed.get(t.id)?.terms.role,watched:market?.shortlist.includes(t.playerId)??false
  })).reverse();
  // Older careers can contain pre-thread negotiations. Do not attach a
  // same-year destination to an undated rejection from that format.
  const legacy=m.negotiations.filter(t=>t.clubId===s.teamId&&t.status==='rejected'&&!threads.some(q=>q.id===t.id)).map(t=>({
    id:t.id,playerId:t.playerId,year:t.year,role:t.role,reason:t.message,
    result:t.message.startsWith('The player expects')?'Player declined':t.message.startsWith('The selling club')?'Club refused':'Rejected',
    destination:moves.findLast(x=>x.playerId===t.playerId&&x.year>t.year),
    now:retired(t.playerId)?null:m.players[t.playerId]?.clubId,retired:retired(t.playerId)
  }));
  const history=threads.filter(t=>t.buyer===s.teamId&&!active(t)&&t.stage!=='completed').map(t=>{
    // A current employer is not proof that this club won a specific negotiation.
    const destination=moves.findLast(x=>x.playerId===t.playerId&&
      (x.year>t.year||x.year===t.year&&completed.has(x.id)&&lastDay(completed.get(x.id)!)>=lastDay(t)));
    return {id:t.id,playerId:t.playerId,year:t.year,role:t.terms.role,reason:t.messages.at(-1)?.text,
      result:outcome(t),destination,now:retired(t.playerId)?null:m.players[t.playerId]?.clubId,retired:retired(t.playerId)};
  }).reverse().concat(legacy.reverse()).sort((a,b)=>b.year-a.year);
  const former=formerPlayers13(s);
  return {players,needs,interest,history,moves,former,own};
}


// A shortlist of leads, not a promise the selling club will accept. Rank on
// observable senior form, damp small samples and keep competitions labelled.
export function replacements13(s:Season,board:ReturnType<typeof intelligence13>,position:string){
  const w=s.world!,m=s.management!,market=s.market;
  const clubs=new Map(board.needs.filter(n=>n.position===position).map(n=>[n.club,n]));
  const own=clubs.get(s.teamId);
  const blocked=new Set(board.needs.filter(n=>n.short).map(n=>n.club));
  const wanted=new Set(market?.shortlist);
  const risk=new Set(board.interest.filter(t=>t.scope==='Squad').map(t=>t.id));
  return [...board.players.values()].flatMap(({id,position:pos})=>{
    const c=m.players[id];
    if(pos!==position||!c||w.players[id]?.retired||market?.retirementNotices[id]||!isSeniorAvailable(s,id,s.teamId))return [];
    const club=c.clubId,comp=club?teams.get(club)?.competition:undefined;
    const internal=board.own.has(id);
    if(internal&&(risk.has(id)||own?.incumbents.some(p=>p.id===id&&p.leaving)))return [];
    if(!internal&&(club===s.teamId||movedInWindow(s,id)||comp==='SR'&&w.primary==='NPC'))return [];
    const promotion=comp==='NPC'&&w.primary==='SR';
    const seller=club?clubs.get(club):undefined;
    if(!internal&&club&&!promotion&&(blocked.has(club)||(seller?.count??0)<=POSITION_MIN[position]))return [];
    const thread=market?.threads.findLast(t=>t.buyer===s.teamId&&t.playerId===id);
    const talking=thread&&active(thread);
    const cooling=thread&&['rejected','withdrawn'].includes(thread.stage)&&market!.day-lastDay(thread)<3;
    const route=internal?'In squad':talking?'In talks':!club?'Free agent':promotion?'NPC step up':c.listed?'Listed':c.contractEnd<=s.year?'Expiring':'Under contract';
    const status=internal?'Compare':talking?'Inbox':own?.full?'Squad full':cooling?'Cooling off':
      m.phase==='offseason'?(market?.windowDay??0)>=42?'Window closed':'Open':club&&!promotion?'Offseason':'Open';
    const competition=internal?w.primary:comp??w.primary;
    const line=w.stats[s.year+'-'+competition]?.[id];
    const minutes=line?.minutes??0,rating=line?.apps?line.ratings/line.apps:null;
    const form=rating===null?0:(rating-6.5)*minutes/(minutes+240);
    return [{id,club:internal?s.teamId:club,competition,route,status,minutes,rating,form,watched:wanted.has(id),
      bids:board.interest.filter(t=>t.id===id&&t.bid).length}];
  }).sort((a,b)=>Number(b.watched)-Number(a.watched)||b.form-a.form||b.minutes-a.minutes);
}
