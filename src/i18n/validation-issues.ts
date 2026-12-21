import { joinProjectCopyMessages, ProjectCopyFragment, projectCopyErrorMessage } from './project-copy-value.js'

type Issue = string | ProjectCopyFragment

// Keep the public validation report and serialized evidence as plain strings.
// Presentation metadata belongs only to this returned array and this index.
const details = new WeakMap<readonly string[], Map<number, ProjectCopyFragment>>()

export function appendIssue(list: string[], issue: Issue) {
  const index = list.push(String(issue)) - 1
  if (issue instanceof ProjectCopyFragment) {
    const entries = details.get(list) ?? new Map<number, ProjectCopyFragment>()
    entries.set(index, issue)
    details.set(list, entries)
  } else {
    details.get(list)?.delete(index)
  }
  return list
}

export function issueAt(list: readonly string[], index: number): Issue {
  const entry = details.get(list)?.get(index)
  return entry && String(entry) === list[index] ? entry : list[index]
}

export function appendIssues(list: string[], source: readonly string[]) {
  source.forEach((_, i) => appendIssue(list, issueAt(source, i)))
}

export function uniqueIssues(list: readonly string[]) {
  const result: string[] = []
  const seen = new Set<string>()
  list.forEach((value, i) => {
    if (!seen.has(value)) appendIssue(result, issueAt(list, i))
    seen.add(value)
  })
  return result
}

export function joinIssues(list: readonly string[], separator = '；', suffix: readonly string[] = []) {
  return joinProjectCopyMessages([...list.map((_, i) => issueAt(list, i)), ...suffix], separator)
}

export function caughtIssue(error: unknown, fallback: Issue) {
  return projectCopyErrorMessage(error) ?? (error instanceof Error ? error.message : fallback)
}
