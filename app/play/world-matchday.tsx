'use client'
import {instructionFixture} from '@/lib/world/instructions13'
import type {Season} from '@/lib/sim/types'
import {projected,catalog} from '@/lib/world/catalog'
import {worldProjected23} from '@/lib/world/match-preview'
import {aiBenchSplit} from '@/lib/world/selection'
import {matchSlots} from '@/lib/sim/positions'
import {Jersey} from './team-kit'
import {matchDue} from '@/lib/world/calendar'
import {shieldChallenge} from '@/lib/world/shield'
import DelegateMatch from './product/delegate-match'
import PlayerStars from './stars'
import {plan} from '@/lib/sim/rugby'
export default function WorldMatchday({s,onPlayer,onPlay,onQuick,onSelection,onTactics}:{s:Season;mutate:(f:(s:Season)=>void)=>void;onPlayer:(id:string)=>void;onPlay:()=>void;onQuick:()=>void;onSelection:()=>void;onTactics:()=>void}){
 const f=instructionFixture(s)
 if(!f)return <section className="panel"><h2>No upcoming match</h2><p>Review the season and prepare your next squad.</p></section>
 const data=projected(s),ready=matchDue(s)&&!s.activeMatch
 const teams=[f.home,f.away].map(team=>{
 const squad=data.players.filter(p=>p.squad_id===team),own=team===s.teamId
 return {team,name:catalog.teams.find(t=>t.id===team)?.name,slots:matchSlots(own?s.benchSplit:aiBenchSplit(squad,s.condition)),ids:own?s.selection:worldProjected23(s,f,team),squad}
 })
 const game=plan(s.rugbyPlan)
 return <div className="fixture142">
 <header>{teams.map(({team,name},i)=><strong key={team}><Jersey team={team}/>{name}<small>{i?'AWAY':'HOME'}</small></strong>)}
 <div><b>{shieldChallenge(s,f)?'RANFURLY SHIELD · ':''}{f.stage} · {f.date.slice(0,10)}</b><br/>{f.venue}</div></header>
 <div className="bar142"><button onClick={onSelection}>Edit 23</button><button onClick={onTactics}>Tactics</button><b>{ready?game.attack+' · '+game.defence:'Provisional squads · Advance to matchday to play'}</b>
 <DelegateMatch disabled={!ready} onDelegate={onQuick}/><button className="primary" disabled={!ready} onClick={onPlay}>Play match</button></div>
 <div className="sides142">{[0,15].map(start=><section key={start}>
 <h3>{start?'Replacements':'Starting XV'}</h3>
 {Array.from({length:start?8:15},(_,j)=>{const i=start+j
 return <div key={i}><b>{i+1}</b>{teams.map(({team,ids,squad,slots})=>{
 const id=ids[i],name=squad.find(p=>p.player_id===id)?.name
 return <button key={team} title={name+' · '+slots[i][0]} disabled={!id} onClick={()=>id&&onPlayer(id)}><span>{name??'Vacant'}</span>{id&&<PlayerStars s={s} id={id}/>}</button>
 })}</div>})}
 {start>0&&<p>Home on the left · Away on the right. Select a name for the player report. Opposition selection is projected.</p>}</section>)}</div></div>
}
