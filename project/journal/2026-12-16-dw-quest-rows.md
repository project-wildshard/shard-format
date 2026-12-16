# dw-quest-rows: a page's entry stands its last three rows

Lane dw-quest-rows (HOST-AUDIT HA19). Driftwood still writes three plan
rows beside its quest page: `quest.continuation`, `quest.world` and
`quest.reference`. Each holds nothing the page row cannot: the first two
name the page, the third the places reference the page publishes to.
So the page row's `entry` gains `continuation: true`, `world` (with its
optional `ambient` flock) and `referenceOwner: true`, and the engine
stands the three rows from it, as D20 did for `quest.composition`.

`true` rather than an empty object, as the `servers` row's `nativeFeats`
and `restoring` are. `referenceOwner` needs the entry's `reference`:
the reference a page owns is the one it publishes to. That check is the
gate's one review path (twice, by its two schema roots); an entry
without the new key reads as before, so both are `noFileChange`.

Additive. The kinds leave the plan in 0.120.0 (deletes-final).
