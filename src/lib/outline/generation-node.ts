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

export class OutlineGenerationSkipError extends Error {
  constructor(message: string) {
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

export function parseOutlineCandidateItems(request: OutlineGenerationRequest, output: string) {
  return outlineGenerationModuleKey(request) === 'outline.volume' ? parseVolumeOutlineOutput(output) : parseChapterOutlineOutput(output)
}

function runOutlineNodeModel(input: OutlineGenerationNodeInput, messages: ChatMessage[]) {
  const category = outlineGenerationModuleKey(input.request)
  const projectId = input.project.id!
  if ('ai' in input) {
    return category === 'outline.volume'
      ? input.ai.start(messages, undefined, { category: 'outline.volume', projectId, formalEntryId: 'outline.volume.generate' })
      : input.ai.start(messages, undefined, { category: 'outline.chapter', projectId, formalEntryId: 'outline.chapter.generate' })
  }
  const { config, resolution, result, signal } = input.transport
  return category === 'outline.volume'
    ? executeRegisteredAIEntryV1('outline.volume.generate', messages, config, { category: 'outline.volume', projectId }, signal, result, undefined, resolution)
    : executeRegisteredAIEntryV1('outline.chapter.generate', messages, config, { category: 'outline.chapter', projectId }, signal, result, undefined, resolution)
}

export function createOutlineGenerationNode(input: OutlineGenerationNodeInput): GenerationNode<AssembleContextResult, string> {
  const { request, work, nodes, volumes, hint, runOptions } = input
  const category = outlineGenerationModuleKey(request)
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
      if (plan.status === 'skip') throw new OutlineGenerationSkipError(plan.reason)
      return plan.messages
    },
    run: messages => runOutlineNodeModel(input, messages),
    gate: output => {
      if (!output.trim()) {
        return {
          status: 'blocked',
          issues: [{ code: 'outline_output_missing', message: '模型没有返回可持久化的大纲候选。' }],
        }
      }
      const items = parseOutlineCandidateItems(request, output)
      if (items.length === 0) {
        return {
          status: 'blocked',
          issues: [{ code: 'outline_output_unparseable', message: '模型输出无法确定性解析为大纲条目。' }],
        }
      }
      if ((request.kind === 'single-volume' || request.kind === 'single-chapter') && items.length !== 1) {
        return {
          status: 'blocked',
          issues: [{ code: 'outline_single_target_count', message: '单项补全必须且只能返回一个大纲条目。' }],
        }
      }
      return { status: 'pass', issues: [] }
    },
  }
}
