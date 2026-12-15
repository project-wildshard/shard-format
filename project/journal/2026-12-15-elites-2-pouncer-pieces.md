# The pouncer's pieces (HA18, lane elites-2)

Nalati's Aqbars (the pouncer over EliteCore) runs as an in-step brain behind
Nalati's `elites` switch, as Qyran does. Its old law needs three things no
brain had, so 0.116 gets them (all additive, an old brain reads as before):

- `elite: true`: the body is the elite roster's, stood or adopted at its lair,
  so the encounter names no declared actor (encounterRules exempts it, as it
  does a wind brain). No field.
- verb `path` 58 [x, z, every, speed, turn]: the body steers to x, z along the
  host's own path. The navmesh path, its re-plan clock and its budget are the
  host's; a module cannot compute them.
- verb `offset` 59 [metres, ease]: the body's height over its ground, eased by
  `ease` or set when `ease` is under 0. The leap's arc and the ledge it stands
  on. The host eases with the body's own value, so no field is needed.

The lock gains the `elite` rows; the gate reads no break (51 changes, 26
named, as before). oxfmt also reflowed 02dfc567's wind test, which the
ratchet had left unformatted.
