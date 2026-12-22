import type { Fixture, MatchStats } from "../sim/types.ts";
import type { PulseMatch, Pulse } from "./pulse.ts";

export const metrics = {
  rating: "Average rating",
  points: "Points",
  tries: "Tries",
  assists: "Try assists",
  metres: "Metres",
  linebreaks: "Line breaks",
  offloads: "Offloads",
  tackles: "Tackles",
  tacklePercent: "Tackle completion",
  missedTackles: "Missed tackles",
  turnovers: "Turnovers won",
  lineouts: "Lineouts won",
  scrums: "Scrum wins credited",
  kickPercent: "Goal kicking",
  conversions: "Conversions",
  penaltyGoals: "Penalty goals",
  dropGoals: "Drop goals",
  missedKicks: "Missed kicks",
  errors: "Errors",
  penalties: "Penalties conceded",
  yellow: "Yellow cards",
  red: "Red cards",
  apps: "Appearances",
  minutes: "Minutes",
};
export type Metric = keyof typeof metrics;
export type Role = "All" | "Starts" | "Bench";
type Sum = Record<string, number>;
export type Appearance = {
  date: string;
  round: number;
  opponent: string;
  role: Role;
  team: string;
  stats: MatchStats;
};
export type Row = {
  id: string;
  team: string;
  apps: number;
  sum: Sum;
  games: Appearance[];
};
type Archive = NonNullable<Pulse["archived"]>[string];
export const negative = (key: Metric) =>
  [
    "missedTackles",
    "missedKicks",
    "errors",
    "penalties",
    "yellow",
    "red",
  ].includes(key);
export const scalable = (key: Metric) =>
  !["rating", "apps", "minutes", "kickPercent", "tacklePercent"].includes(key);
export const chronological = (a: PulseMatch, b: PulseMatch) =>
  a.year - b.year || a.date.localeCompare(b.date) || a.round - b.round;
function add(sum: Sum, stats: Sum) {
  for (const [k, v] of Object.entries(stats)) sum[k] = (sum[k] ?? 0) + v;
}
export function total(id: string, games: Appearance[]): Row {
  const sum: Sum = {};
  for (const g of games) add(sum, g.stats);
  return { id, team: games.at(-1)?.team ?? "", apps: games.length, sum, games };
}
// Restrict the sample before taking the last N appearances. Never infer a role from minutes.
export function players(
  matches: PulseMatch[],
  archive: Archive = [],
  role: Role = "All",
  last = 0,
  club = "",
) {
  const byId = new Map<string, Appearance[]>(),
    rows = new Map<string, Row>();
  for (const m of [...matches].sort(chronological)) {
    for (const { id, team, stats } of m.players) {
      if (!(stats.minutes > 0) || (club && team !== club)) continue;
      const side = team === m.home ? 0 : 1;
      const slot = m.lineups[side]?.indexOf(id) ?? -1;
      const status = slot < 0 ? "All" : slot < 15 ? "Starts" : "Bench";
      if (role !== "All" && status !== role) continue;
      const games = byId.get(id) ?? [];
      games.push({
        date: m.date,
        round: m.round,
        opponent: side ? m.home : m.away,
        role: status,
        team,
        stats,
      });
      byId.set(id, games);
    }
  }
  for (const [id, games] of byId) rows.set(id, total(id, games.slice(-last)));
  if (!last && role === "All")
    for (const a of archive) {
      if (club && club !== a.team) continue;
      const r = rows.get(a.id) ?? total(a.id, []);
      if (!r.games.length) r.team = a.team;
      r.apps += a.apps;
      add(r.sum, a.sum);
      rows.set(a.id, r);
    }
  return rows;
}
export function fraction(s: Sum, key: Metric) {
  const made =
    key === "kickPercent"
      ? (s.conversions ?? 0) + (s.penaltyGoals ?? 0)
      : (s.tackles ?? 0);
  return [
    made,
    made +
      (key === "kickPercent" ? (s.missedKicks ?? 0) : (s.missedTackles ?? 0)),
  ];
}
export function value(
  r: Row | undefined,
  key: Metric,
  per80 = false,
): number | null {
  if (!r?.apps) return null;
  const s = r.sum;
  if (key === "apps") return r.apps;
  if (key === "rating") return s.rating == null ? null : s.rating / r.apps;
  if (key === "kickPercent" || key === "tacklePercent") {
    const [made, n] = fraction(s, key);
    return n ? (100 * made) / n : null;
  }
  const raw =
    key === "points"
      ? (s.tries ?? 0) * 5 +
        (s.conversions ?? 0) * 2 +
        3 * ((s.penaltyGoals ?? 0) + (s.dropGoals ?? 0))
      : (s[key] ?? 0);
  if (per80 && scalable(key))
    return s.minutes > 0 ? (raw * 80) / s.minutes : null;
  return raw;
}
// Midrank ties; a lone observation is not a meaningful positional comparison.
export function percentiles(
  rows: Row[],
  position: (id: string) => string,
  key: Metric,
  per80: boolean,
) {
  const pools = new Map<string, { id: string; v: number }[]>(),
    out = new Map<string, { pct: number | null; n: number }>();
  for (const r of rows) {
    const v = value(r, key, per80),
      pos = position(r.id);
    if (v === null || !pos) continue;
    const pool = pools.get(pos) ?? [];
    pool.push({ id: r.id, v });
    pools.set(pos, pool);
  }
  for (const pool of pools.values()) {
    pool.sort((a, b) => (negative(key) ? -1 : 1) * (a.v - b.v));
    const n = pool.length;
    for (let i = 0; i < n;) {
      let j = i + 1;
      while (j < n && pool[j].v === pool[i].v) j++;
      const pct = n < 2 ? null : Math.round((50 * (i + j - 1)) / (n - 1));
      while (i < j) out.set(pool[i++].id, { pct, n });
    }
  }
  return out;
}
export function results(matches: PulseMatch[], id: string, opponent = "") {
  return matches
    .filter(
      (m) =>
        (m.home === id && (!opponent || m.away === opponent)) ||
        (m.away === id && (!opponent || m.home === opponent)),
    )
    .sort(chronological)
    .map((m) => {
      const i = m.home === id ? 0 : 1,
        pf = m.score[i],
        pa = m.score[1 - i];
      return {
        m,
        home: i === 0,
        opponent: i ? m.home : m.away,
        pf,
        pa,
        margin: pf - pa,
        result: pf === pa ? "D" : pf > pa ? "W" : "L",
      };
    });
}
export function teamStats(
  matches: PulseMatch[],
  archive: Archive,
  fixtures: Fixture[],
  id: string,
) {
  const games = results(matches, id),
    sum: Sum = {},
    detail: Sum = {};
  const full = new Map(fixtures.map((f) => [f.id, f.result]));
  let count = 0;
  for (const { m, home } of games) {
    for (const p of m.players) if (p.team === id) add(sum, p.stats);
    const t = full.get(m.id)?.teams[home ? 0 : 1];
    if (t?.id !== id) continue;
    count++;
    add(detail, {
      lineouts: t.stats.lineouts,
      lineoutsLost: t.stats.lineoutsLost,
      scrums: t.stats.scrums,
      scrumsLost: t.stats.scrumsLost,
      carries: t.tacticalLog?.carry_attempts ?? 0,
      positive: t.tacticalLog?.positive_carries ?? 0,
    });
  }
  for (const a of archive) if (a.team === id) add(sum, a.sum);
  const pf = games.reduce((v, g) => v + g.pf, 0),
    pa = games.reduce((v, g) => v + g.pa, 0);
  return { id, games, pf, pa, sum, detail, count };
}
