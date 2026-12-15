/** Editor offsets use UTF-16 and must not split a surrogate pair. */
export function utf16Boundary(text: string, pos: number): boolean {
  const left = text.charCodeAt(pos - 1), right = text.charCodeAt(pos)
  return !(left >= 0xd800 && left <= 0xdbff && right >= 0xdc00 && right <= 0xdfff)
}

export function completeUtf16(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(++i)
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false
    } else if (code >= 0xdc00 && code <= 0xdfff) return false
  }
  return true
}
