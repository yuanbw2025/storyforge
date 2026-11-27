/** Language-independent bytes for reviewed built-in content, never display sorting. */
/** @param {unknown} value @returns {unknown} */
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical)
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([key, item]) => [key, canonical(item)]))
  }
  return value
}

/** @param {unknown} value @returns {string} */
export function canonicalContentSignature(value) {
  const result = JSON.stringify(canonical(value))
  if (result === undefined) throw new Error('I18N_CONTENT_NOT_SERIALIZABLE')
  return result
}
