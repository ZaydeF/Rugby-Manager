import assert from "node:assert/strict";
import test from "node:test";
import { newWorld, makeOffers } from "../lib/world/engine.ts";
import { prospects, scoutCircuit, visit } from "../lib/world/combine.ts";
import { reviewFiles } from "../lib/world/careers141.ts";
import { ownIds } from "../lib/world/pulse.ts";
import { pair, mentors, checkRoom, talk } from "../lib/world/room12.ts";
import { validSave } from "../lib/sim/validation.ts";
import { develop } from "../lib/world/development.ts";
import { registration } from "../lib/world/catalog.ts";

for (const team of ["1", "5", "npc-9"])
  test(
    team +
      " scouting narrows estimates without rewriting talent, remembers rejected players",
    () => {
      const s = newWorld(team, 173),
        rows = prospects(s),
        x = rows[0];
      scoutCircuit(s, x.origin.source);
      const after = prospects(s);
      assert.deepEqual(
        after.map((r) => r.player),
        rows.map((r) => r.player),
      );
      assert.ok(after[0].confidence > x.confidence);
      assert.throws(() => scoutCircuit(s, x.origin.source));
      visit(s, x.player.id);
      makeOffers(
        s,
        after.slice(1, 3).map((r) => r.player.id),
        ["Senior rotation", "Development squad"],
      );
      assert.ok(validSave(JSON.parse(JSON.stringify(s)), {}));
      const file = s.world.career141.files.find(
        (f) =>
          registration(s, f.id, s.world.primary)?.teamId !== team && f.signed,
      );
      assert.ok(file);
      s.world.players[file.id].caps = 1;
      reviewFiles(s);
      reviewFiles(s);
      assert.equal(
        s.world.pulse.stories.filter(
          (x) => x.id.endsWith(file.id) && x.id.startsWith("away-"),
        ).length,
        1,
      );
    },
  );
test("meetings persist; a shared fixture credits once and a development review rewards mentoring", () => {
  const s = newWorld("1", 173);
  s.world.phase = "SR";
  const id = ownIds(s).find(
      (x) =>
        mentors(s, x).length &&
        s.management.players[x].ability + 1 < s.world.players[x].savePA,
    ),
    mentor = mentors(s, id)[0].id;
  pair(s, id, mentor);
  assert.throws(() => pair(s, id, mentor));
  talk(s, id, "Offer 40 minutes");
  assert.throws(() => talk(s, id, "Discuss ambitions"));
  assert.ok(validSave(JSON.parse(JSON.stringify(s)), {}));
  const r = s.world.room.people[id];
  const fixture = s.fixtures.find((f) => [f.home, f.away].includes(s.teamId));
  const game = {
    teams: [
      {
        id: s.teamId,
        players: {
          [id]: { stats: { minutes: 55, rating: 7 } },
          [mentor]: { stats: { minutes: 60, rating: 7 } },
        },
      },
    ],
  };
  checkRoom(s, fixture, game);
  checkRoom(s, fixture, game);
  assert.equal(r.sessions, 2);
  assert.equal(r.plan, undefined);
  assert.ok(r.trust > 60);
  const without = structuredClone(s);
  delete without.world.room.people[id].mentor;
  for (const n of [s, without]) develop(n, "SR");
  assert.ok(
    s.management.players[id].ability > without.management.players[id].ability,
  );
  r.mentor = id;
  assert.equal(validSave(s, {}), false);
});
test("transition training rewards eligible reserves once, not injured or recovering players", async () => {
  const { worldAge, worldPlayers } = await import("../lib/world/catalog.ts");
  const { setFitnessPlan } = await import("../lib/world/readiness.ts");
  const s = newWorld("1", 173);
  const id = worldPlayers(s).find((p) => {
    const age = worldAge(s, p),
      club = registration(s, p.id, "SR")?.teamId;
    return (
      age >= 21 &&
      age <= 23 &&
      club &&
      s.management.players[p.id].clubId === club &&
      s.world.players[p.id].savePA > s.management.players[p.id].ability + 4 &&
      !s.condition[p.id].injuryWeeks
    );
  }).id;
  const injured = structuredClone(s),
    rest = structuredClone(s);
  injured.condition[id].injuryWeeks = 5;
  rest.teamId = registration(rest, id, "SR").teamId;
  setFitnessPlan(rest, id, "Recovery");
  const ability = (n) => n.management.players[id].ability;
  for (const n of [s, injured, rest]) develop(n, "SR");
  assert.ok(ability(s) > ability(rest));
  assert.equal(ability(injured), ability(rest));
  const before = ability(s);
  develop(s, "SR");
  assert.equal(ability(s), before);
  assert.ok(before <= s.world.players[id].savePA);
});
