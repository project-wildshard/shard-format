// oxlint-disable typescript/prefer-readonly-parameter-types -- the runner writes the copy's index in place
/** How a `shard.json` spells its format version (SHARD-COMPAT CP14): `formatVersion` from 0.1.0.2 on, the legacy
 * `version` beside the frozen layout marker `2` before it. The migration runner reads and writes it through here. */
import { LEGACY_LAYOUT, writesIndexFormatVersion } from './version.ts'

type JsonRecord = Record<string, unknown>

/** The format version a `shard.json` declares, as written, or `undefined`: `formatVersion` from 0.1.0.2, else the
 * legacy `version` beside the layout marker. */
function declaredShardfileFormat(index: Readonly<JsonRecord>): unknown {
  const declared: unknown = index['formatVersion']
  return declared === LEGACY_LAYOUT || declared === undefined
    ? index['version']
    : declared
}

/** Write a copy's format version the way that version spells it: `formatVersion` from 0.1.0.2 (with no `version`),
 * else `version` beside the layout marker. */
function writeShardfileFormat(index: JsonRecord, version: string): void {
  if (writesIndexFormatVersion(version)) {
    Reflect.deleteProperty(index, 'version')
    index['formatVersion'] = version
  } else {
    index['version'] = version
  }
}

export { declaredShardfileFormat, writeShardfileFormat }
