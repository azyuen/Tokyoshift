# R829 candidate: Kids Mode and race HUD cleanup

Review branch only; not deployed. Baseline R828 (dc44d550).
- Driver board Kids Mode offers ordinary car roster, seven street regions and six paints without opening/creating a profile.
- Standing-start quarter-mile with original race renderer, dash, engine audio and signal; automatic countdown, full-press accelerator, large NOS, no clutch or input meters, automatic moving shifter, three fresh NOS shots per race. No career rewards, wager, garage or ownership changes. Exit and repeat remain available.
- KidsRaceScene has a distinct scene key and temporary private DataManager with invalid profile owner; results bypass settlement entirely. DataManager restored on shutdown.
- Common HUD hide includes auxiliary graphics and every label; normal, professional, forfeited, coaching and regional briefing transitions covered. Cleanup listeners detached on shutdown.
- A dedicated fixed Kids control layout leaves adult settings unchanged.

## Test status
Node input tests model two independent pointers, release outside, manual shift rejection, adult analog pedals, shifter feedback and both dial variants. Physics sanity test exercises all 42 regular cars, staging, hold/release, successful NOS and clean forward progress. Real Safari/iOS touch, iPad HUD art alignment, and full game boot/playthrough remain manual review items: full game assets and Safari/iOS were not available in the local test workspace.
Existing R828 regression tests pass, including 147 regional heats.
Hard audit uses existing Elite driver simulator as a skilled-player proxy, seeded, standard cars and maximum ordinary tuning parts limited by workshop/tuning-win access. It does not model acquisition price, market inventory, specialist upgrades, human timing or full run from a fresh profile. All 49 heats have a faster candidate. One car clearing all seven in each late region is much more restrictive: NSX in Yokohama and Shinjuku; GC8 or NSX in Daikoku at Canal Yard. No difficulty change in this branch.
