import test from "node:test";
import assert from "node:assert/strict";
import { newWorld, quickSim, advanceWorld } from "../lib/world/engine.ts";
import {
  races,
  upcoming,
  meeting,
  decide,
  noteMatch,
  dossier,
  legalChoices,
} from "../lib/world/return13.ts";
import { validSave } from "../lib/sim/validation.ts";
import { reply } from "../lib/world/room12.ts";

test("a real role request forks into a fulfilled start, a planned finish or no minutes, without double settlement", () => {
  const start = newWorld("1", 173);
  for (
    let n = 0;
    n < 9 && !(start.round === 5 && start.world.phase === "SR");
    n++
  ) {
    if (start.world.phase === "SR" && upcoming(start)?.round === start.round)
      quickSim(start);
    advanceWorld(start);
  }
  const r = races(start).find(
    (x) =>
      start.world.room.people[x.b.id]?.ask &&
      legalChoices(start, x.b.id, x.slot, true) &&
      legalChoices(start, x.b.id, x.slot, false) &&
      !start.selection.includes(x.b.id),
  );
  assert.ok(r);
  reply(start, r.b.id, "Promise 40 minutes");
  for (const choice of ["Hold", "Finish", "Start"]) {
    let s = structuredClone(start);
    decide(s, r.b.id, r.a.id, choice, 50);
    assert.throws(() => decide(s, r.b.id, r.a.id, "Hold"));
    s = JSON.parse(JSON.stringify(s));
    assert.ok(validSave(s, {}));
    const f = upcoming(s),
      { opponent } = meeting(s, f);
    quickSim(s);
    const match = s.activeMatch;
    advanceWorld(s);
    const l = s.world.living,
      d = l.decisions[0];
    assert.equal(d.choice, choice);
    assert.equal(l.pending, undefined);
    assert.equal(
      s.world.pulse.stories.filter((x) => x.id === "choice:" + f.id).length,
      1,
    );
    if (choice === "Finish") {
      assert.equal(d.actual, "Off the bench");
      assert.ok(d.minutes > 0 && d.minutes < 40);
      assert.match(d.effect, /still owed/);
    } else if (choice === "Start") {
      assert.equal(d.actual, "Started");
      assert.ok(d.minutes >= 40);
      assert.equal(s.world.room.people[r.b.id].plan, undefined);
    } else assert.equal(d.minutes, 0);
    noteMatch(s, f, match);
    assert.equal(l.decisions.length, 1);
    assert.ok(validSave(s, {}));
    const same = { ...f, date: "2030-07-01" };
    assert.equal(meeting(s, same).changed, false);
    l.posts.push({
      club: opponent,
      coach: "New coach",
      year: 2028,
      vacant: false,
      style: "Win now",
      record: "Appointed",
    });
    assert.equal(meeting(s, same).changed, true);
    assert.equal(dossier(s, opponent).games, 0);
    delete l.tenures;
    assert.equal(meeting(s, same).changed, undefined);
  }
});
