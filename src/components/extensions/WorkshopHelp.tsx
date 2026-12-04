import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useTranslation } from '../../i18n'
import { documentationUrl, type WorkshopGuidePage } from '../../i18n/document-links'
import { developerPromptForLanguage } from '../../i18n/plugin-authoring'



function GuideLink({ page, children }: { page: WorkshopGuidePage; children: ReactNode }) {
  const { lang } = useTranslation()
  return <a href={documentationUrl(lang, `workshop/${page}`)} target="_blank" rel="noopener noreferrer">{children} ↗</a>
}
export default function WorkshopHelp({ develop, query }: { develop: boolean; query: string }) {
 const sfDisplayCopy=useSfDisplayCopy()
const capabilities = [
  ['storyforge.writing-notes', sfDisplayCopy.text('/source_8df0b806993b29efcd52dfb2'), sfDisplayCopy.text("/source_009f34e41e3243d8bcd28384")],
  ['storyforge.world-timeline', sfDisplayCopy.text('/source_fd1e07c6ccdbd020b68b292f'), sfDisplayCopy.text("/source_010c04d5f5ec63ab8a02a7e5")],
  ['storyforge.idea-cards', sfDisplayCopy.text('/source_f1bb1fac569362d3d634f5f8'), sfDisplayCopy.text("/source_85066c5826df42f3fe900593")],
  ['storyforge.harbor-rules', sfDisplayCopy.text('/source_03d7f9a2bad1245f2636eb5f'), sfDisplayCopy.text("/source_d7cb031e2ebd4ab2e5ef9e95")],
  ['storyforge.research-desk', sfDisplayCopy.text('/source_5ea8a016776b5c55160d6a9f'), sfDisplayCopy.text("/source_9ec6386482c6f395e4a6d525")],
  ['storyforge.writer-bundle', sfDisplayCopy.text('/source_bb7060580da7a7e61131885c'), sfDisplayCopy.text("/source_a8de7977dea3a1a1a242fdd7")],
] as const

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const { lang } = useTranslation()
  const developerPrompt = developerPromptForLanguage(lang)
  const [copyStatus, setCopyStatus] = useState<'' | 'copied' | 'copy-failed'>('')
  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(developerPrompt)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('copy-failed')
    }
  }
  const asset = (name: string) => `${import.meta.env.BASE_URL}workshop/${lang}/${name}`
  return <div className="sf-workshop-help" data-testid="workshop-help">
    <section className="lf-paper">
      <span className="sf-extension-tag"><SfProjectMessage id="/source_e9eeac2a64e94de1c56ff6f5" /></span>
      <h2>{develop ? <SfProjectMessage2 id="/source_860b7a452f5b5f4108ae2568" /> : <SfProjectMessage2 id="/source_128f449fc6ce451cc1cbc18b" />}</h2>
      <p>{develop ? <SfProjectMessage2 id="/source_f97d69eca162067cf3054b09" /> : <SfProjectMessage2 id="/source_5030f5fd8677c35f340b762f" />}</p>
      <div className="sf-extension-actions">
        <Link className="lf-action" to={`/workshop/${develop ? 'help' : 'develop'}${query}`}>{develop ? sfProjectCopy2.text("/source_95453e9e7ed2b55403be5ee4") : sfProjectCopy2.text("/source_b77d420848b07d89f27bf462")}</Link>
        <GuideLink page=""><SfProjectMessage id="/source_0bae5ba366a62a0156778075" /></GuideLink>
      </div>
      <p className="sf-workshop-help-note"><SfProjectMessage id="/source_cf03caf17a6eb03caca7f9b0" /></p>
    </section>
    <section aria-labelledby="workshop-capabilities">
      <h2 id="workshop-capabilities"><SfProjectMessage id="/source_0528568c3f1ffeab4d56e363" /></h2>
      <div className="sf-workshop-grid">{capabilities.map(([id, title, text]) => <article className="sf-workshop-card" key={id}><h3>{title}</h3><p>{text}</p></article>)}</div>
      <p><SfProjectMessage id="/source_85195696c1d311d94c24724c" /></p>
    </section>
    {develop ? <>
      <section className="lf-paper" aria-labelledby="workshop-ai-start">
        <h2 id="workshop-ai-start"><SfProjectMessage id="/source_4ce22914a6b145637249c6b4" /></h2>
        <ol><li><SfProjectMessage id="/source_10eba5c83e15b4c30839fc19" /></li><li><SfProjectMessage id="/source_74445575a12360a7e7d4a5fa" /></li><li><SfProjectMessage id="/source_907dac5d939f0963367858a8" /></li><li><SfProjectMessage id="/source_d20a3fed0db573b30e02cbdc" /></li></ol>
        <div className="sf-extension-actions">
          <a className="lf-action" href={asset('storyforge-plugin-author.zip')} download><SfProjectMessage id="/source_73b4bf90c3bdb5f25a2ecfcb" /></a>
          <button className="lf-action" onClick={() => void copyPrompt()}><SfProjectMessage id="/source_5df4f45718777bdeb8308f1f" /></button>
          <a href={asset('developer-prompt.txt')} download><SfProjectMessage id="/source_54b0dbe5d6f5b72171018ee0" /></a>
        </div>
        <p role="status">{copyStatus === 'copied' ? sfProjectCopy.text('/source_3e7ed8102c325550eba55da0') : copyStatus === 'copy-failed' ? sfProjectCopy.text('/source_75b2f26fe5e527f2daf6031c') : ''}</p>
        <details><summary><SfProjectMessage id="/source_dff94e842c62193d656a1e4c" /></summary><textarea aria-label={sfProjectCopy.text("/source_7560f060a17c629b858dc443")} value={developerPrompt} readOnly rows={13} onFocus={event => event.currentTarget.select()}/></details>
        <p><SfProjectMessage id="/source_32611dcf06e7533c53a09b8f" /></p>
        <p><SfProjectMessage id="/source_093c251c98540ccca6bd7039" params={{p0: (<code><SfProjectMessage id="/source_796e2c784197e40f0ca49c34" /></code>)}} /></p>
        <GuideLink page="ai"><SfProjectMessage id="/source_5eb3427e84f66097200b464a" /></GuideLink>
      </section>
      <section className="lf-paper">
        <h2><SfProjectMessage id="/source_4e5fad975d41e611950455c0" /></h2>
        <p><SfProjectMessage id="/source_9bbaf70f23e6896714cb9a52" /></p>
        <pre>{<SfProjectMessage2 id="/source_395fc8e28d25e5203a57a654" />}</pre>
        <p><SfProjectMessage id="/source_c4256182e4591fbf4b044f67" /></p>
        <GuideLink page="develop"><SfProjectMessage id="/source_64032c042387f90e9c3dc706" /></GuideLink>
      </section>
      <section className="lf-paper">
        <h2><SfProjectMessage id="/source_d5f520ee3d268f4b00415e5b" /></h2>
        <ol><li><SfProjectMessage id="/source_3f673cf6a7bf735ff00214cf" params={{p0: (<strong><SfProjectMessage id="/source_9a649fc170a0a4807b1478a3" /></strong>)}} /></li><li><SfProjectMessage id="/source_6779b5e675a92b4c2af7cd48" params={{p0: (<strong><SfProjectMessage id="/source_650b59853ab3bdce5b2f9b97" /></strong>)}} /></li><li><SfProjectMessage id="/source_8cacbb1e15eb347c89363a60" params={{p0: (<strong><SfProjectMessage id="/source_4ec89266f7634a039d9f2068" /></strong>)}} /></li></ol>
        <p><SfProjectMessage id="/source_ce929247b2ce7dea5a8a47a7" /></p>
        <GuideLink page="publish"><SfProjectMessage id="/source_ecd87f81aa78de8cf28330d0" /></GuideLink>
      </section>
    </> : <>
      <section className="lf-paper">
        <h2><SfProjectMessage id="/source_64bcdb695b48585459ba3828" /></h2>
        <ol><li><SfProjectMessage id="/source_72f2fe897288a7fbbc3517e1" /></li><li><SfProjectMessage id="/source_8671e4eee486944fd436c5d9" /></li><li><SfProjectMessage id="/source_c704e47c49539cd9e1248bf7" /></li><li><SfProjectMessage id="/source_e4c46edb9be6e40bb2c3c3ef" /></li></ol>
        <p><SfProjectMessage id="/source_78faa9c223ddb27e927b7d3e" /></p>
        <div className="sf-extension-actions"><Link className="lf-action" to={`/workshop/discover${query}`}><SfProjectMessage id="/source_c32839fc60d9632df90f8290" /></Link><GuideLink page="install"><SfProjectMessage id="/source_3d1a8a2f2004f17a7f372a13" /></GuideLink></div>
      </section>
      <section className="lf-paper">
        <h2><SfProjectMessage id="/source_5eb96a1766f00b8de566b0a0" /></h2>
        <p><SfProjectMessage id="/source_b0e60647d67680eaf3e14a01" /></p>
        <p><SfProjectMessage id="/source_9b0eaad3816d3c4f6cd53d90" /></p>
        <h3><SfProjectMessage id="/source_38e47a9e9ce4519b154d676c" /></h3>
        <p><SfProjectMessage id="/source_29fc3e6195b90bfb15d64a1c" /></p>
        <p><SfProjectMessage id="/source_bc4ada9e6b8a25133da3f686" /></p>
        <GuideLink page="troubleshooting"><SfProjectMessage id="/source_21b763aa3f7a226dd531e83c" /></GuideLink>
      </section>
    </>}
  </div>
}
