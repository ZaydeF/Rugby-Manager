import test from "node:test";
import assert from "node:assert/strict";
import {
  players,
  percentiles,
  results,
  teamStats,
  value,
} from "../lib/world/stats13.ts";
const game = (round, minutes, bench = false, team = "a") => ({
  id: "fixture" + round,
  date: "2026-03-0" + round,
  year: 2026,
  round,
  home: team,
  away: "b",
  score: [20, 17],
  lineups: [[...Array(bench ? 15 : 0).fill("other"), "p"], []],
  players: [
    {
      id: "p",
      team,
      stats: {
        minutes,
        rating: 6 + round,
        tackles: round,
        missedTackles: 1,
        tries: 1,
        penaltyGoals: 1,
        conversions: 1,
        missedKicks: 1,
        dropGoals: 1,
      },
    },
  ],
});
test("Uses last qualifying appearances chronologically, excludes unused subs, and weights rates by actual opportunities", () => {
  const games = [
    game(4, 0, true),
    game(3, 20, true),
    game(2, 80),
    game(1, 10, true),
  ];
  const r = players(games, [], "Bench", 2).get("p");
  assert.equal(r.apps, 2);
  assert.deepEqual(
    r.games.map((g) => g.round),
    [1, 3],
  );
  assert.equal(value(r, "rating", true), 8);
  assert.equal(value(r, "points"), 26);
  assert.equal(value(r, "points", true), (26 * 80) / 30);
  assert.equal(value(r, "tacklePercent", true), 400 / 6);
  assert.equal(value(r, "kickPercent", true), 400 / 6);
  assert.equal(
    value(players(games, [], "Starts").get("p"), "minutes", true),
    80,
  );
  assert.equal(players(games, [], "Bench", 1).get("p").sum.minutes, 20);
  assert.equal(games[0].round, 4);
});
test("Archived multi-club totals survive without inventing role, form or a zero-percent kicker", () => {
  const a = ["a", "b"].map((team) => ({
    team,
    id: "p",
    apps: 2,
    sum: { minutes: 90, tries: 2, rating: 13 },
  }));
  const r = players([], a).get("p");
  assert.equal(value(r, "points"), 20);
  assert.equal(value(r, "rating"), 6.5);
  assert.equal(value(r, "kickPercent"), null);
  assert.equal(players([], a, "Starts").size, 0);
  assert.equal(players([], a, "All", 3).size, 0);
  assert.equal(value(players([], a, "All", 0, "a").get("p"), "points"), 10);
  assert.equal(a[0].sum.tries, 2);
});
test("Positional midranks invert penalties, isolate positions and exclude missing attempts", () => {
  const rows = [0, 1, 1, 3, 5].map((penalties, i) => ({
    id: String(i),
    apps: 1,
    sum: { penalties, minutes: 80 },
  }));
  const pos = (id) => (id === "4" ? "prop" : "lock");
  const ranks = percentiles(rows, pos, "penalties", true);
  assert.deepEqual(
    [...rows].map((r) => ranks.get(r.id).pct),
    [100, 50, 50, 0, null],
  );
  assert.equal(percentiles(rows, pos, "kickPercent", false).size, 0);
});
test("Meetings handle reversed venues, draws, other clubs and incomplete full report coverage", () => {
  const games = [
    game(1, 80),
    { ...game(2, 80), home: "b", away: "a" },
    game(3, 80, false, "c"),
    { ...game(4, 80), score: [10, 10] },
  ];
  assert.deepEqual(
    results(games, "a", "b").map((r) => r.result),
    ["W", "L", "D"],
  );
  const report = {
    id: "fixture1",
    result: {
      teams: [
        {
          id: "a",
          stats: { lineouts: 5, lineoutsLost: 1, scrums: 3, scrumsLost: 0 },
          tacticalLog: { positive_carries: 12, carry_attempts: 20 },
        },
      ],
    },
  };
  const t = teamStats(games, [], [report], "a");
  assert.equal(t.count, 1);
  assert.equal(t.detail.positive, 12);
  assert.equal(t.detail.carries, 20);
  assert.equal(t.pf, 47);
  assert.equal(t.pa, 47);
  assert.equal(t.sum.tries, 3);
});
