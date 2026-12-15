import type { ChatResult } from './client'

/** Keep the caller's mutable receipt. A language check must not replace the
 * caller's admission callback or lose a cancellation observed by the transport. */
export function withModelDispatchCheckV1(result: ChatResult | undefined, check?: () => Promise<void>) {
  if (!check || result?.beforeModelDispatch === check) return result
  const receipt = result ?? {}
  const previous = receipt.beforeModelDispatch
  receipt.beforeModelDispatch = previous ? async () => {
    await check()
    await previous()
  } : check
  return receipt
}
