# WASM-HOST H12: the ABI doc's second pass

- The coordinator asked for the docs as landed before H13's cutover.
  SCRIPT-ABI.md now names the input action ids (the engine's
  `SCRIPT_INPUT_ACTIONS_V2`, never renumbered) and the six-tick claim
  window as built, not as a future server.
- The module ordinal is FNV-1a of the declared identity, not a saved
  registry index; seat turns hash the same way. The doc said the
  older plan.
- Strikes and their containment, 0.86's batches and ground-height
  queries, and H7's restart of an older book part join their
  sections. The final pass after H13 drops the v0 and v1 parts.
