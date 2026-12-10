# 2026-12-10: a camp's own ai stream (HOST-AUDIT Wave 2, lane w2-pine)

> Written by: Claude (w2-pine). State: on plan/w2-format-pine for 0.110, not released; engine reader on engine
> `plan/w2-pine-camp`.

Every hunt brain draws from the world's one `ai` stream, as adopt and as it decides. So a camp added to a port (the
forest's 44 hares) moves every later draw of every other body: the walk parted at tick 78 and the bear fight went 50
blows to 44. Wave 1 accepted that on a seed-distribution proof; Wave 2 wants tick equality back.

`camps[].stream`: absent or `shared` keeps today's routing, so the ports already proven tick for tick (herd camps that
replaced authored rows on the shared stream) stay put. `own` gives the camp's brains a stream of their own, seeded
from the world's seed and the camp id, saved in the sim snapshot beside the named ones. It is opt-in per camp because
making it the default would move exactly the ports it exists to protect.

Placement is untouched: it already draws from the camp's own seed. Codex 3 rounds: narrow the promise to brain draws
(placement retries can still see other camps' bodies), say the 0.110 engine reads it, and make the tests see an
inserted default.
