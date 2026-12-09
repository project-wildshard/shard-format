/**
 * Codex HA19 leftover: a legacy presentation chapter's rows. Its reader reads flags only, so the chapter carries no
 * world condition, step fail, goal or giver (`quests.ts`' `QuestPresentationChapterSchema`).
 */
import type { QuestData } from './quests.ts'

/** A condition of flags only. */
interface FlagCondition {
  all?: string[]
  any?: string[]
  none?: string[]
}
type QuestRow = QuestData['quests'][number]
type QuestStepRow = QuestRow['steps'][number]
type FlagMarkerRow = Omit<
  NonNullable<QuestStepRow['markers']>[number],
  'hideWhen'
> & { hideWhen?: FlagCondition }
type FlagStepRow = Omit<QuestStepRow, 'done' | 'fail' | 'goal' | 'markers'> & {
  done: FlagCondition
  markers?: FlagMarkerRow[]
}
type FlagIntroRow = Omit<NonNullable<QuestRow['intro']>, 'markers'> & {
  markers?: FlagMarkerRow[]
}
/** A legacy presentation chapter: a quest without its completion owner, giver, world conditions, fails or goals. */
type QuestPresentationChapterRows = Omit<
  QuestRow,
  'onComplete' | 'giver' | 'startWhen' | 'intro' | 'steps'
> & {
  startWhen?: FlagCondition
  intro?: FlagIntroRow
  steps: FlagStepRow[]
}

export type { QuestPresentationChapterRows }
