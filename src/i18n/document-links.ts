import { isLangCode, type LangCode } from './catalog'

export type WorkshopGuidePage = '' | 'ai' | 'develop' | 'publish' | 'install' | 'troubleshooting'
export type OfficialDocumentPage = 'feedback/bug' | `workshop/${WorkshopGuidePage}`

/** Project-owned help addresses, independent of React and application startup. */
export function documentationUrl(locale: LangCode, page: OfficialDocumentPage): string {
  if (!isLangCode(locale)) throw new Error('I18N_DOCUMENT_LOCALE_INVALID')
  if (!/^(?:feedback\/bug|workshop\/(?:ai|develop|publish|install|troubleshooting)?)$/.test(page)) throw new Error('I18N_DOCUMENT_PAGE_INVALID')
  return 'https://docs.storyforge-lab.com/' + (locale === 'zh-CN' ? '' : locale + '/') + page
}
