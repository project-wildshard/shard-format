/**
 * HOST-AUDIT HA9 (G3): the weather names the decision `weather` catalogue holds after the weather rows: each plain
 * row's states, climate cells and climate strikes, once each. A name a row already has keeps the row's handle, and one
 * name is one handle whatever it names (`decisionBindings.ts`).
 */

type Named = Readonly<{ id: string }>
type WeatherRow = Readonly<{
  id: string
  states?: readonly Named[]
  climate?: Readonly<{ cells?: readonly Named[]; strikes?: readonly Named[] }>
}>

/** The ids of rows. */
function idsOf(rows: readonly Named[]): string[] {
  return rows.map((row: Named): string => row.id)
}

/** A row's own state, cell and strike names. */
function partsOf(row: WeatherRow): string[] {
  return [
    ...idsOf(row.states ?? []),
    ...idsOf(row.climate?.cells ?? []),
    ...idsOf(row.climate?.strikes ?? []),
  ]
}

/** The weather names after the rows, in no order (the catalogue sorts them). */
function weatherNames(rows: readonly WeatherRow[]): string[] {
  const own = new Set(idsOf(rows))
  const names = new Set(
    rows.flatMap((row: WeatherRow): string[] => partsOf(row)),
  )
  return [...names].filter((name: string): boolean => !own.has(name))
}

export { weatherNames }
