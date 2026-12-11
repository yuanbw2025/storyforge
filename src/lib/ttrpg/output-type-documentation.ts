/** Compact static format documentation only. Keep quoted literals intact;
 * no project text, source read or required field passes through this formatter. */
export function compactOutputTypeDocumentation(text: string): string {
  return text.replace(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,
    (_match, literal: string | undefined) => literal ?? ' ').replace(/[ \t]+/g, ' ').replace(/^ +| +$/gm, '').trim()
}

