# HOST-AUDIT HA19, Wave 2: a view program's own puffs, a guide reads only the night (lane w2-pine)

The quest view host drew two puff pools: where a quest's lead stood and faded, and where the night spawn script said
"puff". The zone's own view module now draws them, so a view program needs puffs of its own: `view.program` `puffs`, each
`count` dome spheres in a `color` (above 1 glows, as the old pools did), hidden until the module shows one, lent to the
program's channels and transforms as objects `<id>.<n>`. The module places and scales each (an `object` transform),
shows it (`visible`) and writes its `uAlpha` and `uTime`, which is all the engine's own pool did each frame. No new channel
kind: the existing transform, visible and uniform channels drive them. Sixteen spheres a pool (the engine's own bound),
eight pools a program.

A guide (839e31d4) is drawn on each player's page, and a page reads one world part for it: the night, its sky's night past
half (the gate the old lead had). Rather than admit a `when` the page would read wrong (a tide, a layer, a fight), the
guide row now refuses any other world part. Both fields are new since 0.109, so the gate counts them as additions.

Ships in 0.110 (Wave 2). Engine half on engine `plan/w2-pine`.

Codex review, round 1. It found seven things; five are fixed:

- A channel naming `lead.3` for a three-sphere pool used to pass and only failed at the engine's install. It is now
  refused, and so are `lead.01` and `lead.x`.
- A pool id now leaves room for its sphere names.
- A colour is a strict tuple: a fourth component is refused, not dropped.
- The guide's night-only world is now in the quest table's doc.
- New refusal tests: a fractional count and a colour above 16.

Two are left as they are:

- Checking a puff's channels against the dome shader's uniforms. The engine already refuses a non-number uniform when
  it installs.
- A narrower TypeScript type for a guide's `when`. The schema refuses any other world part; the input type stays the
  quest condition.

Codex review, round 2. Four findings, all fixed:

- A sphere belongs to the longest pool id its name starts with, so `lead.inner.0` works beside a pool called `lead`.
- The id cap is now 125: room for `.15` inside a 128-character reference.
- A puff sphere can be shown, faded, given uniforms and placed. A colour, bone, instance or attribute on it is refused.
- There is now a transform-only refusal test.

Pine's first build with the guide found two cross-section rules that were wrong for a guide:

- A night condition needed a declared day clock. A guide's night is its page's sky, so guides are now exempt.
- A guide names its species by id (`pine.creature.deer`). The engine now spawns that species' kind.

Codex review, round 3 (the last). Five findings, all fixed:

- `opacity` is out of a sphere's uses, because its alpha is `uAlpha`.
- A pool's name with a non-numeric tail, such as `lead.lamp`, is another owner's object and is no longer refused.
- New refusal tests for bone, attribute and opacity.
- The day-clock test now uses a table whose only night is the guide's, so it would fail without the exemption.
- The rules header and docs/SHARDFILE.md now state the exemption.
