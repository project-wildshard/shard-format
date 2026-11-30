# 2026-11-30 The corpus command names no packs address

Meta RETIRE-PACKS-BUCKET RP9 (J555). `corpus-command.ts` already reads the signed release and placement files from
`releases.wildshard.io`; only its comment still named the retired packs address where RL10 moved them from. The comment now
says "the retired packs bucket", and this repo's packs guard lists nothing (`src/test/packs-retired.allow.json` is `{}`), so
any new hit fails it.
