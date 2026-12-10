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
