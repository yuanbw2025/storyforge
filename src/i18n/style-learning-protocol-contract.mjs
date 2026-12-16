/** @param {string} protocol */
export function parseStyleLearningProtocolHeadings(protocol) {
  if (typeof protocol !== 'string') throw new Error('I18N_STYLE_LEARNING_PROTOCOL_INVALID')
  const headings = [...protocol.matchAll(/[“„«"]\s*##[ \t]+([^“”„«»"\r\n]+?)[ \t]*[“”»"]/gu)].map(match => match[1].trim())
  if (headings.length !== 6 || new Set(headings).size !== 6
    || headings.some(heading => !heading || heading.length > 160)) throw new Error('I18N_STYLE_LEARNING_PROTOCOL_INVALID')
  return headings
}

/** @param {string} protocol @param {string} systemPrompt */
export function assertStyleLearningProtocolAgreement(protocol, systemPrompt) {
  const required = parseStyleLearningProtocolHeadings(protocol)
  const actual = typeof systemPrompt === 'string' ? [...systemPrompt.matchAll(/^##\s+(.+)$/gm)].map(match => match[1].trim()) : []
  if (JSON.stringify(required) !== JSON.stringify(actual)) throw new Error('I18N_STYLE_LEARNING_HEADINGS_MISMATCH')
}
