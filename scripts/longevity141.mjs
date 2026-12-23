// Accelerated competition rounds, without daily calendar effects. Same starting state per policy.
import {enableRegions} from '../lib/world/pyramid144.ts'
import assert from "node:assert/strict";
import { newWorld, advanceWorld, quickSim } from "../lib/world/engine.ts";
import { projected } from "../lib/world/catalog.ts";
import { setResponsibility, approveRenewals } from "../lib/club/staff.ts";
import { assistantRenewals } from "../lib/market/engine.ts";
import { validSave } from "../lib/sim/validation.ts";
const [team = "1", policy = "retain", years = "5", seed = "173"] =
  process.argv.slice(2);
const s = newWorld(team, +seed);
if (process.argv.includes("--regions")) enableRegions(s,'Standard')
if (process.argv.includes("--legacy-expiry")) {
  for (const c of Object.values(s.management.players))
    c.contractEnd = s.year + 2;
  for (const c of Object.values(s.world.provincialContracts ?? {}))
    c.endYear = s.year + 2;
}
setResponsibility(s, "renewals", policy === "retain");
setResponsibility(s, "confirmRenewals", policy === "retain");
for (let y = 0; y < +years; y++) {
  const year = s.year,
    row = { year, team, policy, pf: 0, pa: 0, played: 0, won: 0, offered: 0 };
  while (s.year === year) {
    if (
      s.world.phase === s.world.primary &&
      s.fixtures.some(
        (f) =>
          f.round === s.round && [f.home, f.away].includes(team) && !f.result,
      )
    ) {
      quickSim(s);
      const a = s.activeMatch.teams.find((t) => t.id === team),
        b = s.activeMatch.teams.find((t) => t.id !== team);
      row.pf += a.stats.score;
      row.pa += b.stats.score;
      row.played++;
      row.won += Number(a.stats.score > b.stats.score);
    }
    if (s.world.phase === "offseason" && policy === "retain") {
      if (!s.market.windowDay) row.offered = assistantRenewals(s, projected(s));
      approveRenewals(s);
    }
    advanceWorld(s);
    const cup=s.world.regional?.heart?.at(-1)
    if(cup?.year===year&&cup.through===10&&!row.heartland){
      assert.ok(validSave(s,{}))
      row.heartland={games:cup.games.length,players:Object.keys(cup.players).length,picks:cup.picks.length,tries:cup.games.reduce((a,g)=>a+g.a.tries+g.b.tries,0)}
    }
  }
  row.completed = s.market.threads.filter(
    (t) =>
      t.year === year &&
      t.buyer === team &&
      t.seller === team &&
      t.stage === "completed",
  ).length;
  const active = Object.keys(s.world.players).filter(
    (id) =>
      !s.world.players[id].retired &&
      s.world.memberships.some(
        (m) =>
          m.active && m.playerId === id && m.competition === s.world.primary,
      ),
  );
  const graduates = new Set(s.world.generated.map((p) => p.id));
  row.roster = active.length;
  row.generated = active.filter((id) => graduates.has(id)).length;
  row.mean = +(
    active.reduce((a, id) => a + s.management.players[id].ability, 0) /
    active.length
  ).toFixed(2);
  row.elite = active.filter(
    (id) => s.management.players[id].ability >= 85,
  ).length;
  if(s.world.regional){
    const ids=Object.keys(s.world.regional.history)
    row.regionalBytes=JSON.stringify(s.world.regional).length
    row.localContracts=Object.keys(s.management.players).filter(id=>id.startsWith('local-')&&s.management.players[id].clubId).length
    row.localCount=Object.keys(s.world.regional.locals).length
    row.regionalApps=ids.reduce((n,id)=>n+(s.world.regional.history[id].find(r=>r.year===year)?.apps??0),0)
  }
  row.size = Buffer.byteLength(JSON.stringify(s));
  console.log(JSON.stringify(row));
  assert(row.played > 0 && validSave(s, {}));
}
