import type { LangCode } from '../../../i18n/catalog'
import { isLangCode } from '../../../i18n/catalog'
import { WorldGenerationError } from '../../../i18n/world-generation'
import type { AgentRunSnapshotV1 } from './event-store'

/** Read only accepted metadata. Legacy world runs keep their original Chinese
 * instruction contract; display preferences never fill missing history. */
export function readWorldInstructionLocaleV1(snapshot: AgentRunSnapshotV1, stepId: string, skillId: string): LangCode {
  const bindings = snapshot.contract.executionBindings
  if (snapshot.contract.version !== 1 || bindings?.length !== 1) throw new WorldGenerationError('zh-CN', 'errorRunInstructionBinding')
  const binding = bindings[0]
  if (binding.version !== 1 || binding.stepId !== stepId || binding.skillId !== skillId
    || (binding.instructionLocale !== undefined && !isLangCode(binding.instructionLocale))) throw new WorldGenerationError('zh-CN', 'errorRunInstructionBinding')
  return binding.instructionLocale ?? 'zh-CN'
}
