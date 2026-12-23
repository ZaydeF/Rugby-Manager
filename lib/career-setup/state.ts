import {enableRegions} from '../world/pyramid144.ts';
import {templates,modelPlan} from '../sim/models143.ts';
import {setResponsibility} from '../club/staff.ts';
import {EMPHASES} from '../product/emphases.ts';
import {setEmphasis} from '../product/weekly.ts';
import {positionLabel} from '../product/display.ts';
import {z} from 'zod';
import type {Season} from '../sim/types.ts';
import {catalog,projected,worldPlayers,worldAge} from '../world/catalog.ts';
import {ownIds,objective,ensurePulse,addStory,boardReport,dateOf} from '../world/pulse.ts';
import {DEFAULT_RUGBY,type RugbyPlan} from '../sim/rugby.ts';
import {startScouting,advanceScouting} from '../scouting.ts';
import {plans} from '../management/plans.ts';
import {autoSelect} from '../sim/selection.ts';
import {calendarDate} from '../world/calendar.ts';
export const BACKGROUNDS=['Community player','Provincial player','Professional player','International player'] as const;
export const PROFESSIONS=['Coaching','Analysis','Recruitment','Player development'] as const;
export const IDENTITIES=['Adaptive','Territory & pressure','Power game','High tempo','Transition','Possession control'] as const;
export const PRESEASONS=['Balanced','Conditioning'] as const;
export const DUTIES=['playingPlans','training','preparation','fitness','scouting','renewals'] as const
export const setupSchema=z.object({
 regional:z.enum(["Off","Small","Standard","Large"]).optional(),
 model:z.enum(["Squeeze","Stretch","Territory"]).optional(),
 duties:z.array(z.enum(DUTIES)).max(6).optional(),
 weekly:z.enum(EMPHASES).optional(),
 split:z.enum(['4-4','5-3','6-2','7-1']).optional(),
 penalties:z.enum(['key','all','delegate']).optional(),
 version:z.literal(1),name:z.string().trim().min(1).max(80),manager:z.object({firstName:z.string().trim().min(1).max(40),lastName:z.string().trim().min(1).max(40),nationality:z.string().trim().min(1).max(60),playing:z.enum(BACKGROUNDS),profession:z.enum(PROFESSIONS)}),mode:z.enum(['Standard','Quick','Advanced']),year:z.number().int().min(2026).max(9999),seed:z.number().int().min(0).max(4294967295),teamId:z.string().min(1),expectation:z.enum(['Standard','Ambitious','Cautious']),identity:z.enum(IDENTITIES),preseason:z.enum(PRESEASONS),assistantSelection:z.boolean(),assistantSubs:z.boolean(),captain:z.string(),vice:z.string(),meeting:z.enum(['Improve every week','Push for finals','Challenge for the title'])});
export type Setup=z.infer<typeof setupSchema>;
export const careerSchema=z.object({version:z.literal(1),setup:setupSchema,started:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),legacy:z.boolean(),reputation:z.number().min(0).max(100),processed:z.array(z.string().max(100)).max(10000),focuses:z.array(z.object({position:z.string().max(40),status:z.enum(['active','complete','cancelled']),candidates:z.array(z.string()).max(3)})).max(8)});
export type CareerIdentity=z.infer<typeof careerSchema>;
export function defaults(teamId='1',seed=1):Setup{return {version:1,name:'My rugby career',regional:'Standard',manager:{firstName:'New',lastName:'Manager',nationality:'New Zealand',playing:'Community player',profession:'Coaching'},mode:'Standard',year:2027,seed,teamId,expectation:'Standard',identity:'Adaptive',preseason:'Balanced',assistantSelection:true,assistantSubs:true,captain:'',vice:'',meeting:'Improve every week'};}
export function validIdentity(s:Season){if(!s.careerIdentity)return true;return careerSchema.safeParse(s.careerIdentity).success&&catalog.teams.some(t=>t.id===s.careerIdentity!.setup.teamId)&&s.careerIdentity.focuses.every(f=>Object.keys(POSITIONS).includes(f.position)&&f.candidates.every(id=>!!s.management?.players[id]));}
export const POSITIONS:Record<string,number>={prop:2,hooker:1,lock:2,loose_forward:3,scrum_half:1,fly_half:1,center:2,outside_back:3};
export function clubAnalysis(s:Season,club=s.teamId){const ids=new Set(ownIds(s,club)),all=worldPlayers(s),squad=all.filter(p=>ids.has(p.id)),ability=(id:string)=>s.management!.players[id].ability;
 const groups=Object.entries(POSITIONS).map(([position,slots])=>{const ps=squad.filter(p=>p.position===position).sort((a,b)=>ability(b.id)-ability(a.id)||a.id.localeCompare(b.id));return {position,slots,count:ps.length,quality:ps.slice(0,slots).reduce((n,p)=>n+ability(p.id),0)/slots,ids:ps.map(p=>p.id),risk:ps.length<slots+1?'Critical':ps.length<slots*2?'Thin':'Covered'};});
 const stars=[...squad].sort((a,b)=>ability(b.id)-ability(a.id)||a.id.localeCompare(b.id)).slice(0,3),prospects=squad.filter(p=>(worldAge(s,p)??99)<23).sort((a,b)=>s.management!.players[b.id].potential-s.management!.players[a.id].potential).slice(0,3);
 const ranked=[...groups].sort((a,b)=>a.quality-b.quality),needs=[...groups].sort((a,b)=>a.count/a.slots-b.count/b.slots||a.quality-b.quality).slice(0,2);
 const projectedSquad=projected(s).players.filter(p=>p.squad_id===club),selection=autoSelect(projectedSquad,s.condition),contracts=squad.filter(p=>s.management!.players[p.id].contractEnd<=s.year+1),finance=s.management!.finances[club];
 const pack=groups.filter(g=>['prop','hooker','lock','loose_forward'].includes(g.position)),back=groups.filter(g=>!pack.includes(g)),mean=(g:typeof groups)=>g.reduce((n,x)=>n+x.quality,0)/g.length;
 return {squad,groups,stars,prospects,needs,contracts,selection,finance,strongest:ranked.at(-1)!,weakest:ranked[0],strength:stars.length?squad.map(p=>ability(p.id)).sort((a,b)=>b-a).slice(0,23).reduce((a,b)=>a+b,0)/Math.min(23,squad.length):0,recommendation:(mean(pack)>mean(back)+2?'Power game':mean(back)>mean(pack)+2?'High tempo':'Adaptive') as Setup['identity']};
}
export function identityPlan(identity:Setup['identity']):RugbyPlan{const p=structuredClone(DEFAULT_RUGBY);if(identity==='Territory & pressure')Object.assign(p,{attack:'Kick pressure',kicking:'Territorial',exit:'Long exits',backfield:'Chase pressure',risk:0});if(identity==='Power game')Object.assign(p,{attack:'Forward power',carriers:'Tight five',lineoutUse:'Maul',scrum:'Attack for penalty',tempo:0});if(identity==='High tempo')Object.assign(p,{attack:'Wide shape',lineoutBall:'Quick',tempo:2,risk:2});if(identity==='Transition')Object.assign(p,{attack:'Counterattack',receipt:'Counterattack',contest:'Compete',risk:2});if(identity==='Possession control')Object.assign(p,{attack:'Out the back',attackingKick:'Rare',risk:0,tempo:1});return p;}
// A versioned optional extension: legacy matches, player state and RNG are untouched.
export function ensureIdentity(s:Season){if(s.careerIdentity)return s.careerIdentity;const setup={...defaults(s.teamId,s.seed>>>0),year:s.year as number};return s.careerIdentity={version:1,setup,started:dateOf(s),legacy:true,reputation:40,processed:[],focuses:[]};}
export function installSetup(s:Season,value:Setup){const v=setupSchema.parse(value);if(v.mode==='Quick')v.identity=clubAnalysis(s).recommendation;if(s.activeMatch||s.fixtures.some(f=>f.result))throw Error('Setup requires a new career.');if(s.teamId!==v.teamId||s.seed!==v.seed||s.year!==v.year)throw Error('Career and setup do not match.');
 const a=clubAnalysis(s),ids=a.squad.map(p=>p.id),captain=v.captain||[...ids].filter(id=>id!==v.vice).sort((a,b)=>(s.world!.players[b].rich.leadership??50)-(s.world!.players[a].rich.leadership??50)||a.localeCompare(b))[0],vice=v.vice||[...ids].filter(id=>id!==captain).sort((a,b)=>(s.world!.players[b].rich.leadership??50)-(s.world!.players[a].rich.leadership??50)||a.localeCompare(b))[0]||'';
 if(!ids.includes(captain)||!ids.includes(vice)||captain===vice)throw Error('Select two different current squad leaders.');
 s.world!.date=calendarDate(s);
 const c:CareerIdentity={version:1,setup:{...v,captain,vice},started:dateOf(s),legacy:false,reputation:35+BACKGROUNDS.indexOf(v.manager.playing)*10,processed:[],focuses:a.needs.map(g=>({position:g.position,status:'active',candidates:[]}))};s.careerIdentity=c;
 const p=ensurePulse(s);p.captain=captain;p.vice=vice;const o=objective(s);o.target=Math.max(1,Math.min(catalog.teams.filter(t=>t.competition===s.world!.primary).length,o.predicted+(v.expectation==='Ambitious'?-1:v.expectation==='Cautious'?2:1)));
 o.youth=Math.round(o.youth*(v.expectation==='Ambitious'?1.2:v.expectation==='Cautious'?.8:1));
 if(v.regional&&v.regional!=="Off")enableRegions(s,v.regional)
 if(v.weekly)setEmphasis(s,v.weekly)
 for(const duty of new Set(v.duties))setResponsibility(s,duty,true)
 if(v.penalties)s.penaltyMode=v.penalties
 if(v.split){
  s.benchSplit=v.split
  s.selection=autoSelect(projected(s).players.filter(p=>p.squad_id===s.teamId),s.condition,v.split)
 }
 s.rugbyPlan=identityPlan(v.identity)
 const model=v.mode==='Advanced'&&templates.find(x=>x.label===v.model)
 if(model)s.rugbyPlan=modelPlan(structuredClone(DEFAULT_RUGBY),model)
 plans(s).assistantSelection=v.assistantSelection;plans(s).assistantSubs=v.assistantSubs;
 // Existing readiness plans and coaching focuses carry the programme into daily play.
 for(const id of ids){if(v.preseason==='Conditioning'&&s.world!.readiness?.[id])s.world!.readiness[id].plan='Conditioning';const ambition=v.meeting==='Challenge for the title'?1:v.meeting==='Push for finals'?6:o.predicted;const delta=ambition+3<o.predicted?-1:1;s.condition[id].morale=Math.max(0,Math.min(100,s.condition[id].morale+delta));}
 addStory(s,{id:'career-welcome',category:'Club',title:`Welcome, ${v.manager.firstName} ${v.manager.lastName}`,text:`${v.name} · ${model?model.label:v.identity}. Board target: top ${o.target}. ${v.meeting}. Bench: ${s.benchSplit??"5-3"}. Weekly focus: ${v.weekly??"Balanced"}.`,players:[captain,vice],clubs:[s.teamId],important:true});
 addStory(s,{id:'career-squad',category:'Selection',title:'Your assistant’s squad assessment',text:`Strongest group: ${positionLabel(a.strongest.position)}. Depth priorities: ${a.needs.map(g=>positionLabel(g.position)).join(', ')}. ${a.contracts.length} contracts expire by next season.`,players:a.stars.map(p=>p.id),clubs:[s.teamId],important:true});
 addStory(s,{id:'career-preseason',category:'Development',title:'Preseason programme confirmed',text:`${v.preseason} programme. ${v.preseason==='Conditioning'?'Squad conditioning plans are active.':v.preseason==='Balanced'?'Existing balanced recovery and training remain active.':'Individual coaching focuses have been set.'} Review individual needs in Fitness and Development.`,players:[],clubs:[s.teamId],important:false});
}
export function careerDay(s:Season){const c=s.careerIdentity;if(!c||c.legacy)return;const date=dateOf(s),key=`day-${date}`;if(c.processed.includes(key))return;c.processed.push(key);advanceScouting(s);const elapsed=Math.floor((Date.parse(date)-Date.parse(c.started))/86400000);
 if(elapsed>=2&&!c.processed.includes('recruitment')){c.processed.push('recruitment');addStory(s,{id:'career-recruitment',category:'Contracts',title:'Recruitment priorities are active',text:c.focuses.filter(f=>f.status==='active').map(f=>positionLabel(f.position)).join(', ')+'. Staff will commission up to three assessments per focus within the existing five-assignment limit.',players:[],clubs:[s.teamId],important:true});}
 if(elapsed>=4&&!c.processed.includes('development')){c.processed.push('development');const a=clubAnalysis(s);addStory(s,{id:'career-development',category:'Development',title:'First development briefing',text:'Review pathways and playing opportunities for these assessed prospects. Potential is an estimate, not a guarantee.',players:a.prospects.map(p=>p.id),clubs:[s.teamId],important:true});}
 if(elapsed>=2){const own=new Set(ownIds(s)),all=worldPlayers(s);for(const f of c.focuses){if(f.status!=='active'||f.candidates.length>=3)continue;const candidates=all.filter(p=>!own.has(p.id)&&p.position===f.position&&!s.future?.retired[p.id]&&!s.world!.players[p.id]?.retired&&!s.scouting?.reports[p.id]).sort((a,b)=>a.id.localeCompare(b.id));for(const p of candidates){if(Object.values(s.scouting?.reports??{}).filter(r=>r.completed===null).length>=5||f.candidates.length>=3)break;startScouting(s,p.id,p.name);f.candidates.push(p.id);}}}
 const b=boardReport(s),games=ensurePulse(s).matches.filter(m=>m.year===s.year&&[m.home,m.away].includes(s.teamId));if(!s.world?.manager)c.reputation=Math.max(0,Math.min(100,35+BACKGROUNDS.indexOf(c.setup.manager.playing)*10+(b.played?(b.confidence-65)*.15:0)+games.filter(m=>m.score[m.home===s.teamId?0:1]>m.score[m.home===s.teamId?1:0]).length*.2));
}
export function careerTasks(s:Season){const a=clubAnalysis(s),c=s.careerIdentity,p=ensurePulse(s);return [{title:'Appoint the leadership group',route:'Selection',done:!!p.captain&&!!p.vice},{title:'Resolve contracts expiring by next season',route:'Squad',done:a.contracts.length===0},{title:'Complete the first recruitment assessments',route:'Manager',done:!!c&&c.focuses.every(f=>f.status!=='active'||f.candidates.length>0&&f.candidates.every(id=>s.scouting?.reports[id]?.completed!=null))},{title:'Play your first match',route:'Matchday',done:p.matches.some(m=>[m.home,m.away].includes(s.teamId))}];}
