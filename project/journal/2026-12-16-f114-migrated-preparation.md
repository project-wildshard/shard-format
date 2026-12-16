# A migrated copy's stale preparation in the streamed check (lane f114)

The API's pin on 0.119.0 failed its own tests: the migrate job
refused a copy with "stale cook preparation".

0.118 made `ha7-look-style` a render step (ha7-3: the engine now
reads the style). It is the first step that has ever rendered again,
so a migrated copy of a prepared shard now leaves the author
preparation stale, for the box's cook to redo (SP1b). The chain's own
check, `validateMigrated`, already skips the preparation for such a
copy (`preparation: 'migrated'`). The API checks every copy a second
time with the streamed validator, though, and that validator had no
such port. It refused the copy, and on a live API it would have
refused every head that the style repair touches.

The fix: `JudgedPorts` gains `preparation`, so the streamed check
skips the preparation for a migrated copy as the folder check does.
The API passes it for its copies. Nothing changes for an upload, since
the default is still `'author'`. Released as 0.119.1. The engine and
the API pin that version.
