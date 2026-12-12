import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import { outlineRequestTranslatorV1 } from '../../i18n/outline-request-source'
import { assertOutlineRequestInstructionsCurrentV1 } from './prompt-instructions'
import type { UseAIStreamReturn } from '../../hooks/useAIStream'
import type { GenerationNode } from '../generation/generation-node'
import type { AssembleContextResult } from '../registry/types'
import type { OutlineNode, Project, Work } from '../types'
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

export class OutlineGenerationSkipError extends SfNativeDiagnosticError {
  constructor(message: string | SfNativeDiagnosticFragment, readonly informational = false) {
    super(message)
    this.name = 'OutlineGenerationSkipError'
  }
}

export function createOutlineGenerationNode(input: {
  request: OutlineGenerationRequest
  project: Project
  work: Work
  nodes: OutlineNode[]
  volumes: OutlineNode[]
  hint: string
  runOptions: RunOptions
  ai: OutlineGenerationAI
}): GenerationNode<AssembleContextResult, string> {
  const { request, project, work, nodes, volumes, hint, runOptions, ai } = input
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
    run: async messages => {
      const guard = instructions ? () => assertOutlineRequestInstructionsCurrentV1(instructions) : undefined
      if (guard) await guard()
      const dispatchAdmission = guard ? { beforeModelDispatch: guard } : undefined
      return category === 'outline.volume'
        ? ai.start(messages, undefined, { formalEntryId: 'outline.volume.generate', category: 'outline.volume', projectId: project.id! }, undefined, dispatchAdmission)
        : ai.start(messages, undefined, { formalEntryId: 'outline.chapter.generate', category: 'outline.chapter', projectId: project.id! }, undefined, dispatchAdmission)
    },
    gate: output => {
      if (!output.trim()) {
        return {
          status: 'blocked',
          issues: [{ code: 'outline_output_missing', message: t('outputMissing') }],
        }
      }
      const items = request.kind === 'volumes' || request.kind === 'single-volume'
        ? parseVolumeOutlineOutput(output, instructions?.locale)
        : parseChapterOutlineOutput(output, instructions?.locale)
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
