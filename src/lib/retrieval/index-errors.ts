import { translateRegisteredContextSource, type RegisteredContextTranslator } from '../../i18n/registered-context-source'

const KEYS = { 'source-scope': 'narrativeIndexSourceMissing', 'source-changed': 'narrativeIndexSourceChanged' } as const
/** Shared local-index jobs remain language-independent. Each reader renders
 * the known failure in its captured language after awaiting the shared job. */
export class LocalNarrativeIndexError extends Error {
  constructor(readonly indexFailureKind: keyof typeof KEYS) { super(translateRegisteredContextSource(KEYS[indexFailureKind])) }
}
export function rethrowNarrativeIndexError(error: unknown, t: RegisteredContextTranslator): never {
  if (error instanceof LocalNarrativeIndexError) throw new Error(t(KEYS[error.indexFailureKind]))
  throw error
}
