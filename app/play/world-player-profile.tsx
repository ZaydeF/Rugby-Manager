"use client";
import {ClubHistory} from "./product/regions144";
import {
  Programme,
  Medical,
  Relations,
  Tendencies,
  Performance,
  Growth,
  Files,
} from "./product/living141";
import { developmentText } from "@/lib/scouting";
import { positionLabel } from "@/lib/product/display";

import { useState } from "react";
import { ArrowUpRight, Star, Activity } from "lucide-react";
import type { Season } from "@/lib/sim/types";
import {
  worldPlayers,
  worldAge,
  registration,
  catalog,
  ledger,
} from "@/lib/world/catalog";
import { FitnessProfile } from "./world-fitness";
import { preferredRoles } from "@/lib/sim/positions";
import { Headshot } from "./product/headshot";
import PlayerStars from "./stars";
import { PlayerPulse } from "./career-pulse";
import { PlayerDevelopmentReport } from "./world-development-report";
import { Compare11, Milestones11 } from "./product/press11";
import { ClubMark } from "./world-workspace";

const club = (id: string | undefined | null) =>
  catalog.teams.find((t) => t.id === id)?.name ?? "Unregistered";
const help: Record<string, string> = {
  pace: "Top speed in space",
  acceleration: "Speed off the mark",
  handling: "Control in contact and under pressure",
  offloading: "Keeping the ball alive after contact",
  leadership: "Influence on the squad and suitability as a mentor",
  tackling: "Ability to bring down a carrier",
  composure: "Execution under pressure",
  decision_making: "Choosing the right option under pressure",
  work_rate: "Repeat involvement, including at the breakdown",
  support_play: "Tracking the ball carrier for the next pass",
  stamina: "Sustaining work through a match",
  lineout: "Competing for lineout possession",
  discipline: "Avoiding unnecessary penalties",
  evasion: "Beating a defender in space",
  power: "Explosive force through contact",
  scrummaging: "Technique and control in a scrum",
  passing: "Accurate distribution to teammates",
  goal_kicking: "Accuracy from the tee",
  tactical_kicking: "Placement of kicks from hand",
};
const skillHelp = (k: string) =>
  help[k] ??
  "Staff assessment of " + k.replaceAll("_", " ") + " on a 1–100 scale";
const clean = (s: string) => s.replaceAll("_", " ");
const money = (v: number) =>
  new Intl.NumberFormat("en-NZ", {
    style: "currency",
    currency: "NZD",
    maximumFractionDigits: 0,
  }).format(v);
const physical = new Set([
  "pace",
  "acceleration",
  "strength",
  "power",
  "stamina",
  "agility",
  "balance",
  "jumping",
]);
const mental = new Set([
  "work_rate",
  "decision_making",
  "composure",
  "leadership",
  "discipline",
  "vision",
  "defensive_positioning",
  "support_play",
  "positioning",
  "anticipation",
  "bravery",
]);
export default function WorldPlayerProfile({
  s,
  id,
  mutate,
  onPlayer,
  onClub,
  onPlan,
  onContract,
  initial = "Overview",
}: {
  initial?: string;
  s: Season;
  id: string;
  mutate: (fn: (s: Season) => void) => void;
  onPlayer: (id: string) => void;
  onClub: (id: string) => void;
  onPlan: () => void;
  onContract: () => void;
}) {
  const [tab, setTab] = useState(initial),
    p = worldPlayers(s).find((p) => p.id === id)!,
    skill = s.world!.players[id],
    contract = s.management!.players[id],
    sr = registration(s, id, "SR"),
    npc = registration(s, id, "NPC"),
    r = ledger(s, s.world!.primary, id),
    attributes = Object.entries(skill.rich),
    history = Object.entries(s.world!.stats).filter(([, rows]) => rows[id]);
  const groups = [
    {
      title: "Technical",
      attrs: attributes.filter(([k]) => !physical.has(k) && !mental.has(k)),
    },
    {
      title: "Mental & tactical",
      attrs: attributes.filter(([k]) => mental.has(k)),
    },
    { title: "Physical", attrs: attributes.filter(([k]) => physical.has(k)) },
  ];
  return (
    <div className="professional-profile">
      <header className="profile-masthead">
        <div className="profile-avatar">
          {p.sourceOrigin.startsWith("generated") ? (
            <Headshot seed={s.seed} id={id} />
          ) : (
            <strong style={{ fontSize: 32 }}>
              {p.name
                .split(" ")
                .map((n) => n[0])
                .slice(0, 2)
                .join("")}
            </strong>
          )}
        </div>
        <div className="profile-name">
          <span className="eyebrow">
            PLAYER DOSSIER · {positionLabel(p.position).toUpperCase()}
          </span>
          <h1>{p.name}</h1>
          <p>
            {worldAge(s, p) ?? "Age unverified"}
            {worldAge(s, p) !== null ? " years · " : " · "}
            {p.nation ?? "Eligibility unverified"}
          </p>
          {!!preferredRoles({ position: p.position, rich: skill.rich })
            .length && (
            <p>
              Best fit ·{" "}
              {preferredRoles({ position: p.position, rich: skill.rich }).join(
                " / ",
              )}{" "}
              (skill estimate)
            </p>
          )}
          <div className="profile-clubs">
            {[
              [sr?.teamId, "Super Rugby"],
              [npc?.teamId, "NPC"],
            ].map(([clubId, label]) =>
              clubId ? (
                <button key={label} onClick={() => onClub(clubId)}>
                  <ClubMark id={clubId} />
                  {club(clubId)} <ArrowUpRight size={12} />
                </button>
              ) : (
                <span key={label}>{label}: unregistered</span>
              ),
            )}
          </div>
        </div>
        <div className="profile-assessment">
          <span>Current ability</span>
          <PlayerStars s={s} id={id} />
          <span>Potential</span>
          <PlayerStars s={s} id={id} potential />
        </div>
      </header>
      <nav className="profile-tabs" aria-label="Player profile">
        {[
          "Overview",
          "Performance",
          "Development",
          "Career",
          "Medical",
          "Relationships",
          "Contract",
          "Compare",
        ].map((t) => (
          <button
            key={t}
            aria-current={tab === t ? "page" : undefined}
            className={tab === t ? "active" : ""}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </nav>
      {tab === "Overview" && (
        <>
          <div className="profile-fact-strip">
            <div>
              <span>Squad status</span>
              <b>{contract.role}</b>
            </div>
            <div>
              <span>Season appearances</span>
              <b>{r?.apps ?? 0}</b>
            </div>
            <div>
              <span>Average rating</span>
              <b>{r?.apps ? (r.ratings / r.apps).toFixed(2) : "—"}</b>
            </div>
            <div>
              <span>Career Test caps</span>
              <b>{skill.caps}</b>
            </div>
          </div>
          <Tendencies s={s} id={id} />
          <div className="profile-overview-grid">
            <section className="profile-attribute-panel">
              <div className="section-heading">
                <h2>Player attributes</h2>
                <span>1–100 scale</span>
              </div>
              <div className="profile-attribute-groups">
                {groups.map((g) => (
                  <section key={g.title}>
                    <h3>{g.title}</h3>
                    {g.attrs.map(([k, v]) => (
                      <div className="attribute-line" key={k}>
                        <span title={skillHelp(k)}>
                          {clean(k)}{" "}
                          {Math.abs(
                            skill.development.at(-1)?.changes[k] ?? 0,
                          ) >= 0.1 && (
                            <i title="Latest development review">
                              {skill.development.at(-1)!.changes[k] > 0
                                ? "↗"
                                : "↘"}
                            </i>
                          )}
                        </span>
                        <b
                          className={
                            v >= 80 ? "elite" : v >= 65 ? "strong" : ""
                          }
                        >
                          {Math.round(v)}
                        </b>
                      </div>
                    ))}
                  </section>
                ))}
              </div>
              <p className="profile-data-note">
                Derived skills are retained from the database model. These are
                game ratings, not measured physical tests.
              </p>
            </section>
            <aside>
              <FitnessProfile s={s} id={id} />
              <section className="profile-form-panel">
                <div className="section-heading">
                  <h2>Recent form</h2>
                  <Activity size={14} />
                </div>
                <div className="profile-form-chips">
                  {r?.recent.length ? (
                    r.recent.map((n, i) => (
                      <span
                        key={i}
                        className={n >= 7 ? "good" : n < 6 ? "bad" : ""}
                      >
                        {n.toFixed(1)}
                      </span>
                    ))
                  ) : (
                    <p>No match ratings yet this season.</p>
                  )}
                </div>
                <p>
                  {Math.round(r?.minutes ?? 0)} minutes · {r?.tries ?? 0} tries
                  · {r?.tackles ?? 0} tackles
                </p>
              </section>
              <button className="profile-plan-link" onClick={onPlan}>
                Review playing plan <ArrowUpRight size={14} />
              </button>
            </aside>
          </div>
        </>
      )}
      {tab === "Compare" && <Compare11 s={s} id={id} open={onPlayer} />}
      {tab === "Medical" && <Medical s={s} id={id} mutate={mutate} />}
      {tab === "Relationships" && (
        <Relations s={s} id={id} mutate={mutate} onPlayer={onPlayer} />
      )}
      {tab === "Performance" && (
        <div className="profile-tab-body">
          <Performance s={s} id={id} />
          <PlayerPulse
            s={s}
            id={id}
            mutate={mutate}
            onPlayer={onPlayer}
            onClub={onClub}
            onPlan={onPlan}
            onContract={onContract}
          />
        </div>
      )}
      {tab === "Career" && (
        <div className="profile-tab-body">
          <Files s={s} id={id} open={onPlayer} />
          {(history.length>0 || !(s.world!.regional?.heart?.some(h=>h.players[id])||s.world!.regional?.history[id]?.length)) && <section className="panel">
            <div className="section-heading">
              <h2>Career record</h2>
              <span>Matches recorded in this save</span>
            </div>
            <div className="world-table-wrap">
              <table className="world-table">
                <thead>
                  <tr>
                    <th>Season / competition</th>
                    <th>Apps</th>
                    <th>Starts</th>
                    <th>Minutes</th>
                    <th>Tries</th>
                    <th>Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map(([key, rows]) => {
                    const r = rows[id];
                    return (
                      <tr key={key}>
                        <td>{key}</td>
                        <td>{r.apps}</td>
                        <td>{r.starts}</td>
                        <td>{Math.round(r.minutes)}</td>
                        <td>{r.tries}</td>
                        <td>
                          {r.apps ? (r.ratings / r.apps).toFixed(2) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {!history.length && (
              <p className="profile-data-note">
                No senior or representative appearances recorded yet.
              </p>
            )}
          </section>}
          <ClubHistory s={s} id={id} />
          <Milestones11 s={s} id={id} />
          {skill.milestones.length > 0 && (
            <section className="panel">
              <h2>Career milestones</h2>
              {skill.milestones.map((x) => (
                <p key={x}>
                  <Star size={13} /> {x}
                </p>
              ))}
            </section>
          )}
        </div>
      )}
      {tab === "Development" && (
        <div className="profile-tab-body">
          <Programme s={s} id={id} mutate={mutate} />
          <Growth s={s} id={id} />
          <PlayerDevelopmentReport s={s} id={id} onPlan={onPlan} />
          <section className="panel">
            <h2>Development history</h2>
            {skill.development.length ? (
              skill.development
                .slice()
                .reverse()
                .map((d, i) => (
                  <div className="development-history-line" key={i}>
                    <span>
                      {d.year} · {d.competition}
                    </span>
                    <b>{developmentText(s, d.before, d.after)}</b>
                    <p>{d.note}</p>
                  </div>
                ))
            ) : (
              <p>Development assessments appear at season checkpoints.</p>
            )}
            {p.school && (
              <p>
                School pathway: {p.school} · {p.schoolUnion}
              </p>
            )}
          </section>
        </div>
      )}
      {tab === "Contract" && (
        <div className="profile-tab-body">
          <section className="panel">
            <div className="section-heading">
              <h2>Main contract</h2>
              <button onClick={onContract}>
                Manage contract <ArrowUpRight size={13} />
              </button>
            </div>
            <div className="contract-profile-grid">
              <div>
                <span>Contract owner</span>
                <b>{club(contract.clubId)}</b>
              </div>
              <div>
                <span>Annual salary</span>
                <b>{money(contract.salary)}</b>
              </div>
              <div>
                <span>Final covered season</span>
                <b>{contract.contractEnd}</b>
              </div>
              <div>
                <span>Squad role</span>
                <b>{contract.role}</b>
              </div>
            </div>
          </section>
          {s.world!.provincialContracts?.[id] && (
            <section className="panel">
              <h2>Provincial agreement</h2>
              <p>
                {club(s.world!.provincialContracts[id].clubId)} ·{" "}
                {money(s.world!.provincialContracts[id].salary)} · through{" "}
                {s.world!.provincialContracts[id].endYear}
              </p>
              <p>
                A provincial agreement and a Super Rugby contract are separate
                registrations for the same player.
              </p>
            </section>
          )}
          <section className="panel">
            <h2>Player information</h2>
            <p>
              Date of birth:{" "}
              {p.sourceOrigin.startsWith("generated")
                ? (p.dob ?? "Unknown")
                : String(p.ageSource ?? "").includes("SYNTHETIC")
                  ? "Estimated age only · date is simulated"
                  : (p.dob ?? "Unverified")}
            </p>
            {contract.birthSource?.startsWith("https://") && (
              <a href={contract.birthSource} target="_blank" rel="noreferrer">
                Birth-date source ↗
              </a>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
