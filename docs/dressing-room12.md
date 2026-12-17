# Rugby Manager 12.0 | Dressing Room

Open Squad > Dressing room. Existing careers start neutral. The last four eligible games begin accumulating on the next match; playing connections use the existing match archive. Personality and conversations are fictional game mechanics.

## Weekly decisions
- Stars, important players, regulars and appointed leaders can request meetings. The basic four-game thresholds are 100, 75, 35 and 95 minutes respectively, adjusted for ambition versus adaptability. Development and rotation players need a leadership role to trigger this particular concern.
- At least two team games between new requests, three requests per season, two open meetings or plans at a time, one request per player per season. No new meeting without at least three scheduled games remaining.
- Explaining rotation makes no promises. Adaptability, loyalty and ambition determine acceptance. Leaving a request unanswered for three eligible games costs three trust and one morale unless a 40-minute appearance settles it.
- Offer 40 total minutes over three available games, or challenge the player to earn a 7.0 rating in a single appearance of 20+ minutes. A fair opportunity with a low rating is a missed challenge, not a broken commitment. Injuries, unavailability and rest can pause the clock. Season-end incomplete windows close without penalty.
- Review plans in Overview or Team sheet. During regular rounds the assistant may favour one same-position replacement within 4–6 selection points. Medical restrictions, club projects, existing academy seats and explicit selection instructions take priority. The strongest-result approach bypasses this preference. If the player makes the bench, automated substitutions can prioritise them when the match allows. Signing a promise does not change a manually named team. Check your 23.
- Praise requires at least 30 minutes and a 7.5 rating in the last qualifying appearance. Once per player per season. A strong return can repair some lost trust and end monitoring.

## Consequences
A broken commitment costs 6–8 trust, 4 respect and 2–3 morale. Keeping a minutes promise adds 4 trust, 2 respect and 2 morale. A leader can affect at most two teammates by one morale point each, based on repeated shared appearances. No cascading penalty. Personal renewal adjustments are bounded from -2.5% to +4% before other salary factors. An interested rival receives three shortlist points, not a guaranteed bid. Club changes reset local standing; 100 recent conversation entries travel with the coach.

## Reproduction
In the source checkout run node scripts/compare-room12.mjs ignore 1 173. Substitute answer or promise for the other policies. Club IDs: 1 Highlanders, 4 Queensland Reds, npc-10 Southland. The 11.0 baseline uses the same script with ignore against the previous source. Results are illustrative; individual seasons vary.
