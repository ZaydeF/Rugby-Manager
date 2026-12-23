import { test } from "node:test";
import assert from "node:assert/strict";
import { newWorld } from "../lib/world/engine.ts";
import { draw, ladder, winner, unions } from "../lib/world/cups144.ts";
import { heartRound } from "../lib/world/heartland144.ts";
import { enableRegions, requestFile } from "../lib/world/pyramid144.ts";
import { validSave } from "../lib/sim/validation.ts";

test("Heartland draws give every union eight different opponents and four home games", () => {
  for (let i = 0; i < 50; i++) {
    const { games } = draw(2026 + i, 173);
    for (const id of unions.keys()) {
      const matches = games.filter((g) => [g.home, g.away].includes(id));
      assert.equal(matches.filter((g) => g.home === id).length, 4);
      assert.equal(
        new Set(matches.map((g) => (g.home === id ? g.away : g.home))).size,
        8,
      );
      assert.deepEqual(
        matches.map((g) => g.round),
        [1, 2, 3, 4, 5, 6, 7, 8],
      );
    }
  }
});
const run = (s, round) => heartRound(s, { competition: "NPC", round });
test("late activation waits until next season and disabled saves stay unchanged", () => {
  const s = newWorld("npc-9", 5);
  run(s, 1);
  assert.ok(!s.world.regional);
  enableRegions(s, "Standard");
  run(s, 3);
  assert.ok(!s.world.regional.heart?.length);
});
for (const size of ["Small", "Standard", "Large"])
  test(
    size +
      " • pool, semi-finals, both cup finals and player totals survive reload",
    () => {
      let s = newWorld("1", 173);
      enableRegions(s, size);
      for (let r = 1; r <= 10; r++) {
        run(s, r);
        const h = s.world.regional.heart[0],
          snapshot = structuredClone(h);
        run(s, r);
        assert.deepEqual(h, snapshot);
        if (r === 4) {
          const key = Object.keys(h.players).find(
            (k) => s.world.regional.locals[k] && h.players[k].apps >= 3,
          );
          requestFile(s, key);
          assert.ok(s.world.players[key]);
          s = JSON.parse(JSON.stringify(s));
          assert.ok(validSave(s, {}));
        }
      }
      const h = s.world.regional.heart[0],
        ranks = ladder(h).map((x) => x.id);
      assert.equal(h.games.length, 54);
      assert.equal(h.picks.length, 8);
      assert.deepEqual(
        h.games.slice(48, 52).map((g) => [g.home, g.away]),
        [
          [0, 3],
          [1, 2],
          [4, 7],
          [5, 6],
        ].map((a) => a.map((i) => ranks[i])),
      );
      for (const g of h.games.slice(52)) {
        const seeds = h.games
          .filter((x) => x.round === 9 && x.cup === g.cup)
          .map(winner)
          .sort((a, b) => ranks.indexOf(a) - ranks.indexOf(b));
        assert.deepEqual([g.home, g.away], seeds);
      }
      const lines = Object.values(h.players);
      assert.equal(
        lines.reduce((v, x) => v + x.apps, 0),
        54 * 46,
      );
      assert.equal(
        lines.reduce((v, x) => v + x.starts, 0),
        54 * 30,
      );
      assert.equal(
        lines.reduce((v, x) => v + x.tries, 0),
        h.games.reduce((v, g) => v + g.a.tries + g.b.tries, 0),
      );
      assert.ok(validSave(s, {}));
      lines[0].points++;
      assert.ok(!validSave(s, {}));
    },
  );
