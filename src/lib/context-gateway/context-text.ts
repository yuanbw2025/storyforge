import { translateRegisteredContextSource, type RegisteredContextTranslator } from '../../i18n/registered-context-source'

/** Render transport framing only. Resource keys, author content and descriptor
 * identities are supplied unchanged by the verified Gateway read path. */
export function formatGatewayResourceBlock(
  row: { kind: string; title: string; depth: string; content: string },
  t: RegisteredContextTranslator = translateRegisteredContextSource,
): string { return t('gatewayResourceBlock', row) }

export function formatGatewayAdditionalBlock(
  row: { key: string; depth: string; content: string },
  t: RegisteredContextTranslator = translateRegisteredContextSource,
): string { return t('gatewayAdditionalBlock', row) }

export function formatGatewayOriginalBlock(
  row: { key: string; content: string },
  t: RegisteredContextTranslator = translateRegisteredContextSource,
): string { return t('gatewayOriginalBlock', row) }

export function formatGatewayPlanningGoal(
  input: { skill: string; query?: string; selected: readonly string[]; missing: readonly string[] },
  t: RegisteredContextTranslator = translateRegisteredContextSource,
): string {
  return [
    t('gatewayPlanningInstruction'), t('gatewayTask', { skill: input.skill }),
    t('gatewayQuery', { query: input.query?.trim() || t('gatewayNone') }),
    t('gatewaySelected', { resources: input.selected.join(',') || t('gatewayNone') }),
    t('gatewayMissing', { obligations: input.missing.join(',') }),
  ].join('\n')
}
