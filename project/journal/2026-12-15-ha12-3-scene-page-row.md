# ha12-3: the generic scene-page row

`world.forest-page` is Pine's one-zone plan kind. ha12-2 moved its files
into folders; the kind itself stayed, because no folder moves a kind. This
adds its successor, `world.scene-page`: the same page document, with the
cave sub-row renamed `interior` so the row carries no zone noun. Both sides
read it as `collision`, as they read the old kind.

The variant goes last in `ClientFeatureSchema`, so the lock's variant
indexes for every other row stay put and other lanes' lock files merge
clean. Additive, for 0.118. The kind's delete waits on Pine serving the
new row (switch `scenes`); its patch is kept on `plan/ha12-3-delete`.

The runtime contract doc was stale on this base (rows that HA22 dropped
were still listed); rewriting it with the tool brings those along.

The format ratchet (`lint:format`) caught three things: the new test used a
namespace import and `null`, `clientPlan.ts` went past 300 lines, and
`scene-pages.test.ts` (from ha12-2) was not formatted. All three are fixed;
the file is back at 300 lines.
The shared `pageInterior` const also lowers `clientPlan.ts` nested calls
153 -> 147; the ratchet baseline follows.
