import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { MotionMessageErrorV1 } from '../../i18n/motion-diagnostics'
import type { LangCode } from '../../i18n/catalog'
import { motionMetadataTextV1 } from '../../i18n/motion-metadata'
import { prepareMotionGenerationLocaleV1, motionGenerationTextV1 } from '../../i18n/motion-generation'
import Dexie, { type Table, type Transaction } from 'dexie'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { db } from '../db/schema'
import type { MotionDramaProductionV1, MotionDramaPromptOverrideV1, MotionDramaPromptPackV1, MotionDramaPromptStageV1, WorkspaceScope } from '../types'
import { resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import { motionPromptHistoryKeyV1, readMotionPromptHistoryV1, writeMotionAuthorDraftV1 } from './author-drafts'

export interface MotionDramaPromptDefinitionV1 {
  version: 1
  stage: MotionDramaPromptStageV1
  label: string
  profession: string
  purpose: string
  instruction: string
}

export interface ResolvedMotionDramaPromptV1 {
  definition: MotionDramaPromptDefinitionV1
  instruction: string
  source: 'built-in' | 'work' | 'episode'
  revision: number
  contentHash: string
}

function buildMotionPromptLibraryV1(locale:LangCode):Readonly<Record<MotionDramaPromptStageV1,MotionDramaPromptDefinitionV1>> {
const COMMON = [
  motionGenerationTextV1(locale, 'msg_8efa277550'),
  motionGenerationTextV1(locale, 'msg_4f5c6c7c3f'),
  motionGenerationTextV1(locale, 'msg_d88fe3f5c6'),
  motionGenerationTextV1(locale, 'msg_c38c05e39b'),
  motionGenerationTextV1(locale, 'msg_f424810c1a'),
  motionGenerationTextV1(locale, 'msg_c6624a0e86'),
].join('\n')

function define(stage: MotionDramaPromptStageV1, label: string, profession: string, purpose: string, instruction: string): MotionDramaPromptDefinitionV1 {
  return Object.freeze({ version: 1, stage, label, profession, purpose, instruction: `${COMMON}\n\n${instruction}` })
}

return Object.freeze({
  'series-bible': define('series-bible', motionMetadataTextV1(locale, 'msg_44f6b9f458'), motionMetadataTextV1(locale, 'msg_6eeeda786f'), motionMetadataTextV1(locale, 'msg_9f6b6df38b'), [
    motionGenerationTextV1(locale, 'msg_534834b989'),
    motionGenerationTextV1(locale, 'msg_841e5f9d80'),
    motionGenerationTextV1(locale, 'msg_f07c3c9fd4'),
    motionGenerationTextV1(locale, 'msg_c1796e9ac3'),
    motionGenerationTextV1(locale, 'msg_e91377f406'),
  ].join('\n')),
  'asset-bible': define('asset-bible', motionMetadataTextV1(locale, 'msg_1aa7889021'), motionMetadataTextV1(locale, 'msg_7d40316df0'), motionMetadataTextV1(locale, 'msg_9c446774b9'), [
    motionGenerationTextV1(locale, 'msg_400cb09186'),
    motionGenerationTextV1(locale, 'msg_b6862e09bb'),
    motionGenerationTextV1(locale, 'msg_db2bde49e7'),
    motionGenerationTextV1(locale, 'msg_e579703448'),
  ].join('\n')),
  'episode-outline': define('episode-outline', motionMetadataTextV1(locale, 'msg_d2d1358a7b'), motionMetadataTextV1(locale, 'msg_a602be1c25'), motionMetadataTextV1(locale, 'msg_0a9e477531'), [
    motionGenerationTextV1(locale, 'msg_59043c1ff0'),
    motionGenerationTextV1(locale, 'msg_83cf248f70'),
    motionGenerationTextV1(locale, 'msg_d00c3b1067'),
  ].join('\n')),
  'episode-script': define('episode-script', motionMetadataTextV1(locale, 'msg_2a6106bdc6'), motionMetadataTextV1(locale, 'msg_9461b07625'), motionMetadataTextV1(locale, 'msg_7e1f962ab5'), [
    motionGenerationTextV1(locale, 'msg_67c53f8f18'),
    motionGenerationTextV1(locale, 'msg_ed82964bcc'),
    motionGenerationTextV1(locale, 'msg_2aa17bbfde'),
    motionGenerationTextV1(locale, 'msg_46ca4da0de'),
  ].join('\n')),
  'shot-design': define('shot-design', motionMetadataTextV1(locale, 'msg_d06e9fa1a4'), motionMetadataTextV1(locale, 'msg_95c261f49b'), motionMetadataTextV1(locale, 'msg_e2063a140e'), [
    motionGenerationTextV1(locale, 'msg_3a475c4fe0'),
    motionGenerationTextV1(locale, 'msg_a0f8326918'),
    motionGenerationTextV1(locale, 'msg_56ae67285c'),
    motionGenerationTextV1(locale, 'msg_1b01591816'),
    motionGenerationTextV1(locale, 'msg_f3575a0619'),
  ].join('\n')),
  'image-prompts': define('image-prompts', motionMetadataTextV1(locale, 'msg_34c0ecc64a'), motionMetadataTextV1(locale, 'msg_2d97240fc2'), motionMetadataTextV1(locale, 'msg_7d470d54ba'), [
    motionGenerationTextV1(locale, 'msg_469d1dad73'),
    motionGenerationTextV1(locale, 'msg_12aa241590'),
    motionGenerationTextV1(locale, 'msg_e8487213e7'),
    motionGenerationTextV1(locale, 'msg_32a9525e14'),
  ].join('\n')),
  'video-prompts': define('video-prompts', motionMetadataTextV1(locale, 'msg_2ddf6e0243'), motionMetadataTextV1(locale, 'msg_85ab7b3ee3'), motionMetadataTextV1(locale, 'msg_c774546c71'), [
    motionGenerationTextV1(locale, 'msg_aa0446ef70'),
    motionGenerationTextV1(locale, 'msg_901bb8c8c9'),
    motionGenerationTextV1(locale, 'msg_9a630c2241'),
    motionGenerationTextV1(locale, 'msg_6147c810fc'),
  ].join('\n')),
  'quality-review': define('quality-review', motionMetadataTextV1(locale, 'msg_109ebb972d'), motionMetadataTextV1(locale, 'msg_4e7de5e24c'), motionMetadataTextV1(locale, 'msg_ea047151c2'), [
    motionGenerationTextV1(locale, 'msg_dd27cdfc32'),
    motionGenerationTextV1(locale, 'msg_65b61c9524'),
  ].join('\n')),
})
}
export const MOTION_DRAMA_PROMPT_LIBRARY_V1=buildMotionPromptLibraryV1('zh-CN')
const libraries=new Map<LangCode,Readonly<Record<MotionDramaPromptStageV1,MotionDramaPromptDefinitionV1>>>([['zh-CN',MOTION_DRAMA_PROMPT_LIBRARY_V1]])


export function getMotionDramaPromptDefinitionV1(stage: MotionDramaPromptStageV1, locale: LangCode = 'zh-CN'): MotionDramaPromptDefinitionV1 {
  let library=libraries.get(locale)
  if(!library){library=buildMotionPromptLibraryV1(locale);libraries.set(locale,library)}
  return library[stage]
}

function promptOverrides(transaction?: Transaction) {
  return transaction?.table<MotionDramaPromptOverrideV1, number>(db.motionDramaPromptOverrides.name) ?? db.motionDramaPromptOverrides
}

export async function listMotionDramaPromptOverridesV1(scopeInput: WorkspaceScope, transaction?: Transaction): Promise<MotionDramaPromptOverrideV1[]> {
  const scope = await resolveScope({ scope: scopeInput }, transaction)
  return promptOverrides(transaction).where('workId').equals(scope.workId).filter(row => row.projectId === scope.projectId).sortBy('updatedAt')
}

export async function resolveMotionDramaPromptV1(scopeInput: WorkspaceScope, stage: MotionDramaPromptStageV1, episodeNumber: number,
  transactionOrLocale?: Transaction | LangCode): Promise<ResolvedMotionDramaPromptV1> {
  const locale = typeof transactionOrLocale === 'string' ? transactionOrLocale : 'zh-CN'
  const transaction = typeof transactionOrLocale === 'string' ? undefined : transactionOrLocale
  const scope = await resolveScope({ scope: scopeInput }, transaction)
  const rows = await promptOverrides(transaction).where('workId').equals(scope.workId).filter(row => row.stage === stage && row.projectId === scope.projectId).toArray()
  const episode = rows.find(row => row.scope === 'episode' && row.episodeNumber === episodeNumber)
  const work = rows.find(row => row.scope === 'work' && row.episodeNumber === null)
  const selected = episode ?? work
  await prepareMotionGenerationLocaleV1(locale)
  const definition = getMotionDramaPromptDefinitionV1(stage,locale)
  const instruction = selected?.instruction.trim() || definition.instruction
  const source = selected?.scope ?? 'built-in'
  const revision = selected?.revision ?? 1
  const payload = { stage, instruction, source, revision }
  return { definition, instruction, source, revision, contentHash: transaction ? hashCanonicalValueInTransactionV1(payload) : await hashCanonicalValue(payload) }
}

interface MotionPromptSlotV1 {
  scope: WorkspaceScope
  stage: MotionDramaPromptStageV1
  overrideScope: 'work' | 'episode'
  episodeNumber: number
  expectedProductionRevision?: number
  commitTables?: Table[]
  assertBeforeChange?: (transaction: Transaction) => Promise<void>
  assertCommitAuthority?: (transaction: Transaction) => Promise<void>
}

export function motionDramaPromptTransactionTablesV1(trackHistory = false) {
  return scopeTransactionTables(db.motionDramaPromptOverrides, db.motionDramaPromptPacks, db.motionDramaProductions,
    ...(trackHistory ? [db.agentConversations, db.agentEvents] : []))
}

async function editMotionDramaPromptV1(input: MotionPromptSlotV1, instruction: string | null, trackHistory = false) {
  const scope = await resolveScope({ scope: input.scope })
  const episodeNumber = input.overrideScope === 'episode' ? input.episodeNumber : null
  if (episodeNumber != null && (!Number.isInteger(episodeNumber) || episodeNumber < 1 || episodeNumber > 200)) throw new MotionMessageErrorV1('msg_741e67f6ad')
  return db.transaction('rw', scopeTransactionTables(...motionDramaPromptTransactionTablesV1(trackHistory), ...input.commitTables ?? []), async transaction => {
    const overrides = promptOverrides(transaction)
    const productions = transaction.table<MotionDramaProductionV1, number>(db.motionDramaProductions.name)
    const [existing, production] = await Promise.all([
      overrides.where('workId').equals(scope.workId).filter(row => row.stage === input.stage && row.scope === input.overrideScope
        && row.episodeNumber === episodeNumber && row.projectId === scope.projectId).first(),
      productions.where('workId').equals(scope.workId).first(),
    ])
    if (instruction === null && !existing?.id) return null
    if (!production?.id || production.projectId !== scope.projectId || production.worldId !== scope.worldId) throw new MotionMessageErrorV1('msg_3f35e32d49')
    if (input.expectedProductionRevision != null && production.revision !== input.expectedProductionRevision) throw new SfProjectCopyError('/source_a1ebc7734cf98fba56f567c2', '[motion-drama-prompt] 漫剧生产内容已经变化')
    await input.assertBeforeChange?.(transaction)
    const now = Date.now()
    let saved: MotionDramaPromptOverrideV1 | null = null
    if (instruction === null) await overrides.delete(existing!.id!)
    else {
      if (trackHistory) {
        await Dexie.waitFor((async () => {
          const key = motionPromptHistoryKeyV1(input.stage, input.overrideScope, input.episodeNumber)
          const history = await readMotionPromptHistoryV1(scope, key, transaction)
          const resolved = await resolveMotionDramaPromptV1(scope, input.stage, input.episodeNumber, transaction)
          await writeMotionAuthorDraftV1(scope, key, JSON.stringify([...history, { key: String(now), text: resolved.instruction }]), transaction)
        })())
      }
      const row: MotionDramaPromptOverrideV1 = stampNewRecord(scope, 'motionDramaPromptOverrides', {
        ...(existing?.id ? { id: existing.id } : {}), projectId: scope.projectId, workId: scope.workId, stage: input.stage,
        scope: input.overrideScope, episodeNumber, instruction, revision: (existing?.revision ?? 0) + 1,
        createdAt: existing?.createdAt ?? now, updatedAt: now,
      }, { owner: 'work' })
      saved = { ...row, id: await overrides.put(row) as number }
    }
    await transaction.table<MotionDramaPromptPackV1, number>(db.motionDramaPromptPacks.name).where('workId').equals(scope.workId)
      .filter(pack => episodeNumber == null || pack.episodeNumber === episodeNumber).delete()
    await productions.update(production.id, { revision: production.revision + 1, updatedAt: now })
    await input.assertCommitAuthority?.(transaction)
    return saved
  })
}

export async function saveMotionDramaPromptOverrideV1(input: MotionPromptSlotV1 & { instruction: string; trackHistory?: boolean }): Promise<MotionDramaPromptOverrideV1> {
  const instruction = input.instruction.trim()
  if (!instruction) throw new SfProjectCopyError("/source_86d6a7fa19311d93488dad09", '[motion-drama-prompt] 覆盖提示词不能为空')
  return (await editMotionDramaPromptV1(input, instruction, input.trackHistory))!
}

export async function deleteMotionDramaPromptOverrideV1(input: MotionPromptSlotV1): Promise<void> {
  await editMotionDramaPromptV1(input, null)
}
