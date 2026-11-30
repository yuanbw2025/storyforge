import type { ChatMessage, OutlineNode, Work } from '../types'
import { outlineRequestTranslatorV1 } from '../../i18n/outline-request-source'
import { formatWorkIntentGenres } from '../../i18n/work-intent'
import type { OutlineRequestInstructionsV1 } from './prompt-instructions'
import {
  buildChapterOutlinePrompt,
  buildSingleChapterOutlinePrompt,
  buildVolumeOutlinePrompt,
  type RunOptions,
} from '../ai/adapters/outline-adapter'
import type { AssembleContextResult } from '../registry/types'
import type { OutlineGenerationRequest } from './generation-request'

export type OutlineGenerationPlan = {
  status: 'ready'
  category: 'outline.volume' | 'outline.chapter'
  messages: ChatMessage[]
} | {
  status: 'skip'
  reasonCode?: 'volume-count-satisfied'
  reason: string
}

function contextPart(assembled: AssembleContextResult, key: string): string {
  const index = assembled.included.indexOf(key)
  return index >= 0 ? assembled.segments[index]?.content ?? '' : ''
}

export function findVolumeForOutlineChapter(nodes: OutlineNode[], chapterId: number): OutlineNode | null {
  const chapter = nodes.find(node => node.id === chapterId && node.type === 'chapter')
  if (!chapter) return null
  const parent = nodes.find(node => node.id === chapter.parentId)
  if (parent?.type === 'volume') return parent
  if (parent?.type === 'storyBlock') {
    return nodes.find(node => node.id === parent.parentId && node.type === 'volume') ?? null
  }
  return null
}

export function findGenerationTargetVolume(
  request: OutlineGenerationRequest,
  nodes: OutlineNode[],
  volumes: OutlineNode[],
): OutlineNode | null {
  if (request.kind === 'single-volume' || request.kind === 'chapters') {
    return volumes.find(volume => volume.id === request.volumeId) ?? null
  }
  if (request.kind === 'single-chapter') return findVolumeForOutlineChapter(nodes, request.chapterId)
  return null
}

export function outlineGenerationTargetError(
  request: OutlineGenerationRequest,
  nodes: OutlineNode[],
  volumes: OutlineNode[],
  instructions?: Pick<OutlineRequestInstructionsV1, 'locale' | 'messages'>,
): string | null {
  if (request.kind === 'volumes') return null
  if (findGenerationTargetVolume(request, nodes, volumes)) return null
  const t = outlineRequestTranslatorV1(instructions?.locale ?? 'zh-CN', instructions?.messages)
  return t(request.kind === 'single-volume' ? 'missingVolume' : 'missingChapterVolume')
}

export function buildOutlineGenerationPlan(input: {
  request: OutlineGenerationRequest
  work: Work
  nodes: OutlineNode[]
  volumes: OutlineNode[]
  assembled: AssembleContextResult
  hint: string
  options: RunOptions
}): OutlineGenerationPlan {
  const { request, work, nodes, volumes, assembled, hint } = input
  const options = input.options.instructions ? { ...input.options, hasWrittenProgress: input.options.hasWrittenProgress || input.assembled.included.includes('writtenChapterProgress') } : input.options
  const t = outlineRequestTranslatorV1(options.instructions?.locale ?? 'zh-CN', options.instructions?.messages)
  const targetError = outlineGenerationTargetError(request, nodes, volumes, options.instructions)
  if (targetError) return { status: 'skip', reason: targetError }

  if (request.kind === 'volumes' || request.kind === 'single-volume') {
    const explicitCount = Number(options.parameterValues?.volumeCount)
    if (
      request.kind === 'volumes'
      && options.parameterValues?.volumeCount !== ''
      && options.parameterValues?.volumeCount != null
      && Number.isFinite(explicitCount)
      && explicitCount > 0
      && explicitCount <= volumes.length
    ) {
      return {
        status: 'skip',
        ...(options.instructions ? { reasonCode: 'volume-count-satisfied' as const } : {}),
        reason: t('countSatisfied', { existing: volumes.length, total: Math.floor(explicitCount) }),
      }
    }
    const targetVolume = request.kind === 'single-volume'
      ? volumes.find(volume => volume.id === request.volumeId) ?? null
      : null
    const hasAnyContent = volumes.some(v => v.summary && v.summary.trim().length > 0)
    const existingVolumesContext = hasAnyContent
      ? contextPart(assembled, 'existingVolumeOutlines')
      : ''
    const effectiveExistingCount = hasAnyContent ? volumes.length : 0
    return {
      status: 'ready',
      category: 'outline.volume',
      messages: buildVolumeOutlinePrompt(
        work.title,
        options.instructions ? formatWorkIntentGenres(work.genres, options.instructions.locale, options.instructions.genrePresentation) : work.genres.join(t('genreSeparator')),
        assembled.text,
        contextPart(assembled, 'storyCore'),
        work.targetWordCount,
        hint,
        options,
        contextPart(assembled, 'characters'),
        contextPart(assembled, 'worldRules'),
        {
          existingVolumesContext,
          existingVolumeCount: effectiveExistingCount,
          targetVolumeTitle: targetVolume?.title,
        },
      ),
    }
  }

  const volume = request.kind === 'chapters'
    ? volumes.find(item => item.id === request.volumeId) ?? null
    : findVolumeForOutlineChapter(nodes, request.chapterId)
  if (!volume) return { status: 'skip', reason: t('missingChapterVolume') }

  const volumeIndex = volumes.findIndex(item => item.id === volume.id)
  const previousSummary = volumeIndex > 0 ? volumes[volumeIndex - 1].summary : ''
  const characterContext = contextPart(assembled, 'characters')
  const worldRulesContext = contextPart(assembled, 'worldRules')
  if (request.kind === 'single-chapter') {
    const chapter = nodes.find(node => node.id === request.chapterId && node.type === 'chapter')
    if (!chapter) return { status: 'skip', reason: t('missingChapter') }
    const siblings = nodes
      .filter(node => node.type === 'chapter' && node.parentId === chapter.parentId && node.id !== chapter.id)
      .sort((a, b) => a.order - b.order)
    const siblingContext = siblings.length
      ? `${t('siblingsHeader')}${siblings.map(item => `- ${item.title}${item.summary ? t('siblingSummary') + item.summary : ''}`).join('\n')}`
      : ''
    return {
      status: 'ready',
      category: 'outline.chapter',
      messages: buildSingleChapterOutlinePrompt(
        volume.title,
        volume.summary,
        chapter.title,
        siblingContext,
        assembled.text,
        previousSummary,
        hint,
        options,
        characterContext,
        worldRulesContext,
      ),
    }
  }

  return {
    status: 'ready',
    category: 'outline.chapter',
    messages: buildChapterOutlinePrompt(
      volume.title,
      volume.summary,
      assembled.text,
      previousSummary,
      hint,
      options,
      characterContext,
      worldRulesContext,
    ),
  }
}
