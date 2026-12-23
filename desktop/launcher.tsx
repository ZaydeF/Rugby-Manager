import { useState, useEffect, useRef } from "react";
import {
  ArrowRight,
  Plus,
  FolderOpen,
  Settings2,
  ChevronRight,
  History,
  Copy,
  Download,
  ChevronLeft,
  Check,
  Maximize,
  Shield,
} from "lucide-react";
import WorldClient from "../app/play/world-client";
import { kitStyle } from "../app/play/team-kit";
import { catalog } from "../lib/world/catalog";
import { migrateWorld } from "../lib/world/migrate";
import type { SimUniverse, Season } from "../lib/sim/types";
import legacy from "../data/generated/simulation-catalog.json";
import { downloadCareer } from "../lib/sim/save";
import Stadium from "./stadium";
import "./launcher.css";

type Slot = {
  id: string;
  manager?: { firstName: string; lastName: string; nationality: string };
  team: string;
  name: string;
  phase: string;
  round: number;
  year: number;
  live: boolean;
  record?: number[];
  savedAt: string;
  damaged?: boolean;
  copies: string[];
};
const defaults = { scale: 100, motion: true, compact: false, sounds: false };
type Options = typeof defaults;
const club = (id: string) =>
  catalog.teams.find((t) => t.id === id)?.name ?? "Unknown club";
const when = (x: string) =>
  x
    ? new Date(x).toLocaleString("en-NZ", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Date unavailable";
const base = (slot: string) => "/api/career?slot=" + encodeURIComponent(slot);
const resume = (slot: string) =>
  location.assign("/play?slot=" + encodeURIComponent(slot) + "&resume=1");
const uuid = () => crypto.randomUUID();
async function get<T = unknown>(url: string): Promise<T> {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok)
    throw Error("Could not read the local save. Check the recovery copies.");
  return r.json() as Promise<T>;
}
async function fork(raw: unknown, title: string) {
  const s = migrateWorld(raw, legacy as unknown as SimUniverse);
  if (!s)
    throw Error(
      "Invalid or incompatible career. Your existing saves are unchanged.",
    );
  if (s.careerIdentity)
    s.careerIdentity.setup.name = (title + s.careerIdentity.setup.name).slice(
      0,
      80,
    );
  const slot = uuid();
  const body = new Blob([JSON.stringify(s)])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const r = await fetch(base(slot), {
    method: "PUT",
    headers: { "Content-Type": "application/gzip", "X-Career-Create": "1" },
    body: await new Response(body).blob(),
  });
  if (!r.ok) throw Error("Could not create the new career. Check disk space.");
  resume(slot);
}
function Library({ settings }: { settings: () => void }) {
  const [slots, setSlots] = useState<Slot[] | null>(null),
    [index, select] = useState(0),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [copies, show] = useState(false);
  const [history, setHistory] = useState<
    ((Slot | { damaged: true }) & { source: string })[]
  >([]);
  const input = useRef<HTMLInputElement>(null);
  const chosen = slots?.[index];
  useEffect(() => {
    get<Slot[]>("/api/library")
      .then(setSlots)
      .catch((e) => warn(e.message));
  }, []);
  useEffect(() => {
    let valid = true;
    if (chosen && copies)
      Promise.all(
        chosen.copies.map(async (source) => ({
          ...(await get<Slot>(
            base(chosen.id) + "&snapshot=" + source + "&summary=1",
          ).catch(() => ({ damaged: true as const }))),
          source,
        })),
      ).then((rows) => {
        if (valid) setHistory(rows);
      });
    return () => {
      valid = false;
    };
  }, [chosen, copies]);
  async function act(fn: () => Promise<void>) {
    if (busy) return;
    wait(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function open() {
    if (chosen && !chosen.damaged) resume(chosen.id);
    else if (!chosen) location.assign("/play?slot=" + uuid());
  }
  const player = chosen?.manager;
  const latest = chosen && !chosen.damaged;
  return (
    <main className="lobby14" style={kitStyle(chosen?.team ?? "1")}>
      <header>
        <div>
          <i>R</i> RUGBY MANAGER <b>14.4.2</b>
        </div>
        <button onClick={settings}>
          <Settings2 size={17} /> Settings
        </button>
      </header>
      <div className="locker14">
        <section className="hero14">
          <Stadium />
          <div className="focus14">
            <small>
              <span />{" "}
              {latest
                ? chosen.live
                  ? "MATCH IN PROGRESS"
                  : chosen.phase +
                    "  /  " +
                    chosen.year +
                    "  •  ROUND " +
                    chosen.round
                : "PROFESSIONAL EDITION"}
            </small>
            <h1>
              {latest
                ? club(chosen.team)
                : chosen
                  ? "Save recovery"
                  : "Your club."}
              <br />
              {!chosen && <em>Your call.</em>}
            </h1>
            {latest ? (
              <p>
                {player ? player.firstName + " " + player.lastName : "Manager"}{" "}
                <span> / </span>{" "}
                {chosen.record
                  ?.map((x, i) => x + ["W", "D", "L"][i])
                  .join("   ")}
              </p>
            ) : (
              <p>
                {chosen
                  ? "Choose an earlier copy to resume in a separate career."
                  : "Lead a Super Rugby franchise or an NPC province."}
              </p>
            )}
            <button
              className="accent14"
              disabled={busy || !slots}
              onClick={() => (chosen?.damaged ? show(true) : open())}
            >
              {latest
                ? chosen.live
                  ? "Resume match"
                  : "Continue career"
                : chosen
                  ? "Recovery options"
                  : "Start a career"}{" "}
              <ArrowRight size={18} />
            </button>
          </div>
        </section>
        <section className="shelf14">
          <div className="line14">
            <h2>{copies ? "Recovery copies" : "Careers"}</h2>
            {copies ? (
              <button onClick={() => {setHistory([]);show(false)}}>
                <ChevronLeft size={15} />
                Back
              </button>
            ) : (
              <b>{slots?.length ?? 0}</b>
            )}
          </div>
          <div className="list14">
            {!slots && !error && <p>Reading saves…</p>}
            {copies && chosen ? (
              <>
                <p>
                  Restore creates a separate career. Your current progress stays
                  here.
                </p>
                {!chosen.copies.length && (
                  <p>
                    No earlier saves yet. Recovery copies appear after your next
                    autosave.
                  </p>
                )}
                {history.map((x) => (
                  <article key={x.source}>
                    <strong>
                      {x.source === "previous" ? "Previous save" : "Older save"}
                    </strong>
                    <p>
                      {x.damaged
                        ? "Unreadable copy"
                        : club(x.team) +
                          " · " +
                          x.year +
                          " · R" +
                          x.round +
                          " · " +
                          when(x.savedAt)}
                    </p>
                    <button
                      disabled={busy || x.damaged}
                      onClick={() =>
                        act(async () =>
                          fork(
                            await get(
                              base(chosen.id) + "&snapshot=" + x.source,
                            ),
                            "Restored · ",
                          ),
                        )
                      }
                    >
                      Restore as new career <ArrowRight size={15} />
                    </button>
                  </article>
                ))}
              </>
            ) : slots?.length === 0 ? (
              <div className="blank14">
                <Shield size={34} />
                <h3>Start your first season</h3>
                <p>
                  Set up your manager, choose a club or bring in a previous
                  save.
                </p>
              </div>
            ) : (
              slots?.map((x, i) => (
                <button
                  key={x.id}
                  style={kitStyle(x.team ?? "1")}
                  className="slot14"
                  aria-pressed={i === index}
                  onClick={() => {
                    select(i);
                    warn("");
                  }}
                  onDoubleClick={() => !x.damaged && resume(x.id)}
                >
                  <i>
                    {x.damaged
                      ? "!"
                      : (catalog.teams.find((t) => t.id === x.team)?.abbr ??
                        "RM")}
                  </i>
                  <span>
                    <strong>{x.damaged ? "Unreadable career" : x.name}</strong>
                    {!x.damaged && (
                      <span>
                        {club(x.team)} · {x.year} · R{x.round}
                      </span>
                    )}
                    <small>{when(x.savedAt)}</small>
                  </span>
                  {index === i ? (
                    <Check size={16} />
                  ) : (
                    <ChevronRight size={16} />
                  )}
                </button>
              ))
            )}
          </div>
          {error && <p role="alert">{error}</p>}
          {!copies && chosen && (
            <div className="slotTools14">
              <button onClick={() => show(true)}>
                <History /> Recover
              </button>
              {latest && (
                <>
                  <button
                    disabled={busy}
                    onClick={() =>
                      act(async () =>
                        fork(await get(base(chosen.id)), "Copy · "),
                      )
                    }
                  >
                    <Copy /> Copy
                  </button>
                  <button
                    disabled={busy}
                    onClick={() =>
                      act(async () =>
                        downloadCareer((await get(base(chosen.id))) as Season),
                      )
                    }
                  >
                    <Download /> Export
                  </button>
                </>
              )}
            </div>
          )}
          <div className="new14">
            <button
              disabled={busy}
              onClick={() => location.assign("/play?slot=" + uuid())}
            >
              <Plus /> New career
            </button>
            <button disabled={busy} onClick={() => input.current?.click()}>
              <FolderOpen /> Import
            </button>
          </div>
          <input
            hidden
            ref={input}
            type="file"
            accept=".json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file)
                void act(async () => {
                  const raw = JSON.parse(await file.text());
                  await fork(raw?.career ?? raw, "Imported · ");
                });
            }}
          />
        </section>
      </div>
      <footer>
        <span>RUGBY MANAGER / 14.4.2</span>
        <span>{busy ? "Working…" : "Local saves  ·  Autosave enabled"}</span>
      </footer>
    </main>
  );
}

function Display({
  options,
  save,
  close,
}: {
  options: Options;
  save: (v: Options) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [v, change] = useState(options);
  const desktop = (
    window as Window & { rugbyDesktop?: { openSettings: () => void } }
  ).rugbyDesktop;
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog className="modal14" ref={ref} onCancel={close}>
      <small>RUGBY MANAGER / 14.4.2</small>
      <h2>Display & controls</h2>
      <label>
        Interface size
        <select
          value={v.scale}
          onChange={(e) => change({ ...v, scale: +e.target.value })}
        >
          {[90, 100, 110, 120].map((x) => (
            <option key={x} value={x}>
              {x}%
            </option>
          ))}
        </select>
      </label>
      {(["compact", "motion", "sounds"] as const).map((k, i) => (
        <label key={k}>
          {["Compact tables", "Interface animations", "Button sounds"][i]}
          <input
            type="checkbox"
            checked={v[k]}
            onChange={() => change({ ...v, [k]: !v[k] })}
          />
        </label>
      ))}
      <button
        onClick={() =>
          desktop
            ? desktop.openSettings()
            : document.fullscreenElement
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen()
        }
      >
        <Maximize size={15} />{" "}
        {desktop ? "Window, fullscreen & audio" : "Toggle fullscreen"}
      </button>
      <p>
        Ctrl K　 Search players & clubs
        <br />
        Ctrl S　 Save & verify
        <br />
        Alt 1–8　 Switch departments
      </p>
      <footer>
        <button onClick={close}>Cancel</button>
        <button className="accent14" onClick={() => save(v)}>
          Save settings
        </button>
      </footer>
    </dialog>
  );
}
export default function Launcher() {
  const [options, update] = useState(defaults),
    [settings, show] = useState(false),
    [error, warn] = useState("");
  const playing = new URLSearchParams(location.search).has("slot");
  useEffect(() => {
    get<Partial<Options>>("/api/preferences")
      .then((p) => update({ ...defaults, ...p }))
      .catch(() => warn("Could not read display preferences."));
    const open = () => show(true);
    window.addEventListener("rm-settings", open);
    return () => window.removeEventListener("rm-settings", open);
  }, []);
  useEffect(() => {
    const el = document.documentElement;
    el.style.zoom = String(options.scale / 100);
    el.style.setProperty("--zoom14", String(options.scale / 100));
    el.classList.toggle("compact14", options.compact);
    el.classList.toggle("still14", !options.motion);
    if (!options.sounds) return;
    let audio: AudioContext | undefined;
    const click = (e: MouseEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest("button")) return;
      const a = (audio ??= new AudioContext()),
        tone = a.createOscillator(),
        gain = a.createGain();
      tone.frequency.value = 510;
      gain.gain.value = 0.035;
      gain.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.055);
      tone.connect(gain).connect(a.destination);
      tone.start();
      tone.stop(a.currentTime + 0.06);
    };
    window.addEventListener("click", click);
    return () => {
      window.removeEventListener("click", click);
      void audio?.close();
    };
  }, [options]);
  return (
    <>
      {playing ? (
        <WorldClient local />
      ) : (
        <Library settings={() => show(true)} />
      )}
      {settings && (
        <Display
          options={options}
          close={() => show(false)}
          save={async (v) => {
            try {
              const r = await fetch("/api/preferences", {
                method: "PUT",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(v),
              });
              if (!r.ok) throw Error();
              update(v);
              warn("");
            } catch {
              warn("Unable to save settings. Check folder permissions.");
            }
            show(false);
          }}
        />
      )}
      {error && (
        <button className="error14" onClick={() => warn("")}>
          {error} ×
        </button>
      )}
    </>
  );
}
