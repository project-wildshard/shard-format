# The phone tile line stays 40k

> Written by: Claude (opus-zsl)

Meta ZONE-SIZE-LIMITS ZL2. J537 (11-28) raised a fine tile's phone
triangle line from 40k to 120k so the starter template's busiest tile,
109,506 after its segment cut, would pass. On 11-29 Jake picked the
other way on the phone limits board, J544: "Respect 40k: flatten the
stones". So `TILE_TRIANGLES.phone` is 40k again, the figure v0.82.8
shipped; 239f4b9 never reached a release.

The constant stays its own (`TILE_TRIANGLES.phone`, not
`CONTENT_CAPS.l0.triangles`), so the sdk and the performance card keep
reading one named line. `tile-triangle-line.test.ts` now holds 40k: the
template's 109,506 warns, 40k does not, 40,001 does. ZL3 cuts the
template's tiles under it.
