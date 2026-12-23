"use client";
import { useState } from "react";
import type { Season } from "@/lib/sim/types";
import {
  worldPlayers,
  worldAge,
  catalog,
  registration,
  ledger,
} from "@/lib/world/catalog";
import { ownIds } from "@/lib/world/pulse";
import {
  canPraise,
  praise,
  reply,
  replies,
  meetings,
  talk,
  links,
  mentors,
  pair,
  standing,
  traits,
} from "@/lib/world/room12";
import {
  metrics,
  players,
  percentiles,
  value,
  type Metric,
  scalable,
} from "@/lib/world/stats13";
import { setYouthPlan, youthPlan } from "@/lib/world/youth";
import { playerReadiness, setFitnessPlan } from "@/lib/world/readiness";
import { tendency } from "@/lib/sim/habits141";
import { positionLabel } from "@/lib/product/display";
import { FitnessProfile } from "../world-fitness";
import "./living141.css";
type Props = {
  s: Season;
  id: string;
  mutate: (fn: (s: Season) => void) => void;
  onPlayer: (id: string) => void;
};
const club = (id?: string) =>
  catalog.teams.find((t) => t.id === id)?.name ?? "Unattached";
const focus: Record<string, Metric[]> = {
  prop: ["scrums", "penalties"],
  hooker: ["lineouts", "scrums"],
  lock: ["lineouts", "turnovers"],
  loose_forward: ["turnovers", "missedTackles"],
  scrum_half: ["assists", "errors"],
  fly_half: ["kickPercent", "assists"],
  center: ["linebreaks", "offloads"],
  outside_back: ["tries", "linebreaks"],
};
export function Performance({ s, id }: Pick<Props, "s" | "id">) {
  const w = s.world!,
    pulse = w.pulse,
    [last, setLast] = useState(0),
    [rate, setRate] = useState(true),
    [comp, change] = useState(w.primary);
  const rows = players(
    (pulse?.matches ?? []).filter(
      (m) => m.year === s.year && m.competition === comp,
    ),
    pulse?.archived?.[s.year + "-" + comp],
    "All",
    last,
  );
  const row = rows.get(id),
    positions = new Map(worldPlayers(s).map((p) => [p.id, p.position])),
    pos = positions.get(id)!,
    pool = [...rows.values()].filter(
      (r) => positions.get(r.id) === pos && r.sum.minutes >= 80,
    );
  const keys = new Set<Metric>([
    ...(focus[pos] ?? []),
    "rating",
    "metres",
    "tackles",
    "tacklePercent",
    "turnovers",
    "tries",
    "errors",
    "penalties",
  ]);
  return (
    <div className="life141">
      <section>
        <header>
          <h2>
            {positionLabel(pos)} · {s.year}
          </h2>
          <div>
            {(["SR", "NPC"] as const).map((c) => (
              <button
                key={c}
                aria-pressed={comp === c}
                onClick={() => change(c)}
              >
                {c}
              </button>
            ))}
          </div>
        </header>
        <header>
          <span>
            {row?.apps ?? 0} appearances · {Math.round(row?.sum.minutes ?? 0)}{" "}
            min
          </span>
          <div>
            <button aria-pressed={!!last} onClick={() => setLast(last ? 0 : 5)}>
              {last ? "Last five" : "Season"}
            </button>
            <button aria-pressed={rate} onClick={() => setRate(!rate)}>
              {rate ? "Per 80" : "Totals"}
            </button>
          </div>
        </header>
        {row &&
          [...keys].map((k) => {
            const val = value(row, k, rate),
              rank = percentiles(pool, (id) => positions.get(id)!, k, rate).get(
                id,
              );
            return (
              <div key={k} className="rank141">
                <span>{metrics[k]}</span>
                <b>
                  {val == null
                    ? "—"
                    : val.toFixed(
                        k === "rating" ? 2 : rate && scalable(k) ? 1 : 0,
                      ) + (k.endsWith("Percent") ? "%" : "")}
                </b>
                <meter min={0} max={100} value={rank?.pct ?? 0} />
                <strong
                  title={
                    rank
                      ? "Compared with " + rank.n + " players"
                      : "Insufficient minutes"
                  }
                >
                  {rank?.pct == null ? "—" : "P" + rank.pct}
                </strong>
              </div>
            );
          })}
        <p>
          {row
            ? "Percentiles compare the same position with 80+ minutes. Higher is better, including for errors and penalties."
            : "No appearances recorded in this competition. Try another competition or check Career."}
        </p>
      </section>
      <section>
        <header>
          <h2>Match log</h2>
          <span>Latest first</span>
        </header>
        {row?.games
          .slice()
          .reverse()
          .map((g) => (
            <div className="log141" key={g.date + g.opponent}>
              <div>
                <b>{club(g.opponent)}</b>
                <small>
                  {g.date.slice(0, 10)} · {g.role} ·{" "}
                  {Math.round(g.stats.minutes)} min
                </small>
              </div>
              <span>
                {g.stats.metres.toFixed(0)} m · {g.stats.tackles} tackles
              </span>
              <strong
                style={{
                  color:
                    g.stats.rating >= 7
                      ? "#6ce4be"
                      : g.stats.rating < 6
                        ? "#ff9090"
                        : "#f3c577",
                }}
              >
                {g.stats.rating.toFixed(1)}
              </strong>
            </div>
          ))}
        {!row?.games.length && (
          <p>Individual reports appear after a confirmed match.</p>
        )}
      </section>
    </div>
  );
}
export function Tendencies({ s, id }: Pick<Props, "s" | "id">) {
  const p = worldPlayers(s).find((x) => x.id === id)!,
    [name, hint] = tendency(p),
    own = ownIds(s).includes(id),
    t = traits(s, id);
  return (
    <div className="dna141">
      <b>{name}</b> · {hint}{" "}
      {own && (
        <span>
          {t.Ambition >= 65
            ? "Pushing for a bigger role"
            : t.Loyalty >= 65
              ? "Settled at the club"
              : t.Adaptability > 60
                ? "Open to new roles"
                : "Prefers a clear role"}{" "}
          ·{" "}
          {t.Professionalism >= 69
            ? "Sets the training standard"
            : t.Professionalism < 54
              ? "Needs structure"
              : "Steady trainer"}
        </span>
      )}
    </div>
  );
}
export function Relations({ s, id, mutate, onPlayer }: Props) {
  const w = s.world!,
    room = w.room,
    r = room?.people[id],
    own = ownIds(s).includes(id),
    all = worldPlayers(s),
    names = new Map(all.map((p) => [p.id, p.name])),
    options = mentors(s, id);
  const [teacher, choose] = useState(""),
    open =
      own &&
      !s.activeMatch &&
      !s.champion &&
      w.phase === w.primary &&
      !w.players[id].retired;
  const group = links(s, id),
    t = traits(s, id),
    used = Object.values(room?.people ?? {}).filter((x) => x.mentor).length;
  const band = (x = 60) =>
    x >= 68 ? "Strong" : x < 54 ? "Strained" : "Steady";
  if (!own)
    return (
      <div className="life141">
        <section>
          <h2>Opposition report</h2>
          <Tendencies s={s} id={id} />
          <p>
            Private conversations and mentoring are available for registered
            players at your club.
          </p>
        </section>
      </div>
    );
  return (
    <div className="life141">
      <section>
        <header>
          <h2>One to one</h2>
          <span>{standing(s, id)}</span>
        </header>
        <div className="log141">
          <b>Trust · {band(r?.trust)}</b>
          <b>Respect · {band(r?.respect)}</b>
          <b>{Math.round(s.condition[id].morale)}% morale</b>
        </div>
        <p>
          {t.Loyalty >= 65
            ? "Values continuity. "
            : t.Ambition > 65
              ? "Ambitious about playing time. "
              : "Looks for transparent selection. "}
          {t.Resilience >= 60
            ? "Responds well to a challenge."
            : "May need reassurance after setbacks."}
        </p>
        {r?.ask ? (
          <>
            <blockquote>{r.ask}</blockquote>
            {replies.map((a) => (
              <button
                disabled={!open}
                key={a}
                onClick={() => mutate((n) => reply(n, id, a))}
              >
                {a}
              </button>
            ))}
          </>
        ) : r?.plan ? (
          <p>
            {r.plan.target === "Minutes"
              ? Math.round(r.plan.minutes) + " / 40 minutes"
              : "20+ minutes with a 7.0 rating"}{" "}
            · {3 - r.plan.games} available games left
          </p>
        ) : open && r?.meeting !== s.year ? (
          <>
            <p>
              One proactive conversation this season. A target requires a 7.0
              rating in 20+ minutes. Both commitments run for three available
              games and affect trust.
            </p>
            {meetings.map((a) => (
              <button key={a} onClick={() => mutate((n) => talk(n, id, a))}>
                {a}
              </button>
            ))}
          </>
        ) : (
          <p>
            {open
              ? "Season meeting complete."
              : "Meet during your active competition, outside a match."}
          </p>
        )}
        {canPraise(s, id) && (
          <button onClick={() => mutate((n) => praise(n, id))}>
            Praise last performance
          </button>
        )}
        <h3>Conversation history</h3>
        {room?.log
          .filter((x) => x.club === s.teamId && x.id === id)
          .slice(0, 8)
          .map((x, i) => (
            <blockquote key={i}>
              <small>
                {x.date} · {x.kind}
              </small>
              {x.text}
            </blockquote>
          ))}
        {!room?.log.some((x) => x.club === s.teamId && x.id === id) && (
          <p>No conversations recorded yet.</p>
        )}
      </section>
      <section>
        <header>
          <h2>Mentoring</h2>
          <span>{used} / 3 places</span>
        </header>
        {r?.mentor ? (
          <>
            <button onClick={() => onPlayer(r.mentor!)}>
              {names.get(r.mentor)}
            </button>
            <p>{r.sessions ?? 0} / 6 development credits</p>
            <progress value={r.sessions ?? 0} max={6} />
          </>
        ) : options.length && open && used < 3 ? (
          <>
            <select
              aria-label="Choose mentor"
              value={teacher}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">Select senior player</option>
              {options.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {positionLabel(p.position)} · {worldAge(s, p)}
                </option>
              ))}
            </select>
            <button
              disabled={!teacher}
              onClick={() => mutate((n) => pair(n, id, teacher))}
            >
              Pair for season
            </button>
          </>
        ) : (
          <p>
            No open pairing. Players aged 24 or under can work with a senior
            leader or positional peer aged 27+.
          </p>
        )}
        <p>
          One credit per available game together, two if both play 15+ minutes.
          A mentor’s training habits influence growth at development reviews.
        </p>
        {Object.entries(room?.people ?? {})
          .filter(([, q]) => q.mentor === id)
          .map(([other]) => (
            <button key={other} onClick={() => onPlayer(other)}>
              Mentoring · {names.get(other)}
            </button>
          ))}
        <h3>Regular teammates</h3>
        {group.map(([other, n]) => (
          <button key={other} onClick={() => onPlayer(other)}>
            {names.get(other)} · {n} games
          </button>
        ))}
        <p>
          Both players completed at least 20 minutes in the same match, twice or
          more across the last eight fixtures.
        </p>
      </section>
    </div>
  );
}

export function Medical({ s, id, mutate }: Omit<Props, "onPlayer">) {
  const rec = playerReadiness(s, id),
    events = s.world!.career141?.injuries[id] ?? [],
    q = s.condition[id];
  return (
    <div className="life141">
      <section>
        <FitnessProfile s={s} id={id} />
        <h3>Load management</h3>
        <p>
          {rec.load} minutes in seven days · {rec.weightedMinutes} weighted
          minutes in 28 days
        </p>
        {q.injuryWeeks > 0 ? (
          <blockquote>
            {q.injuryName} · {q.injuryWeeks} weeks remaining
          </blockquote>
        ) : (
          <p>
            {rec.rehabPenalty >= 10
              ? "Managed return · build exposure gradually"
              : rec.load > 100
                ? "Heavy recent load · consider rotation"
                : "Suggested ceiling · " + rec.maxMinutes + " minutes"}
          </p>
        )}
        {ownIds(s).includes(id) && (
          <>
            {(
              [
                "Balanced",
                "Conditioning",
                "Managed minutes",
                "Recovery",
              ] as const
            ).map((a) => (
              <button
                disabled={!!s.activeMatch}
                key={a}
                aria-pressed={rec.plan === a}
                onClick={() => {
                  if (
                    a !== "Recovery" ||
                    !s.selection.includes(id) ||
                    confirm(
                      "Recovery removes this player from the 23. Continue?",
                    )
                  )
                    mutate((n) => setFitnessPlan(n, id, a));
                }}
              >
                {a}
              </button>
            ))}
            <p>
              Managed minutes caps the player at 40. Recovery removes them from
              the team sheet.
            </p>
          </>
        )}
      </section>
      <section>
        <header>
          <h2>Match injuries</h2>
          <span>Last ten</span>
        </header>
        {events.map((x, i) => (
          <div className="log141" key={i}>
            <b>
              {x.name}
              <small>
                {x.date} · {x.comp}
              </small>
            </b>
            <strong>{x.weeks} weeks at diagnosis</strong>
          </div>
        ))}
        {!events.length && (
          <p>No match injuries recorded since tracking began.</p>
        )}
        <h3>Workload diary</h3>
        {s
          .world!.readiness?.[id]?.matches.slice(-8)
          .reverse()
          .map((x, i) => (
            <div className="log141" key={i}>
              <span>{x.date.slice(0, 10)}</span>
              <b>{x.level}</b>
              <span>{Math.round(x.minutes)} min</span>
            </div>
          ))}
      </section>
    </div>
  );
}
export function Growth({ s, id }: Pick<Props, "s" | "id">) {
  const entries = s.world!.players[id].development.slice(-10);
  const keys = [
    ...new Set(entries.flatMap((d) => Object.keys(d.changes))),
  ].sort();
  const [attr, set] = useState("");
  const key = keys.includes(attr)
    ? attr
    : keys
        .slice()
        .sort(
          (a, b) =>
            Math.abs(entries.at(-1)?.changes[b] ?? 0) -
            Math.abs(entries.at(-1)?.changes[a] ?? 0),
        )[0];
  if (!key)
    return (
      <p className="dna141">
        Attribute trends start after a development review.
      </p>
    );
  const values = [0];
  for (const d of entries) values.push(values.at(-1)! + (d.changes[key] ?? 0));
  const max = Math.max(0.5, ...values),
    min = Math.min(-0.5, ...values),
    y = (v: number) => 82 - (74 * (v - min)) / (max - min),
    x = (i: number) => 8 + (475 * i) / entries.length;
  return (
    <section className="trend141">
      <header>
        <h2>Attribute movement</h2>
        <select
          value={key}
          aria-label="Attribute trend"
          onChange={(e) => set(e.target.value)}
        >
          {keys.map((k) => (
            <option key={k} value={k}>
              {k.replaceAll("_", " ")}
            </option>
          ))}
        </select>
        <strong>
          {values.at(-1)! > 0 ? "+" : ""}
          {values.at(-1)!.toFixed(2)}
        </strong>
      </header>
      <svg
        viewBox="0 0 492 92"
        role="img"
        aria-label={"Cumulative change in " + key}
      >
        <path
          d={"M8 " + y(0) + " H483"}
          stroke="#52667d"
          strokeDasharray="4 4"
        />
        <polyline
          fill="none"
          stroke="#69e0c7"
          strokeWidth="2"
          points={values.map((v, i) => x(i) + "," + y(v)).join(" ")}
        />
        {values.map((v, i) => (
          <circle key={i} cx={x(i)} cy={y(v)} r="3.5" fill="#aff9de">
            <title>
              {i
                ? entries[i - 1].year + " " + entries[i - 1].competition
                : "Baseline"}{" "}
              · {v.toFixed(2)}
            </title>
          </circle>
        ))}
      </svg>
      <header>
        <span>{entries[0].year} baseline</span>
        <span>{entries.length} reviews · cumulative change</span>
        <span>{entries.at(-1)!.year}</span>
      </header>
    </section>
  );
}

export function Files({
  s,
  open,
  id,
}: {
  s: Season;
  open: (id: string) => void;
  id?: string;
}) {
  const rows =
    s.world!.career141?.files.filter(
      (x) => x.club === s.teamId && (!id || x.id === id || x.pick === id),
    ) ?? [];
  if (!rows.length) return null;
  const names = new Map(worldPlayers(s).map((p) => [p.id, p.name]));
  const totals = (pid: string, start: number) =>
    Array.from(
      { length: s.year - start + 1 },
      (_, i) => ledger(s, s.world!.primary, pid, start + i)?.minutes ?? 0,
    ).reduce((a, b) => a + b, 0);
  return (
    <details className="trend141" open={!!id}>
      <summary>The ones that got away · {rows.length}</summary>
      <p>
        Original assessment at signing day · senior minutes in your competition
        since intake.
      </p>
      {rows.map((x) => (
        <div key={x.id} className="log141">
          <div>
            <button onClick={() => open(x.id)}>{names.get(x.id)} ↗</button>
            <small>
              {x.year} · {x.shortlisted ? "Bid unsuccessful" : "Passed over"} ·{" "}
              {x.stars} ★ · {x.confidence}% confidence
            </small>
            {x.style}
            <small>{x.noticed}</small>
          </div>
          <div>
            {club(registration(s, x.id, s.world!.primary)?.teamId)} ·{" "}
            {Math.round(totals(x.id, x.year))} min
            <small>Signed with {club(x.signed)}</small>
          </div>
          {x.pick && (
            <div>
              <button onClick={() => open(x.pick)}>
                Compare · {names.get(x.pick)} ↗
              </button>
              <small>
                Lead signing · {Math.round(totals(x.pick, x.year))} min
              </small>
            </div>
          )}
        </div>
      ))}
    </details>
  );
}

export function Programme({ s, id, mutate }: Omit<Props, "onPlayer">) {
  const p = worldPlayers(s).find((p) => p.id === id)!,
    age = worldAge(s, p),
    w = s.world!;
  if (!age || !ownIds(s).includes(id) || w.players[id].retired) return null;
  const young = age < 21,
    team = s.management!.players[id].clubId;
  return (
    <section className="trend141">
      <header>
        <h2>
          {young
            ? "Development minutes"
            : age < 24
              ? "Senior transition"
              : age >= 29
                ? "Senior role"
                : "First-team programme"}
        </h2>
        <span>
          {age} years · {Math.round(ledger(s, w.primary, id)?.minutes ?? 0)}{" "}
          senior minutes
        </span>
      </header>
      {young ? (
        <>
          <p>
            Senior selection comes first. Prioritise development matches to
            build exposure between first-team appearances.
          </p>
          {(
            ["Balanced", "Priority minutes", "Senior only", "Rest"] as const
          ).map((choice) => (
            <button
              key={choice}
              disabled={!!s.activeMatch}
              aria-pressed={youthPlan(s, id) === choice}
              onClick={() => mutate((n) => setYouthPlan(n, id, choice))}
            >
              {youthPlan(s, id) === choice ? "✓ " : ""}
              {choice}
            </button>
          ))}
        </>
      ) : (
        <p>
          {age < 24
            ? "Aged out of U21. Senior training at " +
              club(team ?? undefined) +
              " supports development until age 24 when available. Competitive minutes and a mentor can build on that work."
            : age >= 29
              ? "Experienced players can mentor younger teammates. Monitor physical changes alongside match performance before changing their role."
              : "Review playing time and form alongside attribute changes. Injury and coaching quality affect progress."}
        </p>
      )}
    </section>
  );
}
