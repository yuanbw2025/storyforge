import type { MasterSystemMessageKeyV1 } from '../../src/i18n/master-message-presentation'
import type { MessageParams } from '../../src/i18n/types'

/** Synthetic values exercise every admitted identity through actual export /
 * import. Original strings deliberately contain Han, braces and line breaks. */
export const MASTER_MESSAGE_FIXTURE_PARAMS = {
  systemWelcome: {}, systemStopped: {}, systemPlanningTimeout: {},
  systemPlanExecuting: { summary: 'Exact model 原文 {summary}\r\n', count: 2 },
  systemCandidatesReady: { count: 2 }, systemResumed: { count: 2 },
  systemRunIncomplete: { diagnostic: 'External 原始诊断 {value}\r\n' },
  systemResumeFailed: { diagnostic: 'External 原始诊断 {value}\r\n' },
  systemBudgetUsed: { used: 1234 }, systemBudgetLimit: { used: 1234, limit: 16000 },
  systemBudgetCalls: { calls: 3, retries: 1 },
  systemBudgetReportedBoth: { calls: 3, input: 1234, output: 100 },
  systemBudgetMissingInput: { calls: 3, output: 100 },
  systemBudgetMissingOutput: { calls: 3, input: 1234 }, systemBudgetMissingBoth: { calls: 3 },
} as const satisfies Record<MasterSystemMessageKeyV1, MessageParams>
