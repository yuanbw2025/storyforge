import { getLang, type LangCode } from '../../i18n'
import { prepareOutlineRequestLocaleV1 } from '../../i18n/outline-request'
import { formatProjectCopyText, ProjectCopyError as SfProjectCopyError } from '../../i18n/project-copy-value'
import { useAIConfigStore } from '../../stores/ai-config'
import { assertWorkspaceContentRevisionFreshV1 } from '../authoring/content-revision'
import { runChunkedOutlineGeneration, type ChunkedGenerationOptions } from './chunked-generator'
import { runChunkedChapterModel, saveChunkedOutlineSession, type ChunkedOutlineSession, type ChunkedOutlineWriteOptions } from './chunked-session'
import { prepareOutlineGatewayAssemblyV1 } from './gateway-context'

type Driver = Pick<ChunkedGenerationOptions, 'onChoiceNeeded' | 'onProgress' | 'stopAfterBlock' | 'model'> & ChunkedOutlineWriteOptions & {
  signal: AbortSignal
  locale?: LangCode
  onSaved?: (session: ChunkedOutlineSession) => void
  beforeDispatch?: () => Promise<void>
  reachedBoundary?: (session: ChunkedOutlineSession) => boolean
}

/** The editor and external clients advance the same native session. */
export async function executeChunkedOutlineSession(session: ChunkedOutlineSession, driver: Driver) {
  const locale = driver.locale ?? getLang()
  await prepareOutlineRequestLocaleV1(locale)
  const { scope, worldGroupId, volumeId, revision, config, totalChapters } = session
  const { signal, beforeDispatch, onChoiceNeeded, onProgress, stopAfterBlock, model } = driver
  if (session.awaitingChapterResponse || session.awaitingDirectionResponse && !session.choices.length) {
    throw new SfProjectCopyError('/source_b3c66868d61a44993e0465b0', '上次模型请求的结果未知，无法重发。请先检查已保存的进度。')
  }
  const assertFresh = () => assertWorkspaceContentRevisionFreshV1(revision, { scope, worldGroupId })
  await assertFresh()
  await beforeDispatch?.()
  const assembled = await prepareOutlineGatewayAssemblyV1({ projectId: scope.projectId, scope, worldGroupId,
    request: { kind: 'chapters', volumeId }, locale, authorRequest: formatProjectCopyText(locale === 'zh-CN' ? undefined : locale, '/source_25fa69b0a1de6a38f324d053', '按分块规划章纲剧情走向'), config: model?.config ?? useAIConfigStore.getState().config, signal })
  const save = async () => {
    const operation = driver.operation
    await saveChunkedOutlineSession(session, operation && driver.reachedBoundary?.(session)
      ? { authority: driver.authority, operation: { ...operation, outcome: 'saved' } } : driver)
    driver.onSaved?.(session)
  }
  const result = await runChunkedOutlineGeneration({
    instructionLocale: locale,
    projectId: scope.projectId, volumeId, volumeTitle: session.volumeTitle, volumeSummary: session.volumeSummary, userHint: session.authorHint,
    worldContext: assembled.text, worldRulesContext: '', characterContext: '', storyArcContext: assembled.segments[assembled.included.indexOf('storyArcs')]?.content,
    config, totalChapters, signal, onProgress, onChoiceNeeded, stopAfterBlock, model,
    resume: { blocks: session.blocks, choices: session.choices, selectedChoiceId: session.selectedChoiceId },
    onCheckpoint: async checkpoint => {
      if (checkpoint.phase === 'direction') await assertFresh()
      if (checkpoint.choices[0]?.id !== session.choices[0]?.id || checkpoint.phase === 'chapters') session.awaitingDirectionResponse = false
      // A missing selection in a checkpoint is meaningful after completing a block.
      Object.assign(session, checkpoint, { error: undefined, selectedChoiceId: checkpoint.selectedChoiceId })
      if (checkpoint.phase === 'ready') {
        session.favoriteIds = []
        session.inFlightRunId = undefined
        session.awaitingChapterResponse = false
        if (checkpoint.blocks.reduce((sum, block) => sum + block.chapters.length, 0) === totalChapters) session.phase = 'completed'
      }
      await save()
    },
    beforeDirectionDispatch: beforeDispatch && (async () => {
      await assertFresh()
      await beforeDispatch()
      session.awaitingDirectionResponse = true
      await save()
    }),
    runChapterModel: (messages, blockIndex) => runChunkedChapterModel(session, messages, blockIndex, signal,
      beforeDispatch && { authority: driver.authority, operation: driver.operation, beforeDispatch, model }, locale),
  })
  // A recovered final block can already have marked the session completed.
  if (!result.cancelled && session.phase !== 'completed') {
    session.phase = 'completed'
    session.inFlightRunId = undefined
    await save()
  }
  return result
}
