"use client";
import { useState } from "react";
import type { Season } from "@/lib/sim/types";
import { positionLabel } from "@/lib/product/display";
import {
  draw,
  ladder,
  unions,
  winner,
  type Game,
  type Rep,
} from "@/lib/world/cups144";
import { evidence, followLocal, requestFile } from "@/lib/world/pyramid144";
import { Regions } from "./regions144";
import "./heartland144.css";

const avg = (r: Rep) => (r.ratings / r.apps / 10).toFixed(2);
const result = (g: Game) =>
  g.a && g.b ? g.a.points + " – " + g.b.points + (g.extra ? " AET" : "") : "v";
const keys = [
  "Rating",
  "Points",
  "Tries",
  "Tackles",
  "Metres",
  "Minutes",
] as const;
function metric(r: Rep, k: string) {
  return k === "Rating"
    ? (r.ratings + 195) / (r.apps + 3)
    : k === "Points"
      ? r.points
      : k === "Tries"
        ? r.tries
        : k === "Tackles"
          ? r.tackles
          : k === "Metres"
            ? r.metres
            : r.minutes;
}
type Props = {
  s: Season;
  open: (id: string) => void;
  mutate: (fn: (s: Season) => void) => void;
};
export function Heartland(props: Props) {
  const { s, open, mutate } = props;
  const [year, season] = useState(s.year),
    [tab, page] = useState("Standings"),
    [focus, pick] = useState<number | null>(null);
  const [filter, team] = useState(-1),
    [key, select] = useState(""),
    [sort, order] = useState("Rating"),
    [round, week] = useState(0);
  const [scope, show] = useState("All players"),
    [position, role] = useState("All positions");
  const db = s.world!.regional;
  if (!db) return <Regions {...props} />;
  const years = db.heart ?? [],
    h = years.find((x) => x.year === year) ?? draw(s.year, s.seed);
  const table = ladder(h),
    id = focus ?? table[0].id,
    union = unions[id],
    games = h.games.filter((g) => g.home === id || g.away === id);
  const finals = h.games.filter((g) => g.round === 10 && g.a);
  const players = Object.entries(h.players)
    .filter(
      ([k, p]) =>
        (filter === -1 || filter === p.team) &&
        (scope === "All players" ||
          (scope === "Discoveries" ? h.picks : db.following).includes(k)) &&
        (position === "All positions" || position === p.position),
    )
    .sort(
      ([, a], [, b]) =>
        metric(b, sort) - metric(a, sort) || b.minutes - a.minutes,
    );
  const selected = players.find(([k]) => k === key) ?? players[0];
  const n = round || h.through || 1;
  const active = year === s.year;
  const waiting =
    !h.through &&
    ["NPC", "offseason"].includes(s.world!.phase) &&
    (s.world!.phase === "offseason" ||
      (s.world!.primary === "NPC" ? s.round : s.world!.background.round) > 1);
  function squad(i: number) {
    team(i);
    page("Players");
    role("All positions");
    show("All players");
    select("");
  }
  const report = ([k, p]: [string, Rep]) => {
    const local = db.locals[k],
      watched = db.following.includes(k),
      ready = evidence(db, k) >= 3;
    return (
      <>
        <small>
          {h.picks.includes(k) ? "PUBLIC DISCOVERY" : "PLAYER REPORT"}
        </small>
        <h3>{p.name}</h3>
        <p>
          {positionLabel(p.position)} · {unions[p.team]}
          <br />
          {p.starts} starts · {p.apps - p.starts} off the bench
        </p>
        <hr />
        <b>{avg(p)} average rating</b>
        <p>
          {Math.round((80 * p.metres) / p.minutes)} metres and{" "}
          {((80 * p.tackles) / p.minutes).toFixed(1)} tackles per 80.{" "}
          {p.minutes < 240 ? "Small sample." : ""}
        </p>
        {active && local && (
          <>
            <p>
              {local.injured
                ? "Injured · " + local.injured + " weeks"
                : "Club district · " + local.region}
            </p>
            <button
              disabled={!watched && db.following.length >= 30}
              onClick={() => mutate((x) => followLocal(x, k))}
            >
              {watched ? "★ Watching · remove" : "+ Watch player"}
            </button>
            <p>
              {3 - db.reports.length} referrals left. A referral opens this
              player to rival clubs too.
            </p>
            <button
              className="primary"
              disabled={!ready || db.reports.length >= 3 || !!s.activeMatch}
              onClick={() => mutate((x) => requestFile(x, k))}
            >
              {ready ? "Refer to recruitment →" : "Needs three appearances"}
            </button>
          </>
        )}
        {s.world!.players[k] && (
          <button className="primary" onClick={() => open(k)}>
            Open player file →
          </button>
        )}
        <p>
          Rating order accounts for sample size. Compare players on minutes as
          well as form.
        </p>
      </>
    );
  };
  return (
    <section className="regional144 heart144">
      <header>
        <div>
          <small>NEW ZEALAND　 /　 REPRESENTATIVE RUGBY</small>
          <h2>Heartland Championship</h2>
        </div>
        {finals.map((g) => (
          <div key={g.cup}>
            <small>{g.cup.toUpperCase()} CUP</small>
            <b>{unions[winner(g)]}</b>
          </div>
        ))}
        {!finals.length && (
          <div>
            <small>COMPETITION</small>
            <b>
              {waiting
                ? "Next season"
                : h.through
                  ? "Week " + h.through + " / 10"
                  : "Pre-season"}
            </b>
          </div>
        )}
        <select
          aria-label="Heartland season"
          value={year}
          onChange={(e) => {
            season(+e.target.value);
            week(0);
            pick(null);
            team(-1);
            show("All players");
          }}
        >
          {[...new Set([s.year, ...years.map((x) => x.year).reverse()])].map(
            (y) => (
              <option key={y}>{y}</option>
            ),
          )}
        </select>
      </header>
      <nav>
        {["Standings", "Fixtures", "Players", "Honours"].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => page(t)}>
            {t}
          </button>
        ))}
        {tab === "Players" && (
          <>
            <select
              aria-label="Union"
              value={filter}
              onChange={(e) => team(+e.target.value)}
            >
              <option value={-1}>All unions</option>
              {unions.map((u, i) => (
                <option value={i} key={u}>
                  {u}
                </option>
              ))}
            </select>
            <select
              aria-label="Player pool"
              value={scope}
              onChange={(e) => show(e.target.value)}
            >
              {["All players", "Discoveries", "Watching"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <select
              aria-label="Position"
              value={position}
              onChange={(e) => role(e.target.value)}
            >
              <option>All positions</option>
              {[
                ...new Set(Object.values(h.players).map((p) => p.position)),
              ].map((x) => (
                <option key={x} value={x}>
                  {positionLabel(x)}
                </option>
              ))}
            </select>
            <select
              aria-label="Rank players"
              value={sort}
              onChange={(e) => order(e.target.value)}
            >
              {keys.map((x) => (
                <option key={x} value={x}>
                  By {x.toLowerCase()}
                </option>
              ))}
            </select>
          </>
        )}
        {tab === "Standings" && (
          <span className="legend144">
            1–4　Meads Cup　 ·　 5–8　Lochore Cup
          </span>
        )}
      </nav>
      {waiting ? (
        <div className="panel">
          This career joined after the opening round. Heartland begins next
          season.
        </div>
      ) : tab === "Standings" ? (
        <div className="grid144">
          <div className="list144">
            <table>
              <thead>
                <tr>
                  {[
                    "#",
                    "Union",
                    "P",
                    "W",
                    "D",
                    "L",
                    "PF",
                    "PA",
                    "+/−",
                    "BP",
                    "Pts",
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.map((r, i) => (
                  <tr
                    key={r.id}
                    data-active={id === r.id}
                    onClick={() => pick(r.id)}
                  >
                    <td>{i + 1}</td>
                    <td>
                      <button onClick={() => pick(r.id)}>{r.name}</button>
                    </td>
                    {[r.p, r.w, r.d, r.l, r.pf, r.pa, r.diff, r.bp].map(
                      (v, j) => (
                        <td key={j}>{v}</td>
                      ),
                    )}
                    <td>
                      <b>{r.pts}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <aside>
            <small>UNION REPORT</small>
            <h3>{union}</h3>
            <p>
              {h.through
                ? table.find((t) => t.id === id)!.tries +
                  " pool tries · " +
                  table.find((t) => t.id === id)!.bp +
                  " bonus points"
                : "Eight pool fixtures · four at home. Matches run alongside NPC rounds 1–10."}
            </p>
            <button className="primary" onClick={() => squad(id)}>
              View players →
            </button>
            <hr />
            {games.map((g) => (
              <div className="line144" key={g.round}>
                <span>
                  {g.home === id ? "H" : "A"}　
                  {unions[g.home === id ? g.away : g.home]}
                </span>
                <b>
                  {g.a && g.b
                    ? g.home === id
                      ? g.a.points + "–" + g.b.points
                      : g.b.points + "–" + g.a.points
                    : g.date.slice(5)}
                </b>
              </div>
            ))}
            <p>
              Scores shown with {union} first. The table freezes after pool
              play.
            </p>
          </aside>
        </div>
      ) : tab === "Players" ? (
        <div className="grid144">
          <div className="list144">
            <table>
              <thead>
                <tr>
                  {[
                    "Player",
                    "Union",
                    "App",
                    "Min",
                    "Pts",
                    "T",
                    "Tkl",
                    "Metres",
                    "Avg",
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {players.map(([k, p]) => (
                  <tr
                    key={k}
                    data-active={k === selected?.[0]}
                    onClick={() => select(k)}
                  >
                    <td>
                      <button onClick={() => select(k)}>
                        {db.following.includes(k) ? "★ " : ""}
                        {p.name}
                      </button>
                      <small>{positionLabel(p.position)}</small>
                    </td>
                    <td>{unions[p.team]}</td>
                    {[
                      p.apps,
                      p.minutes,
                      p.points,
                      p.tries,
                      p.tackles,
                      p.metres,
                    ].map((v, j) => (
                      <td key={j}>{v}</td>
                    ))}
                    <td>
                      <b>{avg(p)}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!players.length && (
              <p>
                {!h.through
                  ? "Player records appear after the first NPC round."
                  : "No players match these filters."}
              </p>
            )}
          </div>
          <aside>
            {selected
              ? report(selected)
              : "Select a player to see their record."}
          </aside>
        </div>
      ) : tab === "Fixtures" ? (
        <>
          <nav>
            {Array.from(new Set(h.games.map((g) => g.round))).map((r) => (
              <button key={r} aria-pressed={n === r} onClick={() => week(r)}>
                {r === 10 ? "Finals" : r === 9 ? "Semi-finals" : "R" + r}
              </button>
            ))}
          </nav>
          <div className="matches144">
            {h.games
              .filter((g) => g.round === n)
              .map((g) => (
                <article key={g.home}>
                  <small>
                    {g.cup ? g.cup.toUpperCase() + " CUP" : "POOL PLAY"}　 ·　
                    {new Date(g.date).toLocaleDateString("en-NZ", {
                      day: "numeric",
                      month: "short",
                      timeZone: "UTC",
                    })}
                  </small>
                  <div>
                    <button onClick={() => squad(g.home)}>
                      {unions[g.home]}
                    </button>
                    <b>{result(g)}</b>
                    <button onClick={() => squad(g.away)}>
                      {unions[g.away]}
                    </button>
                  </div>
                  <small>
                    {g.a && g.b
                      ? g.a.tries +
                        " tries　 /　 " +
                        g.b.tries +
                        " tries" +
                        (g.cup ? "　 ·　 " + unions[winner(g)] + " win" : "")
                      : "Home team listed first"}
                  </small>
                  {n === 10 && (
                    <section className="road144">
                      <small>SEMI-FINALS</small>
                      {h.games
                        .filter((m) => m.cup === g.cup && m.round === 9)
                        .map((m) => (
                          <div key={m.home}>
                            <span>{unions[m.home]}</span>
                            <b>{result(m)}</b>
                            <span>{unions[m.away]}</span>
                          </div>
                        ))}
                      <small>LEADING SCORERS　 /　 FULL CAMPAIGN</small>
                      {Object.entries(h.players)
                        .filter(
                          ([, p]) => p.team === g.home || p.team === g.away,
                        )
                        .sort(
                          ([, a], [, b]) =>
                            b.points - a.points || b.tries - a.tries,
                        )
                        .slice(0, 3)
                        .map(([k, p]) => (
                          <button
                            key={k}
                            onClick={() => {
                              squad(p.team);
                              select(k);
                            }}
                          >
                            <span>{p.name}</span>
                            <span>{unions[p.team]}</span>
                            <b>{p.points} pts</b>
                          </button>
                        ))}
                    </section>
                  )}
                </article>
              ))}
          </div>
        </>
      ) : (
        <div className="matches144">
          {[...years].reverse().flatMap((y) =>
            y.games
              .filter((g) => g.round === 10 && g.a)
              .map((g) => (
                <article key={y.year + g.cup}>
                  <small>
                    {y.year}　 /　 {g.cup.toUpperCase()} CUP
                  </small>
                  <h2>{unions[winner(g)]}</h2>
                  <p>
                    {unions[g.home]}　{result(g)}　{unions[g.away]}
                  </p>
                  <button
                    onClick={() => {
                      season(y.year);
                      squad(winner(g));
                    }}
                  >
                    Winning squad →
                  </button>
                </article>
              )),
          )}
          {!years.some((y) => y.through === 10) && (
            <p>The first winners will be recorded after NPC round 10.</p>
          )}
        </div>
      )}
    </section>
  );
}
