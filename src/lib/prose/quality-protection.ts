/** The original deterministic gate, with a display-independent identity. */
export function qualityRevisionProtectionIssueV1(plan: { protectedQuotes: string[] }, outputText: string): 'protectionMissing' | 'protectionDuplicate' | null {
  for (const quote of plan.protectedQuotes) {
    const first = outputText.indexOf(quote)
    if (first < 0) return 'protectionMissing'
    if (outputText.indexOf(quote, first + 1) >= 0) return 'protectionDuplicate'
  }
  return null
}
