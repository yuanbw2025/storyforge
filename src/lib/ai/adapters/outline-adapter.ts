import { getLang } from '../../../i18n'
import type { ChatMessage } from '../../types'
import type { OutlineRequestInstructionsV1, OutlineRequestModuleV1 } from '../../outline/prompt-instructions'
import { outlineRequestTranslatorV1, OutlineRequestChangedErrorV1 } from '../../../i18n/outline-request-source'
import { promptParameterValue } from '../prompt-parameter-labels'
import { usePromptStore } from '../../../stores/prompt'
import { renderPrompt } from '../prompt-engine'
import {
  SIMPLIFIED_CHINESE_OUTPUT_CONSTRAINT,
  appendLanguageOutputConstraint,
  appendUserConstraint,
} from './prompt-guards'

export interface RunOptions {
  instructions?: OutlineRequestInstructionsV1
  /** Set from the registered assembly; never inferred from an author title. */
  hasWrittenProgress?: boolean
  parameterValues?: Record<string, unknown>
  overrides?: { systemPrompt?: string; userPromptTemplate?: string }
}

function requestParts(moduleKey: OutlineRequestModuleV1, options?: RunOptions) {
  const instructions = options?.instructions
  const locale = instructions?.locale ?? getLang()
  if (instructions && (instructions.template.moduleKey !== moduleKey || instructions.binding.moduleKey !== moduleKey)) throw new OutlineRequestChangedErrorV1()
  return {
    locale,
    template: instructions?.template ?? usePromptStore.getState().getActive(moduleKey, locale),
    t: outlineRequestTranslatorV1(locale, instructions?.messages),
  }
}
function appendOutputConstraint(messages: ChatMessage[], options?: RunOptions): ChatMessage[] {
  if (options?.instructions) return appendUserConstraint(messages, options.instructions.languageConstraint)
  const locale = getLang()
  // Runs created before instruction language was recorded keep their original request bytes.
  return locale === 'zh-CN' ? appendUserConstraint(messages, SIMPLIFIED_CHINESE_OUTPUT_CONSTRAINT)
    : appendLanguageOutputConstraint(messages, locale)
}
function hasWrittenProgress(worldContext: string, options?: RunOptions): boolean {
  return options?.hasWrittenProgress === true || worldContext.includes('【本卷已写正文进度')
    || Boolean(options?.instructions && worldContext.includes(options.instructions.writtenProgressPrefix))
}

export interface VolumeOutlineRequest {
  existingVolumesContext?: string
  existingVolumeCount?: number
  targetVolumeTitle?: string
}

/** 生成卷级大纲 */
export function buildVolumeOutlinePrompt(
  projectName: string,
  genre: string,
  worldContext: string,
  storyCoreContext: string,
  targetWordCount: number,
  userHint?: string,
  options?: RunOptions,
  characterContext?: string,
  /** 世界规则清单。 */
  worldRulesContext?: string,
  request?: VolumeOutlineRequest,
): ChatMessage[] {
  const rawVolumeCount = options?.parameterValues?.volumeCount
  const explicitVolumeCount = Number(rawVolumeCount)
  const hasExplicitVolumeCount =
    !request?.targetVolumeTitle &&
    rawVolumeCount !== '' && rawVolumeCount != null &&
    Number.isFinite(explicitVolumeCount) && explicitVolumeCount > 0
  const existingVolumeCount = request?.existingVolumeCount ?? 0
  const normalizedOptions: RunOptions = {
    ...options,
    parameterValues: {
      ...(options?.parameterValues ?? {}),
      volumeCount: hasExplicitVolumeCount ? Math.floor(explicitVolumeCount) : '',
    },
  }
  const { template: tpl, t, locale } = requestParts('outline.volume', options)
  const { messages } = renderPrompt(tpl, {
    projectName,
    genres: genre,
    targetWordCount,
    estimatedVolumes: hasExplicitVolumeCount ? Math.floor(explicitVolumeCount) : t('automaticVolumes'),
    worldContext: worldContext || t('free'),
    storyCore: storyCoreContext || t('free'),
    characterContext: characterContext || '',
    worldRulesContext: worldRulesContext || '',
    existingVolumesContext: request?.existingVolumesContext || '',
    existingVolumeCount,
    userHint,
  }, { ...normalizedOptions, locale })

  const constraints: string[] = [t('volumeHeader'), t('skeleton')]
  // CF-3：故事主线/核心非空时，强制以主线为骨架，避免自动卷纲偏离用户已填主线。
  if (storyCoreContext.trim()) {
    constraints.push(t('mainline'))
  }
  if (request?.existingVolumesContext) {
    constraints.push(request.existingVolumesContext)
    constraints.push(request.targetVolumeTitle ? t('keepOtherVolumes', { title: request.targetVolumeTitle }) : t('appendVolumes'))
  }
  if (hasWrittenProgress(worldContext, options)) {
    constraints.push(t('writtenVolume'))
  }
  if (request?.targetVolumeTitle) {
    constraints.push(t('targetVolume', { title: request.targetVolumeTitle }))
    constraints.push(t('oneVolume', { title: request.targetVolumeTitle }))
  } else if (hasExplicitVolumeCount) {
    const remaining = Math.max(0, Math.floor(explicitVolumeCount) - existingVolumeCount)
    constraints.push(t('totalVolumes', { total: Math.floor(explicitVolumeCount) }))
    constraints.push(t('remainingVolumes', { existing: existingVolumeCount, remaining, total: Math.floor(explicitVolumeCount) }))
  } else {
    constraints.push(t('autoVolumes'))
  }
  const pace = options?.parameterValues?.pace
  if (typeof pace === 'string' && pace.trim()) {
    const parameter = (options?.instructions || locale !== 'zh-CN') && tpl.parameters?.find(item => item.key === 'pace')
    const label = parameter ? promptParameterValue(parameter, pace.trim(), locale) : pace.trim()
    constraints.push(t('pace', { pace: String(label) }))
  }
  return appendOutputConstraint(
    appendUserConstraint(messages, constraints.join('\n')), options,
  )
}

/** 将卷展开为章节大纲 */
export function buildChapterOutlinePrompt(
  volumeTitle: string,
  volumeSummary: string,
  worldContext: string,
  prevVolumeSummary: string,
  userHint?: string,
  options?: RunOptions,
  characterContext?: string,
  /** Phase 32: 世界规则清单 */
  worldRulesContext?: string,
): ChatMessage[] {
  const { template: tpl, t, locale } = requestParts('outline.chapter', options)
  const { messages } = renderPrompt(tpl, {
    volumeTitle,
    volumeSummary,
    worldContext: worldContext || t('empty'),
    prevVolumeSummary: prevVolumeSummary || t('firstVolume'),
    characterContext: characterContext || '',
    worldRulesContext: worldRulesContext || '',
    userHint,
  }, { ...options, locale })
  // CF-3：章纲必须服从本卷 summary 所承载的主线方向，不得另起支线压过主线。
  const constraints = [t('chapterMainline')]
  if (hasWrittenProgress(worldContext, options)) {
    constraints.push(t('writtenChapter'))
  }
  return appendOutputConstraint(
    appendUserConstraint(
      messages,
      constraints.join('\n'),
    ), options,
  )
}

/** 补全一个已存在的空章节章纲，不重建整卷。 */
export function buildSingleChapterOutlinePrompt(
  volumeTitle: string,
  volumeSummary: string,
  chapterTitle: string,
  siblingChaptersContext: string,
  worldContext: string,
  prevVolumeSummary: string,
  userHint?: string,
  options?: RunOptions,
  characterContext?: string,
  worldRulesContext?: string,
): ChatMessage[] {
  const messages = buildChapterOutlinePrompt(
    volumeTitle,
    volumeSummary,
    worldContext,
    prevVolumeSummary,
    userHint,
    {
      ...options,
      parameterValues: {
        ...(options?.parameterValues ?? {}),
        chaptersPerVolume: 1,
      },
    },
    characterContext,
    worldRulesContext,
  )
  const t = outlineRequestTranslatorV1(options?.instructions?.locale ?? getLang(), options?.instructions?.messages)
  return appendOutputConstraint(appendUserConstraint(messages, t('singleChapter', {
    title: chapterTitle, siblings: siblingChaptersContext || t('noSiblings'),
  })), options)
}
