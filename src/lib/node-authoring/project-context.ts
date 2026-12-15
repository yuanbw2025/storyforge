export type AuthoringProjectContextSelection = { kind: 'registered' | 'exact'; keys: string[] }

export function readAuthoringProjectContextConfig(config: Record<string, unknown>) {
  const strings = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
  const sourceKeys = strings(config.sourceKeys)
  const ragEntryKeys = strings(config.ragEntryKeys)
  const kind = config.selectionMode === 'exact' || (config.selectionMode == null && sourceKeys.includes('ragSelection')) ? 'exact' : 'registered'
  return { kind, sourceKeys, ragEntryKeys }
}

export function configureAuthoringProjectContext(config: Record<string, unknown>, selection: AuthoringProjectContextSelection) {
  return selection.kind === 'exact'
    ? { ...config, selectionMode: 'exact', sourceKeys: ['ragSelection'], ragEntryKeys: selection.keys }
    : { ...config, selectionMode: 'registered', sourceKeys: selection.keys }
}
