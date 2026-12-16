import type {GameMatch} from '@/lib/sim/types';
export function ScoreTrace({m}:{m:GameMatch}){
 const end=Math.max(80,m.minute),scale=Math.max(10,...m.events.map(e=>Math.abs(e.score[0]-e.score[1])));
 const x=(minute:number)=>minute*500/end;
 let path='M0 35',last=0;
 const changes=m.events.filter(e=>{const diff=e.score[0]-e.score[1];if(diff===last)return false;last=diff;path+=' H'+x(e.minute)+' V'+(35-30*diff/scale);return true});
 return <div className="d-trace"><header>Score margin · home above the line <b>{last===0?'Level':m.teams[last>0?0:1].name+' +'+Math.abs(last)}</b></header>
 <svg viewBox="0 0 500 73" role="img" aria-label="Home minus away points over time">
 <path d="M0 35H500 M125 0V70 M250 0V70 M375 0V70" stroke="#3b5066" strokeDasharray="4 3"/>
 <path d={path+' H'+x(m.minute)} fill="none" stroke="#74ead1" strokeWidth="2"/>
 {changes.map(e=><circle key={e.id} cx={x(e.minute)} cy={35-30*(e.score[0]-e.score[1])/scale} r="3" fill="#eee"><title>{Math.floor(e.minute)}′ · {e.score.join('–')} · {e.text}</title></circle>)}
 </svg><footer><span>KO</span><span>{end/2}′</span><span>{end}′</span></footer></div>
}
