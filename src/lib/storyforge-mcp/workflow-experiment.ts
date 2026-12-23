import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { UseAIStreamReturn } from '../../hooks/useAIStream'
import { usePromptStore } from '../../stores/prompt'
import { hashCanonicalValue } from '../agent/run/hash'
import { resolveRequestConfig, type StreamResult } from '../ai/client'
import { prepareGenerationNode, runGenerationNode } from '../generation/generation-node'
import { createWorkflowGenerationNode } from '../generation/workflow-generation-node'
import { compileWorkflowGraph } from '../workflow/graph'
import { assembleWorkflowStepMessages } from '../workflow/step-messages'
import type { McpAttachments } from './attachments'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpActualModel, captureMcpModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import { readGroup } from './node-flows'
import { resolveMcpProjectSection } from './project-sections'
import { inspectPromptWorkflow } from './prompt-workflows'
import type { McpResult } from './receipts'

type Input = McpToolArguments['storyforge_node_workflow_experiment']
type Stream = Pick<UseAIStreamReturn, 'start'> & Partial<Pick<UseAIStreamReturn, 'stop'>>
type Draft = { stepId: string; output?: string }
type Session = { graph: string; steps: Draft[] }

// Only an unexpired, unreleased draft in this window can supply prior step outputs.
// Keep the provenance in memory. Client JSON and unrelated downloads cannot recreate it.
const drafts = new WeakMap<Blob, Session>()
const conflict = () => new McpActionError('conflict', new ProjectCopyText('/source_daa48e4e23eb01aa96315c81', 'The reviewed prompt, workflow, draft or project input changed.'))
const invalid = () => new McpActionError('invalid_input', new ProjectCopyText('/source_146d721e924002374cd46561', 'Select a reachable step in the current experiment draft.'))

export async function planMcpExperiment(auth: McpAuthorization, input: Input, files: McpAttachments) {
  if (auth.capability !== 'workspace-author') throw mcpUnavailable()
  const owner = await readAuthorizedWorkspace(auth)
  resolveMcpProjectSection(owner, 'prompts')
  const { workflowId, workflowRevision, previousAttachmentId, change } = input
  const [workflow, group] = await Promise.all([inspectPromptWorkflow(workflowId, workflowRevision), readGroup(owner, input.worldGroupId)])
  const graph = await hashCanonicalValue({ scope: owner.scope, workflowId, workflowRevision, group })
  const previous = previousAttachmentId && drafts.get(files.source(previousAttachmentId))
  if (previousAttachmentId && (!previous || previous.graph !== graph)) throw mcpUnavailable()
  const steps = previous ? previous.steps : []
  const compiled = compileWorkflowGraph(workflow)
  const index = input.stepId === undefined ? steps.length : compiled.orderedSteps.findIndex(step => step.stepId === input.stepId)
  const step = compiled.orderedSteps[index]
  if (!step || index > steps.length || (change.kind === 'edit' && steps[index]?.output === undefined)) throw invalid()

  // Re-running an earlier node or editing it always invalidates every later output.
  const prefix = steps.slice(0, index)
  const outputs = new Map(prefix.flatMap(row => row.output === undefined ? [] : [[row.stepId, row.output] as const]))
  const prepare = async (userInput?: string) => {
    const prompts = usePromptStore.getState()
    if (!prompts.loaded) await prompts.init()
    else await prompts.reload()
    return assembleWorkflowStepMessages({ project: owner.project, work: owner.work, worldGroupId: group?.id ?? null,
      compiled, step, outputs, userInput })
  }
  const generation = change.kind === 'run' ? await prepare(change.userInput) : undefined
  const model = generation ? await captureMcpModel(step.promptModuleKey, owner.scope.projectId) : undefined
  const review = { name: workflow.name, group: group?.name, label: step.label, stepId: step.stepId, kind: change.kind,
    invalidated: steps.slice(index + 1).map(row => row.stepId), original: steps[index]?.output,
    edited: change.kind === 'edit' ? change.output : undefined,
    template: generation?.template.name, messages: generation?.messages }
  const revision = await hashCanonicalValue({ graph, review, template: generation?.template, previousAttachmentId })
  assertMcpAuthorization(auth)
  return { review, revision, model, graph, prefix, step, projectId: owner.scope.projectId, next: compiled.orderedSteps[index + 1]?.stepId }
}

export type ExperimentReview = Awaited<ReturnType<typeof planMcpExperiment>>['review']

export async function runMcpExperiment(auth: McpAuthorization, input: Input, files: McpAttachments,
  revision: string, model: McpCapturedModel | undefined, stream: Stream, signal: AbortSignal): Promise<McpResult> {
  const plan = await planMcpExperiment(auth, input, files)
  if (revision !== plan.revision) throw conflict()
  const { review, step, projectId, graph, prefix, next } = plan
  const { workflowId, workflowRevision, change } = input
  const status: StreamResult = {}
  const stop = () => stream.stop?.()
  const truncated = () => ['length', 'max_tokens'].includes(status.finishReason?.toLowerCase() ?? '')
  const needsVerification = (attachment?: Awaited<ReturnType<McpAttachments['add']>>): McpResult => ({
    state: 'needs_verification', message: 'Check native model activity before requesting another experiment.',
    ...(truncated() && { result: { workflowId, workflowRevision, stepId: step.stepId, action: change.kind,
      draftOnly: true, truncated: true, finishReason: status.finishReason, ...(attachment && { attachment }) } }),
  })
  let sent = false
  try {
    // Reserve an attachment slot before spending a model call.
    const attachment = await files.add(async () => {
      let output = change.kind === 'edit' ? change.output : undefined
      if (change.kind === 'run') {
        if (!model || !review.messages || !stream.stop || !plan.model || model.hash !== plan.model.hash) throw mcpUnavailable()
        const category = step.promptModuleKey
        const config = await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_0bef20ed3068dc5cd6075e5f', 'Configure the workflow model in StoryForge first.'))
        const resolution = resolveRequestConfig(config, { projectId, category })
        await assertMcpActualModel([model], resolution.config, category)
        status.beforeModelDispatch = async () => {
          signal.throwIfAborted()
          if ((await planMcpExperiment(auth, input, files)).revision !== revision) throw conflict()
          await assertMcpActualModel([model], resolution.config, category)
          assertMcpAuthorization(auth)
        }
        const node = createWorkflowGenerationNode({ workflowId, stepId: step.stepId, category, projectId,
          ai: stream, request: [resolution, status] })
        await readAuthorizedWorkspace(auth)
        signal.throwIfAborted()
        signal.addEventListener('abort', stop, { once: true })
        auth.signal.addEventListener('abort', stop, { once: true })
        sent = true
        try {
          output = (await runGenerationNode(node, prepareGenerationNode(node, review.messages))).output
        } finally {
          signal.removeEventListener('abort', stop)
          auth.signal.removeEventListener('abort', stop)
        }
        // [DONE] closes the transport even when the provider stopped mid-answer.
        if (!output.trim() || status.completion !== 'complete'
          || (status.finishReason && status.finishReason !== 'stop' && !truncated())) throw conflict()
      }
      const blob = new Blob([output ?? ''], { type: 'text/plain;charset=utf-8' })
      // Keep partial text available for inspection without making it a valid input to the next step.
      if (!truncated()) drafts.set(blob, { graph, steps: [...prefix, { stepId: step.stepId, output }] })
      return blob
    }, 'storyforge-experiment-' + workflowId + '-' + (prefix.length + 1) + '.txt', signal, undefined, async () => {
      await readAuthorizedWorkspace(auth)
      await inspectPromptWorkflow(workflowId, workflowRevision)
      if (input.previousAttachmentId) files.source(input.previousAttachmentId)
      assertMcpAuthorization(auth)
    })
    if (truncated()) return needsVerification(attachment)
    return { state: 'completed', result: { workflowId, workflowRevision, stepId: step.stepId, action: change.kind,
      draftOnly: true, nextStepId: next ?? null, attachment, finishReason: status.finishReason } }
  } catch (error) {
    if (signal.aborted || status.completion === 'cancelled') return { state: 'cancelled' }
    if (status.modelDispatchGuardCancelled) throw conflict()
    if (sent) return needsVerification()
    throw error
  }
}
