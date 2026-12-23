import {identity} from './tactics25.ts'
import {emptyBook} from './fieldbook.ts'
import type {RugbyPlan} from './rugby.ts'
export const templates=[
 {label:'Squeeze',attack:'Forward power',shape:'2-4-2',fold:'Anchor',plays:['power','midfield','exit'],sequence:['Carry tight','Carry tight','Short side'],def:'Aggressive line speed',detail:'Keep the pack connected. Repeating narrow carries leaves fewer runners wide.'},
 {label:'Stretch',attack:'Wide shape',shape:'1-3-3-1',fold:'Wrap',plays:['screen','tip','cross'],sequence:['Carry tight','Second receiver','Play wide'],def:'Drift',detail:'Fix the middle then play beyond it. Extra passes expose handling errors.'},
 {label:'Territory',attack:'Kick pressure',shape:'1-3-2-2',fold:'Hold',plays:['exit','blindside','cross'],sequence:['Base plan','Carry tight','Base plan'],def:'Drift',detail:'Use long exits and chase deep kicks. Poor kicks give away possession.'}
] as const

export function modelPlan(p:RugbyPlan,x:typeof templates[number]):RugbyPlan{
 const base=identity(p,x.attack)
 if(x.label==='Territory'){
  base.exit='Long exits'
  base.box='Rare'
  base.kicking='Territorial'
  base.attackingKick='Rare'
 }
 return {...base,defence:x.def,plays:[...x.plays],book:{...(p.book??emptyBook()),formation:x.shape,fold:x.fold,sequence:[...x.sequence],defence:x.def}}
}
