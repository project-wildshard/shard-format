# ha7-4 delete: look/post.json leaves the format

Lane ha7-4 (Claude). Built, not applied. `look/post.json` is no longer a
registered JSON file, the `look.post-graph-file` deprecation goes, and the
deleted-field mend `ha7-delete-post` fills `look/look`'s rows from an old
copy's file (where the runner reads named files; no byte-fit check, which
keeps it out of the chain's import cycle) and drops the index's row. The
post-graph look schema stays: the engine row and the jian row use it.
Gate not run: it needs breaks entries at its release, as ha7-3's delete.
