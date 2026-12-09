# HOST-AUDIT HA1: one honest count

- Dropped J367 (7)'s `world.*` / `view.*` / `page.life` exclusions from
  the one-way page counter (SILLY-LIST S54). The page ceiling goes 23 ->
  28: a change of definition, not growth, and the 28 match the SILLY-LIST
  hand count exactly.
- Three new counters beside hosts and kinds, all read from the engine
  pins (no slug list here): one-user sections (16: `sections/*.json`
  members), one-user named-file families (68: each named JSON in
  `shard.json` `files` + `admission.server`, matched with
  `platformFileFamily` by name and schema, the way validation admits
  it; same 68 as SILLY-LIST), and format names with a zone noun (7).
- Zone nouns = words of each pin's `identity.slug` and `identity.name`,
  plus kurgan/titan from engine's seed. Plain words that are also
  generic engine words (far tiles, sky, post stack, open, night...) only
  count next to another word of the same zone, else `FarImpostorSchema`
  and `SKY_PRESET` would count. Today's 7: `islandLibrary` (module + 3
  exports), the island plan pattern, the two titan patterns. "forest"
  is not a slug or name word so it does not count (it would add ~39);
  that is a call for Jake / the coordinator, not this row.
- `one-way.test.ts` prints the five via `t.diagnostic`, so CI logs show
  them. ONE-WAY.md lists every counted name under the HA row that
  removes it; counts reconcile to 15/28/16/68/7.
- Not mapped by SILLY-LIST: `encounter.patrol` + `server/patrol`,
  `audio/scene`, `world/(casts|fabric)`; flagged for HA4.
