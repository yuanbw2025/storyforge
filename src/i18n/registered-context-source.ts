import type { MessageParams } from './types'
import { formatMessage } from './message-contract.mjs'
import source from './domains/registered-context/zh-CN.json'

export type RegisteredContextKey = keyof typeof source
export type RegisteredContextTranslator = (key: RegisteredContextKey, params?: MessageParams) => string

/** Display mapping only. The predicate registry remains the admission authority. */
export const CONSTITUTION_CONTEXT_LABEL_KEYS: Readonly<Record<string, RegisteredContextKey | undefined>> = Object.freeze({
  magicSource: 'predicateMagicSource', creationOrigin: 'predicateCreationOrigin',
  deityAuthority: 'predicateDeityAuthority', technologyLevel: 'predicateTechnologyLevel',
  powerCeiling: 'predicatePowerCeiling', parentStatus: 'predicateParentStatus',
  characterOrigin: 'predicateCharacterOrigin', trueIdentity: 'predicateTrueIdentity',
})

/** Display-only coverage of the predicate registry; aliases and admission stay
 * in the original registry and never depend on translated labels. */
export const FACT_CONTEXT_LABEL_KEYS: Readonly<Record<string, RegisteredContextKey | undefined>> = Object.freeze({
  ...CONSTITUTION_CONTEXT_LABEL_KEYS,
  location: 'predicateLocation', aliveStatus: 'predicateAliveStatus', healthStatus: 'predicateHealthStatus',
  powerStage: 'predicatePowerStage', goal: 'predicateGoal', owns: 'predicateOwns', knows: 'predicateKnows', relation: 'predicateRelation',
})

export const DETAILED_SCENE_TASK_LABEL_KEYS: Readonly<Record<string, RegisteredContextKey | undefined>> = Object.freeze({
  entryState: 'detailTaskEntry', goal: 'detailTaskGoal', keyChoice: 'detailTaskChoice',
  outcome: 'detailTaskOutcome', exitState: 'detailTaskExit', sceneFunction: 'detailTaskFunction',
})

/** Pure legacy default for shared projections. No preference, loader or app imports. */
export const translateRegisteredContextSource: RegisteredContextTranslator = (key, params) =>
  formatMessage('zh-CN', key, source[key], params)
