// Stable per identity. No extra draws from the live match stream.
const styles = [
  ["Contact seeker", "Offers for more carries, especially in tight traffic."],
  ["Distributor", "Carries less often and looks for an offload in contact."],
  [
    "Breakdown hunter",
    "Gets involved in more tackles and contests for possession.",
  ],
  [
    "Support runner",
    "Tracks ball carriers and is more likely to receive an offload.",
  ],
  ["Territory first", "Kicks earlier from the backfield when directing play."],
  ["Ball in hand", "Prefers retention on exits and offers as a runner."],
] as const;
export function habit(p: { id: string; position: string }) {
  let h = 2166136261;
  for (const c of p.id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const options = ["fly_half", "scrum_half", "outside_back"].includes(
    p.position,
  )
    ? [1, 3, 4, 5]
    : [0, 1, 2, 3];
  return options[(h >>> 0) % 4];
}
export const tendency = (p: { id: string; position: string }) =>
  styles[habit(p)];
export function exitBias(p?: { id: string; position: string }) {
  return !p ? 1 : habit(p) === 4 ? 1.18 : habit(p) === 5 ? 0.82 : 1;
}
