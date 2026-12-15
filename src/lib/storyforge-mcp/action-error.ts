export class McpActionError extends Error {
  constructor(readonly state: 'not_available' | 'conflict' | 'invalid_input', message: string) {
    super(message)
  }
}
