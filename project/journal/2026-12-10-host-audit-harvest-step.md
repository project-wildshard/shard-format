# HOST-AUDIT HA16: a timed harvest's step surface (lane ha-pine)

The forest zone's old skinning beat always sounded its kneeling step on the needle litter. The engine's timed hold
sounds it on the ground the player stands on, so the port drifted: a kneel on grass sounded grass. "Plays unchanged" is
the bar, and which surface a kneel sounds is any zone's call, so `harvestTime` takes an optional `step`: one of the
audio scene's footstep surfaces (rock, planks, metal, grass, gravel, sand, wetSand, stone, water, litter, mud, wet).
Absent, the ground's, as before. Additive; the engine reads it off the row, so it lands on any pin.

Released 0.107.0 first (harvestTime, attached scene steps, 512 view channels), then this for 0.108.0.
