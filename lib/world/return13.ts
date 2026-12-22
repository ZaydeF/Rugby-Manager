import type { Season, Fixture, GameMatch } from "../sim/types.ts";
import { worldPlayers, availability, projected, ledger } from "./catalog.ts";
import { placePlayer, selectionErrors } from "../sim/selection.ts";
import { incumbent, living, nameOf } from "./living.ts";
import type { Living } from "./living.ts";
import { playerReadiness } from "./readiness.ts";
import { addStory } from "./pulse.ts";

export function coachKey(s: Season, id: string) {
  const c = incumbent(s, id);
  return id === s.teamId
    ? "user:" + id
    : c.vacant
      ? "vacancy:" + id + ":" + c.year
      : id + ":" + c.year + ":" + c.coach;
}
export function dossier(s: Season, id: string) {
  const w = s.world!,
    key = coachKey(s, id),
    post = incumbent(s, id);
  const sample = (w.pulse?.matches ?? []).filter(
    (m) =>
      w.living?.tenures?.[m.id]?.[m.home === id ? 0 : 1] === key &&
      [m.home, m.away].includes(id),
  );
  const mode = (items: string[]) =>
    Array.from(new Set(items))
      .map((label) => ({ label, n: items.filter((i) => i === label).length }))
      .sort((a, b) => b.n - a.n)[0];
  const last = sample.slice(-5);
  const prior = w.living?.posts.filter((p) => p.club === id && p.vacant).at(-1);
  return {
    post,
    prior,
    games: sample.length,
    n: last.length,
    wins: sample.filter(
      (m) => (m.score[0] - m.score[1]) * (m.home === id ? 1 : -1) > 0,
    ).length,
    attack: mode(last.map((m) => m.attacks[m.home === id ? 0 : 1])),
    defence: mode(last.map((m) => m.defences[m.home === id ? 0 : 1])),
  };
}
export function upcoming(s: Season) {
  return s.fixtures
    .filter((f) => !f.result && [f.home, f.away].includes(s.teamId))
    .sort((a, b) => a.date.localeCompare(b.date))[0];
}
export function meeting(s: Season, f: Fixture) {
  const w = s.world!,
    opponent = f.home === s.teamId ? f.away : f.home;
  const history = (w.pulse?.matches ?? [])
    .filter(
      (m) =>
        m.competition === w.primary &&
        [m.home, m.away].includes(f.home) &&
        [m.home, m.away].includes(f.away) &&
        m.date < f.date.slice(0, 10),
    )
    .reverse();
  const last =
    history.find(
      (m) =>
        Math.abs(m.score[0] - m.score[1]) <= 7 ||
        m.round > (w.primary === "SR" ? 16 : 10),
    ) ?? history[0];
  const i = last?.home === opponent ? 0 : 1;
  const then = last && w.living?.tenures?.[last.id]?.[i];
  const alumni = w.memberships
    .filter(
      (x) =>
        x.active &&
        x.season === s.year &&
        x.teamId === opponent &&
        Object.entries(w.stats).some(
          ([k, rows]) =>
            k.endsWith("-" + w.primary) &&
            rows[x.playerId]?.clubApps?.[s.teamId],
        ),
    )
    .map((x) => x.playerId);
  return {
    opponent,
    history,
    last,
    alumni,
    changed: then ? then !== coachKey(s, opponent) : undefined,
  };
}
function recent(s: Season, id: string) {
  const games = (s.world!.pulse?.matches ?? [])
    .filter(
      (m) =>
        m.competition === s.world!.primary &&
        m.year === s.year &&
        [m.home, m.away].includes(s.teamId),
    )
    .slice(-4);
  const played = games.flatMap((m) =>
    m.players.filter((x) => x.team === s.teamId && x.id === id),
  );
  const minutes = Math.round(played.reduce((n, x) => n + x.stats.minutes, 0));
  const rated = played.filter((x) => x.stats.minutes >= 20);
  const rating = rated.length
    ? rated.reduce((n, x) => n + x.stats.rating, 0) / rated.length
    : null;
  const r = playerReadiness(s, id);
  return {
    games: games.length,
    minutes,
    rating,
    sample: rated.length,
    condition: r.condition,
    status: r.status,
    sharp: r.sharpness,
    limit: r.maxMinutes,
    starts: ledger(s, s.world!.primary, id)?.starts ?? 0,
  };
}
export function races(s: Season) {
  const w = s.world!,
    all = worldPlayers(s),
    byId = new Map(all.map((p) => [p.id, p]));
  const bench = w.memberships
    .filter(
      (m) =>
        m.teamId === s.teamId &&
        m.season === s.year &&
        m.active &&
        !s.selection.slice(0, 15).includes(m.playerId) &&
        availability(s, m.playerId) === "AVAILABLE",
    )
    .map((m) => byId.get(m.playerId)!)
    .filter(Boolean);
  const rows = s.selection.slice(0, 15).flatMap((id, slot) => {
    const a = byId.get(id);
    if (!a) return [];
    const left = recent(s, id);
    return bench
      .filter((p) => p.position === a.position)
      .map((b) => {
        const right = recent(s, b.id),
          person = w.room?.club === s.teamId ? w.room.people[b.id] : undefined,
          plan = person?.plan;
        const need =
          plan?.target === "Minutes"
            ? Math.max(0, Math.ceil(40 - plan.minutes))
            : 0;
        const form = (right.rating ?? 0) - (left.rating ?? 0);
        const tested = right.sample >= 2 && left.sample >= 2;
        const gain = right.condition - left.condition;
        const reason = plan
          ? (plan.target === "Minutes"
              ? need + " more minutes promised"
              : "Challenge: 20+ minutes with a 7.0 rating") +
            " · " +
            (3 - plan.games) +
            " eligible games left"
          : person?.ask
            ? b.name + " wants to discuss his role"
            : left.limit < 80
              ? "Starter advised limit: " + left.limit + " min"
              : gain >= 8
                ? "Challenger is fresher by " + gain + " condition points"
                : tested && form > 0.2
                  ? "Challenger ahead on recent form"
                  : right.sample < 2
                    ? "Limited evidence · weigh a bench appearance"
                    : "Compare workload and match readiness";
        const priority =
          (plan ? 200 + plan.games * 10 : person?.ask ? 120 : 0) +
          (left.limit < 80 ? 30 : 0) +
          gain * 0.4 +
          (tested ? Math.max(-1, Math.min(1, form)) * 8 : 0) +
          (s.selection.includes(b.id) ? 3 : 0) +
          (right.sharp - left.sharp) * 0.2;
        return { a, b, left, right, reason, slot, priority, need };
      });
  });
  return rows.sort((a, b) => b.priority - a.priority || a.slot - b.slot);
}

import { planFinish, plannedInstructions } from "./instructions13.ts";
type Intent = NonNullable<Living["pending"]>;
export function legalChoices(
  s: Season,
  id: string,
  slot: number,
  finish: boolean,
) {
  const squad = projected(s).players.filter((p) => p.squad_id === s.teamId);
  const indices = finish
    ? Array.from({ length: 8 }, (_, i) => 15 + i).sort(
        (a, b) => Number(s.selection[b] === id) - Number(s.selection[a] === id),
      )
    : [slot];
  for (const i of indices) {
    try {
      const next = placePlayer(
        s.selection,
        squad,
        s.condition,
        id,
        i,
        s.benchSplit,
      );
      if (!selectionErrors(next, squad, s.condition, s.benchSplit).length)
        return next;
    } catch {
      continue;
    }
  }
  return null;
}
export function decide(
  s: Season,
  id: string,
  other: string,
  choice: Intent["choice"],
  minute = 55,
  delegate?: (s: Season) => void,
) {
  const f = upcoming(s),
    l = living(s);
  if (l.pending?.fixture === f?.id && l.pending)
    throw Error("Stop tracking your previous decision first.");
  if (
    !f ||
    s.activeMatch ||
    s.world!.phase !== s.world!.primary ||
    s.round !== f.round
  )
    throw Error("Wait for this match week.");
  const race = races(s).find((x) => x.b.id === id && x.a.id === other);
  if (!race) throw Error("The team sheet changed. Compare again.");
  if (choice === "Start" || choice === "Finish") {
    const next = legalChoices(s, id, race.slot, choice === "Finish");
    if (!next)
      throw Error(
        "No legal swap. Adjust the bench or unavailable players first.",
      );
    if (
      plannedInstructions(s).some(
        (x) =>
          !next.slice(15).includes(x.into) ||
          (x.out && !next.slice(0, 15).includes(x.out)),
      )
    )
      throw Error(
        "Adjust conflicting bench instructions before changing the team.",
      );
    const before = s.selection;
    s.selection = next;
    if (choice === "Finish") {
      const error = planFinish(s, id, minute, other);
      if (error) {
        s.selection = before;
        throw Error(error);
      }
    }
  } else if (choice === "Delegate") {
    if (!delegate || plannedInstructions(s).length)
      throw Error("Remove existing bench instructions before delegating.");
    delegate(s);
  }
  l.pending = {
    fixture: f.id,
    club: s.teamId,
    id,
    other,
    choice,
    minute,
    reason: race.reason,
  };
}
export function noteMatch(s: Season, f: Fixture, m: GameMatch) {
  const l = living(s),
    w = s.world!,
    keys = (l.tenures ??= {});
  if (Object.hasOwn(keys, f.id)) return;
  keys[f.id] = [coachKey(s, f.home), coachKey(s, f.away)];
  if (![f.home, f.away].includes(s.teamId)) return;
  const i = f.home === s.teamId ? 0 : 1,
    t = m.teams[i],
    opp = m.teams[1 - i],
    date = f.date.slice(0, 10);
  const former = Object.values(opp.players)
    .filter(
      (p) =>
        p.stats.minutes > 0 &&
        Object.entries(w.stats).some(
          ([k, r]) =>
            k.endsWith("-" + w.primary) && r[p.id]?.clubApps?.[s.teamId],
        ),
    )
    .sort((a, b) => b.stats.minutes - a.stats.minutes)[0];
  if (former)
    addStory(s, {
      id: "return:" + f.id,
      date,
      category: "Results",
      title: former.name + " faced former club " + nameOf(s.teamId),
      text:
        nameOf(opp.id) +
        " · " +
        Math.round(former.stats.minutes) +
        " min · " +
        former.stats.tries +
        " tries · " +
        former.stats.tackles +
        " tackles.",
      players: [former.id],
      clubs: [s.teamId, opp.id],
      important: false,
    });
  const intent = l.pending;
  if (!intent || intent.fixture !== f.id || intent.club !== s.teamId) return;
  const p = t.players[intent.id],
    minutes = Math.floor((p?.stats.minutes ?? 0) * 10) / 10;
  const actual = !p
    ? "Outside the 23"
    : (p.shirtNumber ?? 23) <= 15
      ? "Started"
      : minutes
        ? "Off the bench"
        : "Unused replacement";
  const instruction = m.instructions13?.rows.find((x) => x.into === intent.id);
  const room = w.room?.log.find(
    (x) => x.club === s.teamId && x.id === intent.id && x.date === date,
  );
  const plan = w.room?.people[intent.id]?.plan;
  const effect =
    [
      instruction?.result ?? instruction?.blocked,
      room?.text ??
        (plan
          ? plan.target === "Minutes"
            ? Math.ceil((40 - plan.minutes) * 10) / 10 +
              " min still owed · " +
              (3 - plan.games) +
              " eligible games left"
            : "Form challenge still open"
          : null),
    ]
      .filter(Boolean)
      .join(" · ") || "No commitment change recorded.";
  const score = t.stats.score + "–" + opp.stats.score + " v " + nameOf(opp.id);
  const row = {
    ...intent,
    actual,
    effect,
    date,
    score,
    minutes,
    rating: minutes && p ? p.stats.rating : null,
  };
  l.decisions = [row, ...(l.decisions ?? [])].slice(0, 100);
  delete l.pending;
  addStory(s, {
    id: "choice:" + f.id,
    date,
    category: "Selection",
    title:
      (p?.name ??
        worldPlayers(s).find((x) => x.id === intent.id)?.name ??
        "Player") +
      " · " +
      actual,
    text: intent.reason + ". " + score + " · " + minutes + " min. " + effect,
    players: [intent.id, intent.other],
    clubs: [s.teamId],
    important: false,
  });
}
