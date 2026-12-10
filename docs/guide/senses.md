# Senses and stealth (G14)

> Written by: Claude
> **State:** living, 2026-12-09 (HOST-AUDIT HA20, HA23). Every field:
> [SHARDFILE.md](../SHARDFILE.md#senses-and-stealth-actorssenses-host-audit-ha20-g14).

## What it is for

Who notices the player, and where the player can hide. A species row
says how a creature sees and hears; `actors/senses` says the world's
half: cover in tall grass or shadow, how loud a shot is, what an
ambush does, and safe places foes never enter. What being seen costs
(a step fails, a gate shuts) is the shard's quest rows or WASM.

## Its rows

The species half is its row's `senses` (`notice`, `sight`, `hearing`
by stance, `reveal`), and HA20 adds `alert`, `lose`, `behind`,
`height` and `light`. The world half is section `actors/senses`
(`senses.ts`, `@wildshard/format/senses`), `version: 1` and:

- `cover`: `kind` (`field`, `shadow`, `volume`), the `world/tags`
  `tags` that make it, a `notice` distance, and whether it hides a
  player who `crouch`es or keeps `still` (at least one). `except`:
  `sprinting`, `striking`. Never while mounted or aboard.
  A `field` cover can read a `look.fields` world field instead of
  tags (`worldField`: `id`, `channel`, `min`, with `tags: []`), for
  cover sampled from a grass or scatter density.
- `stance`: the `crouch` scale (0 to 1) and `sprint` scale (1 to 4).
- `noise`: from a `shot`, `sprint`, `land`, `strike` or a named
  `event`, heard within `radius` (1 to 500 m), fading over `fade`.
- `ambush`: an unaware foe takes `damage` times the hit (1 to 10).
  `crit` is reserved: the engine ignores it until combat rules land
  (HD34).
- `safe`: tagged volumes foes never enter (`bar`) or are pushed out
  of (`push`, m/s), with a `grace` and `layers`.
- `talk.grace`: nothing damages the player while a talk line plays.
- `crouchDisc`: the touch crouch disc (`icon`, `label`): pressed it
  toggles crouch, shown while the player may crouch, lit while
  crouched. Needs a crouch cover row or a `stance` row.

The engine emits `senses.noticed`, `senses.seen` and `senses.lost`; a
decision row subscribes to them and a `quests/quests` `sense` trigger
raises a flag.

Refusals: cover that hides neither a crouched nor a still player, an
`event` noise with no `event` (or an event on another kind), a `push`
volume with no speed (or a speed on a `bar`), an id twice in a list,
a `crouchDisc` with no crouch cover row and no `stance` row.
Admission adds: every tag and layer named is declared, and a volume
cover row and a safe row have a `world/tags` volume carrying one of
their tags.

## SDK example

`world.senses(section)`, once.

```ts
world.senses({
  version: 1,
  cover: [{ id: 'grass', kind: 'field', tags: ['tall-grass'], notice: 4, crouch: true, still: false,
    except: ['sprinting'] }],
  stance: { crouch: 0.5, sprint: 1.5 },
  noise: [{ id: 'shot', from: 'shot', radius: 60, fade: 2 }],
  ambush: { damage: 2, crit: 0.25 },
  safe: [{ id: 'camp', tags: ['safe-camp'], mode: 'push', push: 4, grace: 3 }],
  talk: { grace: true },
  crouchDisc: { icon: 'C', label: 'Crouch' },
});
```

## JSON example

```json
{
  "version": 1,
  "cover": [
    {
      "id": "grass", "kind": "field", "tags": ["tall-grass"], "notice": 4,
      "crouch": true, "still": false, "except": ["sprinting"]
    }
  ],
  "stance": { "crouch": 0.5, "sprint": 1.5 },
  "noise": [{ "id": "shot", "from": "shot", "radius": 60, "fade": 2 }],
  "ambush": { "damage": 2, "crit": 0.25 },
  "safe": [{ "id": "camp", "tags": ["safe-camp"], "mode": "push", "push": 4, "grace": 3 }],
  "talk": { "grace": true },
  "crouchDisc": { "icon": "C", "label": "Crouch" }
}
```

## Live user

None yet: no pin declares `actors/senses`. HA20's planned first user
is Nalati, whose sneaking moves here from the deprecated
`player/stealth` section. Its `stealth.entry` row stays (the night,
riding and the shot's reactions) and from 0.102.0 needs no
`player/stealth`, on an engine with the HA20 senses gate (after
engine v0.1.134; an older engine still refuses the plan without it).
