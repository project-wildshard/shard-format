/**
 * HOST-AUDIT HA17 (Codex r2): a counted spawn row (`count.max` above 1) stands as itself plus copies named
 * `<id>.<2..max>` when the engine expands it. A row whose own id is one of those names would collide at boot, so it is
 * refused with the duplicate ids.
 */

const FIRST_COPY = 2
const ONE = 1

/** The ids a counted row's copies take. */
function copyIds(
  row: Readonly<{ id: string; count?: Readonly<{ max: number }> }>,
): string[] {
  const ids: string[] = []
  for (let slot = FIRST_COPY; slot <= (row.count?.max ?? ONE); slot += ONE) {
    ids.push(`${row.id}.${String(slot)}`)
  }
  return ids
}

/** `unique spawn ids` when a row's id is another counted row's copy. */
function spawnCopyErrors(
  rows: readonly Readonly<{ id: string; count?: Readonly<{ max: number }> }>[],
): string[] {
  const copies = new Set(
    rows.flatMap(
      (
        row: Readonly<{ id: string; count?: Readonly<{ max: number }> }>,
      ): string[] => copyIds(row),
    ),
  )
  return rows.some((row: Readonly<{ id: string }>): boolean =>
    copies.has(row.id),
  )
    ? ['unique spawn ids']
    : []
}

export { copyIds, spawnCopyErrors }
