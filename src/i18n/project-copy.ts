import type { LangCode } from './catalog'
import { createProjectCopyService } from './project-copy-core.mjs'
import { LocalizedMessageError } from './message-error'
import { manifest, projectCopyBuckets, projectCopyBucketPrefix } from '#project-copy-host'
import { installProjectCopyReader } from './project-copy-value'

const service = createProjectCopyService(manifest, async (locale, bucket) => {
  const load = projectCopyBuckets[`${projectCopyBucketPrefix}/${locale}/${bucket}.json`]
  if (!load) throw new Error('I18N_PROJECT_RESOURCE_MISSING')
  const source = await load()
  if (typeof source !== 'string') throw new Error('I18N_PROJECT_RESOURCE_INVALID')
  return JSON.parse(source)
})
installProjectCopyReader(service.translator)

export const isProjectCopyLocalePrepared = service.isPrepared
export const historicalProjectCopyParts = service.historicalParts
export const projectCopyTranslator = service.translator

/** Loaded before application modules and before a language selection commits. */
export async function prepareProjectCopyLocale(locale: LangCode): Promise<void> {
  try { await service.prepare(locale) }
  catch (cause) { throw new LocalizedMessageError(locale, 'common.unavailable', undefined, cause) }
}
