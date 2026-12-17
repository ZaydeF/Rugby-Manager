import type {Season} from '../sim/types.ts';
import {ranked} from './schedule.ts';

export function race(s:Season,id=s.teamId){
 const rows=ranked(s.standings),cut=s.world!.primary==='NPC'?8:6;
 const index=rows.findIndex(r=>r.id===id),row=rows[index];
 const inside=index<cut,other=rows[inside?cut:cut-1];
 const games=s.fixtures.filter(f=>f.round<=(cut===8?10:16)&&!f.result&&(f.home===id||f.away===id)).sort((a,b)=>a.round-b.round||a.date.localeCompare(b.date));
 const started=rows.some(r=>r.played>0),finished=!!s.finalSeeds?.length||!!s.champion;
 const gap=Math.abs(row.points-other.points);
 const status=!started?'Awaiting opening results':finished?(s.champion===id?'Champions':inside?'Qualified for finals':'Outside the finals'):
 gap?gap+' pt'+(gap===1?'':'s')+(inside?' clear of ':' behind ')+other.name:
 (inside?'Inside':'Outside')+' on tiebreak · level with '+other.name;
 return {rows,cut,index,row,inside,other,games,status,finished,started};
}
