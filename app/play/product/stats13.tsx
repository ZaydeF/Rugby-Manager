"use client";
import { useState, useMemo, useLayoutEffect, useRef } from "react";
import type { Season, GameMatch } from "@/lib/sim/types";
import type { Competition } from "@/lib/world/types";
import { catalog, worldPlayers, worldAge, KEY } from "@/lib/world/catalog";
import { clubName, ensurePulse } from "@/lib/world/pulse";
import { positionLabel } from "@/lib/product/display";
import { ranked } from "@/lib/world/schedule";
import {
  metrics,
  players,
  total,
  negative,
  scalable,
  percentiles,
  value,
  fraction,
  results,
  teamStats,
  chronological,
  type Metric,
  type Row,
  type Role,
} from "@/lib/world/stats13";
import { usePreference } from "../use-preference";
import { PulseStory } from "../career-pulse";
import { PastMatch } from "./archive";
import "./stats13.css";

type Props = {
  s: Season;
  onPlayer: (id: string) => void;
  onClub: (id: string) => void;
};
const tabs = [
  "Player leaders",
  "Compare",
  "Team statistics",
  "Head to head",
  "Overview",
  "Fixtures",
  "Table",
  "Awards",
  "History",
];
const keys = Object.keys(metrics) as Metric[];
const defaults = {
  tab: tabs[0],
  year: 0,
  position: "",
  club: "",
  young: false,
  min: 0,
  last: 0,
  role: "All" as Role,
  metric: "rating" as Metric,
  per: false,
  q: "",
  reverse: false,
  left: "",
  right: "",
  host: "",
  guest: "",
  allYears: true,
};
const signed = (n: number) => (n > 0 ? "+" + n : String(n));
const rate = (a: number, n: number) =>
  n ? Math.round((100 * a) / n) + "%" : "—";
function display(r: Row | undefined, k: Metric, per: boolean) {
  const n = value(r, k, per);
  if (n === null) return "—";
  if (k === "kickPercent" || k === "tacklePercent")
    return n.toFixed(1) + "% · " + fraction(r!.sum, k).join("/");
  return n.toFixed(k === "rating" || (per && scalable(k)) ? 2 : 0);
}
function Trail({
  values,
  labels,
  scale = 1,
}: {
  values: number[];
  labels: string[];
  scale?: number;
}) {
  if (!values.length) return <>—</>;
  const min = -2,
    span = 6;
  return (
    <span className="sxTrail" aria-label={labels.join(", ")}>
      {values.map((v, i) => (
        <i
          key={i}
          title={labels[i]}
          style={{
            height: 4 + 20 * Math.min(1, Math.max(0, (v / scale - min) / span)),
            background: v < 0 ? "#f49086" : v === 0 ? "#93a8bd" : "#70dbc2",
          }}
        />
      ))}
    </span>
  );
}
function Form({ r }: { r: Row }) {
  const g = r.games.slice(-5);
  return (
    <Trail
      values={g.map((x) => x.stats.rating - 6.5)}
      labels={g.map(
        (x) =>
          x.date +
          " v " +
          clubName(x.opponent) +
          " · " +
          x.stats.rating.toFixed(2),
      )}
    />
  );
}
export default function Stats13(props: Props) {
  const { s } = props;
  return <Centre key={s.teamId + ":" + s.seed} {...props} />;
}
function Centre({ s, onPlayer, onClub }: Props) {
  const w = s.world!,
    pulse = ensurePulse(s),
    store = "stats13:" + s.teamId + ":" + s.seed;
  const [prefs, save] = usePreference(
    store,
    { ...defaults, comp: w.primary },
    true,
  );
  const [pairs, savePairs] = usePreference<string[][]>(
    store + ":pairs",
    [],
    true,
  );
  const [match, show] = useState<GameMatch | null>(null);
  const f = prefs,
    update = (patch: Partial<typeof f>) => save({ ...f, ...patch });
  const { comp, metric, per, tab } = f,
    year = Number(f.year >= w.originYear && f.year <= s.year ? f.year : s.year);
  const requestedRole = String(f.role) as Role, requestedLast = Number(f.last);
  const clubs = catalog.teams.filter((t) => t.competition === comp),
    fixtures = comp === w.primary ? s.fixtures : w.background.fixtures;
  const clubOptions = clubs.map((t) => (
    <option key={t.id} value={t.id}>
      {t.name}
    </option>
  ));
  const { all, games, archive, compact, role, last, rows, prev, series } =
    useMemo(() => {
      const all = pulse.matches
        .filter((m) => m.competition === comp)
        .sort(chronological);
      const games = all.filter((m) => m.year === year);
      const archive = pulse.archived?.[year + "-" + comp] ?? [];
      const compact = archive.length > 0,
        role = compact ? "All" : requestedRole,
        last = compact ? 0 : requestedLast;
      const rows = players(games, archive, role, last);
      const prev = players(
        all.filter((m) => m.year === year - 1),
        pulse.archived?.[year - 1 + "-" + comp],
        role,
        last,
      );
      const series =
        tab !== "Compare"
          ? []
          : Array.from({ length: year - w.originYear + 1 }, (_, i) => {
              const y = year - i;
              return {
                year: y,
                totals: players(
                  all.filter((m) => m.year === y),
                  pulse.archived?.[y + "-" + comp],
                ),
              };
            });
      return { all, games, archive, compact, role, last, rows, prev, series };
    }, [
      pulse.matches,
      pulse.archived,
      w.originYear,
      tab,
      year,
      comp,
      requestedRole,
      requestedLast,
    ]);
  const roster = useMemo(
    () => new Map(worldPlayers(s).map((p) => [p.id, p])),
    [s],
  );
  const name = (id: string) => roster.get(id)?.name ?? id,
    pos = (id: string) => roster.get(id)?.position ?? "";
  const player = (id: string) => (
    <button className="sxLink" onClick={() => onPlayer(id)}>
      {name(id)}
    </button>
  );
  const club = (id: string) => (
    <button className="sxLink" onClick={() => onClub(id)}>
      {clubName(id)}
    </button>
  );
  const qualified = [...rows.values()].filter((r) => r.sum.minutes >= f.min);
  const ranks = percentiles(qualified, pos, metric, per);
  const age = (id: string) => {
    const p = roster.get(id),
      a = p && worldAge(s, p);
    return a == null ? null : a - s.year + year;
  };
  const filtered = f.club ? players(games, archive, role, last, f.club) : rows;
  const leaders = [...filtered.values()]
    .filter(
      (r) =>
        r.sum.minutes >= f.min &&
        (!f.young || (age(r.id) ?? 99) < 23) &&
        (!f.position || pos(r.id) === f.position) &&
        name(r.id).toLowerCase().includes(f.q.trim().toLowerCase()),
    )
    .sort((a, b) => {
      const x = value(a, metric, per),
        y = value(b, metric, per);
      if (x === null || y === null)
        return Number(x === null) - Number(y === null);
      return (
        (x - y) * (negative(metric) !== f.reverse ? 1 : -1) ||
        b.sum.minutes - a.sum.minutes ||
        name(a.id).localeCompare(name(b.id))
      );
    });
  const host =
    f.host || clubs.find((t) => t.id === s.teamId)?.id || clubs[0].id;
  const guest =
    clubs.find((t) => t.id === f.guest && t.id !== host)?.id ??
    clubs.find((t) => t.id !== host)!.id;
  const duels = results(f.allYears ? all : games, host, guest);
  const sorted =
    tab !== "Compare"
      ? []
      : [...rows.values()].sort((a, b) => name(a.id).localeCompare(name(b.id)));
  const left = f.left || leaders[0]?.id || "",
    right =
      f.right ||
      leaders.find((r) => r.id !== left && pos(r.id) === pos(left))?.id ||
      leaders.find((r) => r.id !== left)?.id ||
      "";
  const sides = [left, right],
    pair = sides.slice().sort(),
    fav = pairs.some((x) => x.join() === pair.join());
  const reports = new Map(
    (year === s.year ? fixtures : []).map((x) => [x.id, x.result]),
  );
  const score = (id: string, line: string) =>
    reports.get(id) ? (
      <button onClick={() => show(reports.get(id)!)}>{line}</button>
    ) : (
      <b>{line}</b>
    );
  const latest = Math.max(0, ...games.map((m) => m.round)),
    awards = pulse.awards.filter(
      (a) => a.year === year && a.competition === comp,
    );
  const reviews = w.reviews.filter((r) => r.competition === comp);
  const table =
    year === s.year
      ? ranked(comp === w.primary ? s.standings : w.background.standings)
      : (reviews.find((r) => r.year === year)?.table ?? []);
  const pane = useRef<HTMLDivElement>(null);
  const scrollKey = store + ":scroll:" + tab;
  const selection = JSON.stringify([
    comp,
    year,
    f.position,
    f.club,
    f.min,
    last,
    role,
    f.q,
    metric,
    per,
    f.young,
    f.reverse,
    host,
    guest,
    f.allYears,
    left,
    right,
  ]);
  useLayoutEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(scrollKey) || "null");
      if (pane.current)
        pane.current.scrollTop = saved?.selection === selection ? saved.top : 0;
    } catch {}
  }, [scrollKey, selection, match]);
  if (match)
    return (
      <PastMatch
        s={s}
        m={match}
        onPlayer={onPlayer}
        onClub={onClub}
        back={() => show(null)}
      />
    );
  const comparison = tab === "Compare",
    board = tab === "Player leaders",
    team = tab === "Team statistics",
    head = tab === "Head to head";
  const percentile = (id: string, pool = ranks) => {
    const result = pool.get(id);
    return result?.pct == null ? (
      "—"
    ) : (
      <span
        className="sxRank"
        title={
          "Compared with " +
          result.n +
          " qualifying " +
          positionLabel(pos(id)) +
          " players across the competition"
        }
      >
        P{result.pct} <small>/{result.n}</small>
      </span>
    );
  };
  const trend = (id: string, k: Metric) => {
    const a = value(rows.get(id), k, per),
      b = value(prev.get(id), k, per);
    if (a == null || b == null) return "—";
    const diff = Number((a - b).toFixed(2));
    return (
      <span
        title={year - 1 + ": " + display(prev.get(id), k, per)}
        className={!diff ? "" : diff > 0 !== negative(k) ? "sxGood" : "sxBad"}
      >
        {signed(diff)}
        {k.endsWith("Percent") ? " pp" : ""}
      </span>
    );
  };
  const empty = (
    <p className="sxNote">
      No results in this sample. Try another season or broaden the filters.
    </p>
  );
  return (
    <section className="stats13">
      <header>
        <div>
          <small>COMPETITION CENTRE</small>
          <h2>Statistics</h2>
        </div>
        <select
          aria-label="Competition"
          value={comp}
          onChange={(e) =>
            update({
              comp: e.target.value as Competition,
              club: "",
              host: "",
              guest: "",
              left: "",
              right: "",
            })
          }
        >
          <option value="SR">Super Rugby</option>
          <option value="NPC">NPC</option>
        </select>
        <select
          aria-label="Season"
          disabled={tab === "History" || (head && f.allYears)}
          value={f.year === year ? year : 0}
          onChange={(e) => update({ year: +e.target.value })}
        >
          <option value={0}>Current · {s.year}</option>
          {Array.from({ length: s.year - w.originYear + 1 }, (_, i) => (
            <option key={i}>{s.year - i}</option>
          ))}
        </select>
        <button onClick={() => save({ ...defaults, comp, tab })}>
          Reset filters
        </button>
      </header>
      <nav>
        {tabs.map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => update({ tab: t })}
          >
            {t}
          </button>
        ))}
      </nav>
      {(comparison || board) && (
        <>
          <div className="sxTools">
            {board && (
              <>
                <input
                  type="search"
                  aria-label="Search players"
                  placeholder="Find a player"
                  value={f.q}
                  onChange={(e) => update({ q: e.target.value })}
                />
                <select
                  aria-label="Position filter"
                  value={f.position}
                  onChange={(e) => update({ position: e.target.value })}
                >
                  <option value="">All positions</option>
                  {Object.keys(KEY).map((p) => (
                    <option value={p} key={p}>
                      {positionLabel(p)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Club filter"
                  value={f.club}
                  onChange={(e) => update({ club: e.target.value })}
                >
                  <option value="">All clubs</option>
                  {clubOptions}
                </select>
                <label>
                  <input
                    type="checkbox"
                    checked={f.young}
                    onChange={(e) => update({ young: e.target.checked })}
                  />{" "}
                  U23
                </label>
              </>
            )}
            <select
              aria-label="Role"
              disabled={compact}
              value={role}
              onChange={(e) => update({ role: e.target.value as Role })}
            >
              <option value="All">All appearances</option>
              <option value="Starts">Starts only</option>
              <option value="Bench">Off the bench</option>
            </select>
            <select
              aria-label="Form window"
              disabled={compact}
              value={last}
              onChange={(e) => update({ last: +e.target.value })}
            >
              <option value={0}>Full season</option>
              <option value={3}>Last 3</option>
              <option value={5}>Last 5</option>
            </select>
            <label>
              Min minutes{" "}
              <input
                type="number"
                min={0}
                max={9999}
                value={f.min}
                onChange={(e) =>
                  update({ min: Math.min(9999, Math.max(0, +e.target.value)) })
                }
              />
            </label>
            <button aria-pressed={per} onClick={() => update({ per: !per })}>
              Per 80
            </button>
            {board && (
              <>
                <select
                  aria-label="Metric"
                  value={metric}
                  onChange={(e) =>
                    update({ metric: e.target.value as Metric, reverse: false })
                  }
                >
                  {keys.map((k) => (
                    <option key={k} value={k}>
                      {metrics[k]}
                    </option>
                  ))}
                </select>
                <button
                  title="Reverse sorting"
                  onClick={() => update({ reverse: !f.reverse })}
                >
                  {negative(metric) !== f.reverse ? "↑" : "↓"} Sort
                </button>
              </>
            )}
          </div>
          <p className="sxNote">
            {board ? leaders.length + " players · " : ""}P = positional
            percentile / sample across the league, subject to minimum minutes.{" "}
            {f.club && board
              ? "Club totals only; percentiles and comparisons use all clubs. "
              : ""}
            {per
              ? "Counts per 80; ratings, minutes, appearances and percentages unchanged. "
              : ""}
            {compact ? "Archive: totals only. " : ""}Δ vs {year - 1} in the same
            window. {last || role !== "All" ? "Detailed seasons only. " : ""}
            Form: ratings vs 6.5, latest on right.
          </p>
        </>
      )}
      <div
        ref={pane}
        className="sxPane"
        onScroll={(e) => {
          try {
            sessionStorage.setItem(
              scrollKey,
              JSON.stringify({ selection, top: e.currentTarget.scrollTop }),
            );
          } catch {}
        }}
      >
        {board &&
          (!leaders.length ? (
            empty
          ) : (
            <table>
              <thead>
                <tr>
                  {[
                    "#",
                    "Player",
                    "Club",
                    "Apps",
                    "Min",
                    "Form",
                    metrics[metric],
                    "Position",
                    "Δ",
                    "",
                  ].map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {leaders.map((r, i) => (
                  <tr key={r.id}>
                    <td>{i + 1}</td>
                    <td>
                      {player(r.id)}
                      <small>
                        {positionLabel(pos(r.id))} · {age(r.id) ?? "—"}
                      </small>
                    </td>
                    <td>{club(r.team)}</td>
                    <td>{r.apps}</td>
                    <td>{Math.round(r.sum.minutes)}</td>
                    <td>
                      <Form r={r} />
                    </td>
                    <td>
                      <strong>{display(r, metric, per)}</strong>
                    </td>
                    <td>{percentile(r.id)}</td>
                    <td>{f.club ? "—" : trend(r.id, metric)}</td>
                    <td>
                      <button
                        onClick={() =>
                          update({
                            tab: "Compare",
                            left: r.id,
                            right:
                              right === r.id
                                ? left === r.id
                                  ? ""
                                  : left
                                : right,
                          })
                        }
                      >
                        Compare
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        {comparison && (
          <>
            <div className="sxTools">
              {sides.map((id, i) => (
                <select
                  key={i}
                  aria-label={"Player " + (i + 1)}
                  value={id}
                  onChange={(e) =>
                    update(
                      i
                        ? { left, right: e.target.value }
                        : { left: e.target.value, right },
                    )
                  }
                >
                  {!rows.has(id) && (
                    <option value={id}>
                      {id ? name(id) + " · no appearances" : "Choose player"}
                    </option>
                  )}
                  {sorted.map((r) => (
                    <option
                      key={r.id}
                      disabled={r.id === sides[1 - i]}
                      value={r.id}
                    >
                      {name(r.id)} · {positionLabel(pos(r.id))} ·{" "}
                      {clubName(r.team)}
                    </option>
                  ))}
                </select>
              ))}
              <button
                disabled={!left || !right || left === right}
                aria-pressed={fav}
                onClick={() =>
                  savePairs(
                    fav
                      ? pairs.filter((x) => x.join() !== pair.join())
                      : [pair, ...pairs],
                  )
                }
              >
                {fav ? "★ Remove favourite" : "☆ Save pair"}
              </button>
              {pairs.length > 0 && (
                <select
                  aria-label="Saved comparisons"
                  value=""
                  onChange={(e) => {
                    const p = pairs[+e.target.value];
                    if (p) update({ left: p[0], right: p[1] });
                  }}
                >
                  <option value="" disabled>
                    Saved pairs ({pairs.length})
                  </option>
                  {pairs.map((p, i) => (
                    <option key={i} value={i}>
                      {p.map(name).join(" / ")}
                    </option>
                  ))}
                </select>
              )}
            </div>
            {!left || !right ? (
              empty
            ) : (
              <>
                <div className="sxGrid sxCards">
                  {sides.map((id) => {
                    const r = rows.get(id);
                    return (
                      <article key={id}>
                        {player(id)} · {positionLabel(pos(id))}
                        {r ? (
                          <>
                            <p>
                              {club(r.team)} · {r.apps} apps ·{" "}
                              {Math.round(r.sum.minutes)} min　
                              <Form r={r} />
                            </p>
                            <details>
                              <summary>
                                Season trajectory · all appearances
                              </summary>
                              <table>
                                <thead>
                                  <tr>
                                    {[
                                      "Year",
                                      "Apps",
                                      "Min",
                                      "Rating",
                                      "Pts",
                                      "Metres",
                                      "Tackles",
                                    ].map((label) => (
                                      <th key={label}>{label}</th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {series.map((x) => (
                                    <tr key={x.year}>
                                      <td>{x.year}</td>
                                      {(
                                        [
                                          "apps",
                                          "minutes",
                                          "rating",
                                          "points",
                                          "metres",
                                          "tackles",
                                        ] as Metric[]
                                      ).map((k) => (
                                        <td key={k}>
                                          {display(x.totals.get(id), k, per)}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </details>
                            {!compact && (
                              <details>
                                <summary>
                                  Starts, replacements & match log
                                </summary>
                                {(["Starts", "Bench"] as Role[]).map((mode) => {
                                  const sample = total(
                                    id,
                                    r.games.filter((g) => g.role === mode),
                                  );
                                  return (
                                    <p key={mode}>
                                      {mode} · {sample.apps} apps ·{" "}
                                      {Math.round(sample.sum.minutes ?? 0)} min
                                      · {display(sample, "rating", false)}{" "}
                                      rating · {display(sample, "points", per)}{" "}
                                      pts{per ? "/80" : ""}
                                    </p>
                                  );
                                })}
                                {[...r.games].reverse().map((g, i) => (
                                  <p key={i}>
                                    {g.date} · {club(g.opponent)} ·{" "}
                                    {g.role === "All" ? "—" : g.role} ·{" "}
                                    {Math.round(g.stats.minutes)}′ ·{" "}
                                    <b>{g.stats.rating.toFixed(2)}</b>
                                  </p>
                                ))}
                              </details>
                            )}
                          </>
                        ) : (
                          <p>No appearances in this sample.</p>
                        )}
                      </article>
                    );
                  })}
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>Measure</th>
                      {sides.map((id) => (
                        <th key={id} colSpan={3}>
                          {name(id)} · value / position / Δ
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {keys.map((k) => {
                      const pool = percentiles(qualified, pos, k, per);
                      const a = value(rows.get(left), k, per),
                        b = value(rows.get(right), k, per);
                      return (
                        <tr key={k}>
                          <td>
                            {metrics[k]}
                            {per && scalable(k) ? " /80" : ""}
                          </td>
                          {sides.flatMap((id, i) => [
                            <td
                              key={i}
                              className={
                                a !== null &&
                                b !== null &&
                                a !== b &&
                                (a > b !== negative(k)) === (i === 0)
                                  ? "sxGood"
                                  : ""
                              }
                            >
                              {display(rows.get(id), k, per)}
                            </td>,
                            <td key={"p" + i}>{percentile(id, pool)}</td>,
                            <td key={"d" + i}>{trend(id, k)}</td>,
                          ])}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </>
            )}
          </>
        )}
        {(team || head) && (
          <div className="sxTools">
            <select
              aria-label="Club"
              value={host}
              onChange={(e) =>
                update({
                  host: e.target.value,
                  guest: e.target.value === guest ? host : guest,
                })
              }
            >
              {clubOptions}
            </select>
            {head && (
              <>
                vs{" "}
                <select
                  aria-label="Opponent"
                  value={guest}
                  onChange={(e) => update({ guest: e.target.value })}
                >
                  {clubOptions.filter((c) => c.key !== host)}
                </select>
                <label>
                  <input
                    type="checkbox"
                    checked={f.allYears}
                    onChange={(e) => update({ allYears: e.target.checked })}
                  />{" "}
                  All seasons
                </label>
              </>
            )}
          </div>
        )}
        {team && (
          <>
            <p className="sxNote">
              Select a club for its match trend. Bars show points difference,
              most recent on right. Set pieces and carries use available full
              reports only. Gain = attempts gaining at least three metres.
            </p>
            <table>
              <thead>
                <tr>
                  {[
                    "Club",
                    "P",
                    "Margins",
                    "For",
                    "Against",
                    "Tries",
                    "Breaks",
                    "Tackles",
                    "Success",
                    "TO won",
                    "Penalties",
                    "Scrum",
                    "Lineout",
                    "Gain",
                    "Reports",
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {clubs.map(({ id }) => {
                  const {
                    games: g,
                    sum: v,
                    detail: d,
                    count,
                    pf,
                    pa,
                  } = teamStats(
                    games,
                    archive,
                    year === s.year ? fixtures : [],
                    id,
                  );
                  return (
                    <tr key={id} className={id === host ? "sxSelected" : ""}>
                      <td>
                        <button
                          className="sxLink"
                          onClick={() => update({ host: id })}
                        >
                          {clubName(id)}
                        </button>
                      </td>
                      <td>{g.length}</td>
                      <td>
                        <Trail
                          scale={10}
                          values={g.map((x) => x.margin)}
                          labels={g.map(
                            (x) =>
                              x.m.date +
                              " v " +
                              clubName(x.opponent) +
                              " " +
                              signed(x.margin),
                          )}
                        />
                      </td>
                      <td>{pf}</td>
                      <td>{pa}</td>
                      <td>{v.tries ?? "—"}</td>
                      <td>{v.linebreaks ?? "—"}</td>
                      <td>{v.tackles ?? "—"}</td>
                      <td>{rate(v.tackles, v.tackles + v.missedTackles)}</td>
                      <td>{v.turnovers ?? "—"}</td>
                      <td>{v.penalties ?? "—"}</td>
                      <td>{rate(d.scrums, d.scrums + d.scrumsLost)}</td>
                      <td>{rate(d.lineouts, d.lineouts + d.lineoutsLost)}</td>
                      <td>{rate(d.positive, d.carries)}</td>
                      <td>{count}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}
        {(team || head) &&
          (() => {
            const g = head ? duels : results(games, host),
              wins = g.filter((x) => x.result === "W").length,
              draws = g.filter((x) => x.result === "D").length;
            if (!g.length)
              return (
                <p className="sxNote">
                  No meetings recorded for this selection yet.
                </p>
              );
            return (
              <>
                <div className="sxTools">
                  {club(host)}{" "}
                  <strong>
                    {wins}W　{draws}D　{g.length - wins - draws}L
                  </strong>{" "}
                  · {g.reduce((n, x) => n + x.pf, 0)} for ·{" "}
                  {g.reduce((n, x) => n + x.pa, 0)} against ·{" "}
                  {g.filter((x) => Math.abs(x.margin) <= 7).length} within seven
                </div>
                <table>
                  <thead>
                    <tr>
                      {[
                        "Date",
                        "Round",
                        "Venue",
                        "Opponent",
                        "Result",
                        "Score (H–A)",
                        "Margin",
                        "Attack",
                        "Defence",
                      ].map((t) => (
                        <th key={t}>{t}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[...g].reverse().map((x) => (
                      <tr key={x.m.id}>
                        <td>{x.m.date}</td>
                        <td>{x.m.stage || "R" + x.m.round}</td>
                        <td>{x.home ? "Home" : "Away"}</td>
                        <td>{club(x.opponent)}</td>
                        <td
                          className={
                            x.margin > 0
                              ? "sxGood"
                              : x.margin < 0
                                ? "sxBad"
                                : ""
                          }
                        >
                          {x.result}
                        </td>
                        <td>{score(x.m.id, x.m.score.join(" – "))}</td>
                        <td>{signed(x.margin)}</td>
                        <td>{x.m.attacks[x.home ? 0 : 1]}</td>
                        <td>{x.m.defences[x.home ? 0 : 1]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            );
          })()}
        {(tab === "Overview" || tab === "Fixtures") && (
          <>
            {tab === "Overview" && (
              <div className="sxTools">
                <b>{latest ? "Round " + latest : "Awaiting opening round"}</b>
                {(pulse.tables?.[year + "-" + comp + "-" + latest] ?? []).map(
                  (id, i) => {
                    const before =
                      pulse.tables?.[
                        year + "-" + comp + "-" + (latest - 1)
                      ]?.indexOf(id) ?? -1;
                    return before >= 0 && before !== i ? (
                      <span key={id}>
                        {club(id)} {signed(before - i)}
                      </span>
                    ) : null;
                  },
                )}
                {awards
                  .filter(
                    (a) => a.round === latest && a.kind !== "Team of the Round",
                  )
                  .map((a) => (
                    <span key={a.id}>
                      {a.kind} · {player(a.ids[0])}
                    </span>
                  ))}
              </div>
            )}
            <table>
              <thead>
                <tr>
                  {["Date", "Round", "Home", "Score", "Away"].map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(tab === "Fixtures" && year === s.year
                  ? [...fixtures].sort((a, b) => a.date.localeCompare(b.date))
                  : games.filter(
                      (m) => tab === "Fixtures" || m.round === latest,
                    )
                ).map((m) => (
                  <tr key={m.id}>
                    <td>{m.date.slice(0, 10)}</td>
                    <td>
                      {m.stage} · R{m.round}
                    </td>
                    <td>{club(m.home)}</td>
                    <td>
                      {score(
                        m.id,
                        "score" in m
                          ? m.score.join(" – ")
                          : (m.result?.teams
                              .map((t) => t.stats.score)
                              .join(" – ") ?? "v"),
                      )}
                    </td>
                    <td>{club(m.away)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {tab === "Overview" && (
              <div className="sxGrid">
                {pulse.stories
                  .filter(
                    (x) =>
                      x.year === year &&
                      x.clubs.some((id) => clubs.some((t) => t.id === id)),
                  )
                  .slice(0, 8)
                  .map((story) => (
                    <PulseStory
                      key={story.id}
                      story={story}
                      s={s}
                      onPlayer={onPlayer}
                      onClub={onClub}
                    />
                  ))}
              </div>
            )}
          </>
        )}
        {tab === "Table" &&
          (!table.length ? (
            empty
          ) : (
            <table>
              <thead>
                <tr>
                  {[
                    "#",
                    "Club",
                    "P",
                    "W",
                    "D",
                    "L",
                    "For",
                    "Against",
                    "PD",
                    "Points",
                    "Form",
                  ].map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.map((t, i) => (
                  <tr key={t.id}>
                    <td>{i + 1}</td>
                    <td>{club(t.id)}</td>
                    <td>{t.played}</td>
                    <td>{t.wins}</td>
                    <td>{t.draws}</td>
                    <td>{t.losses}</td>
                    <td>{t.for}</td>
                    <td>{t.against}</td>
                    <td>{signed(t.for - t.against)}</td>
                    <td>
                      <strong>{t.points}</strong>
                    </td>
                    <td>{t.form?.slice(-5).join(" ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        {tab === "Awards" &&
          (!awards.length ? (
            empty
          ) : (
            <div className="sxGrid">
              {[...awards].reverse().map((a) => (
                <article key={a.id}>
                  <b>
                    {a.round ? "Round " + a.round : year} · {a.kind}
                  </b>
                  {a.ids.map((id, i) => (
                    <div key={id}>
                      {a.ids.length > 1 ? i + 1 : "★"} {player(id)}
                    </div>
                  ))}
                </article>
              ))}
            </div>
          ))}
        {tab === "History" &&
          (!reviews.length ? (
            <p className="sxNote">
              Champions appear after the competition ends.
            </p>
          ) : (
            <div className="sxGrid">
              {[...reviews].reverse().map((r) => (
                <article key={r.year}>
                  <b>{r.year} · Champions</b> {club(r.champion)}
                  {r.breakout && <p>Breakout · {player(r.breakout)}</p>}
                  <button
                    onClick={() => update({ year: r.year, tab: "Table" })}
                  >
                    View table →
                  </button>
                </article>
              ))}
            </div>
          ))}
      </div>
    </section>
  );
}
