"use client";
import { useState } from "react";
import type { Season, GameMatch } from "@/lib/sim/types";
import { catalog, registration, ledger } from "@/lib/world/catalog";
import { positionLabel } from "@/lib/product/display";
import { watch } from "@/lib/world/international";
import { shieldChallenge } from "@/lib/world/shield";
import { seasonClubPlayers } from "@/lib/world/reports";
import RepresentativeHub, { ShieldPanel } from "../world-representative";
import { CareerSeasonReview } from "../world-squad-planning";
import { MatchReport } from "../ui";
import { MatchPulse, PulseStory } from "../career-pulse";
import "./archive.css";
const club = (id?: string) =>
  catalog.teams.find((t) => t.id === id)?.name ?? "—";
type Base = { s: Season; onPlayer: (id: string) => void };
function Tabs({
  items,
  value,
  choose,
}: {
  items: string[];
  value: string;
  choose: (v: string) => void;
}) {
  return (
    <div className="a-tabs">
      {items.map((x) => (
        <button key={x} aria-pressed={value === x} onClick={() => choose(x)}>
          {x}
        </button>
      ))}
    </div>
  );
}
const date = (v: string) =>
  new Date(v.slice(0, 10) + "T12:00Z").toLocaleDateString("en-GB", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
export function Calendar({
  s,
  open,
  report,
  play,
}: {
  s: Season;
  open: (id: string) => void;
  report: (m: GameMatch) => void;
  play: () => void;
}) {
  const [scope, set] = useState("My club"),
    [filter, change] = useState("All dates"),
    [round, pick] = useState("");
  const mine = (f: Season["fixtures"][number]) =>
    [f.home, f.away].includes(s.teamId);
  const list = s.fixtures
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.round - b.round);
  const ours = list.filter(mine),
    next = ours.find((f) => !f.result);
  const result = (f: (typeof list)[number]) => {
    if (!f.result || !mine(f)) return "";
    const [a, b] = f.result.teams.map((t) => t.stats.score);
    return a === b ? "D" : a > b === (s.teamId === f.home) ? "W" : "L";
  };
  const record = ours.map(result);
  const rows = list.filter(
    (f) =>
      (scope === "League" || mine(f)) &&
      (!round || f.round === +round) &&
      (filter === "All dates" || !!f.result === (filter === "Results")),
  );
  return (
    <div className="archive">
      <header>
        <div>
          <small>
            {club(s.teamId)} · {s.year}
          </small>
          <h2>
            {next
              ? "Next: " +
                club(next.home === s.teamId ? next.away : next.home) +
                " · " +
                date(next.date)
              : "Season record"}
          </h2>
        </div>
        <div className="a-record">
          {["W", "D", "L"].map((k) => (
            <span key={k}>
              <b>{record.filter((v) => v === k).length}</b> {k}
            </span>
          ))}
        </div>
      </header>
      <div className="a-tools">
        <Tabs
          items={["My club", "League"]}
          value={scope}
          choose={(v) => {
            set(v);
            pick("");
          }}
        />
        <select
          aria-label="Fixture status"
          value={filter}
          onChange={(e) => change(e.target.value)}
        >
          {["All dates", "Upcoming", "Results"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select
          aria-label="Round"
          value={round}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">All rounds</option>
          {Array.from(
            new Set((scope === "League" ? list : ours).map((f) => f.round)),
          )
            .sort((a, b) => a - b)
            .map((n) => (
              <option value={n} key={n}>
                Round {n}
              </option>
            ))}
        </select>
        <span>{rows.length} fixtures</span>
      </div>
      <div className="a-scroll" key={scope + round + filter}>
        {rows.map((f) => {
          const current =
            mine(f) &&
            f.round === s.round &&
            s.world!.phase === s.world!.primary;
          const shield = f.result
            ? s.world!.shield?.history.some((h) => h.fixtureId === f.id)
            : shieldChallenge(s, f);
          return (
            <button
              className="fixture13"
              key={f.id}
              data-next={f === next}
              onClick={() =>
                f.result
                  ? report(f.result)
                  : current
                    ? play()
                    : open(f.home === s.teamId ? f.away : f.home)
              }
            >
              <span>
                {date(f.date)}
                <small>
                  R{f.round} · {f.stage}
                  {shield
                    ? f.result
                      ? " · Shield"
                      : " · Potential Shield"
                    : ""}
                </small>
              </span>
              <b>{club(f.home)}</b>
              <strong data-outcome={result(f)}>
                {f.result
                  ? f.result.teams.map((t) => t.stats.score).join(" – ")
                  : "v"}
              </strong>
              <b>{club(f.away)}</b>
              <span className="a-venue">{f.venue}</span>
              <em>
                {f.result
                  ? "Report"
                  : current
                    ? s.activeMatch
                      ? "Resume"
                      : "Select 23"
                    : mine(f)
                      ? "Opponent"
                      : "Home club"}{" "}
                ↗
              </em>
            </button>
          );
        })}
        {!rows.length && <p>No fixtures match these filters.</p>}
      </div>
    </div>
  );
}

export function Representative({
  s,
  onPlayer,
  mutate,
}: Base & { mutate: (f: (s: Season) => void) => void }) {
  const [tab, set] = useState("Watchlist"),
    [q, search] = useState(""),
    [filter, change] = useState("");
  const all = tab === "Watchlist" ? watch(s) : [],
    squads = s.world!.squads.filter((x) => x.nation === "New Zealand");
  const rows = all
    .map((x) => ({
      ...x,
      team: club(
        (registration(s, x.p.id, "SR") ?? registration(s, x.p.id, "NPC"))
          ?.teamId,
      ),
    }))
    .filter(
      (x) =>
        (!filter || filter === x.status) &&
        [x.p.name, x.team, positionLabel(x.p.position)]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    );
  return (
    <div className="archive">
      <header>
        <div>
          <small>New Zealand · {s.year}</small>
          <h2>All Blacks selection</h2>
        </div>
        <Tabs
          items={[
            "Watchlist",
            "Duty & fixtures",
            "All Blacks XV",
            "Squad archive",
          ]}
          value={tab}
          choose={set}
        />
      </header>
      {tab === "Watchlist" ? (
        <>
          <div className="a-tools">
            <input
              aria-label="Filter players"
              placeholder="Player, club or position"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label="Selection status"
              value={filter}
              onChange={(e) => change(e.target.value)}
            >
              <option value="">All contenders</option>
              {Array.from(new Set(all.map((x) => x.status))).map((k) => (
                <option value={k} key={k}>
                  {positionLabel(k.toLowerCase())}
                </option>
              ))}
            </select>
            <span>
              {rows.length} players · SR form where available, otherwise NPC
            </span>
          </div>
          <div className="a-scroll" key={filter + q}>
            <table>
              <thead>
                <tr>
                  {[
                    "Player",
                    "Position",
                    "Club",
                    "Form",
                    "Min",
                    "Status",
                    "Outlook",
                  ].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((x) => (
                  <tr key={x.p.id}>
                    <td>
                      <button onClick={() => onPlayer(x.p.id)}>
                        {x.p.name}
                      </button>
                    </td>
                    <td>{positionLabel(x.p.position)}</td>
                    <td>{x.team}</td>
                    <td>
                      {ledger(s, "SR", x.p.id)?.apps ||
                      ledger(s, "NPC", x.p.id)?.apps
                        ? x.form.toFixed(2)
                        : "—"}
                    </td>
                    <td>{Math.round(x.minutes)}</td>
                    <td>{positionLabel(x.status.toLowerCase())}</td>
                    <td>{positionLabel(x.label.toLowerCase())}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && <p>No players match this search.</p>}
          </div>
        </>
      ) : tab === "Squad archive" ? (
        <div>
          {squads
            .slice()
            .reverse()
            .map((q) => (
              <button
                className="a-link"
                key={q.year}
                onClick={() =>
                  mutate((n) => {
                    n.world!.announcement = n.world!.squads.findIndex(
                      (x) => x.year === q.year && x.nation === "New Zealand",
                    );
                  })
                }
              >
                {q.year} · {q.ids.length} selected · {q.newCaps.length} first
                selections ↗
              </button>
            ))}
          {!squads.length && (
            <p>Selections appear here after the squad announcement.</p>
          )}
        </div>
      ) : (
        <RepresentativeHub
          s={s}
          mutate={mutate}
          onPlayer={onPlayer}
          xvOnly={tab === "All Blacks XV"}
        />
      )}
    </div>
  );
}
export function History({
  s,
  onPlayer,
  onClub,
  plan,
}: Base & { onClub: (id: string) => void; plan: () => void }) {
  const w = s.world!,
    [year, pick] = useState(s.year),
    [tab, set] = useState("Moments"),
    [category, change] = useState("");
  const review = w.reviews.find(
    (r) => r.year === year && r.competition === w.primary,
  );
  const stories = (w.pulse?.stories ?? []).filter(
    (x) => x.year === year && x.clubs.includes(s.teamId),
  );
  const visible = stories.filter((x) => !category || x.category === category);
  const players = new Map(
    seasonClubPlayers(s, s.teamId, year).map((p) => [p.id, p.name]),
  );
  const awards = (w.pulse?.awards ?? [])
    .filter(
      (x) =>
        x.year === year &&
        x.competition === w.primary &&
        x.ids.some((id) => players.has(id)),
    )
    .reverse();
  const rank = review?.table.findIndex((t) => t.id === s.teamId) ?? -1;
  return (
    <div className="archive">
      <header>
        <div>
          <small>
            {club(s.teamId)} · {w.primary}
          </small>
          <h2>
            {review
              ? review.champion === s.teamId
                ? "Champions"
                : (rank >= 0 ? "Table: #" + (rank + 1) + " · " : "") +
                  club(review.champion) +
                  " won the title"
              : "Season in progress"}
          </h2>
        </div>
        <select
          aria-label="History season"
          value={year}
          onChange={(e) => {
            pick(+e.target.value);
            change("");
          }}
        >
          {Array.from({ length: s.year - w.originYear + 1 }, (_, i) => (
            <option key={i}>{s.year - i}</option>
          ))}
        </select>
      </header>
      <div className="a-tools">
        <Tabs
          items={[
            "Moments",
            "Player honours",
            "Season review",
            ...(w.shield ? ["Shield · all years"] : []),
          ]}
          value={tab}
          choose={set}
        />
        {tab === "Moments" && (
          <select
            aria-label="Story category"
            value={category}
            onChange={(e) => change(e.target.value)}
          >
            <option value="">All stories ({stories.length})</option>
            {Array.from(new Set(stories.map((x) => x.category))).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        )}
      </div>
      <div className="a-scroll" key={tab + year + category}>
        {tab === "Moments" ? (
          <>
            {visible.map((x) => (
              <details key={x.id}>
                <summary>
                  <small>{x.category}</small>
                  {x.title}
                </summary>
                <PulseStory
                  story={x}
                  s={s}
                  onPlayer={onPlayer}
                  onClub={onClub}
                />
              </details>
            ))}
            {!visible.length && (
              <p>Club moments will appear as the season unfolds.</p>
            )}
          </>
        ) : tab === "Player honours" ? (
          <>
            <p>
              Awards earned by players who represented the club this season.
            </p>
            {awards.map((a) => (
              <details key={a.id} open>
                <summary>
                  <small>{a.round ? "Round " + a.round : "Season"}</small>
                  {a.kind}
                </summary>
                {a.ids
                  .filter((id) => players.has(id))
                  .map((id) => (
                    <button
                      className="a-link"
                      key={id}
                      onClick={() => onPlayer(id)}
                    >
                      {players.get(id)} ↗
                    </button>
                  ))}
              </details>
            ))}
            {!awards.length && <p>No honours recorded yet.</p>}
          </>
        ) : tab === "Season review" ? (
          review ? (
            <CareerSeasonReview
              s={s}
              season={year}
              onPlayer={onPlayer}
              onPlanning={plan}
            />
          ) : (
            <p>The review opens after the competition finishes.</p>
          )
        ) : (
          <ShieldPanel s={s} />
        )}
      </div>
    </div>
  );
}

export function PlanningTabs({
  squad,
  individual,
}: {
  squad: React.ReactNode;
  individual: React.ReactNode;
}) {
  const [tab, set] = useState("Squad outlook");
  return (
    <>
      <div className="archive">
        <div className="a-tools">
          <Tabs
            items={["Squad outlook", "Assistant instructions"]}
            value={tab}
            choose={set}
          />
        </div>
      </div>
      <div className="plan-scroll" key={tab}>
        {tab === "Squad outlook" ? squad : individual}
      </div>
    </>
  );
}

export function PastMatch({
  s,
  m,
  onPlayer,
  onClub,
  back,
}: Base & { m: GameMatch; onClub: (id: string) => void; back: () => void }) {
  const [view, set] = useState("Summary");
  const [home, away] = m.teams;
  return (
    <div className="archive">
      <header>
        <div>
          <small>
            Full time ·{" "}
            {s.fixtures.find((f) => f.result?.id === m.id)?.date.slice(0, 10)}
          </small>
          <h2>
            {home.name}　{home.stats.score} – {away.stats.score}　{away.name}
          </h2>
        </div>
        <button className="secondary" onClick={back}>
          Back to fixtures
        </button>
      </header>
      <div className="a-tools">
        <Tabs
          items={["Summary", "Analysis", "Team stats", "Ratings", "Events"]}
          value={view}
          choose={set}
        />
      </div>
      <div className="a-scroll" key={view}>
        {view === "Summary" && (
          <MatchPulse
            archived
            s={s}
            m={m}
            onPlayer={onPlayer}
            onClub={onClub}
          />
        )}
        <MatchReport m={m} view={view} onPlayer={onPlayer} />
      </div>
    </div>
  );
}
