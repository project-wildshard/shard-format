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
