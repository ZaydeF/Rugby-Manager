import { z } from "zod";
import type { Season, GameMatch } from "../sim/types.ts";
import { addStory } from "./pulse.ts";
import { ledger, registration, worldPlayers, catalog } from "./catalog.ts";
const year = z.number().int().positive();
const report = z.object({
  year,
  club: z.string(),
  id: z.string(),
  pick: z.string(),
  stars: z.number().min(0.5).max(5),
  confidence: z.number().min(0).max(100),
  style: z.string(),
  signed: z.string(),
  shortlisted: z.boolean(),
  noticed: z.string().optional(),
});
export const careerSchema = z.object({
  files: z.array(report).max(120),
  injuries: z.record(
    z
      .array(
        z.object({
          date: z.string(),
          name: z.string(),
          weeks: z.number().nonnegative(),
          comp: z.string(),
        }),
      )
      .max(10),
  ),
});
export type CareerBook = z.infer<typeof careerSchema>;
export const book = (s: Season): CareerBook =>
  (s.world!.career141 ??= { files: [], injuries: {} });
export function medicalEntry(
  s: Season,
  p: GameMatch["teams"][number]["players"][string],
  date: string,
  comp: string,
) {
  const injuries = book(s).injuries;
  injuries[p.id] = [
    {
      date: date.slice(0, 10),
      name: p.injuryName || "Match injury",
      weeks: p.injuryWeeks,
      comp,
    },
    ...(injuries[p.id] ?? []),
  ].slice(0, 10);
}
export function reviewFiles(s: Season) {
  const w = s.world!,
    files = w.career141?.files;
  if (!files?.length) return;
  const names = new Map(worldPlayers(s).map((p) => [p.id, p.name]));
  for (const x of files) {
    if (x.club !== s.teamId || x.noticed || x.year > s.year) continue;
    const id = x.id,
      club = registration(s, id, w.primary)?.teamId;
    if (!club || club === s.teamId) continue;
    const row = ledger(s, w.primary, id);
    const achievement =
      w.players[id]?.caps > 0
        ? "reached international rugby"
        : (row?.minutes ?? 0) >= 480
          ? "played at least 480 senior minutes"
          : "";
    if (!achievement) continue;
    x.noticed = s.year + " · " + achievement;
    addStory(s, {
      id: "away-" + x.club + "-" + id,
      category: "Development",
      important: true,
      clubs: [s.teamId, club],
      players: [id, x.pick].filter(Boolean),
      title: "The one that got away · " + names.get(id),
      text:
        names.get(id) +
        " has " +
        achievement +
        " with a current place at " +
        catalog.teams.find((t) => t.id === club)?.name +
        ". Your " +
        x.year +
        " report: " +
        x.style +
        ", " +
        x.stars +
        " stars at " +
        x.confidence +
        "% confidence. " +
        (x.pick
          ? "Your lead signing was " + names.get(x.pick) + "."
          : "No scholarship offered."),
    });
  }
}
