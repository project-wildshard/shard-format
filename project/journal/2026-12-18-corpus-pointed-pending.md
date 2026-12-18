# Corpus drift reads the API's keep rule

> Written by: Claude (lane final-sweep, meta HOST-AUDIT), 2026-12-18.

The nightly corpus had been red since 11-27 on store drift that was
not drift. Two causes, both on this side:

- proof-stranger r3 and script-demo r5 are every channel's pointer but
  sit on no grid, so `/api/catalogue.json` leaves them out. The API's
  prune counts every channel pointer as named and keeps the 3 revisions
  before it (its tests ZS2 and AP-11 pin that), so their older
  uploads stay too. The corpus now reads `/api/catalogue` for every
  shard's production and preview pointer, and a pointed head anchors
  rollback copies the way a live one does.
- Nalati r28 and r29 were kept by the 09:17 UTC prune and superseded
  by r32 and r33 later that day. The next prune marks them. The corpus
  calls such an upload pending, not drift: one the last prune would
  have kept (its shard's newest 4 uploaded before it). Older ones
  still block.

I did not change the API's prune: its keep rule is deliberate and
tested; the corpus was the side out of step. Run against production
after the change: 27 live, 85 rollback copies, 2 pointed, 2 pending,
0 drift.
