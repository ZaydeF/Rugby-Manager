// Run with a club id, seed and season count. No changes to the user's save.
import { newWorld, advanceWorld, quickSim } from "../lib/world/engine.ts";
import { mustChoose, accept } from "../lib/world/manager.ts";
import { catalog, worldPlayers, worldAge } from "../lib/world/catalog.ts";
import { validSave } from "../lib/sim/validation.ts";
const [team = "1", seed = "173", years = "5"] = process.argv.slice(2);
const s = newWorld(team, +seed),
  w = s.world;
let prior = [];
for (let i = 0; i < +years; i++) {
  const start = performance.now(),
    year = s.year,
    initial = w.memberships.filter((x) => x.active && x.season === year);
  for (let j = 0; w.phase !== "offseason"; j++) {
    if (j > 120) throw Error("stalled");
    if (
      w.phase === w.primary &&
      s.fixtures.some(
        (f) =>
          f.round === s.round && [f.home, f.away].includes(team) && !f.result,
      )
    )
      quickSim(s);
    advanceWorld(s);
  }
  if (!validSave(s, {})) throw Error("invalid " + year);
  const players = new Map(worldPlayers(s).map((p) => [p.id, p]));
  const clubs = catalog.teams.map((t) => {
    const matches = w.pulse.matches.filter(
      (m) => m.year === year && [m.home, m.away].includes(t.id),
    );
    const own = initial.filter((x) => x.teamId === t.id).map((x) => x.playerId);
    const sum = { minutes: 0, young: 0, injury: 0 };
    for (const [id, r] of Object.entries(
      w.stats[year + "-" + t.competition] ?? {},
    )) {
      if (!r.clubApps?.[t.id]) continue;
      sum.minutes += r.minutes;
      sum.injury += r.injuryWeeks;
      if ((worldAge(s, players.get(id)) ?? 100) < 23) sum.young += r.minutes;
    }
    return {
      id: t.id,
      ...sum,
      roster: own.length,
      positions: new Set(own.map((id) => players.get(id)?.position)).size,
      salaries: own
        .map((id) => s.management.players[id]?.salary ?? 0)
        .sort((a, b) => a - b),
      wages: own.reduce(
        (a, id) => a + (s.management.players[id]?.salary ?? 0),
        0,
      ),
      retained: i
        ? own.filter((id) =>
            prior.some((x) => x.teamId === t.id && x.playerId === id),
          ).length
        : null,
      scores: matches.map((m) => [m.home, m.away, ...m.score]),
    };
  });
  console.log(
    JSON.stringify({
      year,
      team,
      seed,
      ms: Math.round(performance.now() - start),
      bytes: JSON.stringify(s).length,
      clubs,
    }),
  );
  prior = initial.map(({ teamId, playerId }) => ({ teamId, playerId }));
  if (i + 1 === +years) break;
  if (mustChoose(s)) accept(s, team, "Standard");
  while (s.year === year) advanceWorld(s);
}
