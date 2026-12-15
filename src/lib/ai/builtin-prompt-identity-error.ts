/** Small shared error type; importing a store must not eagerly load the source-version ledger. */
export class BuiltinPromptIdentityError extends Error {
  constructor(readonly code: string) { super(code); this.name = 'BuiltinPromptIdentityError' }
}
