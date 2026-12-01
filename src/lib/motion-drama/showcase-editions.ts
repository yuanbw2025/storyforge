import type { LangCode } from '../../i18n/catalog'
import chinese from '../../../showcase/motion-drama/last-train-echo/seedance-execution-pack.md?raw'

const editions = {
  en: () => import('../../../showcase/motion-drama/last-train-echo/locales/en.md?raw'),
  fr: () => import('../../../showcase/motion-drama/last-train-echo/locales/fr.md?raw'),
  de: () => import('../../../showcase/motion-drama/last-train-echo/locales/de.md?raw'),
  it: () => import('../../../showcase/motion-drama/last-train-echo/locales/it.md?raw'),
  es: () => import('../../../showcase/motion-drama/last-train-echo/locales/es.md?raw'),
}

export async function loadMotionShowcaseEdition(locale: LangCode): Promise<string> {
  return locale === 'zh-CN' ? chinese : (await editions[locale]()).default
}
