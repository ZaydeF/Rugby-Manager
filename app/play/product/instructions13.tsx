'use client';
import {useState} from 'react';
import type {GameMatch,Season} from '@/lib/sim/types';
import {worldPlayers} from '@/lib/world/catalog';
import {addInstruction,instructionFixture,plannedInstructions,targets} from '@/lib/world/instructions13';
import {cancelInstruction,triggerLabel,triggers,type Instruction} from '@/lib/sim/instructions13';
import './instructions13.css';

type Props={s:Season;mutate:(f:(s:Season)=>void)=>void};
const tips={
 Finish:'Bring on your finisher at the first legal opportunity from this minute.',
 Protect:'Count playing time, excluding time in the bin. A medical limit takes precedence.',
 Scrum:'Refresh the front row if your side has lost this many scrums on its own feed.',
 Defend:'Send on your chosen defender while ahead by no more than this margin.',
 Reserve:'Keep this player for medical cover. Choose 80 for the whole match, including extra time.'
};
export default function Instructions13({s,mutate,expanded}:Props&{expanded?:boolean}){
 const [kind,choose]=useState<Instruction['kind']>('Finish'),[minute,time]=useState(55),
 [threshold,limit]=useState(1),[incoming,pick]=useState(''),[starter,replace]=useState(''),[error,warn]=useState('');
 const f=instructionFixture(s);
 if(!f||s.activeMatch)return expanded?<section className="orders13">Set instructions before kick-off for your next fixture.</section>:null;
 const rows=plannedInstructions(s),players=new Map(worldPlayers(s).map(p=>[p.id,p]));
 const name=(id:string)=>players.get(id)?.name??'Unavailable player';
 const bench=s.selection.slice(15,23).filter(id=>id&&!rows.some(r=>r.into===id)
  &&(kind==='Reserve'||targets(s,id,kind==='Scrum').some(x=>!rows.some(r=>r.out===x.id))));
 const into=bench.includes(incoming)?incoming:bench[0]??'';
 const options=targets(s,into,kind==='Scrum').filter(x=>!rows.some(r=>r.out===x.id));
 const out=kind==='Reserve'?'':options.find(t=>t.id===starter)?.id??options[0]?.id??'';
 function add(){
  const r={kind,into,out,minute,threshold};
  const problem=addInstruction({...s},r);
  if(problem){warn(problem);return}
  mutate(n=>{addInstruction(n,r)});warn('');replace('');pick('');
 }
 return <details open={expanded} className="orders13">
  <summary>Matchday instructions <span>Round {f.round} · {rows.length} planned</span></summary>
  {rows.map((r,i)=><div className="order13" key={r.into}><div>
   <b>{r.kind} · {name(r.into)}{r.out?' for '+name(r.out):''}</b>
   <small>{triggerLabel(r)}</small>
   {(!s.selection.slice(15).includes(r.into)||r.out&&!targets(s,r.into,r.kind==='Scrum').some(x=>x.id===r.out))&&<strong>Selection changed · reassign cover</strong>}
  </div><button type="button" onClick={()=>mutate(n=>{plannedInstructions(n).splice(i,1)})}>Remove</button></div>)}
  <div className="fields13">
   <label>Instruction<select value={kind} onChange={e=>{
    const k=e.target.value as Instruction['kind'];choose(k);warn('');
    time({Finish:55,Protect:50,Scrum:40,Defend:65,Reserve:80}[k]);limit(k==='Defend'?7:k==='Scrum'?2:1);
    pick('');replace('');
   }}>{triggers.map(k=><option key={k}>{k}</option>)}</select></label>
   <label>Replacement<select value={into} onChange={e=>{pick(e.target.value);replace('');warn('')}}>
    {bench.map(id=><option key={id} value={id}>{s.selection.indexOf(id)+1} · {name(id)}</option>)}</select></label>
   {kind!=='Reserve'&&<label>Replacing<select value={out} onChange={e=>replace(e.target.value)}>
    {options.map(x=><option key={x.id} value={x.id}>{x.i+1} · {name(x.id)} · {x.fit.label}</option>)}</select></label>}
   <label>{kind==='Protect'?'Minutes played':kind==='Reserve'?'Release at':'From minute'}<input type="number" min={1} max={kind==='Reserve'?80:79} value={minute||''} onChange={e=>time(Number(e.target.value))}/></label>
   {(kind==='Scrum'||kind==='Defend')&&<label>{kind==='Scrum'?'Losses':'Max lead'}<input type="number" min={1} max={kind==='Scrum'?5:20} value={threshold||''} onChange={e=>limit(Number(e.target.value))}/></label>}
   <button type="button" disabled={!into} onClick={add}>Add instruction</button>
  </div>
  <small>{into?tips[kind]:'No unassigned legal cover. Check the named 23 or remove an instruction.'}</small>
  <small>Live & quick sim · Assistant holds assigned players unless needed for medical cover. Manual substitutions override plans.</small>
  {error&&<strong role="alert">{error}</strong>}
 </details>;
}

export function LiveInstructions({m,side,mutate}:{m:GameMatch;side:number;mutate?:Props['mutate']}){
 if(!m.instructions13||m.instructions13.side!==side)return null;
 const t=m.teams[side],name=(id:string)=>t.players[id]?.name??'Unavailable player';
 return <section className="orders13"><b>Matchday instructions</b>
 {m.instructions13.rows.map((r,i)=><div className="order13" key={r.into}><div>
  <b>{r.kind} · {name(r.into)}{r.out?' for '+name(r.out):''}</b>
  <small>{triggerLabel(r)}{!r.result&&r.kind==='Scrum'?' · '+t.stats.scrumsLost+' lost':''}</small>
  <span>{r.result??r.blocked??'Waiting'}</span>
 </div>{mutate&&!r.result&&!m.finished&&<button type="button" onClick={()=>mutate(n=>{
  if(n.activeMatch?.id===m.id)cancelInstruction(n.activeMatch,side,i);
 })}>Cancel</button>}</div>)}</section>;
}
