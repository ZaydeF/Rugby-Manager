import type {GameMatch} from './types.ts';

export const triggers=['Close finish','Two tries conceded','Low condition','Penalty run'] as const;
export function intervention(before:GameMatch,m:GameMatch,enabled:readonly string[]){
 const side=m.live?.side;
 if(side===undefined||m.finished||m.live?.pause||m.pendingPenalty)return;
 const opp=1-side,t=m.teams[side];
 const close=(g:GameMatch)=>g.minute>=65&&Math.abs(g.teams[0].stats.score-g.teams[1].stats.score)<=7;
 if(enabled.includes('Close finish')&&close(m)&&!close(before))return 'Within seven points · review the closing plan.';
 const tries=m.events.filter(e=>e.kind==='try');
 if(enabled.includes('Two tries conceded')&&tries.length>=2&&tries.at(-1)!.id>=before.nextEventId&&tries.slice(-2).every(e=>e.side===opp))
 return 'Two opposition tries in succession · check defensive cover.';
 if(enabled.includes('Penalty run')&&t.stats.penalties>before.teams[side].stats.penalties){
 const recent=m.intelligence?.samples[side].filter(r=>r.minute>=m.minute-20).at(0);
 if(recent&&t.stats.penalties-recent.penalties===3)return 'Three penalties since '+Math.floor(recent.minute)+'′ · review discipline.';
 }
 if(enabled.includes('Low condition')){
 const tired=t.lineup.map(id=>t.players[id]).find(p=>!p.left&&!p.injured&&!p.sentOff&&p.condition.fatigue>=45&&before.teams[side].players[p.id]?.condition.fatigue<45);
 if(tired)return tired.name+' at '+Math.round(100-tired.condition.fatigue)+'% condition · review the bench.';
 }
}
