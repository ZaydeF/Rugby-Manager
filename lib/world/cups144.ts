import { z } from "zod";
import { roll } from "./development.ts";
export const unions = [
  "Buller",
  "East Coast",
  "Horowhenua-Kāpiti",
  "King Country",
  "Mid Canterbury",
  "North Otago",
  "Poverty Bay",
  "South Canterbury",
  "Thames Valley",
  "Wairarapa Bush",
  "Whanganui",
  "West Coast",
] as const;
const n = z.number().int().nonnegative(),
  team = n.max(11);
const result = z.object({ points: n.max(250), tries: n.max(30) });
const fixture = z.object({
  round: n.min(1).max(10),
  home: team,
  away: team,
  date: z.string(),
  cup: z.enum(["", "Meads", "Lochore"]),
  a: result.optional(),
  b: result.optional(),
  extra: z.boolean().optional(),
});
const player = z.object({
  name: z.string(),
  position: z.string(),
  team,
  apps: n.max(10),
  starts: n.max(10),
  minutes: n.max(800),
  tries: n,
  tackles: n,
  metres: n,
  ratings: n.max(1000),
  points: n,
});
export const cups = z.object({
  year: n,
  through: n.max(10),
  games: z.array(fixture).max(54),
  players: z.record(z.string(), player),
  picks: z.array(z.string()).max(8),
});
export type Cup = z.infer<typeof cups>;
export type Game = Cup["games"][number];
export type Rep = Cup["players"][string];
export function week(year: number, round: number) {
  return new Date(Date.UTC(year, 7, 1 + (round - 1) * 7))
    .toISOString()
    .slice(0, 10);
}
export function draw(year: number, seed: number): Cup {
  const ids = unions
    .map((_, i) => i)
    .sort(
      (a, b) => roll(seed, year + "union" + a) - roll(seed, year + "union" + b),
    );
  const games: Game[] = [];
  function add(round: number, x: number, y: number) {
    games.push({
      round,
      home: ids[x],
      away: ids[y],
      date: week(year, round),
      cup: "",
    });
  }
  // Six inter-group rotations plus the two edges of a cycle within each group.
  for (let r = 0; r < 6; r++)
    for (let i = 0; i < 6; i++) {
      const j = 6 + ((i + r) % 6);
      add(r + 1, r % 2 ? j : i, r % 2 ? i : j);
    }
  for (const start of [0, 6])
    for (let i = 0; i < 6; i++)
      add(7 + (i % 2), start + i, start + ((i + 1) % 6));
  games.sort((a, b) => a.round - b.round);
  return { year, through: 0, games, players: {}, picks: [] };
}
export function ladder(h: Cup) {
  const rows = unions.map((name, id) => ({
    id,
    name,
    p: 0,
    w: 0,
    d: 0,
    l: 0,
    pf: 0,
    pa: 0,
    diff: 0,
    tries: 0,
    bp: 0,
    pts: 0,
  }));
  for (const g of h.games)
    if (!g.cup && g.a && g.b) {
      for (const home of [true, false]) {
        const r = rows[home ? g.home : g.away],
          a = home ? g.a : g.b,
          b = home ? g.b : g.a;
        const diff = a.points - b.points;
        r.p++;
        r.pf += a.points;
        r.pa += b.points;
        r.diff += diff;
        r.tries += a.tries;
        if (diff > 0) r.w++;
        else if (diff === 0) r.d++;
        else r.l++;
        r.bp += Number(a.tries >= 4) + Number(diff < 0 && diff >= -7);
        r.pts = 4 * r.w + 2 * r.d + r.bp;
      }
    }
  return [...rows].sort((x, y) => {
    if (x.pts !== y.pts) return y.pts - x.pts;
    if (rows.filter((r) => r.pts === x.pts).length === 2) {
      const g = h.games.find(
        (g) =>
          !g.cup &&
          g.a &&
          [g.home, g.away].includes(x.id) &&
          [g.home, g.away].includes(y.id),
      );
      if (g?.a && g.b && g.a.points !== g.b.points)
        return (g.home === x.id ? 1 : -1) * (g.b.points - g.a.points);
    }
    return (
      y.diff - x.diff ||
      y.tries - x.tries ||
      y.pf - x.pf ||
      roll(h.year, x.name) - roll(h.year, y.name)
    );
  });
}
export function winner(g: Game) {
  if (!g.a || !g.b) throw Error("Unplayed cup match");
  return (g.a.points - g.b.points || g.a.tries - g.b.tries) >= 0
    ? g.home
    : g.away;
}
export function finals(h: Cup) {
  const ranks = ladder(h).map((t) => t.id);
  for (const cup of ["Meads", "Lochore"] as const) {
    const i = cup === "Meads" ? 0 : 4;
    const add = (home: number, away: number) =>
      h.games.push({
        home,
        away,
        cup,
        round: h.through + 1,
        date: week(h.year, h.through + 1),
      });
    if (h.through === 8) {
      add(ranks[i], ranks[i + 3]);
      add(ranks[i + 1], ranks[i + 2]);
    }
    if (h.through === 9) {
      const [a, b] = h.games
        .filter((g) => g.cup === cup && g.round === 9)
        .map(winner)
        .sort((a, b) => ranks.indexOf(a) - ranks.indexOf(b));
      add(a, b);
    }
  }
}
export function validCup(h: Cup, known: Set<string>, seed: number) {
  const expected = draw(h.year, seed);
  for (const phase of [8, 9])
    if (h.through >= phase) {
      if (
        h.games.length < expected.games.length ||
        h.games.slice(0, expected.games.length).some((g) => !g.a || !g.b)
      )
        return false;
      expected.games.forEach((g, i) => {
        g.a = h.games[i].a;
        g.b = h.games[i].b;
      });
      expected.through = phase;
      finals(expected);
    }
  if (
    h.games.some((g, i) => {
      const x = expected.games[i];
      return (
        !x ||
        x.round !== g.round ||
        x.home !== g.home ||
        x.away !== g.away ||
        x.cup !== g.cup
      );
    })
  )
    return false;
  if (h.games.length !== (h.through < 8 ? 48 : h.through === 8 ? 52 : 54))
    return false;
  const played = h.games.filter((g) => g.round <= h.through);
  if (
    h.games.some(
      (g) =>
        g.home === g.away ||
        !!g.a !== g.round <= h.through ||
        !!g.b !== !!g.a ||
        g.date !== week(h.year, g.round),
    )
  )
    return false;
  if (
    h.picks.some((k) => !h.players[k]) ||
    new Set(h.picks).size !== h.picks.length
  )
    return false;
  const lines = Object.entries(h.players);
  if (
    lines.some(
      ([id, r]) =>
        !known.has(id) || r.minutes > 80 * r.apps || r.starts > r.apps,
    )
  )
    return false;
  return unions.every((_, i) => {
    const gs = played.filter((g) => g.home === i || g.away === i),
      ps = lines.map(([, r]) => r).filter((p) => p.team === i);
    return (
      ps.reduce((v, p) => v + p.apps, 0) === 23 * gs.length &&
      ps.reduce((v, p) => v + p.starts, 0) === 15 * gs.length &&
      ps.reduce((v, p) => v + p.tries, 0) ===
        gs.reduce((v, g) => v + (g.home === i ? g.a! : g.b!).tries, 0) &&
      ps.reduce((v, p) => v + p.minutes, 0) === 1200 * gs.length &&
      ps.reduce((v, p) => v + p.points, 0) ===
        gs.reduce((v, g) => v + (g.home === i ? g.a! : g.b!).points, 0)
    );
  });
}
