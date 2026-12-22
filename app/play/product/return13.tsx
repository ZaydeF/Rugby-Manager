"use client";
import { useState, type ReactNode } from "react";
import type { Season, GameMatch } from "@/lib/sim/types";
import { living, nameOf } from "@/lib/world/living";
import {
  decide,
  dossier,
  meeting,
  races,
  upcoming,
  legalChoices,
} from "@/lib/world/return13";
import { reply, replies } from "@/lib/world/room12";
import { pick } from "@/lib/world/engine";
import { worldPlayers, catalog, ledger } from "@/lib/world/catalog";
import { ensurePulse } from "@/lib/world/pulse";
import { positionLabel } from "@/lib/product/display";
import { playerReadiness } from "@/lib/world/readiness";
import { dutyDescription } from "@/lib/world/representative";
import "./return13.css";
type Props = {
  s: Season;
  mutate: (f: (s: Season) => void) => void;
  go: (t: string) => void;
  open: (id: string) => void;
};
function names(s: Season) {
  return new Map(worldPlayers(s).map((p) => [p.id, p.name]));
}
const tabMemory = new Map<string, number>();
export function Switch13({
  labels,
  children,
}: {
  labels: string[];
  children: ReactNode[];
}) {
  const memory = labels[0] + ":13";
  const [i, choose] = useState(
    () => tabMemory.get(memory) ?? (labels[0] === "Selection battle" ? 1 : 0),
  );
  function set(n: number) {
    choose(n);
    tabMemory.set(memory, n);
  }
  return (
    <>
      <nav className="choice13" aria-label={labels[0] + " views"}>
        {labels.map((x, n) => (
          <button key={x} aria-pressed={i === n} onClick={() => set(n)}>
            {x}
          </button>
        ))}
      </nav>
      {children[i]}
    </>
  );
}
export function Lead({
  s,
  mutate,
  go,
  open,
  report,
}: Props & { report: (m: GameMatch) => void }) {
  const f = upcoming(s),
    l = s.world!.living,
    p = names(s),
    active = s.world!.phase === s.world!.primary;
  const last = l?.decisions?.find((x) => x.club === s.teamId),
    pending = l?.pending?.fixture === f?.id ? l?.pending : null;
  const [history, show] = useState(false);
  const focus =
    f && active && !s.activeMatch && !l?.quiet && l?.dismissed !== f.id
      ? meeting(s, f)
      : null;
  const battle = focus && !pending ? races(s)[0] : null;
  const prev = focus?.last;
  if (!focus && !last && !l?.quiet && !l?.dismissed) return null;
  return (
    <section className="return13 lead13">
      <div className="row13">
        <div>
          <small>
            {focus
              ? prev
                ? "Return fixture · " + prev.date
                : "This week · " + nameOf(focus.opponent)
              : "Manager’s journal"}
          </small>
          {focus && (
            <h3>
              {pending
                ? p.get(pending.id) +
                  " · " +
                  pending.choice +
                  (pending.choice === "Finish"
                    ? " from " + pending.minute + "′"
                    : "")
                : battle
                  ? battle.b.name + " or " + battle.a.name + "?"
                  : nameOf(focus.opponent)}
            </h3>
          )}
          {focus && (
            <p>
              {prev &&
                nameOf(prev.home) +
                  " " +
                  prev.score.join("–") +
                  " " +
                  nameOf(prev.away) +
                  " · "}
              {pending?.reason ?? battle?.reason}
              {focus.changed ? " · New opposition coach" : ""}
              {focus.alumni.length
                ? " · Former player in their squad: " + p.get(focus.alumni[0])
                : ""}
            </p>
          )}
        </div>
        <div className="tools13">
          {focus && (
            <>
              <button
                className="main13"
                onClick={() => {
                  tabMemory.set("Selection battle:13", 0);
                  go("Selection");
                }}
              >
                Compare & select →
              </button>
              <button
                onClick={() =>
                  mutate((n) => {
                    living(n).dismissed = f!.id;
                  })
                }
              >
                Dismiss
              </button>
            </>
          )}
          <button onClick={() => show(!history)}>
            {history ? "Close" : "Journal & settings"}
          </button>
        </div>
      </div>
      {last && !history && (
        <button className="last13" onClick={() => show(true)}>
          Last call · {p.get(last.id)} · {last.choice} → {last.actual},{" "}
          {last.minutes} min · {last.score} ↗
        </button>
      )}
      {history && (
        <>
          <div className="tools13">
            <button
              onClick={() =>
                mutate((n) => {
                  const v = living(n);
                  v.quiet = !v.quiet;
                  delete v.dismissed;
                })
              }
            >
              {l?.quiet ? "Enable weekly briefing" : "Mute weekly briefing"}
            </button>
            <button onClick={() => go("World")}>Followed stories →</button>
            {l?.dismissed === f?.id && f && (
              <button
                onClick={() =>
                  mutate((n) => {
                    delete living(n).dismissed;
                  })
                }
              >
                Restore this briefing
              </button>
            )}
          </div>
          <div className="journal13">
            {l?.decisions
              ?.filter((x) => x.club === s.teamId)
              .map((x) => (
                <article key={x.fixture}>
                  <small>
                    {x.date} · {x.score}
                  </small>
                  <h3>
                    <button onClick={() => open(x.id)}>{p.get(x.id)}</button> ·{" "}
                    {x.choice}
                    {x.choice === "Finish" ? " " + x.minute + "′" : ""} →{" "}
                    {x.actual} · {x.minutes} min{" "}
                    {x.rating !== null ? " · " + x.rating.toFixed(2) : ""}
                  </h3>
                  <p>
                    {x.reason} · {x.effect}
                  </p>
                  {s.fixtures.find((f) => f.id === x.fixture)?.result && (
                    <button
                      onClick={() =>
                        report(
                          s.fixtures.find((f) => f.id === x.fixture)!.result!,
                        )
                      }
                    >
                      Match report ↗
                    </button>
                  )}
                </article>
              ))}
            {!last && (
              <p>
                Track a selection decision to see the result here after the
                match.
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
export function Battle({ s, mutate, open, go }: Props) {
  const [key, select] = useState(""),
    [choice, set] = useState<"Start" | "Hold" | "Delegate" | "Finish" | null>(
      null,
    ),
    [minute, time] = useState(55);
  const f = upcoming(s);
  if (!f || s.activeMatch || s.world!.phase !== s.world!.primary)
    return (
      <div className="return13">
        {s.activeMatch
          ? "Selection is locked while a match is in progress."
          : "Selection battles open during your competition. Use Team sheet & roles to plan ahead."}
      </div>
    );
  const rows = races(s),
    r = rows.find((x) => x.slot + ":" + x.b.id === key) ?? rows[0];
  if (!r)
    return (
      <div className="return13">
        No eligible challengers for the named XV. Check Team sheet & roles.
      </div>
    );
  const pending = s.world!.living?.pending;
  const live = f.round === s.round,
    by = names(s);
  const next =
    choice === "Start" || choice === "Finish"
      ? legalChoices(s, r.b.id, r.slot, choice === "Finish")
      : s.selection;
  return (
    <section className="return13">
      <div className="row13">
        <div>
          <small>Selection battle · {positionLabel(r.a.position)}</small>
          <h3>{r.reason}</h3>
        </div>
        <select
          aria-label="Selection battle"
          value={r.slot + ":" + r.b.id}
          onChange={(e) => {
            select(e.target.value);
            set(null);
          }}
        >
          {rows.map((x) => (
            <option value={x.slot + ":" + x.b.id} key={x.slot + ":" + x.b.id}>
              #{x.slot + 1} {x.a.name} / {x.b.name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid13">
        <table>
          <thead>
            <tr>
              {[
                "Player",
                "Last four · min",
                "Form (20′+)",
                "Starts this year",
                "Condition",
                "Sharpness",
                "Assessment",
              ].map((v) => (
                <th key={v}>{v}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[r.a, r.b].map((p, i) => {
              const v = i ? r.right : r.left;
              return (
                <tr key={p.id}>
                  <td>
                    <button onClick={() => open(p.id)}>{p.name} ↗</button>
                  </td>
                  <td>
                    {v.minutes} / {v.games * 80}
                  </td>
                  <td>
                    {v.rating?.toFixed(2) ?? "—"} · {v.sample} apps
                  </td>
                  <td>{v.starts}</td>
                  <td>{v.condition}%</td>
                  <td>{v.sharp}%</td>
                  <td>
                    {v.status} · {v.limit} min
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {s.world!.room?.people[r.b.id]?.ask && (
        <details>
          <summary>Talk to {r.b.name} before selecting</summary>
          <p>
            {s.world!.room.people[r.b.id].ask} · A promise covers three eligible
            games. A form challenge needs 20 minutes and a 7.0 rating in one
            appearance.
          </p>
          <div className="tools13">
            {replies.map((msg) => (
              <button
                key={msg}
                onClick={() => {
                  mutate((n) => reply(n, r.b.id, msg));
                  select(r.slot + ":" + r.b.id);
                  set(null);
                }}
              >
                {msg}
              </button>
            ))}
          </div>
        </details>
      )}
      {pending?.fixture === f.id ? (
        <p>
          Tracked: {by.get(pending.id)} · {pending.choice} · The journal will
          compare this with actual minutes.{" "}
          <button
            onClick={() =>
              mutate((n) => {
                delete living(n).pending;
              })
            }
          >
            Stop tracking
          </button>
        </p>
      ) : live ? (
        <div className="tools13">
          {(["Start", "Finish", "Hold", "Delegate"] as const).map((x, i) => (
            <button
              key={x}
              aria-pressed={choice === x}
              onClick={() => {
                set(x);
                time(r.need ? Math.max(40, Math.min(75, 80 - r.need)) : 55);
              }}
            >
              {
                [
                  "Start challenger",
                  "Plan a finish",
                  "Keep current XV",
                  "Delegate 23",
                ][i]
              }
            </button>
          ))}
          <button onClick={() => go("Dynamics")}>Commitments ↗</button>
        </div>
      ) : (
        <p>
          Selection opens in round {f.round}. Current team shown for comparison.
        </p>
      )}
      {choice && live && (
        <div className="tools13">
          {choice === "Finish" && (
            <select
              aria-label="Replacement minute"
              value={minute}
              onChange={(e) => time(+e.target.value)}
            >
              {Array.from({ length: 36 }, (_, i) => (
                <option key={i} value={40 + i}>
                  From {40 + i}′ · about {40 - i} min
                </option>
              ))}
            </select>
          )}
          <p>
            {!next
              ? "No legal swap available. Review cover first."
              : choice === "Delegate"
                ? "Assistant will reselect all 23."
                : choice === "Hold"
                  ? "Track the existing selection."
                  : next
                      .map((id, i) =>
                        id === s.selection[i]
                          ? ""
                          : "#" +
                            (i + 1) +
                            " " +
                            by.get(id) +
                            " replaces " +
                            by.get(s.selection[i]),
                      )
                      .filter(Boolean)
                      .join(" · ") || "Use the current bench."}
          </p>
          {next && (
            <button
              className="main13"
              onClick={() => {
                mutate((n) => decide(n, r.b.id, r.a.id, choice, minute, pick));
                set(null);
                select("");
              }}
            >
              Confirm & track
            </button>
          )}
          <button onClick={() => set(null)}>Cancel</button>
        </div>
      )}
    </section>
  );
}

export function Network({ s, mutate, open }: Props) {
  const w = s.world!,
    p = names(s),
    f = upcoming(s),
    meet = f && meeting(s, f),
    l = w.living;
  const [club, change] = useState(
    meet?.opponent ??
      l?.follow?.find((id) =>
        catalog.teams.some(
          (t) => t.id === id && t.competition === w.primary && id !== s.teamId,
        ),
      ) ??
      catalog.teams.find(
        (t) => t.competition === w.primary && t.id !== s.teamId,
      )!.id,
  );
  const d = dossier(s, club),
    watched = w.pulse?.watchlist ?? [],
    follow = l?.follow ?? [];
  const games = (w.pulse?.matches ?? [])
    .filter(
      (m) =>
        m.competition === w.primary &&
        [m.home, m.away].includes(club) &&
        [m.home, m.away].includes(s.teamId),
    )
    .reverse();
  const feed = (w.pulse?.stories ?? []).filter(
    (x) =>
      x.clubs.some((id) => follow.includes(id)) ||
      x.players.some((id) => watched.includes(id)),
  );
  const display = feed.filter(
    (x, i) =>
      x.category !== "Milestones" ||
      feed.findIndex(
        (y) => y.category === "Milestones" && x.date === y.date,
      ) === i,
  );
  return (
    <section className="return13">
      <div className="row13">
        <div>
          <small>Opposition file · {games.length} meetings</small>
          <h3>
            {nameOf(club)} · {d.post.vacant ? "Post vacant" : d.post.coach}
          </h3>
        </div>
        <div className="tools13">
          <select
            aria-label="Opposition club"
            value={club}
            onChange={(e) => change(e.target.value)}
          >
            {catalog.teams
              .filter((t) => t.competition === w.primary && t.id !== s.teamId)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
          </select>
          <button
            onClick={() =>
              mutate((n) => {
                living(n).follow = follow.includes(club)
                  ? follow.filter((id) => id !== club)
                  : [club, ...follow];
              })
            }
          >
            {follow.includes(club) ? "★ Following" : "☆ Follow rivalry"}
          </button>
        </div>
      </div>
      <p>
        {d.post.vacant
          ? d.post.record
          : "Since " +
            d.post.year +
            " · " +
            d.post.style +
            " · " +
            d.wins +
            " wins in " +
            d.games +
            " tracked games"}
        {d.prior && !d.post.vacant ? " · Succeeded " + d.prior.coach : ""}
      </p>
      <p>
        {d.n && !d.post.vacant
          ? "Recent approach: " +
            d.attack.label +
            " (" +
            d.attack.n +
            "/" +
            d.n +
            ") · " +
            d.defence.label +
            " (" +
            d.defence.n +
            "/" +
            d.n +
            ")"
          : "No verified games under the current coach."}
      </p>
      <div className="tools13">
        {games.slice(0, 4).map((x) => (
          <span key={x.id}>
            {x.date} · {nameOf(x.home)} {x.score.join("–")} {nameOf(x.away)}
          </span>
        ))}
      </div>
      <h3>
        Following · {watched.length} players / {follow.length} clubs
      </h3>
      <div className="tools13">
        {follow.map((id) => (
          <button key={id} onClick={() => change(id)}>
            {nameOf(id)}
          </button>
        ))}
        {watched.map((id) => (
          <button key={id} onClick={() => open(id)}>
            {p.get(id)} ↗
          </button>
        ))}
      </div>
      <div className="journal13">
        {display.slice(0, 40).map((x) => {
          const items =
            x.category === "Milestones"
              ? feed.filter(
                  (y) => y.category === "Milestones" && x.date === y.date,
                )
              : [x];
          return (
            <details key={x.id}>
              <summary>
                {x.date} ·{" "}
                {items.length > 1 ? items.length + " milestones" : x.title}
              </summary>
              {items.map((y) => (
                <article key={y.id}>
                  <p>
                    {items.length > 1 ? y.title + " · " : ""}
                    {y.text}
                  </p>
                  {y.players.slice(0, 4).map((id) => (
                    <button key={id} onClick={() => open(id)}>
                      {p.get(id)} ↗
                    </button>
                  ))}
                </article>
              ))}
            </details>
          );
        })}
        {!display.length && (
          <p>
            Follow a player from their profile or a club above to collect news
            here.
          </p>
        )}
      </div>
    </section>
  );
}
export function Follow({
  s,
  id,
  mutate,
}: Pick<Props, "s" | "mutate"> & { id: string }) {
  const followed = s.world!.pulse?.watchlist.includes(id);
  return (
    <button
      className="secondary"
      onClick={() =>
        mutate((n) => {
          const p = ensurePulse(n);
          p.watchlist = followed
            ? p.watchlist.filter((x) => x !== id)
            : [id, ...p.watchlist];
        })
      }
    >
      {followed ? "★ Following" : "☆ Follow player"}
    </button>
  );
}
export function Workload({ s, open }: Pick<Props, "s" | "open">) {
  const p = names(s),
    [q, set] = useState("");
  const rows = s
    .world!.memberships.filter(
      (x) => x.active && x.teamId === s.teamId && x.season === s.year,
    )
    .map((x) => ({
      id: x.playerId,
      r: playerReadiness(s, x.playerId),
      d: dutyDescription(s, x.playerId),
    }))
    .sort(
      (a, b) =>
        Number(!!b.d) - Number(!!a.d) || a.r.maxMinutes - b.r.maxMinutes,
    );
  return (
    <section className="return13">
      <div className="row13">
        <h3>
          {nameOf(s.teamId)} · {rows.filter((x) => x.d).length} duty notices
        </h3>
        <input
          placeholder="Find player"
          aria-label="Workload filter"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
      </div>
      <div className="grid13">
        <table>
          <thead>
            <tr>
              {[
                "Player",
                "Season min",
                "Fitness",
                "Sharpness",
                "Condition",
                "Guide",
                "Duty / availability",
              ].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows
              .filter((x) =>
                p.get(x.id)?.toLowerCase().includes(q.toLowerCase()),
              )
              .map(({ id, r, d }) => (
                <tr key={id}>
                  <td>
                    <button onClick={() => open(id)}>{p.get(id)}</button>
                  </td>
                  <td>
                    {Math.round(ledger(s, s.world!.primary, id)?.minutes ?? 0)}
                  </td>
                  <td>{r.fitness}%</td>
                  <td>{r.sharpness}%</td>
                  <td>{r.condition}%</td>
                  <td>{r.maxMinutes} min</td>
                  <td>{d ?? r.status}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
