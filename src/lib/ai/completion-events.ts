/** Incrementally frame SSE independently of network reads. A CR terminates a
 * line immediately. Its optional LF may arrive in the next physical read.
 * Keep the compatible endpoint convention of flushing a final event at EOF. */
export function completionEvents() {
  let pending = ''
  let skipLF = false
  let fields: string[] = []
  return function* consume(text: string, eof: boolean) {
    let start = 0
    for (let i = 0; i < text.length; i++) {
      const char = text[i]
      if (skipLF) {
        skipLF = false
        if (char === '\n') { start = i + 1; continue }
      }
      if (char !== '\n' && char !== '\r') continue
      skipLF = char === '\r'
      const line = pending + text.slice(start, i)
      pending = ''
      start = i + 1
      if (!line) {
        if (fields.length) yield fields.join('\n')
        fields = []
      } else if (line === 'data' || line.startsWith('data:')) {
        fields.push(line.slice(5).replace(/^ /, ''))
      }
    }
    pending += text.slice(start)
    if (eof) {
      if (pending.startsWith('data:')) fields.push(pending.slice(5).replace(/^ /, ''))
      if (fields.length) yield fields.join('\n')
      fields = []
      pending = ''
    }
  }
}
