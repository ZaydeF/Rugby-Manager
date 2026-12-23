import type { Season } from "../sim/types.ts";
import type { CompetitionState } from "./types.ts";
import {
  draw,
  finals,
  unions,
  winner,
  type Cup,
  type Game,
} from "./cups144.ts";
import { availability } from "./catalog.ts";
import { roll, clamp, news } from "./development.ts";
import { namingDesk } from "./player-names.ts";
import {
  regionalNames,
  regionalPool,
  discover,
  currentLine,
  type Pyramid,
} from "./pyramid144.ts";
import { recordExposure, recordLayoff } from "./readiness.ts";
import { bulletin } from "../market/state.ts";

const positions = [
  "prop",
  "hooker",
  "prop",
  "lock",
  "lock",
  "loose_forward",
  "loose_forward",
  "loose_forward",
  "scrum_half",
  "fly_half",
  "outside_back",
  "center",
  "center",
  "outside_back",
  "outside_back",
  "hooker",
  "prop",
  "prop",
  "lock",
  "loose_forward",
  "scrum_half",
  "fly_half",
  "outside_back",
] as const;
const replaced = [1, 0, 2, 4, 6, 8, 9, 13];
type Pick = {
  id: string;
  name: string;
  position: string;
  skill: number;
  minutes: number;
};
function selectors(s: Season, db: Pyramid, h: Cup, date: string) {
  const used = new Set<string>(),
    name = namingDesk(s.seed, regionalNames(s));
  const pool = regionalPool(s)
    .filter(
      (p) =>
        !p.injured &&
        (p.local ||
          (availability(s, p.id) === "AVAILABLE" &&
            !s.world!.readiness?.[p.id]?.matches.some(
              (m) =>
                Math.abs(Date.parse(date) - Date.parse(m.date)) < 6 * 86400000,
            ))),
    )
    .map((p) => {
      const skill =
        db.locals[p.id]?.skill ?? s.management!.players[p.id].ability;
      const club = currentLine(db, p.id),
        rep = h.players[p.id];
      const form =
        ((club?.ratings ?? 0) + (rep?.ratings ?? 0) + 130) /
        ((club?.apps ?? 0) + (rep?.apps ?? 0) + 2);
      return {
        ...p,
        skill,
        score:
          skill +
          0.7 * (form - 65) +
          roll(s.seed, date + p.id) * 6 -
          (db.locals[p.id]?.cover ? 4 : 0),
      };
    })
    .sort((a, b) => b.score - a.score);
  // Recover after taking the availability snapshot: a one-week injury misses one fixture.
  for (const local of Object.values(db.locals))
    if (local.injured) local.injured--;
  return (team: number) => {
    const region = unions[team];
    let loans = 0;
    const available = pool.filter((p) =>
      h.players[p.id]
        ? h.players[p.id].team === team
        : p.region === region || !unions.some((x) => x === p.region),
    );
    const side: Pick[] = positions.map((position, index) => {
      const fits = (p: (typeof pool)[number]) =>
        p.position === position && !used.has(p.id);
      const p =
        available.find((p) => fits(p) && p.region === region) ??
        (loans < 3 ? available.find(fits) : undefined);
      if (p) {
        if (p.region !== region) loans++;
        used.add(p.id);
        return {
          id: p.id,
          name: p.name,
          position,
          skill: p.skill,
          minutes: index < 15 ? 80 : 0,
        };
      }
      // Named district depth is retained with the same identity for future selection.
      const id = "local-" + s.year + "-" + ++db.sequence;
      const skill = 41 + Math.floor(roll(s.seed, id + "depth") * 12);
      const local = {
        name: name(id, "New Zealand"),
        position,
        region,
        born: s.year - 19 - Math.floor(roll(s.seed, id + "age") * 10),
        joined: s.year,
        skill,
        ceiling: skill + 10,
        injured: 0,
        cover: true,
      };
      db.locals[id] = local;
      return {
        id,
        name: local.name,
        position,
        skill,
        minutes: index < 15 ? 80 : 0,
      };
    });
    replaced.forEach((slot, i) => {
      const mins =
        12 + Math.floor(roll(s.seed, date + side[slot].id + "bench") * 21);
      side[slot].minutes -= mins;
      side[i + 15].minutes = mins;
    });
    return side;
  };
}
function play(s: Season, h: Cup, g: Game, select: (i: number) => Pick[]) {
  const db = s.world!.regional!,
    home = select(g.home),
    away = select(g.away);
  const strength = (side: Pick[]) =>
    side.reduce((v, p) => v + p.skill * p.minutes, 0) / 1200;
  const edge = clamp(
    (strength(home) - strength(away)) * 0.18 + 0.34,
    -2.4,
    2.4,
  );
  let seq = 0;
  const rng = () => roll(s.seed, [g.date, g.home, g.away, ++seq].join(":"));
  const tally = (team: number, side: Pick[], adv: number) => {
    const result = { points: 0, tries: 0 };
    const lines = side.map((p, i) => {
      const row = (h.players[p.id] ??= {
        team,
        name: p.name,
        position: p.position,
        apps: 0,
        minutes: 0,
        starts: 0,
        tries: 0,
        ratings: 0,
        tackles: 0,
        points: 0,
        metres: 0,
      });
      row.apps++;
      row.minutes += p.minutes;
      if (i < 15) row.starts++;
      const forward = i < 8 || (i >= 15 && i < 20),
        f = p.minutes / 80;
      row.tackles += Math.round(f * (forward ? 6 + 10 * rng() : 2 + 8 * rng()));
      row.metres += Math.round(
        f * (forward ? 5 + 40 * rng() : 12 + 88 * rng()),
      );
      row.ratings += Math.round(
        clamp(65 + 0.52 * (p.skill - 53) + 18 * (rng() - 0.5) + adv, 44, 85),
      );
      if (!db.locals[p.id]) {
        recordExposure(s, p.id, "heart-" + g.date, g.date, p.minutes, "Club");
        const q = s.condition[p.id];
        q.fatigue = clamp(q.fatigue + 16 * f, 0, 100);
      }
      if (rng() < 0.032 * f) {
        const weeks = 1 + Math.floor(rng() * 4);
        if (db.locals[p.id]) db.locals[p.id].injured = weeks;
        else {
          const q = s.condition[p.id];
          q.injuryWeeks = weeks;
          q.injuryName = "Heartland injury";
          recordLayoff(s, p.id);
        }
      }
      return row;
    });
    const weights = side.map(
      (p) =>
        p.minutes *
        (p.position === "outside_back"
          ? 2.2
          : p.position === "prop"
            ? 0.55
            : 1),
    );
    function attack() {
      const kicker = lines[rng() > 0.75 ? 21 : 9];
      if (rng() < 0.32 + adv * 0.067) {
        let at = rng() * weights.reduce((a, b) => a + b, 0);
        const who = lines[weights.findIndex((w) => (at -= w) <= 0)];
        who.tries++;
        who.points += 5;
        who.ratings += 5;
        result.tries++;
        result.points += 5;
        if (rng() < 0.71) {
          kicker.points += 2;
          result.points += 2;
        }
      } else if (rng() < 0.22) {
        kicker.points += 3;
        result.points += 3;
      }
    }
    for (let i = 0; i < 11; i++) attack();
    return { result, attack };
  };
  const a = tally(g.home, home, edge),
    b = tally(g.away, away, -edge);
  g.a = a.result;
  g.b = b.result;
  if (g.cup && g.a.points === g.b.points) {
    g.extra = true;
    for (let i = 0; i < 3; i++) {
      a.attack();
      b.attack();
    }
  }
}
function announce(s: Season, key: string, title: string, text: string) {
  const id = "heart-" + s.year + "-" + key;
  news(s, id, title, text);
  bulletin(s, id, title, text, "market");
}
export function heartRound(s: Season, c: CompetitionState) {
  const db = s.world!.regional,
    r = c.round;
  if (!db || c.competition !== "NPC" || r < 1 || r > 10) return false;
  const seasons = (db.heart ??= []);
  let h = seasons.at(-1);
  if (!h || h.year !== s.year) {
    if (r !== 1) return false;
    h = draw(s.year, s.seed);
    seasons.push(h);
  }
  if (h.through + 1 !== r) return false;
  const games = h.games.filter((g) => g.round === r);
  const choose = selectors(s, db, h, games[0].date);
  for (const g of games) play(s, h, g, choose);
  h.through = r;
  if (r === 8 || r === 9) finals(h);
  if (r === 4 || r === 8) {
    const ranked = Object.entries(h.players)
      .filter(
        ([id, p]) =>
          db.locals[id] &&
          !db.locals[id].injured &&
          p.apps >= 3 &&
          p.minutes >= 150,
      )
      .sort(
        ([, a], [, b]) =>
          (b.ratings + 130) / (b.apps + 2) - (a.ratings + 130) / (a.apps + 2),
      )
      .slice(0, 4);
    for (const [id, p] of ranked) {
      discover(s, id);
      h.picks.push(id);
      s.world!.players[id].milestones.push(
        s.year + " · Heartland breakthrough with " + unions[p.team],
      );
    }
    if (ranked.length)
      announce(
        s,
        "report" + r,
        "Heartland scouting • Week " + r,
        ranked
          .map(
            ([, p]) =>
              p.name +
              " (" +
              unions[p.team] +
              ", " +
              (p.ratings / p.apps / 10).toFixed(2) +
              ")",
          )
          .join(" · ") +
          ". Full files now open under Recruitment → Heartland → Players.",
      );
  }
  if (r === 8)
    announce(
      s,
      "semi",
      "Heartland semi-finals confirmed",
      h.games
        .filter((g) => g.round === 9)
        .map((g) => g.cup + ": " + unions[g.home] + " v " + unions[g.away])
        .join(" · "),
    );
  if (r === 10)
    for (const g of games) {
      const id = winner(g),
        star = Object.values(h.players)
          .filter((p) => p.team === id && p.minutes >= 240)
          .sort((a, b) => b.ratings / b.apps - a.ratings / a.apps)[0];
      announce(
        s,
        g.cup,
        unions[id] + " win the " + g.cup + " Cup",
        unions[g.home] +
          " " +
          g.a!.points +
          "–" +
          g.b!.points +
          " " +
          unions[g.away] +
          (g.extra ? " (AET)" : "") +
          (star
            ? ". Season standout: " +
              star.name +
              " · " +
              star.tries +
              " tries in " +
              star.apps +
              " games."
            : ""),
      );
    }
  return r === 10;
}
