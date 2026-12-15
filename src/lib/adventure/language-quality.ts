import type { LangCode } from '../../i18n/catalog'

export interface TextAdventurePlayerVisibleLanguageIssueV1 {
  artifactKey: string
  path: string
  tokens: string[]
  excerpt: string
}

export interface TextAdventurePlayerVisibleLanguageIssueGroupV1 {
  artifactKey: string
  examples: TextAdventurePlayerVisibleLanguageIssueV1[]
  tokens: string[]
}

export interface TextAdventureKnownLanguageLeakRepairV1 {
  payload: unknown
  repairedFields: string[]
}

/** Compatibility export for older callers. Project language never authorizes
 * rewriting authored or generated content, including deliberate foreign terms. */
export function repairKnownTextAdventureLanguageLeaksV1(input: {
  artifactKey: string
  payload: unknown
  locale?: LangCode
}): TextAdventureKnownLanguageLeakRepairV1 {
  return { payload: input.payload, repairedFields: [] }
}

/** Historical issue records remain readable, but content is no longer
 * classified as invalid because of its language or writing system. */
export function findTextAdventurePlayerVisibleLanguageIssuesV1(
  _artifacts: ReadonlyArray<{ artifactKey: string; payload: unknown }>,
  _locale?: LangCode,
): TextAdventurePlayerVisibleLanguageIssueV1[] {
  return []
}

export function groupTextAdventurePlayerVisibleLanguageIssuesV1(
  issues: readonly TextAdventurePlayerVisibleLanguageIssueV1[],
): TextAdventurePlayerVisibleLanguageIssueGroupV1[] {
  const groups = new Map<string, TextAdventurePlayerVisibleLanguageIssueV1[]>()
  for (const issue of issues) {
    const current = groups.get(issue.artifactKey) ?? []
    current.push(issue)
    groups.set(issue.artifactKey, current)
  }
  return [...groups].map(([artifactKey, entries]) => ({
    artifactKey,
    examples: entries.slice(0, 5),
    tokens: [...new Set(entries.flatMap(entry => entry.tokens))].slice(0, 12),
  }))
}
