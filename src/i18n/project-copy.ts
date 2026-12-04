import type { LangCode } from './catalog'
import { createProjectCopyService } from './project-copy-core.mjs'
import { LocalizedMessageError } from './message-error'
import manifest from './project-copy/catalog.json'

const buckets = import.meta.glob('./project-copy/*/*.json', { import: 'default' })
const service = createProjectCopyService(manifest, async (locale, bucket) => {
  const load = buckets[`./project-copy/${locale}/${bucket}.json`]
  if (!load) throw new Error('I18N_PROJECT_RESOURCE_MISSING')
  return load()
})

export const isProjectCopyLocalePrepared = service.isPrepared
export const projectCopyTranslator = service.translator

/** Loaded before application modules and before a language selection commits. */
export async function prepareProjectCopyLocale(locale: LangCode): Promise<void> {
  try { await service.prepare(locale) }
  catch (cause) { throw new LocalizedMessageError(locale, 'common.unavailable', undefined, cause) }
}
