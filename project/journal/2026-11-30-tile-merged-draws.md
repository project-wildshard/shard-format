# A view counts merged draws as the engine draws them

meta ZONE-SIZE-LIMITS ZL29 (J551: Mossgate's check goes quiet, the engine draws a material once). The view-draws line
summed every near fine tile's draws, two for each shadow-casting primitive, while the engine merges a fine tile's plain
meshes per material across tiles (AP8, one draw a 250 m block) and, after ZL28, folds their shadows into one mesh a
tile. A fine tile row may now carry `merged`: the keys of its merged draws, the tile draws they account for and the
shadow draws it keeps. The view counts the tile's other draws, its kept shadows and each (key, block) once. The rule
`merged draws within the tile` keeps the counts inside the tile's own (fine tiles only, each key once). An absent
`merged` counts as before, so every stored file reads and costs the same.
