import { OutlineRulesGuardErrorV1, outlineRulesGuardLabelV1, outlineRulesGuardPathV1, type OutlineRulesGuardLabelV1 } from '../authoring/outline-rules-errors'

export type CharacterDrivenPlanStatus = 'draft' | 'generated' | 'adopted'

/** 方案中的角色快照。characterId 是软引用；角色删除后仍保留其余字段。 */
export interface CharacterDrivenPlanArc {
  characterId: number | null
  name: string
  role: string
  initialState: string
  targetState: string
}

export interface CharacterDrivenPlotChapter {
  title: string
  summary: string
  keyCharacters: string[]
  arcProgress: string
}

export interface CharacterDrivenPlotVolume {
  volumeTitle: string
  volumeSummary: string
  characterArcs: string
  chapters: CharacterDrivenPlotChapter[]
}

export interface CharacterDrivenPlan {
  id?: number
  projectId: number
  name: string
  /** CharacterDrivenPlanArc[] JSON。 */
  arcs: string
  userHint: string
  /** CharacterDrivenPlotVolume[] JSON。 */
  generatedVolumes: string
  status: CharacterDrivenPlanStatus
  version: number
  /** 复制为新版本时指向来源方案；删除来源后置空。 */
  parentPlanId: number | null
  createdAt: number
  updatedAt: number
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value != null && typeof value === 'object'
    ? value as Record<string, unknown>
    : null
}

function parseCurrentArray(value: unknown, label: OutlineRulesGuardLabelV1): unknown[] {
  if (Array.isArray(value)) return value
  if (typeof value !== 'string') throw new OutlineRulesGuardErrorV1('jsonArray', { label })
  try {
    const parsed: unknown = JSON.parse(value)
    if (!Array.isArray(parsed)) throw new OutlineRulesGuardErrorV1('jsonArray', { label })
    return parsed
  } catch {
    throw new OutlineRulesGuardErrorV1('invalidJsonArray', { label })
  }
}

function assertExactKeys(
  row: Record<string, unknown>,
  keys: readonly string[],
  label: OutlineRulesGuardLabelV1,
): void {
  const expected = new Set(keys)
  const missing = keys.filter(key => !Object.prototype.hasOwnProperty.call(row, key))
  const unknown = Object.keys(row).filter(key => !expected.has(key))
  if (missing.length) throw new OutlineRulesGuardErrorV1('missingCurrentFields', { label, fields: missing })
  if (unknown.length) throw new OutlineRulesGuardErrorV1('unknownCurrentFields', { label, fields: unknown })
}

function requireString(value: unknown, label: OutlineRulesGuardLabelV1, options: { nonEmpty?: boolean } = {}): string {
  if (typeof value !== 'string') throw new OutlineRulesGuardErrorV1('string', { label })
  if (options.nonEmpty && !value.trim()) throw new OutlineRulesGuardErrorV1('nonempty', { label })
  return value
}

export function parseCharacterDrivenPlanArcs(value: unknown): CharacterDrivenPlanArc[] {
  return parseCurrentArray(value, outlineRulesGuardLabelV1('drivenPlan', ' arcs')).map((item, index) => {
    const row = asRecord(item)
    const label = outlineRulesGuardLabelV1('drivenPlan', ` arcs[${index}]`)
    if (!row) throw new OutlineRulesGuardErrorV1('object', { label })
    assertExactKeys(row, ['characterId', 'name', 'role', 'initialState', 'targetState'], label)
    if (row.characterId !== null && (!Number.isInteger(row.characterId) || Number(row.characterId) <= 0)) {
      throw new OutlineRulesGuardErrorV1('positiveOrNull', { label })
    }
    return {
      characterId: row.characterId as number | null,
      name: requireString(row.name, outlineRulesGuardPathV1(label, '.name'), { nonEmpty: true }),
      role: requireString(row.role, outlineRulesGuardPathV1(label, '.role')),
      initialState: requireString(row.initialState, outlineRulesGuardPathV1(label, '.initialState')),
      targetState: requireString(row.targetState, outlineRulesGuardPathV1(label, '.targetState')),
    }
  })
}

export function stringifyCharacterDrivenPlanArcs(arcs: CharacterDrivenPlanArc[]): string {
  return JSON.stringify(arcs)
}

export function parseCharacterDrivenPlotVolumes(value: unknown): CharacterDrivenPlotVolume[] {
  return parseCurrentArray(value, outlineRulesGuardLabelV1('drivenPlan', ' generatedVolumes')).map((item, volumeIndex) => {
    const row = asRecord(item)
    const label = outlineRulesGuardLabelV1('drivenPlan', ` generatedVolumes[${volumeIndex}]`)
    if (!row) throw new OutlineRulesGuardErrorV1('object', { label })
    assertExactKeys(row, ['volumeTitle', 'volumeSummary', 'characterArcs', 'chapters'], label)
    if (!Array.isArray(row.chapters)) throw new OutlineRulesGuardErrorV1('array', { label: outlineRulesGuardPathV1(label, '.chapters') })
    const chapters = row.chapters.map((chapter, chapterIndex) => {
      const ch = asRecord(chapter)
      const chapterLabel = outlineRulesGuardPathV1(label, `.chapters[${chapterIndex}]`)
      if (!ch) throw new OutlineRulesGuardErrorV1('object', { label: chapterLabel })
      assertExactKeys(ch, ['title', 'summary', 'keyCharacters', 'arcProgress'], chapterLabel)
      if (!Array.isArray(ch.keyCharacters)) throw new OutlineRulesGuardErrorV1('array', { label: outlineRulesGuardPathV1(chapterLabel, '.keyCharacters') })
      return {
        title: requireString(ch.title, outlineRulesGuardPathV1(chapterLabel, '.title'), { nonEmpty: true }),
        summary: requireString(ch.summary, outlineRulesGuardPathV1(chapterLabel, '.summary')),
        keyCharacters: ch.keyCharacters.map((name, index) => (
          requireString(name, outlineRulesGuardPathV1(chapterLabel, `.keyCharacters[${index}]`), { nonEmpty: true })
        )),
        arcProgress: requireString(ch.arcProgress, outlineRulesGuardPathV1(chapterLabel, '.arcProgress')),
      }
    })
    return {
      volumeTitle: requireString(row.volumeTitle, outlineRulesGuardPathV1(label, '.volumeTitle'), { nonEmpty: true }),
      volumeSummary: requireString(row.volumeSummary, outlineRulesGuardPathV1(label, '.volumeSummary')),
      characterArcs: requireString(row.characterArcs, outlineRulesGuardPathV1(label, '.characterArcs')),
      chapters,
    }
  })
}

export function stringifyCharacterDrivenPlotVolumes(volumes: CharacterDrivenPlotVolume[]): string {
  return JSON.stringify(volumes)
}
