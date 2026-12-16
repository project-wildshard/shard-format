# int-polish: the 0.118 and 0.119 ratchet rises, fixed in code

Lane int-polish, 2026-12-16.

integrate-3 cut the trial branches by moving the `lint:format`
baseline up (`init`) where a lane's rows rose, and named owners. This
lane fixes those rows in code and lowers the baseline back, so the
cuts carry no rise.

- ha21 (int-0118): `clientPlan.ts` imports its type top level;
  `state-records.test.ts` reads null the way the other tests do
  (`JSON.parse('null')`) and braces its loop.
- ha13-3 (int-0118): `worldScenes.ts`' baked tile rows are a named
  pipe with named bounds and the file's own `unique`, its type import
  top level. The schema is the same rows, same bounds, same order; the
  format lock moves only by the check's function hash. The two tests
  lose their casts (the source and descriptor are typed), their nulls
  and one-letter names, and a closure moves to module scope.
- ha15-3 (int-0119): see its commit there.

Two rows needed a trick, recorded so nobody repeats the hunt: the
`world.sets` row's keys are `x`, `z` and `r`, which `id-length`
flags and oxfmt unquotes, so the test builds them with
`Object.fromEntries`; and `v.check(unique, …)` needs its generics
named (`v.check<BakedTilesRow[], string>`), since `unique` takes a
readonly array and valibot's pipe wants the mutable one.

## ha15-3 (int-0119)

`rows.ts`' sim rule was one line of a `for` and an `if` with no
braces, short names and untyped callbacks (4 rules). It is
`speciesSimRules`, a small function over a readonly view of the row
(`SimSpecies`), as `harvestSpeciesRules` reads its rows; inlined
braced it pushed `rowRules` over max-lines-per-function. The test
names its callbacks' return types and calls `ha15SimRows()` with no
`undefined`. Its baseline rows are back at pine-elites-5's.
