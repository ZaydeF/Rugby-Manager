import {goalSkills,projectGrowth} from '../club/identity.ts';
import type {Season} from '../sim/types.ts';
import {catalog,enrich,aggregate,average,KEY,worldPlayers,worldAge,ledger} from './catalog.ts';
import type {WorldPlayer,CareerSkills,Competition} from './types.ts';
export const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
export function roll(seed:number,key:string){let n=seed>>>0;for(const c of key)n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;n^=n>>>16;n=Math.imul(n,2246822507)>>>0;n^=n>>>13;return (n>>>0)/4294967296;}
export function initialSkills(p:WorldPlayer,seed:number):CareerSkills{const r=(key:string)=>roll(seed,p.id+key);let pa=p.paCentre+(r('pa1')+r('pa2')-1)*(p.paMax-p.paMin)*(.45+p.volatility*.35);if(r('outcome')<p.boom)pa=p.paCentre+(p.paMax-p.paCentre)*r('boom');else if(r('outcome')>1-p.bust)pa=p.paMin+(p.paCentre-p.paMin)*r('bust');return {rich:enrich(p.rich),savePA:clamp(pa,Math.max(p.ca,p.paMin),p.paMax),traits:{professionalism:.65+r('professionalism')*.5,adaptability:.7+r('adaptability')*.45,durability:.65+r('durability')*.5,consistency:.75+r('consistency')*.4,drive:.65+r('drive')*.5},reputation:p.reputation,caps:0,debut:null,retired:false,development:[],milestones:[]};}
const peak:Record<string,number>={prop:30,hooker:29,lock:29,loose_forward:27,scrum_half:29,fly_half:30,center:27,outside_back:26};
// Stable across seasons. A delayed growth window trades early progress for later opportunity.
export function growthWindow(seed:number,id:string,age:number){
 const draw=roll(seed,'window:'+id);
 if(age>=28)return 1;
 if(draw<.22)return age<22?.7:age<24?1.18:1.65;
 if(draw>.78)return age<22?1.23:age<24?.85:.66;
 return 1;
}
export function develop(s:Season,comp:Competition,checkpoint:'mid'|'end'='end'){const w=s.world!,key=`develop-${s.year}-${comp}-${checkpoint}`;if(w.processed.includes(key))return;w.processed.push(key);
 // Aged out of U21 but not established: one home-club training block per season.
 // No fabricated minutes or second credit for dual registrations.
 const registered=new Map(w.memberships.filter(m=>m.active&&m.season===s.year&&m.competition===comp).map(m=>[m.playerId,m.teamId]))
 for(const p of worldPlayers(s)){const v=w.players[p.id],c=s.management!.players[p.id];if(v.retired)continue;const a=worldAge(s,p);if(a===null)continue;const stats=ledger(s,comp,p.id),minutes=stats?.minutes??0,youth=ledger(s,`${comp}-U21`,p.id),youthMinutes=(youth?.minutes??0)*clamp(1-Math.abs(c.ability-58)/40,.15,1),repMinutes=comp==='NPC'?(['Test','Tour','XV'] as const).reduce((n,k)=>n+(ledger(s,k,p.id)?.minutes??0)*(k==='Test'?1.15:1)/.82*clamp(1-Math.abs(c.ability-88)/50,.25,1),0):0,effectiveMinutes=minutes+youthMinutes*(.6/(comp==='SR'?1:.82))+repMinutes,form=effectiveMinutes>0?((stats?.apps?stats.ratings/stats.apps:6.5)*minutes+(youth?.apps?youth.ratings/youth.apps:6.5)*(effectiveMinutes-minutes-repMinutes)+(repMinutes?(['Test','Tour','XV'] as const).reduce((n,k)=>{const r=ledger(s,k,p.id);return n+(r?.apps?r.ratings/r.apps:6.5)*(r?.minutes??0)},0)/Math.max(1,(['Test','Tour','XV'] as const).reduce((n,k)=>n+(ledger(s,k,p.id)?.minutes??0),0))*repMinutes:0))/effectiveMinutes:6.5,ageFactor=a<21?2.1:a<24?1.65:a<27?.8:a<30?.35:.1,headroom=Math.max(0,v.savePA-c.ability),quality=comp==='SR'?1:.82,challenge=clamp(1-Math.abs(c.ability-(comp==='SR'?78:67))/55,.35,1),opportunity=(1-Math.exp(-effectiveMinutes/430)),performance=clamp(.8+(form-6.5)*.22,.4,1.3),trait=(v.traits.professionalism+v.traits.drive+v.traits.adaptability)/3,variance=.55+roll(s.seed,key+p.id)*.9;
 let change=Math.min(headroom,growthWindow(s.seed,p.id,a)*ageFactor*(.035+opportunity*(.8+headroom*.32))*quality*challenge*performance*trait*variance*Math.min(1,headroom/4));
 const breakout=a<24&&headroom>12&&minutes>550&&form>7.1&&roll(s.seed,'breakout'+key+p.id)<.09;
 if(breakout)change=Math.min(headroom,change*1.7);
 const club=s.management!.players[p.id].clubId,staff=club?s.coaching?.clubs[club]?.staff:undefined;
 const forwards=['prop','hooker','lock','loose_forward'].includes(p.position);
 const unit=staff?.find(c=>c.role===(forwards?'Forwards coach':'Backs/skills coach'));
 const youthLead=staff?.find(c=>c.role==='Head of Youth Development');
 const youthShare=a<24?Math.min(.65,youthMinutes/Math.max(1,effectiveMinutes)):0;
 const teaching=(unit?.coaching??10)*(1-youthShare)+(youthLead?.youth??10)*youthShare;
 const bridge=a>=21&&a<=23&&club&&registered.get(p.id)===club&&
 !s.condition[p.id]?.injuryWeeks&&w.readiness?.[p.id]?.plan!=='Recovery'?
 Math.min(1.35,headroom*.085)*(.75+.25*trait)*(.7+.3*opportunity):0
 change+=bridge;
 change*=.85+teaching*.015;change*=clamp(1-((stats?.injuryWeeks??0)+(youth?.injuryWeeks??0))*.016,.55,1);const project=projectGrowth(s,p.id,comp);const lead=w.classes?.some(b=>b.focus===p.id&&s.year>=b.year&&s.year<=b.year+1)&&comp===w.primary&&club===s.teamId;
 const pivot=w.classes?.find(b=>b.journeys?.[p.id]?.pivot)?.journeys?.[p.id]?.pivot;
 if(pivot&&comp===w.primary)change*=.8;
 const scholarship=lead?Math.min(1,effectiveMinutes/320)*.2*(youthLead?.youth??10)/20:0;
 const pairing=w.room?.people[p.id],teacher=pairing?.mentor&&w.players[pairing.mentor]
 const mentoring=teacher&&comp===w.primary&&change>0?Math.min(.09,(pairing?.sessions??0)*.013*teacher.traits.professionalism):0
 change=Math.min(headroom,change*(1+project+scholarship+mentoring));if(checkpoint==='mid'||w.processed.includes(`develop-${s.year}-${comp}-mid`))change*=.5;const old=c.ability,changes:Record<string,number>={};const keys=KEY[p.position]??['work_rate'];const physical=['pace','acceleration','agility','power','stamina'];
 if(a>(peak[p.position]??28)-1){const decline=Math.max(0,a-(peak[p.position]??28)+roll(s.seed,key+'age'+p.id)*3-2)*.14*(1.4-v.traits.durability*.4);change-=decline;}
 const relevant=keys.filter(k=>change<0?physical.includes(k):!(a>25&&physical.includes(k)));
 const selected=relevant.length?relevant:change<0?physical:keys;const goal=s.clubIdentity?.projects.find(x=>x.id===p.id)?.goal;const weight=(k:string)=>project>0&&goal&&change>0&&(goalSkills[goal] as readonly string[]).includes(k)?1.5:1;
 // CA responds to the weighted positional profile, anchored to the supplied baseline CA.
 const beforeMetric=average(v.rich,keys),caScale=clamp((100-p.ca)/Math.max(1,100-average(enrich(p.rich),keys)),.25,3);const weights=selected.reduce((n,k)=>n+weight(k),0)/keys.length;for(const k of selected){const delta=change*weight(k)/Math.max(.25,weights)/caScale;const next=clamp(v.rich[k]+delta,15,99);changes[k]=+(next-v.rich[k]).toFixed(2)||0;v.rich[k]=next;}
 if((stats?.injuryWeeks??0)>=10&&roll(s.seed,'injury-'+key+p.id)>.92){for(const k of ['pace','acceleration']){v.rich[k]=Math.max(15,v.rich[k]-.7);changes[k]=(changes[k]??0)-.7;}}const delta=(average(v.rich,keys)-beforeMetric)*caScale;c.ability=clamp(old+delta,30,v.savePA);c.attributes=aggregate(v.rich);
 const note=pivot&&comp===w.primary?'Position training diverted 20% of growth work.':scholarship>0?'Lead scholarship: match exposure unlocked extra youth coaching.':breakout?'Breakout campaign: strong form and regular senior minutes accelerated development.':minutes<200&&youthMinutes>150?'U21 match exposure is supporting development; senior opportunities remain the next step.':minutes<200&&a<25?repMinutes>200?'Representative minutes provided a higher-level development challenge.':'Limited senior opportunities held back development.':change<-.2?'Physical decline is beginning to outweigh technical development.':change>.7?'Regular minutes improved position-specific skills.':'Steady development; potential remains uncertain.';
 v.development.push({year:s.year,competition:comp,before:old,after:c.ability,minutes,note:note+(bridge>0?" Senior training after U21 added development work.":"")+(mentoring>0?" Mentoring supported this review.":""),changes});
 if(breakout){w.interest[p.id]=catalog.teams.filter(t=>t.competition==='SR').sort((a,b)=>roll(s.seed,a.id+p.id)-roll(s.seed,b.id+p.id)).slice(0,3).map(t=>t.id);news(s,`breakout-${key}-${p.id}`,`${p.name}: breakout campaign`,note);}
 }
}
export function news(s:Season,id:string,title:string,text:string){if(s.news.some(n=>n.id===id))return;s.news.unshift({id,title,text});s.news=s.news.slice(0,100);}
