import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  assemblyStages,
  clientPlanKinds,
  fileFamilies,
  nativeAssemblyHosts,
  runtimePlanKinds,
  sectionNames,
} from './contract-lists.ts'
import { contractUsers, readContractUsers } from './contract-users.ts'
import {
  CONTRACT_PATH,
  generatedBlocks,
  readContract,
  readRuntimeHosts,
  renderContract,
} from './runtime-contract.ts'

describe('docs/RUNTIME-CONTRACT.md', (): void => {
  it('matches the code: run `node src/tools/runtime-contract.ts write`', async (): Promise<void> => {
    const page = await readContract()
    const hosts = await readRuntimeHosts()
    const fresh = renderContract(
      page,
      generatedBlocks(hosts, await readContractUsers()),
    )

    assert.equal(page, fresh, `${CONTRACT_PATH} is stale`)
  })

  it('has an engine host row for exactly the sections and kinds shard-format defines', async (): Promise<void> => {
    const hosts = await readRuntimeHosts()
    const kinds = clientPlanKinds().map((row): string => row.kind)

    assert.deepEqual(Object.keys(hosts.sections).toSorted(), sectionNames())
    assert.deepEqual(Object.keys(hosts.kinds).toSorted(), kinds)
    for (const row of Object.values(hosts.sections)) {
      assert.ok(row.hosts.length > 0 || row.note !== undefined)
      for (const entry of row.hosts) {
        assert.match(entry, /^(?:page|server|both|shard-format) [\w.]+$/u)
      }
    }
  })

  it('names only real sections in the kinds it hosts', async (): Promise<void> => {
    const hosts = await readRuntimeHosts()
    const sections = new Set(sectionNames())
    for (const [kind, row] of Object.entries(hosts.kinds)) {
      for (const name of row.reads) {
        assert.ok(sections.has(name), `${kind} reads unknown section ${name}`)
      }
    }
  })
})

describe('runtime contract lists', (): void => {
  it('reads every list it publishes', (): void => {
    // HOST-AUDIT HA11 (lane dw-books, 0.117): models/baked-blocks and models/displays
    // HOST-AUDIT deletes (f114-deletes), sections gone: look/colour-functions, look/toon, models/island-library, collections/displays, server/quest, held/equipment, held/gear, held/loadout, player/stealth, server/riding
    // D32 (lane enc-home): server/boss and server/patrol (an encounter row's stand holds each fight's host)
    assert.equal(sectionNames().length, 76)
    // HOST-AUDIT HA13, HA20, HA21 (0.118): world.grass-field, play.entry, state.records
    // HOST-AUDIT deletes (f114-deletes), kinds gone: debug.expose, world.forest-page, world.meadow, world.dressing, world.bind-sets, world.baked, look.painterly, stealth.entry, state.adventure, riding.session, taming.entry, population.wildlife
    // D32: arena-room.entry keeps its feature side (the engine derives it from the arena stand's page, as D20 did)
    // f114 carve-out (0.121): elite.construct, elite.entry and timed.encounters stay while Nalati writes them
    assert.equal(clientPlanKinds().length, 48)
    // HOST-AUDIT deletes (f114-deletes), hosts gone: riding.trample, riding.environment, riding.groups, riding.hunt, riding.elites, riding.elites-ready, riding.roster
    // D29: quest.chapter and quest.kill-steps go
    // D32: boss.arena, boss.open-arena, boss.ground and encounter.patrol go
    assert.equal(nativeAssemblyHosts().length, 26)
    assert.deepEqual(runtimePlanKinds(), ['held-melee'])
    assert.equal(assemblyStages().length, 18)
    assert.ok(fileFamilies().length > 0)
  })

  it('refuses a page without a block marker', async (): Promise<void> => {
    const blocks = generatedBlocks(
      await readRuntimeHosts(),
      await readContractUsers(),
    )

    assert.throws(
      (): string => renderContract('# no markers\n', blocks),
      /no generated:sections block/u,
    )
  })
})

// HOST-AUDIT HA23: the Users columns come from the committed contract-users.json, so a clean copy rebuilds the page
describe('contract users', (): void => {
  it('records users by pinned shard, from the products', async (): Promise<void> => {
    const users = await readContractUsers()
    const shards = new Set(users.shards)
    for (const table of [
      users.sections,
      users.kinds,
      users.hosts,
      users.families,
    ]) {
      for (const slugs of Object.values(table)) {
        assert.ok(
          slugs.length > 0 &&
            slugs.every((slug: string): boolean => shards.has(slug)),
        )
      }
    }
    const bare = {
      kinds: [],
      missingLooks: 0,
      manifestFields: [],
      names: [],
      families: [],
    }
    const made = contractUsers('sha', [
      {
        ...bare,
        slug: 'b',
        sections: ['world/tags'],
        pageKinds: [],
        hosts: ['collision'],
      },
      {
        ...bare,
        slug: 'a',
        sections: ['world/tags', 'world/pages'],
        pageKinds: ['sky'],
        hosts: [],
      },
    ])
    assert.deepEqual(made.shards, ['a', 'b'])
    assert.deepEqual(made.sections, {
      'world/pages': ['a'],
      'world/tags': ['a', 'b'],
    })
    assert.deepEqual(made.hosts, { collision: ['b'] })
  })
})
