# HOST-AUDIT HA16: a timed harvest's step surface (lane ha-pine)

The forest zone's old skinning beat always sounded its kneeling step on the needle litter. The engine's timed hold
sounds it on the ground the player stands on, so the port drifted: a kneel on grass sounded grass. "Plays unchanged" is
the bar, and which surface a kneel sounds is any zone's call, so `harvestTime` takes an optional `step`: one of the
audio scene's footstep surfaces (rock, planks, metal, grass, gravel, sand, wetSand, stone, water, litter, mud, wet).
Absent, the ground's, as before. Additive; the engine reads it off the row, so it lands on any pin.

Released 0.107.0 first (harvestTime, attached scene steps, 512 view channels), then this for 0.108.0.

Codex round 1: a MUST (the first commit lacked its lock entries; the next commit carried them, and the gate calls the
field additive, so the lock is all it needs) and two SHOULDs, both taken: the surface list is one module
(`footstep-surfaces.ts`) the audio scene and the harvest share, and the assembly test carries `step` through an
assembled `actors/species`.

## A camp's keep-away (for 0.109)

The forest's hares came back from the coordinator: not "plays unchanged" yet. Page life seated its five hares out of
the viewer's sight in a ring and re-seated them as they fell behind, so a walker seldom met one (1.01 within 60 m, one
startle a walk); the camp's fixed points meet a walker (2.28, eight). A camp's `keepAway` (`near`, `far`, `places`)
gives that back generically: a calm body no one sees, nearer a player than `near`, moves unseen to a free named place
at least `near` from everyone and within `far`. The places are a list of their own, because a camp's points are its
bodies' homes, one each, never spare. Additive; the engine reads it off the camp, so the reader lands on any pin.
