import type { LangCode } from '../../i18n/catalog'
import { projectCopyTranslator } from '../../i18n/project-copy'

/** The static shell also serves browsers without scripts. Only replace its
 * title and loading text, never inject translated markup or change filing links. */
export function localizeShowcaseStartup(locale: LangCode) {
  const copy = projectCopyTranslator(locale)
  const title = /^<title>([^<>]+)<\/title>$/u.exec(copy.text('/source_cb9c6cb1596e7ee4bdee486e'))
  const status = /^<div id="root"><p>([^<>]+)<\/p><\/div>/u.exec(copy.text('/source_836e2b9b7400447d72093a79'))
  if (title) document.title = title[1]
  const message = document.querySelector('#root > p:only-child')
  if (message && status) message.textContent = status[1]
}
