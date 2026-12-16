# HA14-3: a starter slot on the arms, and ha14-2's ratchet rise fixed (lane ha14-3)

Nine's wood jian has no held document: its `held/arms` is `declared-primary`, read by the page's claims. For it to move
onto `combat/items` `arms`, an arms slot may carry `starter` (a `wood` or `iron` blade, its `viewmodel`, an optional
`framing` document): the held slot grammar's own starter form, so the engine projects it onto the slot grammar without
a guess. A starter slot names a weapon row with no held document and is never mounted, refilled or upgraded.

ha14-2 left the `lint:format` ratchet above its baseline. Fixed in the code, not the baseline: the two camelCase files
are now `held-class-documents.ts` and `held-jian-document.ts` (export keys unchanged, so no import moves and the lock
is the same), `held-class-documents.ts` has one export list and named valibot imports, the ha14-2 test is typed, and
`items.ts` is back to ten dependencies by taking its two borrowed loadout members (`level`, `ranged`) from one small
module, `item-loadout.ts`. The items lock does not change.

Nine's `models/held-cards.json` (the Explorer's held card book) gets a generic home the way ha14-2 homed Pine's gear
cards: the catalogue's `held` row may carry its `book` in place of the `cards` file it names; the book wins.

Found building Pine on: ha14-2's held class contracts had no wire roots, so `registeredJsonSchema` refused the
launcher, firearm and grapple names ("Named JSON provenance requires a defining shared format root"), and the grapple's
object is the jian-row's, so an identity lookup gave it the jian's source. The three roots are added and provenance
takes the caller's source when one object roots two names.
