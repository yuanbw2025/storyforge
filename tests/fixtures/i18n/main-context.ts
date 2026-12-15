import additions from './main-context-additions.json'

// The original requests predate the removal of context quotas. Replaying the
// same isolated seeds on the main commit recorded in the fixture yielded only
// these additional blocks, two chapter bindings and new rendered prompt hashes.
// Keep the original captures immutable and compare every resulting message.
export function mainMessages(key: string, messages: readonly { role: string; content: string }[]) {
  const inserts = additions.messages[key as keyof typeof additions.messages]
  if (!inserts) throw Error('Missing main context fixture for ' + key)
  return messages.map(message => {
    let content = message.content
    for (const { before, blocks } of inserts) content = content.replaceAll(before, () => [...blocks, before].join('\n\n'))
    return { ...message, content }
  })
}

export function mainPromptEvidence<T extends { renderedPromptHash: string }>(evidence: T | undefined) {
  if (!evidence) return undefined
  const hashes: Record<string, string> = additions.renderedPromptHashes
  return { ...evidence, renderedPromptHash: hashes[evidence.renderedPromptHash] ?? evidence.renderedPromptHash }
}

export function mainCharacterEvidence(snapshot: {
  version: number; request: unknown; sourceBindings: { key: string; sourceHash: string }[]
}) {
  const sourceBindings = [...snapshot.sourceBindings]
  sourceBindings.splice(4, 0, ...additions.chapterFields)
  const value = { version: snapshot.version, request: snapshot.request, sourceBindings }
  return { ...value, serialized: JSON.stringify(value) }
}
