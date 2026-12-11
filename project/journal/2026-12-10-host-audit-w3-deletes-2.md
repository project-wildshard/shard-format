# HOST-AUDIT Wave 3: the deletes, second session (lane w3-deletes)

## `rifle` and `tusk` are engine glyphs (HA28 `items.icon-names`)

Two production heads no lane rebuilds held `items.icon-names`: Brasscap r20 names `rifle`, Mossgate r32 names `tusk`.
There's no repair step for that deprecation, so the choice was a rebuild of both or this. The coordinator took the cheap
route: both join `ENGINE_GLYPHS`, the same move Wave 2 made for `sword`, `meat`, `hide`, `lever` and `glyph`. The engine
already draws both for every shard (`client/game/icons.ts`), so nothing changes on screen.

Neither is a zone noun: a rifle is a weapon kind any shard can carry, a tusk is a hunt drop. The `ui-icons.ts` header
used "a tusk" as its example of a shard's own picture; it says "a shell" now, and so does the S81 test that needed a
fixed name beyond the glyphs.

Measured on the production catalogue at 00:02Z (27 heads plus the kept release files, 31 originals) with this branch
linked: `items.icon-names` is down to Driftwood r16 and r20, Pine r21 and r25, Nalati r14, each naming its own nouns,
which their generators have to move to atlas cells. No original fails.

## The headless list was missing six sections

Engine 92bead779 made the report world read an encounter's respawn post from the sections it is given. But
`wildshard check` gives it only the sections on `HEADLESS_CONTEXT_SECTIONS`, and `world/waypoints` wasn't there, so
Dunes' check still refused with its respawn switch on. The respawn-report lane tested the one-line fix.

I audited the rest of the list against what the engine reads off the sections it's handed. The bigger finding: it's not
only the check. A production data cell (`openDataCell`, any shard with no native world: Brasscap, Mossgate, Dunes, Far
Reach, Glowfen, Mirror Salt, Nine Dragon, the plots) opens with no sections and narrows its product by this same list
(`folderHeadlessSections`). Native worlds read their whole product, so they never noticed. Six names were read and
never carried: `world/waypoints` (posts), `world/pages` (spawn and quest worlds, senses cover, arenas, mount cover),
`actors/senses`, `player/levels` (HA30's XP owner), `models/library` and `world/scenes` (placed colliders, a camp's
shelter). All six join.

What this changes today: nothing a current head plays. No production head ships `world/pages`, `actors/senses`,
`player/levels` or `models/library`. Far, Nine and Dunes ship `world/scenes`, but with no library a scene places no
collider and no camp shelters on it. Every row that has a post still names its own respawn. What it fixes is the next
data-cell upload that uses any of these, which would otherwise have played without them on the server and in the check.
The engine-side test that holds the list to its readers rides `plan/w3-engine` (it needs this list).

The push gate's format ratchet caught two things the commit lane doesn't: `item-template.test.ts` wanted oxfmt (the
`src/format` tree is formatted by the ratchet's own config, not `pnpm format`), and the small-laws list test went over
max-lines-per-function. Its later sections are a named constant now.

## The shelter commit hadn't met the push gate yet

`plan/w3-format-shelter` was built while engine main still blocked it, so its first real `pnpm check` came tonight.
That run found the runtime contract page still saying 42 native hosts, and its test pinning that count. Both say 41.
