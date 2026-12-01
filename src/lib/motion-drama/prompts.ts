import { MotionMessageErrorV1 } from '../../i18n/motion-diagnostics'
import type { LangCode } from '../../i18n/catalog'
import { motionMetadataTextV1 } from '../../i18n/motion-metadata'
import { prepareMotionGenerationLocaleV1, motionGenerationTextV1 } from '../../i18n/motion-generation'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import type { MotionDramaPromptOverrideV1, MotionDramaPromptStageV1, WorkspaceScope } from '../types'
import { resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'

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

export async function listMotionDramaPromptOverridesV1(scopeInput: WorkspaceScope): Promise<MotionDramaPromptOverrideV1[]> {
  const scope = await resolveScope({ scope: scopeInput })
  return db.motionDramaPromptOverrides.where('workId').equals(scope.workId).sortBy('updatedAt')
}

export async function resolveMotionDramaPromptV1(scopeInput: WorkspaceScope, stage: MotionDramaPromptStageV1, episodeNumber: number, locale: LangCode = 'zh-CN'): Promise<ResolvedMotionDramaPromptV1> {
  const scope = await resolveScope({ scope: scopeInput })
  const rows = await db.motionDramaPromptOverrides.where('workId').equals(scope.workId).filter(row => row.stage === stage).toArray()
  const episode = rows.find(row => row.scope === 'episode' && row.episodeNumber === episodeNumber)
  const work = rows.find(row => row.scope === 'work' && row.episodeNumber === null)
  const selected = episode ?? work
  await prepareMotionGenerationLocaleV1(locale)
  const definition = getMotionDramaPromptDefinitionV1(stage,locale)
  const instruction = selected?.instruction.trim() || definition.instruction
  return { definition, instruction, source: selected?.scope ?? 'built-in', revision: selected?.revision ?? 1, contentHash: await hashCanonicalValue({ stage, instruction, source: selected?.scope ?? 'built-in', revision: selected?.revision ?? 1 }) }
}

export async function saveMotionDramaPromptOverrideV1(input: { scope: WorkspaceScope; stage: MotionDramaPromptStageV1; overrideScope: 'work' | 'episode'; episodeNumber: number; instruction: string }): Promise<MotionDramaPromptOverrideV1> {
  const scope = await resolveScope({ scope: input.scope })
  const instruction = input.instruction.trim()
  if (!instruction || instruction.length > 40_000) throw new MotionMessageErrorV1('msg_27f48783ce')
  const episodeNumber = input.overrideScope === 'episode' ? input.episodeNumber : null
  if (episodeNumber != null && (!Number.isInteger(episodeNumber) || episodeNumber < 1 || episodeNumber > 200)) throw new MotionMessageErrorV1('msg_741e67f6ad')
  return db.transaction('rw', scopeTransactionTables(db.motionDramaPromptOverrides, db.motionDramaPromptPacks, db.motionDramaProductions), async () => {
    const [existing, production] = await Promise.all([
      db.motionDramaPromptOverrides.where('workId').equals(scope.workId).filter(row => row.stage === input.stage && row.scope === input.overrideScope && row.episodeNumber === episodeNumber).first(),
      db.motionDramaProductions.where('workId').equals(scope.workId).first(),
    ])
    if (!production?.id) throw new MotionMessageErrorV1('msg_3f35e32d49')
    const now = Date.now()
    const row: MotionDramaPromptOverrideV1 = stampNewRecord(scope, 'motionDramaPromptOverrides', {
      ...(existing?.id ? { id: existing.id } : {}), projectId: scope.projectId, workId: scope.workId, stage: input.stage,
      scope: input.overrideScope, episodeNumber, instruction, revision: (existing?.revision ?? 0) + 1,
      createdAt: existing?.createdAt ?? now, updatedAt: now,
    }, { owner: 'work' })
    const id = await db.motionDramaPromptOverrides.put(row) as number
    const packs = await db.motionDramaPromptPacks.where('workId').equals(scope.workId).filter(pack => episodeNumber == null || pack.episodeNumber === episodeNumber).toArray()
    await db.motionDramaPromptPacks.bulkDelete(packs.flatMap(pack => pack.id == null ? [] : [pack.id]))
    await db.motionDramaProductions.update(production.id, { revision: production.revision + 1, updatedAt: now })
    return { ...row, id }
  })
}

export async function deleteMotionDramaPromptOverrideV1(input: { scope: WorkspaceScope; stage: MotionDramaPromptStageV1; overrideScope: 'work' | 'episode'; episodeNumber: number }): Promise<void> {
  const scope = await resolveScope({ scope: input.scope })
  const episodeNumber = input.overrideScope === 'episode' ? input.episodeNumber : null
  await db.transaction('rw', scopeTransactionTables(db.motionDramaPromptOverrides, db.motionDramaPromptPacks, db.motionDramaProductions), async () => {
    const [row, production] = await Promise.all([
      db.motionDramaPromptOverrides.where('workId').equals(scope.workId).filter(item => item.stage === input.stage && item.scope === input.overrideScope && item.episodeNumber === episodeNumber).first(),
      db.motionDramaProductions.where('workId').equals(scope.workId).first(),
    ])
    if (!row?.id) return
    if (!production?.id) throw new MotionMessageErrorV1('msg_3f35e32d49')
    await db.motionDramaPromptOverrides.delete(row.id)
    const packs = await db.motionDramaPromptPacks.where('workId').equals(scope.workId).filter(pack => episodeNumber == null || pack.episodeNumber === episodeNumber).toArray()
    await db.motionDramaPromptPacks.bulkDelete(packs.flatMap(pack => pack.id == null ? [] : [pack.id]))
    await db.motionDramaProductions.update(production.id, { revision: production.revision + 1, updatedAt: Date.now() })
  })
}
