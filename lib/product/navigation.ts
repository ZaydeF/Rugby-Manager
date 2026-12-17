export const DEPARTMENTS=[
 {name:'Home',route:'Home',pages:[['Home','Today'],['Inbox','Inbox'],['Schedule','Calendar'],['Manager','Manager & career']]},
 {name:'Squad',route:'Squad',pages:[['Squad','Players'],['Selection','Selection'],['Depth','Succession'],['Plans','Playing plans'],['Dynamics','Dressing room']]},
 {name:'Tactics',route:'Tactics',pages:[['Tactics','Game plan'],['Intelligence','Intelligence'],['Combinations','Combinations & closing'],['Programme','Coaching slots'],['Preparation','Weekly preparation'],['Matchday','Match preview'],['Match','Live match']]},
 {name:'Recruitment',route:'Recruitment',pages:[['Recruitment','Player search'],['Scouting','Scouting'],['RecruitInbox','Negotiations'],['Contracts','Club contracts']]},
 {name:'Development',route:'Development',pages:[['Development','Pathways'],['Youth','Development matches'],['Progress','Player progress'],['Intake','Academy intake'],['Projects','Academy projects']]},
 {name:'Training',route:'Coaching',pages:[['Coaching','Training'],['Fitness','Fitness & sharpness']]},
 {name:'Competition',route:'Table',pages:[['Table','Competition'],['World','Around the league'],['Stats','Statistics'],['All Blacks','Representative']]},
 {name:'Club',route:'Club',pages:[['Club','Club report'],['Legacy','Dynasty'],['History','Club history'],['Staff','Staff']]},
] as const;
export function department(tab:string){const alias=tab==='NPC Watch'?'Development':tab==='Union'?'Club':tab==='Player'?'Squad':tab;return DEPARTMENTS.find(d=>d.pages.some(p=>p[0]===alias))??DEPARTMENTS[0];}
