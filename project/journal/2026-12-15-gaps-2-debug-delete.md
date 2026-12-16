# gaps-2: the `debug.expose` kind goes (not applied)

Lane gaps-2. S52: a debug handle is the engine's dev tools, not zone
content. The engine now stands its own harness handles
(`harness.objects`, `harness.dressing`), so nothing reads a zone's
`debug.expose` row once Nalati's `debug` switch ships. This deletes the
kind: its schema member and types, the feature side, the primitive
table row, the HA21 deprecation word (a deleted kind needs none), and the
hand-copied tools rows. Apply after Nalati's upload with `debug` on,
when no served head names the kind.
