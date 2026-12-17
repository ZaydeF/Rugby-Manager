# 7.2 · Foundations

Stage 1 of the seven-stage career roadmap. Development branch feature/dynasty-7.
The first Windows bundle is planned after 8.0 (Rugby Intelligence).

## In a career

- Tactics shows club tendencies and compares the selected unit with a projected opposition XV. The projection uses available selections, not privileged access to the matchday team. A gap under three rounded points is marked even.
- AI plans start with club preferences, can change with a poor personnel fit or three consecutive recorded losses, and still accept live adjustments. Club fit influences AI bid ranking by at most three points. Super Rugby profiles are design choices; NPC profiles are seeded. They do not track head coach succession yet.
- Squad > Selection shows skill-based fit for specialist roles. The same assessments influence automated selection. These are estimates, not evidence of front-row qualification or restrictions on match eligibility.
- Active props and hookers get shared credit for contested scrum outcomes; hookers and locks for lineouts. The unit component is bounded before the existing minutes adjustment. This is shared unit evidence, not a measurement of individual scrum dominance.
- Heavy support leaves more turnover risk than previously; repeated power carries after phase three lose space and settled counterattacks risk isolation. A chase can force a rushed clearance. The new kick preset keeps a blindside option; existing saved playbooks retain their choices.
- The desktop inbox includes an action queue and current selection risks. Old weekly naming messages are excluded when they do not refer to the next match. Shortcuts supplement eight departments.
- Local saves retain career.json, previous.json and older.json in RugbyManagerSaves. The older checkpoint is copied from the previous version at most every ten minutes on writes. Export from Career & save options, then import from setup. A stale writing.lock after a crash should be removed only after all servers stop. If port 4173 is busy, use the existing session or stop it before switching versions.

## Verification

Run npm test, npx tsc --noEmit, node desktop/build.mjs and node scripts/check-desktop.mjs.
Run node scripts/foundations.mjs 25 to repeat the fixture sample. The baseline used the same harness against 7.1, commit 06117c348d3ef438f15e32b407cc260927c6af60.
Three clubs, four scheduled fixtures per club, five plans, 25 repeated phase seeds per fixture. Seed 173, opening rosters, automatic match management. No advancing the calendar. Ratings, selection and opponents changed together, so differences cannot be assigned to any one change. Repeated outcomes are not independent league seasons or real-world calibration.

For accelerated season checks: node scripts/dynasty-run.mjs 1 retain 2 173. This advances rounds rather than daily calendar effects and checks save validity at each rollover.
