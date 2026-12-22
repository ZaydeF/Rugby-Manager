'use client';
import {useMemo,useState,type ReactNode} from 'react';
import type {Season} from '@/lib/sim/types';
import type {SquadRole} from '@/lib/management/types';
import {POSITION_TARGET} from '@/lib/management/config';
import {intelligence13,replacements13,roleStarts} from '@/lib/market/intelligence13';
import {nameOf} from '@/lib/world/living';
import {positionLabel} from '@/lib/product/display';
import './market13.css';

type Props={s:Season;onPlayer:(id:string)=>void;onClub:(id:string)=>void};
const pages=['Demand','Interest','Past talks','Destinations','Former players','Cover'] as const;
type Page=typeof pages[number];
const guide:Record<Page,string>={
  Demand:'Registered depth vs target. Only bids confirm intent. Offered roles show expected starts per five. At risk counts expiring deals and planned exits; starters are ranked by starts this season.',
  Interest:'Monitoring and recorded interest are leads, not offers. Recorded interest is undated. Roles show expected starts per five games, not guaranteed minutes.',
  'Past talks':'Your unsuccessful approaches and renewals. The first confirmed signing since talks ended is separate from the current main contract.',
  Destinations:'Completed senior signings only. A Super Rugby contract can coexist with an NPC registration. Roles show expected starts per five.',
  'Former players':'Senior appearances and recorded departures from your club. Next meeting is a fixture, not a selection prediction.',
  Cover:'Shortlist first, then current senior form weighted by minutes. Open means the window permits talks, subject to budget and availability.'
};
const options:Record<Page,string[]>={
  Demand:['Openings','Bids only','My club','All clubs'],Interest:['All interest','Squad','Target','Offers'],
  'Past talks':['All outcomes','Player declined','Club refused','Signed elsewhere'],
  Destinations:['All moves','My dealings','Shortlist'], 'Former players':['Everyone','Upcoming','Active','Retired'],
  Cover:['All routes','In squad','External','Open','Shortlist']
};
const role=(r:SquadRole)=><span className="mi-role">{r} · {roleStarts(r)}/5</span>;
const normal=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
type Row={key:string;cells:ReactNode[]};

export default function Market13(props:Props){
  if(!props.s.world||!props.s.management)return null;
  return <Board key={props.s.teamId} {...props}/>;
}
function Board({s,onPlayer,onClub}:Props){
  const b=useMemo(()=>intelligence13(s),[s]);
  const [page,setPage]=useState<Page>('Demand');
  const [filter,setFilter]=useState('Openings');
  const [pos,setPos]=useState('');
  const [query,setQuery]=useState('');
  const [year,setYear]=useState('');
  const [cover,setCover]=useState('');
  const fallback=b.needs.find(n=>n.club===s.teamId)?.position??'prop';
  const selected=pos||cover||fallback;
  const leads=useMemo(()=>page==='Cover'?replacements13(s,b,selected):[],[s,b,page,selected]);
  function change(next:Page,position=''){
    setPage(next);setFilter(options[next][0]);setQuery('');setYear('');setPos(position);
    if(next==='Cover')setCover(position||fallback);
  }
  const club=(id?:string|null)=>id?<button type="button" className="mi-link" onClick={()=>onClub(id)}>{nameOf(id)}</button>:'Free agent';
  const player=(id:string)=>{
    const p=b.players.get(id);
    return p?<><button type="button" className="mi-link" onClick={()=>onPlayer(id)}>{p.name}</button><small>{positionLabel(p.position)}</small></>:'Archived player';
  };
  const find=(position:string)=><button type="button" className="mi-cta" onClick={()=>change('Cover',position)}>Find cover →</button>;
  const matches=(position:string|undefined,id:string,clubs:(string|null|undefined)[],extra='')=>
    (!pos||position===pos)&&normal([b.players.get(id)?.name,positionLabel(position),...clubs.map(c=>c?nameOf(c):''),extra].join(' ')).includes(normal(query.trim()));
  const rows:Row[]=[];
  let heads:string[]=[];
  if(page==='Demand'){
    heads=['Club / approach','Position','Depth','At risk','Opportunity','Evidence'];
    for(const n of b.needs){
      if(filter==='Openings'&&(n.label==='Covered'||n.club===s.teamId)||filter==='Bids only'&&!n.bids.length||filter==='My club'&&n.club!==s.teamId)continue;
      const names=n.incumbents.filter(p=>p.risk).map(p=>b.players.get(p.id)?.name).join(' ');
      if(!matches(n.position,'',[n.club],names+' '+n.style+' '+n.label+' '+n.bids.map(t=>b.players.get(t.playerId)?.name).join(' ')))continue;
      rows.push({key:n.club+n.position,cells:[<>{club(n.club)}<small>{n.style}{n.full?' · Squad full':''}{n.limit?' · Signing limit':''}</small></>,
        positionLabel(n.position),<span key="depth" className={n.short?'mi-warn':''}>{n.count} / {n.target}</span>,
        n.risk?<details><summary>{n.risk} · {n.starters} first XV</summary>{n.incumbents.filter(p=>p.risk).map(p=><div key={p.id}>{player(p.id)}<small>{p.starts} starts · {p.leaving?'Exit planned':'Deal due'}</small></div>)}</details>:'—',
        <><strong>{n.label}</strong><small>{n.route}{n.projected?' · '+n.projected+' short if all leave':''}</small></>,
        n.bids.length?n.bids.map(t=><div key={t.id}>{player(t.playerId)}{role(t.terms.role)}</div>):n.club===s.teamId?find(n.position):'Depth estimate']});
    }
  }else if(page==='Interest'){
    heads=['Player','Connection','Rival','Signal','Proposed role','Next step'];
    for(const t of b.interest){
      const p=b.players.get(t.id)!;
      if(filter==='Offers'&&!t.bid||['Squad','Target'].includes(filter)&&filter!==t.scope||!matches(p.position,t.id,[t.club],t.source))continue;
      const days=t.bid?t.bid.expires-(s.market?.day??0):0;
      rows.push({key:t.club+':'+t.id,cells:[player(t.id),<>{t.scope}{t.ourRole&&<small>Our offer · {t.ourRole}</small>}</>,club(t.club),<><strong>{t.source}</strong>
        {t.bid&&<small>{t.bid.stage.replaceAll('_',' ')} · {days>0?days+'d left':'due'}</small>}</>,t.bid?role(t.bid.terms.role):'—',
        t.scope==='Squad'?find(p.position):<button type="button" className="mi-cta" onClick={()=>onPlayer(t.id)}>View profile →</button>]});
    }
  }else if(page==='Past talks'){
    heads=['Player','Season','Your offer','Outcome','Next signing','Now'];
    for(const t of b.history){
      if(year&&String(t.year)!==year||filter!=='All outcomes'&&filter!==t.result||!matches(b.players.get(t.playerId)?.position,t.playerId,[t.destination?.to,t.now],t.reason))continue;
      rows.push({key:t.id,cells:[player(t.playerId),t.year,role(t.role),<details key="outcome"><summary>{t.result}</summary>{t.reason}</details>,
        t.destination?<>{club(t.destination.to)}<small>{t.destination.year}{t.destination.to===s.teamId?' · Later joined us':''}</small>{t.destination.role&&role(t.destination.role)}</>:'No move recorded',
        t.retired?'Retired':club(t.now)]});
    }
  }else if(page==='Destinations'){
    heads=['Player','Season','From','Signed for','Role','Connection'];
    for(const t of b.moves){
      const involved=t.to===s.teamId||t.from===s.teamId||b.history.some(h=>h.destination?.id===t.id);
      if(year&&String(t.year)!==year||filter==='My dealings'&&!involved||filter==='Shortlist'&&!t.watched||!matches(b.players.get(t.playerId)?.position,t.playerId,[t.from,t.to]))continue;
      rows.push({key:t.id,cells:[player(t.playerId),t.year,club(t.from),club(t.to),t.role?role(t.role):'—',
        t.to===s.teamId?'Joined us':t.from===s.teamId?'From us':involved?'Past talks':t.watched?'Shortlist':'League']});
    }
  }else if(page==='Former players'){
    heads=['Player','Our appearances','Last record','Current club','Next meeting'];
    for(const f of b.former){
      if(filter==='Upcoming'&&!f.next||filter==='Retired'&&!f.retired||filter==='Active'&&f.retired||!matches(b.players.get(f.id)?.position,f.id,[f.now]))continue;
      rows.push({key:f.id,cells:[player(f.id),f.apps||'Departure only',f.year,f.retired?'Retired':club(f.now),
        f.next?'R'+f.next.round+' · '+f.next.date:'—']});
    }
  }else{
    heads=['Player','Club','Route','Evidence','Rating','Status'];
    for(const l of leads){
      if(filter==='Shortlist'&&!l.watched||filter==='In squad'&&l.route!=='In squad'||filter==='External'&&l.route==='In squad'||filter==='Open'&&l.status!=='Open'||!matches(selected,l.id,[l.club],l.route))continue;
      rows.push({key:l.id,cells:[player(l.id),club(l.club),<>{l.route}<small>{l.watched?'Shortlisted ':''}{l.bids?l.bids+' rival bids':''}</small></>,
        l.competition+' · '+l.minutes+' min',l.rating===null?'—':l.rating.toFixed(2),l.status]});
    }
  }
  const seasons=page==='Past talks'?b.history:page==='Destinations'?b.moves:[];
  const count=b.interest.filter(t=>t.scope==='Squad'&&t.bid).length;
  return <section className="market13" aria-label="Recruitment intelligence">
    <header><h3>Market intelligence</h3><span>{count} rival {count===1?'bid':'bids'} on your squad</span></header>
    <nav aria-label="Intelligence views">{pages.map(p=><button key={p} type="button" aria-pressed={page===p} onClick={()=>change(p)}>{p}</button>)}</nav>
    <div className="mi-tools">
      <input aria-label="Search intelligence" type="search" value={query} placeholder="Player or club" onChange={e=>setQuery(e.target.value)}/>
      <select aria-label="Market position" value={page==='Cover'?selected:pos} onChange={e=>setPos(e.target.value)}>
        {page!=='Cover'&&<option value="">All positions</option>}{Object.keys(POSITION_TARGET).map(k=><option key={k} value={k}>{positionLabel(k)}</option>)}
      </select>
      <select aria-label="Market focus" value={filter} onChange={e=>setFilter(e.target.value)}>{options[page].map(k=><option key={k}>{k}</option>)}</select>
      {!!seasons.length&&<select aria-label="Market season" value={year} onChange={e=>setYear(e.target.value)}><option value="">All seasons</option>
        {[...new Set(seasons.map(t=>t.year))].sort((a,b)=>b-a).map(y=><option key={y}>{y}</option>)}</select>}
      <span aria-live="polite">{rows.length} shown</span>
    </div>
    <p>{guide[page]}</p>
    <div className="mi-scroll" key={[page,pos,filter,query,year].join(':')}>
      {rows.length?<table><thead><tr>{heads.map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map(row=><tr key={row.key}>{row.cells.map((cell,i)=><td key={heads[i]}>{cell}</td>)}</tr>)}</tbody></table>:
        <div className="mi-empty">{query||pos||year||filter!==options[page][0]?<button type="button" onClick={()=>change(page)}>No matches · Reset filters</button>:
        ({Demand:'No uncovered rival positions. Choose All clubs to compare depth.',Interest:'No current approaches or scouting signals recorded.', 'Past talks':'Unsuccessful approaches appear here when talks end.',Destinations:'No completed signings yet.', 'Former players':'No former senior players or recorded exits yet.',Cover:'No leads at this position. Try another group.'})[page]}</div>}
    </div>
  </section>;
}
