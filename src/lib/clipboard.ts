export async function writeNativeClipboardText(text: string | Promise<Blob>): Promise<void> {
  if (typeof text === 'string') return navigator.clipboard.writeText(text)
  return navigator.clipboard.write([new ClipboardItem({ 'text/plain': text })])
}

export function beginNativeClipboardTextWrite() {
  let supply!: (text: Blob) => void
  let reject!: (error: Error) => void
  const text = new Promise<Blob>((resolve, rejectText) => {
    supply = resolve
    reject = rejectText
  })
  const written = writeNativeClipboardText(text)
  void text.catch(() => undefined)
  void written.catch(() => undefined)
  return { supply, written, cancel: () => reject(new DOMException('Clipboard write aborted.', 'AbortError')) }
}
