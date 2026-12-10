# HA17: a mount's stride, roads and thrown hit

The old riding host (`server/riding` `riding.mounted`) feeds the reins three things the declared mount never had: a
stride phase per body (the spur is scored against it; its trot and gallop speeds lived only in the zone's ride file),
the road lines the reins keep to, and the hit a rider takes when a stampede throws them. Lane w2-nalati, third session.

All three are generic reins reads, so they sit on the species `mount` row:

- `stride: { trot, gallop }`: where the body's stride turns to a trot and a gallop, metres a second at scale 1.
- `roads`: a `world/tags` tag; the links carrying it, in declared order, are the road lines (a link from the last
  one's end extends it). The body rules refuse a tag no link carries. A way graph already existed (HA8), so no new
  polyline row.
- `thrown: { damage, label }`: the rider's hit and its death line. Which bodies charge is the group's (a stampede, a
  stallion's charge), not the row's.

Uncut: the wave's 0.110 takes it.

Then the ride's own rules, which the old host ran through the zone's riding program (`rules.project`): where a rider
stands down and what spooks the mount. Both are a distance rule over numbers, so they are data, not a WASM hook:

- `dismount: { side, thrown? }`: metres to the mount's right (more when thrown), the left past the cell's edge.
- `spook: { signals, near, far, long, short, bite? }`: creature signals by name; within `near` it bolts `long`
  seconds, within `far` `short`; a `bite` signal bolts only the mount of the player nearest it.

The mount's accept rule stays the primitive's own (taken, tamed, bonds); the on-foot walk reads go to the player.

Codex round 1 (read-only) on the first commit: a roads tag could pass on a link straight up (the reins skip a segment
with no run across the ground), a thrown label could be blank, the road test only checked an undeclared tag, and
SHARDFILE.md did not list the fields. All four fixed: the rule now wants a tagged link that runs across the ground.

Codex round 2: a road link with an end riding a piece was measured in two frames at once (a vertical link passed, a
real one failed), so a road is laid on world points only; the signal names cap at 128 like the group step's `event`
names they answer; a bite signal may not also be a spook signal (two bolts from one event, no order between them).

Codex round 3 (the last): a 1 m road passed though the reins need 8 m of line to steer (5 m ahead, 3 m beyond), so a
roads tag now needs one chained line of 8 m, chained the way the engine chains them; SHARDFILE says the stride is kept
for up to 64 bodies, the engine's cap. Earlier fixes held under its probes.

The push gate's ratchet then refused `body-rules.ts` (magic numbers, length): the road rule moved to its own
`mount-roads.ts`, and its error now says what is missing ("lays no road (8 m of world/tags links between world points)").
