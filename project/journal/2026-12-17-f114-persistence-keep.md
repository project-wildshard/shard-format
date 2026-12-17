# 0.121.0 keeps quests/persistence.json for Pine

Lane f114, 2026-12-17. Lane f114-refit ran the live uploads through
this branch and found Pine r41 refused: "Unregistered named JSON:
quests/persistence.json". D13 (405798b7) deleted the `state.adventure`
kind and, with it, the file's registration, on the census that only
Nalati used them. That census missed Pine: its roaming combat row names
the file (`persistence:`), and engine 0.1.152's roamingSession reads it
through bindAdventurePersistence. RUNTIME-CONTRACT already listed
pine-hollow as a user.

Dropping it from Pine needs an engine change first (roaming persistence
on `state.records`), then a train, then a Pine upload. That is too much
for today's last cut. So 0.121.0 still deletes the kind, but the file
stays registered (platform family, registeredJson, STILL_SERVED). It
leaves with Pine's roaming move, a follow-up row in HOST-AUDIT.
