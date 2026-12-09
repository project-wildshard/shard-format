# HOST-AUDIT HA27 format items: neutral script ids, ABI 2 view rows

Two small asks from the coordinator, landed between the Phase B rows.

## Version-neutral script ABI ids

ABI v2 uses the ids that `scriptAbiV1.ts` held, so the `V1` in their
names was wrong. The module is now `script-abi-ids.ts`
(`@wildshard/format/scriptAbiIds`) with `SCRIPT_EVENTS`,
`SCRIPT_READS`, `SCRIPT_LISTS`, `SCRIPT_COMMANDS`, `SCRIPT_LAYOUT`,
`scriptLayout` and their types; `decisionScripts.ts` has
`SCRIPT_REFERENCE_KINDS` and `scriptIdentifier`; `script-sides.ts` has
`SCRIPT_SIDES`, `SCRIPT_FEATURE_SIDES`, `SCRIPT_VIEW_COMMANDS` and
`ScriptSide`. Every old name stays one release as a deprecated alias
(`scriptAbiV1.ts` is now only those), because sharddev's
`decisionScriptBindings.ts` and `diskScriptScenario.ts`, the shards'
script-abi tests and the mossgate fingerprint path import them. A test
pins each alias to its new value. The ratchet row moved with the code.

## ABI 2 view decision rows

Format 0.88 refused an `abi: '2.0'` decision row that was not `sim`,
which kept Pine Hollow's `pine.ambient` row (side `view`, a page-run
return program) on `'1.0'`. Making it a sim row would put ambient
birds, pure presentation, on the server, against SS7. The engine's
return-program reader already runs a `'2.0'` return script that names
its v2 module. So the format now admits a `'2.0'` view row: generic,
no zone shape. It keeps every view rule (only timer, cue and channel
commands), and 30 Hz ticks and input edges stay ABI 2 sim rows. A view
row in `sim/scripts` and a non-sim spawn script are still refused
elsewhere (script-sides, spawnScripts), so nothing a server host runs
can be a view row.

## Needs

- sharddev and shards: move to the new names this release; the
  aliases go next release.
- Pine: rebuild `pine.ambient` as `abi: '2.0'`, side `view`.
