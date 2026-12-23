# 14.3 Saturday Night | Release and pathway design

## Play now

Use Quick for a short setup. Standard offers editable starting briefs. Advanced also accepts a world seed and an override for the opening rugby model. Changing to Quick discards custom rules. Pin clubs from the same season and seed for a meaningful comparison; predictions are relative to their own competitions. Training and responsibilities enter the existing weekly and staff systems. They can be changed during the career.

In Live match, teal indicates your team's pressure and amber the opposition's. The height is the difference per five-minute interval scaled to the biggest gap so far (minimum scale 12). Each phase awards one for carrying, one for gaining three metres, three for a break, four for an entry from outside the 22, two for an action inside it, and deducts two for a loss, with a floor of zero. This is descriptive, not a predictor. The rolling figures use whole-minute trace timestamps. Players ranks both sides; open a row for scoring, errors and discipline. Applying advice pauses play and changes the live plan only.

Recruitment → Player search → Without a registration shows players missing a registration in your competition, including those still playing elsewhere. The latest season with an appearance is used, prioritising senior records. No appearance means no rating. Shortlisting does not bypass eligibility or contracts.

## Next milestone: Heartland first (proposal, not in 14.3)

Example: a 21-year-old Otago loosie misses a provincial contract. North Otago offers starts; another union offers travel support but expects him to cover the bench. If he chooses North Otago, scouts see his actual minutes, tackles and competition context. A strong season can lead to an NPC trial, not a guaranteed ability increase or signing. If passed over again he can keep playing, move or retire.

1. **Resolve destinations.** Keep one permanent ID. At each window resolve existing contracts, loans and U21 eligibility first. Build the available pool from released players, academy exits and overlooked local senior players. A missed Super deal alone must never remove an NPC contract. Score offers on role, proximity where known, pathways, development fit and player preference. Keep unknown affiliations unknown. No duplicate paid contracts on overlapping dates.
2. **Simulate a background competition.** Start with 12 unions, eight regular rounds, then separate Meads and Lochore semi-finals and finals, using a season-specific draw and rules. Verify applicable registration, loan, movement and tie-break rules before launch. Fill shortages with persistent local players, not copies of senior players. Allow the player to choose background simulation or the existing domestic world at creation. No playable manager jobs until squads, finances and calendar hold up.
3. **Share consequences.** Store fixtures, team standings and compact player ledgers, not every phase. Charge a single minutes and fatigue ledger across overlapping competitions. Respect injury, suspension and international duty. Adjust development for age, coaching and level; do not equate Heartland ratings with Super Rugby performance.
4. **Bring players back.** Add regional scout assignments, video or trial requests, recall checks and a follow-up inbox for former players. Compare a prospect with current depth using uncertain stars. AI unions scout the same pool. Record first appearance, cup medals, missed trials and return contracts in the player timeline.
5. **Overseas pilot.** Start with one destination, likely Japan, using verified season dates, club capacity and eligibility rules. Model money versus minutes, visa/eligibility, contracts, release dates and return windows. Preserve the same player history. Add France and other markets only after testing salary drift, talent drain and the rate of returns.

### Acceptance checks

- No duplicate player IDs or appearances in overlapping fixtures, no retired or medically unavailable players selected. Contract release and re-signing survive save/reload.
- Run 15 years across several seeds with and without the extra competition. Compare age distribution, unsigned share, movement, minutes by level, quality, roster gaps, save size and processing time.
- Test a provincial start after the Super Rugby skip and a mid-season migration. Old saves keep their previous world unless explicitly opted in.
- No fake results for skipped seasons. Every scouting claim links to a recorded appearance or is marked as an estimate.

## Balance reproduction

Run `node scripts/balance143.mjs 3` from the project root. Seed 173, each of 11 teams separately managed against its 14 regular fixtures, three matched RNG starts per fixture per plan. Freeze opening squads; no season accumulation. 462 simulations per plan. This is a diagnostic, not a forecast or a head-to-head tournament. Territory currently underperforms; investigate clearance outcomes and return territory before adjusting further.
