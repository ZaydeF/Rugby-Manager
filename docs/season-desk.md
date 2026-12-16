# Rugby Manager · Season Desk
16 December 2026 · Draft PR #1 · Based on Matchday 23 (ba13e3c)

The test for this update was whether a manager can spot a problem, make a decision that the simulation honours, and check what actually happened. The largest changes are the senior pathway, closing tactics and the ability to run a private career locally without a cloud account.

## Run on your computer

Use Node.js 24. Check with `node -v`. The local edition uses the same WorldClient and simulation as the hosted version. The database and portraits are included.

**Packaged edition:** extract the whole ZIP. Open the Rugby-Manager folder. On Windows double-click Play-Windows.cmd, or in a terminal in that folder run `node play.mjs`. Open **http://127.0.0.1:4173/play**. No npm install, GitHub authentication or hosted account is needed for this edition. Keep the terminal open while playing.

**From GitHub:** use a fresh folder, or update a clean copy of the feature branch using git pull --ff-only. The main branch does not contain this draft.

```sh
git clone --branch feature/highlanders-otago-pathway-ui-overhaul --single-branch https://github.com/ZaydeF/Rugby-Manager.git
cd Rugby-Manager
npm ci
npm run play
```

Open the same address. The first build writes local-game/. To launch again without rebuilding run `node local-game/play.mjs`. After pulling changes run npm ci and npm run play again. If the port is occupied, close the earlier instance. If the Windows terminal blocks npm.ps1 use npm.cmd in place of npm.

**Saves:** One active career per local save directory. The server only listens on loopback. It stores career.json and the last successful previous.json in RugbyManagerSaves under your computer's user home. The latter rotates with saves, so keep independent exports. Use Career & save options → Save & verify and Download career before switching careers or closing. Ctrl+C stops the server. Import a downloaded career at setup or in the save menu. Local and hosted saves do not sync. Use a single tab: a stale revision is rejected. The standalone file server is for personal local use; do not expose it publicly.

## What changed

| Area | Previous issue | Implemented |
|---|---|---|
| Home | Important actions were split between multiple departments. | Clickable starting XV, staffing, project and closing-plan summary; recent results with margins; projects surface after two missed opportunities, before the three-miss morale penalty. |
| Squad | Multi-select led to one profile. | Compare up to four selected players side by side: staff stars, position, age, minutes, form, sharpness, medical ceiling and availability. Attention filter includes unavailable players and minute restrictions. Sorting groups equal stars rather than ranking hidden ability within them. |
| Coaching and selection | A funded project could keep training with no senior rugby. | Review a real replacement, including who loses the shirt. Check natural eligibility, registration, injury, availability, limits, protected instructions, kicking duties and legality of the whole 23. For an invalid team there is a confirmed rebuild option. A booking changes the current team and senior route, not every future selection. |
| Assistant | A substitute could be rotated back off after 15 minutes. | When delegated, look for a natural replacement from 54′ to 61′ if more than two reserves remain. Protect a booked player's first 20 minutes from routine rotation. Injury, cards, medical limits and a manager's manual changes still matter. A booking is a target, not guaranteed credit. |
| Playing plans | Expected minutes assumed 14 matches even in the NPC. | Calculate the pace of the target using the club's regular fixtures. |
| Tactics | The manager had to be present to react to the score. | Choose 50′, 60′ or 70′. Set separate instructions for ahead, level or behind. At the first eligible phase the chosen instruction runs once; later automatic adjustments yield to it. Manual edits remain possible. Saved rules apply in quick sim. |
| Live match and analysis | Full-game totals obscured recent changes. | Compare recorded intervals for points, breaks, errors, penalties, kicks, kick regains, launches and losses. Sub menus identify fit, medical caps and bookings. A waiting prospect is flagged from 50′. |
| Inbox | It was hard to find evidence of a management call. | Counts on filters, a clearer selected row, a persistent desktop message heading, closing decisions and post-change output. Academy reviews report whether a booked prospect got 20 minutes. |
| Recruitment | A headline salary hid the length of the commitment. | See current positional availability, fee plus full-term wages, and cash after fee and existing bids. Estimates exclude bonuses and future income. Filtering no longer leaves the previous candidate's terms attached to a different player. |
| Installation | Local play depended on hosted saving. | Standalone build and Node launcher, local revision checks, previous snapshot, setup import and a Windows shortcut. Existing hosted account code is separate. |

### Try a week as the Highlanders

1. Open Squad → Players and compare two players competing for the same shirt. Check minutes and sharpness alongside staff assessments.
2. In Development → Coaching & training, fund a prospect. During the competition, open Plan senior minutes. Compare the displaced player before choosing a slot. Confirm the final 23 in Selection; a later rebuild can undo a booking.
3. In Tactics → Game plan, set up a named combination, enable Closing plan at 60′ and save assignments. Ahead: Play the corners. Level: Take three. Behind: Chase a try. You can instead hold the plan or use Squeeze inside.
4. In Club → Staff & responsibilities, allocate a coaching session. Watch the match or delegate it. In a manually managed match use the Sub menu to make the change yourself.
5. Check the inbox report against the actual score at the switch, then the academy review for minutes. Post-change events are descriptive; the opponent, cards, injuries and later adjustments can also affect them.

## Evidence

[Fixture-level results](season-desk-simulations.json). Five independent 2026 careers, seed 173. The harness selected an eligible prospect outside the starting 23 with a legal bench place, explicitly rebuilt invalid teams, booked a legal place when possible, set the same score-based policy and used quick sim. It checked one closing decision per fixture, validated the active save after each match and checked the end state.

| Club | Matches | 20+ minutes / bookings | Prospect minutes, rounded |
|---|---:|---:|---:|
| Highlanders | 14 | 14 / 14 | 362 |
| Queensland Reds | 16 | 15 / 16 | 426 |
| Fijian Drua | 14 | 14 / 14 | 362 |
| Moana Pasifika | 14 | 14 / 14 | 390 |
| Otago | 11 | 10 / 11 | 286 |

The score triggered Chase a try 37 times, Play the corners 30 times and Take three twice. The junior reached 20 minutes on 67 of 69 bookings. The first pass found two issues: the Drua prospect repeatedly came off around 16 minutes, and two invalid entries on Otago's opening sheet prevented a legal booking. The rerun protected minutes and rebuilt invalid selections (three Otago fixtures). The first Drua run reached 20 minutes seven times; the rerun reached it 14 times. Changing substitutions also changes later play. These are functional checks with one seed, not evidence of more wins, long-term growth or real-world calibration.

**Checks:** TypeScript, production build and automated suite; separate local launch, static assets, compressed save, restart, previous version, cross-origin rejection and stale revision checks. Reproduce using `npx tsc --noEmit`, `npm test` (Linux build tools), `node desktop/build.mjs`, `node scripts/check-desktop.mjs` and `node scripts/check-season-desk.mjs 4` (replace 4 with 1, 5, 6 or npc-9).

**Remaining work:** This is a management and local-play release. It retains the existing 3D renderer, player database, financial model and underlying match calibration. No new animation system or player tracking. Full browser visual QA, Windows double-click testing and a new multi-season promotion/retention study remain open. The next useful test is whether a booked prospect becomes a credible starter by year three, compared with an otherwise identical unbooked career.
