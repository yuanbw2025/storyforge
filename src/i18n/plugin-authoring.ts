import type { LangCode } from './catalog'
import { readPreparedProjectCopy } from './project-copy-value'

/** Full built-in developer instructions. Paragraph identities come from the
 * canonical authoring kit; only the master table supplies their wording. */
export function developerPromptForLanguage(locale: LangCode): string {
  const copy = readPreparedProjectCopy(locale)
  return [
    copy.text('/source_483021eae396a436743e68e4'),
    copy.text('/source_d45b8d105c8029082de1749c'),
    copy.text('/source_27bd8384bb28cf76b19401e4'),
    copy.text('/source_bdc9bf5ca807cc5df5da8d23'),
    copy.text('/source_c107ea717e6f6eb21851b974'),
    copy.text('/source_8e00a86ac6b4139559062bbd'),
    copy.text('/source_beb764bbca3838ee2e3e957a'),
  ].join('\n\n')
}
