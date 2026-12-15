import { withModelDispatchCheckV1 } from '../ai/model-dispatch-check'
import type { LangCode } from '../../i18n/catalog'
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import { outlineRequestTranslatorV1 } from '../../i18n/outline-request-source'
import { assertOutlineRequestInstructionsCurrentV1 } from './prompt-instructions'
import type { UseAIStreamReturn } from '../../hooks/useAIStream'
import { executeRegisteredAIEntryV1 } from '../agent/formal-ai-entry'
import type { AIRequestConfigResolution, ChatResult } from '../ai/client'
import type { GenerationNode } from '../generation/generation-node'
import type { AssembleContextResult } from '../registry/types'
import type { AIConfig, ChatMessage, OutlineNode, Project, Work } from '../types'
import type { RunOptions } from '../ai/adapters/outline-adapter'
import {
  parseChapterOutlineOutput,
  parseVolumeOutlineOutput,
} from '../ai/parse-outline-output'
import { buildOutlineGenerationPlan } from './generation-plan'
import {
  encodeGenerationOperation,
  outlineGenerationModuleKey,
  type OutlineGenerationRequest,
} from './generation-request'

type OutlineGenerationAI = Pick<UseAIStreamReturn, 'start'>

type OutlineModelTransport = {
  config: AIConfig
  resolution: AIRequestConfigResolution
  result: ChatResult
  signal: AbortSignal
}

export class OutlineGenerationSkipError extends SfNativeDiagnosticError {
  constructor(message: string | SfNativeDiagnosticFragment, readonly informational = false) {
    super(message)
    this.name = 'OutlineGenerationSkipError'
  }
}

type OutlineGenerationNodeInput = {
  request: OutlineGenerationRequest
  project: Project
  work: Work
  nodes: OutlineNode[]
  volumes: OutlineNode[]
  hint: string
  runOptions: RunOptions
} & ({ ai: OutlineGenerationAI } | { transport: OutlineModelTransport })

export function parseOutlineCandidateItems(request: OutlineGenerationRequest, output: string, locale?: LangCode) {
  return outlineGenerationModuleKey(request) === 'outline.volume' ? parseVolumeOutlineOutput(output, locale) : parseChapterOutlineOutput(output, locale)
}

async function runOutlineNodeModel(input: OutlineGenerationNodeInput, messages: ChatMessage[]) {
  const instructions = input.runOptions.instructions
  const guard = instructions ? () => assertOutlineRequestInstructionsCurrentV1(instructions) : undefined
  await guard?.()
  const category = outlineGenerationModuleKey(input.request)
  const projectId = input.project.id!
  if ('ai' in input) {
    const admission = guard ? { beforeModelDispatch: guard } : undefined
    return category === 'outline.volume'
      ? input.ai.start(messages, undefined, { category: 'outline.volume', projectId, formalEntryId: 'outline.volume.generate' }, undefined, admission)
      : input.ai.start(messages, undefined, { category: 'outline.chapter', projectId, formalEntryId: 'outline.chapter.generate' }, undefined, admission)
  }
  const { config, resolution, signal } = input.transport
  const result = withModelDispatchCheckV1(input.transport.result, guard)
  return category === 'outline.volume'
    ? executeRegisteredAIEntryV1('outline.volume.generate', messages, config, { category: 'outline.volume', projectId }, signal, result, undefined, resolution)
    : executeRegisteredAIEntryV1('outline.chapter.generate', messages, config, { category: 'outline.chapter', projectId }, signal, result, undefined, resolution)
}

export function createOutlineGenerationNode(input: OutlineGenerationNodeInput): GenerationNode<AssembleContextResult, string> {
  const { request, work, nodes, volumes, hint, runOptions } = input
  const category = outlineGenerationModuleKey(request)
  const instructions = runOptions.instructions
  const t = outlineRequestTranslatorV1(instructions?.locale ?? 'zh-CN', instructions?.messages)
  return {
    id: encodeGenerationOperation(request),
    kind: category,
    editableInput: true,
    assembleInput: assembled => {
      const plan = buildOutlineGenerationPlan({
        request,
        work,
        nodes,
        volumes,
        assembled,
        hint,
        options: runOptions,
      })
      if (plan.status === 'skip') throw new OutlineGenerationSkipError(plan.reason, plan.reasonCode === 'volume-count-satisfied')
      return plan.messages
    },
    run: messages => runOutlineNodeModel(input, messages),
    gate: output => {
      if (!output.trim()) {
        return {
          status: 'blocked',
          issues: [{ code: 'outline_output_missing', message: t('outputMissing') }],
        }
      }
      const items = parseOutlineCandidateItems(request, output, instructions?.locale)
      if (items.length === 0) {
        return {
          status: 'blocked',
          issues: [{ code: 'outline_output_unparseable', message: t('outputUnparseable') }],
        }
      }
      if ((request.kind === 'single-volume' || request.kind === 'single-chapter') && items.length !== 1) {
        return {
          status: 'blocked',
          issues: [{ code: 'outline_single_target_count', message: t('singleTargetCount') }],
        }
      }
      return { status: 'pass', issues: [] }
    },
  }
}
