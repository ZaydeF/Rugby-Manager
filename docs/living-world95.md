# 9.5 • Living World

Competition → Around the league compares Super Rugby and NPC in the same career.

- Clubs: check the largest positional gap and expiring agreements. The optional cover mandate acts at rollover only. It extends expiring agreements for one year, in descending playing strength, until position targets are covered or the payroll limit prevents an extension. The raise is 4% rounded up to the next $100. It skips listed players, intended releases, announced retirements and live talks. A primary contract count and a registration count are different: dual registrations let a Super Rugby player represent an NPC team.
- Movement: signed transfers, renewals, provincial placements, cover extensions and AI releases. An AI club above 42 registrations may release surplus players at expiry. Regular contributors with at least 480 minutes and players required for position targets are protected. This is a review threshold, not a maximum squad size. New intakes, dual registrations, unexpired deals and injury cover can still increase numbers.
- Rivalries: two or more encounters over four seasons. Tight finishes and knockouts carry more weight. Results are presented from the first club's perspective. The ranking never changes the match engine.
- Records: select a season, or aggregate all tracked senior seasons. Compare tries, appearances, metres, tackles and average ratings. The rating ranking needs 160 minutes. U24 is season-specific. Development and representative matches are excluded.
- Coaches: the bottom two regular-season teams can lose their coach after at least six games, excluding champions and the user's club. These fictional appointments affect AI bidding, succession and the next season's recruitment approach. The user cannot apply to a vacancy in this version.

## Progression

New Zealand scholarship players on New Zealand franchises aged 23 or younger with at most 320 Super Rugby minutes can earn a second registration after the SR season. A partner union needs payroll room. No existing NPC registration is displaced, and the manager's own NPC squad is excluded. The NPC agreement does not fulfil a Super Rugby promise.

Automatic selection can allocate one extra SR bench slot in regular rounds after U21 or previous NPC exposure, or an outstanding senior rotation commitment. Evidence changes the permissible gap to the incumbent. Medical availability, fatigue, sharpness, natural positional cover and an ability floor still matter. The extra pass does not apply to finals, explicitly named matchday teams, or the manager's strongest-result approach. Actual minutes still require a substitution.

## Reproducing the comparison

Run from the repository on Node 24 after installing dependencies:

    node scripts/living-world.mjs 1 manual 3 173
    node scripts/living-world.mjs 1 protect 4 173
    node scripts/living-world.mjs npc-9 protect 4 173

The runner takes the two highest-ranked candidates, trials the first, offers development and senior pathways, then delegates fixtures without manual recruitment. Manual means no safety-net renewals, not an actively managed recruitment policy. It validates the save after each rollover. Tracked players include all eight in each class, wherever they signed. Senior appearances are measured in the career's primary competition. Results are deterministic scenarios, not estimates of population-wide probabilities.
