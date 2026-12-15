import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { shortNovelTranslatorV1 } from '../../i18n/short-novel'
import type { LangCode } from '../../i18n/catalog'
/** Internal root allocation; authoring and verified installation are its only callers. */
import { writeOriginalNovelChaptersV1 } from '../../stores/original-novel-import'
import { db } from '../db/schema'
import { generateWorkspaceUid } from '../memory/identity'
import { generateWorkspaceScopeCode, generateWorldCode } from './identity'
import type { Chapter, CreateWorkspaceInput, OutlineNode, Project, WorkspaceScope, World } from '../types'
import type { CreateWorkspaceOptions, CreatedWorkspace } from './create-workspace'
import { scopeTransactionTables, stampNewRecord } from './scope'
import { buildWorkRecord } from './works'
import { deriveShortNovelStructure } from './work-kind'
import { buildShortNovelProductionRecordV1 } from '../short-novel/service'
import { countWords, plainTextToHtml } from '../utils/html'


function projectRoot(input: CreateWorkspaceInput, options: CreateWorkspaceOptions, now: number): Project {
  const allowedInputKeys = new Set([
    'workspaceUid', 'workspacePurpose', 'name', 'genres', 'customGenre', 'status',
    'description', 'targetWordCount', 'coverImage', 'writingStyleId', 'methodologyId',
    'enableMultiWorld', 'includeCultivationProgressInAI', 'activeCharacterDrivenPlanId',
    'productPlatformOptIns',
  ])
  const unknownKeys = Object.keys(input).filter(key => !allowedInputKeys.has(key))
  if (unknownKeys.length) {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_659c5297eb68f456b7c716de", `创建工作区包含非当前字段：${sfErrorP0}`, {p0: sfErrorP0}))(`${(unknownKeys.join('、'))}`)
  }
  if (!Array.isArray(input.genres) || input.genres.some(genre => typeof genre !== 'string')) {
    throw new SfProjectCopyError("/source_4cdc5972ebbf20bb66cbff83", '创建工作区 genres 必须是字符串数组')
  }
  const purpose = options.purpose ?? input.workspacePurpose ?? 'independent-work'
  return {
    workspaceUid: input.workspaceUid ?? generateWorkspaceUid(),
    workspacePurpose: purpose,
    name: input.name,
    enableMultiWorld: input.enableMultiWorld,
    activeWorldId: null,
    activeWorkId: null,
    productPlatformOptIns: input.productPlatformOptIns,
    createdAt: now,
    updatedAt: now,
  }
}

async function createShortNovelSkeleton(
  scope: WorkspaceScope,
  targetWordCount: number,
  preferredChapterCount: number | undefined,
  initialChapterSummary: string | undefined,
  initialChapterContent: string | undefined,
  now: number,
  locale: LangCode,
): Promise<void> {
  const structure = deriveShortNovelStructure(targetWordCount, preferredChapterCount)
  const volume: OutlineNode = stampNewRecord(scope, 'outlineNodes', {
    projectId: scope.projectId,
    parentId: null,
    type: 'volume',
    title: shortNovelTranslatorV1(locale)('service_createSkeletonIfMissing_06fb8a'),
    summary: '',
    order: 0,
    createdAt: now,
    updatedAt: now,
  }, { owner: 'work' })
  const volumeId = await db.outlineNodes.add(volume) as number

  for (let index = 0; index < structure.chapterCount; index += 1) {
    const title = shortNovelTranslatorV1(locale)('service_createSkeletonIfMissing_54de93', { p0: index + 1 })
    const outline: OutlineNode = stampNewRecord(scope, 'outlineNodes', {
      projectId: scope.projectId,
      parentId: volumeId,
      type: 'chapter',
      title,
      summary: index === 0 ? initialChapterSummary?.trim() ?? '' : '',
      order: index,
      createdAt: now,
      updatedAt: now,
    }, { owner: 'work' })
    const outlineNodeId = await db.outlineNodes.add(outline) as number
    const chapter: Chapter = stampNewRecord(scope, 'chapters', {
      projectId: scope.projectId,
      outlineNodeId,
      title,
      content: index === 0 && initialChapterContent ? plainTextToHtml(initialChapterContent) : '',
      wordCount: index === 0 && initialChapterContent ? countWords(initialChapterContent) : 0,
      status: index === 0 && initialChapterContent ? 'draft' : 'outline',
      order: index,
      notes: '',
      createdAt: now,
      updatedAt: now,
    }, { owner: 'work' })
    await db.chapters.add(chapter)
  }
}

export function workspaceCreationTransactionTablesV1() {
  return scopeTransactionTables(db.outlineNodes, db.chapters, db.shortNovelProductions)
}

/** One allocator for authoring and verified installation; registry lifecycle is shared. */
export async function allocateWorkspace(
  input: CreateWorkspaceInput,
  options: CreateWorkspaceOptions,
  assertCommitAuthority?: () => void | Promise<void>,
): Promise<CreatedWorkspace> {
  const initialChapterSummary = options.initialChapterSummary?.trim()
  const initialChapterContent = options.initialChapterContent?.trim()
  if ((initialChapterSummary || initialChapterContent) && (options.kind !== 'novel' || options.novelProfile !== 'short')) throw new SfProjectCopyError("/source_7ec9796ace7f3c03b149e8f7", '首章创意种子或导入正文只适用于短篇小说工作区')


  const importedNovelText = options.importedNovelText
  if (importedNovelText != null && (options.kind !== 'novel' || options.novelProfile !== 'long' || !importedNovelText.trim())) throw new SfProjectCopyError("/source_c53538147c5f3e1f99856638", '导入原作需为非空长篇文本')
  if (options.importedNovelFilename != null && (!importedNovelText || !options.importedNovelFilename.trim()
    || options.importedNovelFilename.length > 512)) throw new SfProjectCopyError("/source_f6a20998b7034c8b659486a6", '原作来源文件名无效')
  const now = Date.now()
  const preparedProject = projectRoot(input, options, now)
  const genres = input.genres.length ? [...input.genres] : ['other']
  return db.transaction('rw', workspaceCreationTransactionTablesV1(), async () => {
    const projectId = await db.projects.add(preparedProject) as number
    const world: World = {
      projectId,
      identityKind: preparedProject.workspacePurpose === 'world-engine' ? 'world-draft' : 'workspace-scope',
      code: preparedProject.workspacePurpose === 'world-engine'
        ? options.world?.code ?? generateWorldCode()
        : generateWorkspaceScopeCode(now),
      name: preparedProject.name,
      description: input.description,
      currentVersion: preparedProject.workspacePurpose === 'world-engine'
        ? options.world?.currentVersion ?? 0
        : 0,
      communityOrigin: preparedProject.workspacePurpose === 'world-engine'
        ? options.world?.communityOrigin
        : undefined,
      createdAt: now,
      updatedAt: now,
    }
    const worldId = await db.worlds.add(world) as number
    const work = buildWorkRecord({
      projectId,
      worldId,
      fallback: {
        genres,
        targetWordCount: input.targetWordCount,
        writingStyleId: input.writingStyleId,
        methodologyId: input.methodologyId,
        includeCultivationProgressInAI: input.includeCultivationProgressInAI ?? false,
      },
      create: {
        title: preparedProject.name,
        description: input.description,
        genres,
        customGenre: input.customGenre,
        status: input.status,
        targetWordCount: input.targetWordCount,
        coverImage: input.coverImage,
        activeCharacterDrivenPlanId: input.activeCharacterDrivenPlanId,
        kind: options.kind,
        novelProfile: options.novelProfile,
      },
      now,
    })
    const workId = await db.works.add(work) as number
    const scope = { projectId, worldId, workId }
    if (work.kind === 'novel' && work.novelProfile === 'short') {
      await createShortNovelSkeleton(scope, work.targetWordCount, options.preferredChapterCount, initialChapterSummary, initialChapterContent, now, options.locale ?? 'zh-CN')
      await db.shortNovelProductions.add(buildShortNovelProductionRecordV1(scope, now))
    }
    if (importedNovelText) {
      await writeOriginalNovelChaptersV1({ scope, text: importedNovelText, filename: options.importedNovelFilename, now, locale:options.locale })
    }
    const createdWorld = { ...world, id: worldId }
    const createdWork = { ...work, id: workId }
    const projectPatch = { activeWorldId: worldId, activeWorkId: workId }
    await db.projects.update(projectId, { ...projectPatch, updatedAt: now })
    if (assertCommitAuthority) await assertCommitAuthority()
    return {
      project: { ...preparedProject, ...projectPatch, id: projectId, updatedAt: now },
      world: createdWorld,
      work: createdWork,
      scope,
    }
  })
}
