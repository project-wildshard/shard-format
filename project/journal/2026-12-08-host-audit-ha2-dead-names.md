# HOST-AUDIT HA2: the dead names out

- Deleted from the format: page kinds `boss.held`, `boss.spawned`,
  `held.claims.enter` (and their schemas, sides, contract rows), the
  `world/field` section and its `waterField` module, the families
  `actors/projection.json` and `actors/creature-install.json`, and the
  retired population hosts `population.mixed/.poses/.reactions/.settle`
  from the native-assembly schema. primitive-table drops their labels;
  `water.field` keeps its label but is `on: 'later'` (its switch section
  is gone, engine derives the host from Nalati's meadow).
- Evidence for the noFileChange break entries: a scan of all 110 kept
  originals on api.wildshard.io (106 from the pin cache, 4 downloaded)
  and the 27 engine pins found zero rows, files or sections naming any
  of them, `combat.targets` and `population.wildlife` included.
- Kept `combat.targets` and `population.wildlife` on purpose: zero
  authored users, but engine's clientPlan synthesises both rows
  (`withDeclaredWildlife` for Nalati's sheep, OF38c listless targets for
  held-claims shards). Deleting them in the format breaks live zones;
  they go when engine stops synthesising (HA3 b / HA15).
- S50 says four families; today only two have no user (the third,
  `server/native-assembly.json`, is the old native plan and is bigger
  than HA2).
- None of the five HA1 counters move: every deleted name had 0 users.
- Engine half waits for the format pin: engine's `CLIENT_FEATURES` is a
  total record over the format's kinds and imports `ClientBossFightSchema`
  and `@wildshard/format/waterField`, so the installers
  (`clientBossFight.ts`, the `held.claims.enter` entry, `fieldWater.ts`,
  the four `population.*` throw cases) are deleted in the same commit
  that bumps engine to this release.

## Split after the push gate

- The push gate's engine typecheck (engine main against this format)
  refused the first cut: engine's `CLIENT_FEATURES` is a total record
  over the format kinds, `clientBossFight.ts` imports
  `ClientBossFightSchema`, `fieldWater.ts` imports `waterField`, and the
  `population.*` throw cases no longer compare. Those engine files
  (`clientPlan.ts`, `nativeAssemblyHosts.ts`) are open in ha-engine's
  HA3 worktree, so instead of racing it the kinds, the population hosts,
  their labels and the `waterField` module are back; what lands is the
  `world/field` section, the two families and the `water.field` switch.
- The rest lands with engine's next format bump, in one commit: format
  deletes them, engine deletes `clientBossFight.ts`, the
  `held.claims.enter` entry and checks, `fieldWater.ts` and its
  simulation hook, and the four `population.*` cases.
