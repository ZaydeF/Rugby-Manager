# 8.0 · Rugby Intelligence

Includes 7.2 Foundations. Windows: extract the complete folder, stop previous servers with Ctrl+C, then run Play-Windows.cmd with Node 24 installed. Open http://127.0.0.1:4173/play and hard refresh. Export a copy before upgrading. The local save location is unchanged.

## First week
Open Tactics → Intelligence → Playbook. Pick a forward shape and select individual zones. Assign Clear in your own 22, Carry tight in their 22, or build your own system. Save the playbook. Set the training emphasis if you wish to spend the next weekly session on it. Existing training limits apply. Shape is simulated through carrier mix, support, skill matchups and preparation, not eight independently animated forwards.

## Before a match
Opposition shows how an opponent attacked and what they conceded. The 40–78 m recommendation uses at least 15 carries per channel from at least two games. The ranking is (gains + 2 × breaks − errors − contact losses) / (attempts + 12). Draft a response into both zones; edit and save it. Calls apply to all future fixtures until edited. A lead from minute 70, a spare player and transition ball have precedence in that order when configured. Turnover ball includes transition recoveries such as a reclaimed kick. Set pieces, penalties and explicit calls may interrupt a plan.

## After a match
Confirm the result. Filter Overview to the last 1, 3, 5 or 10 tracked games, or the current season. The percentile compares clubs with usable samples; lower losses are better, and directions reverse when viewing the other side. Select a trend row to inspect a match. Review shows the actual instructions, shape, gains, breaks, kicks and scoring versus expectation. The matchup check compares custom midfield and attack-zone carries with evidence available before that game, not a causal estimate. Players links to dossiers.

## How to read the pitch
The grid is territory by tactical channel, not GPS tracking or a 3D replay. Balanced runs resolve to channels based on carrier group and the simulation state. Quick ball is a model category, not a measured duration. Gain line means ≥3 m. Net kicking metres include the immediate return. The 22 measure counts one visit per possession reaching the scoring zone. A kick returned to touch starts a new possession. No fabricated phase data for pre-8.0 fixtures. Detailed reports use the current competition season only.

## Validation
The field model estimates the mean points remaining until possession ends, fitted in 10 m bands on 216 matches / 65,002 phase starts. On 72 separate simulated fixtures / 21,617 phase starts the root mean squared error was 2.774 points versus 2.976 for a constant estimate. Adding phase count, incoming ball quality and disruption did not improve it. Score comparisons count only one estimate per possession. Predictions are for this game only; the validation is at phase level, not a guarantee about match scores.

In one simulated Highlanders career the Waratahs conceded 52 gains on 139 edge attempts between 40 and 78 m. In 100 repeats of the next fixture per plan, using identical phase seeds in each pair, the base won 39, averaging −1.54 points margin; the wide plan won 46, averaging +2.43. In the targeted territory, breaks rose from 3.02 to 4.36 per game and errors from 1.85 to 2.84. This tests a single matchup, not a universal winning strategy.

Reproduce with node scripts/review-intelligence.mjs and node scripts/fit-possession.mjs (regenerates the model). Verification: npm test, npx tsc --noEmit, node desktop/build.mjs, node scripts/check-desktop.mjs. Two accelerated Highlanders seasons (seed 173, retain) passed rollover save validation with 7 and 5 wins from 14 games. This check bypasses daily calendar changes.
