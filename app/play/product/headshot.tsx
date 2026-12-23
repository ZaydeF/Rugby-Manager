import {roll} from '@/lib/world/development';

// Stable across trials, transfers and reloads. Appearance never affects the simulation.
export function Headshot({seed,id}:{seed:number;id:string}){
 const r=(key:string)=>roll(seed,id+':portrait:'+key);
 const pick=(key:string,list:string[])=>list[Math.floor(r(key)*list.length)];
 const skin=pick('tone',['#f3c3a1','#da9873','#bd7950','#a96442','#84482e','#693927','#e4aa7e']);
 const hair=pick('hair',['#241d20','#161a21','#432b22','#12151a','#352629','#68432d']);
 const top=pick('cut',[
 'M22 43Q16 9 50 9T78 43L71 27Q50 23 29 27Z',
 'M22 43Q14 31 20 20L14 19Q32 18 42 5L42 10Q75 0 79 27L77 44L70 26Q43 35 29 24Z',
 'M22 44Q10 40 16 32Q7 21 20 18Q19 8 32 11Q38 1 48 7Q59 0 66 10Q78 7 79 19Q91 23 84 32Q90 40 77 44L71 29Q60 32 55 26Q47 33 37 28L28 31Z',
 'M22 46L19 23Q19 14 28 14L30 9L70 9L71 14Q82 13 80 26L77 45L71 25H29Z',
 'M22 42Q15 14 50 13Q82 12 78 43L73 31Q47 11 26 34Z'
 ]);
 const iris=pick('eyes',['#25212a','#563827','#465e6c','#36514a'])
 const width=.88+r('jaw')*.20,tilt=r('brows')*6-3,smile=66+r('smile')*8;
 return <svg className="academy-face" viewBox="0 0 100 112" aria-hidden="true">
 <rect width="100" height="112" fill={pick('bg',['#385267','#475a71','#366260','#454660'])}/>
 <path fill="#fff" opacity=".06" d="M0 0H89L0 92Z"/>
 <path fill={skin} d="M34 67H66L68 85L94 97L50 112L6 97L32 85Z"/>
 <path fill="#34171a" opacity=".32" d="M34 72H65L67 84L43 96L33 85Z"/>
 <path fill="#152435" d="M0 112Q1 96 11 93L31 84L50 101L69 84L89 93Q99 96 100 112Z"/>
 <path stroke="#8fdacf" strokeWidth="3" fill="none" d="M12 95L30 87L50 105L70 87L88 95"/>
 <g transform={`translate(50 0) scale(${width} 1) translate(-50 0)`}>
 <path fill={skin} d="M23 44Q13 37 18 54L25 60L28 70Q50 95 72 70L75 60L82 54Q87 37 77 44Q80 14 50 14Q20 14 23 44Z"/>
 <path fill="#401724" opacity=".17" d="M50 20L76 26L76 57L71 70L57 81L43 81L29 69L24 52L36 66L50 61L55 58L50 45Z"/>
 <path fill={hair} d={top}/>
 {[1,-1].map(k=><g key={k} transform={`translate(50 0) scale(${k} 1)`}>
 <path fill={hair} d={`M5 43L6 39L18 ${37+tilt}L23 41L17 ${40+tilt}Z`}/>
 <path fill="#f5e6d6" d="M7 47Q13 41 20 46Q15 51 7 47Z"/>
 <circle fill={iris} cx="13.5" cy="46.1" r="2.8"/><circle fill="#141720" cx="13.5" cy="46.1" r="1.65"/>
 <circle fill="white" cx="14" cy="45" r=".7"/>
 <path fill="#49181c" opacity=".2" d="M8 51L21 49L12 53Z"/>
 </g>)}
 <path fill="#3a1516" opacity=".43" d="M44 57L49 48L48 56L56 57L50 60Z"/>
 {r('beard')>.68&&<path fill={hair} opacity=".63" d="M24 49L33 64L41 62H59L67 64L76 49L72 70Q50 96 28 70ZM37 66L50 74L63 66L50 64Z" fillRule="evenodd"/>}
 {r('stache')>.64&&<path fill={hair} opacity=".78" d="M36 66Q43 59 50 62Q58 59 64 66L50 64Z"/>}
 <path stroke="#502727"  strokeWidth="1.8" fill="none" d={`M39 65Q50 ${smile} 61 65`}/>
 </g></svg>
}
