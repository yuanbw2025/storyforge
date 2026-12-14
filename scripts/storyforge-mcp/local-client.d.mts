export function createStoryForgeLocalClient(address: string, token: string | undefined): (
  operation: 'scope' | 'invoke' | 'workshop-revision', args: object, signal?: AbortSignal
) => Promise<Record<string, unknown> & { state?: string; message?: string }>
