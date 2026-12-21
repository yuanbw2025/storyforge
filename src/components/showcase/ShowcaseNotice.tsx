import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { SHOWCASE_NOTICE_TEXT } from '../../lib/showcase/policy'

export default function ShowcaseNotice() {
  const sfProjectCopy = useSfProjectCopy()

  return <section className="rounded-xl border border-border bg-bg-surface p-6" aria-label={sfProjectCopy.text("/source_47691c3b28aa3bfa81c339e4")}>
    <h2 className="text-lg font-semibold"><SfProjectMessage id="/source_11281c58777c5a2dbf8e6284" /></h2>
    <p className="my-3 leading-7"><SfProjectMessage id="/source_7d495e0a7b0333faffba8a40" params={{p0: sfProjectCopy.text(SHOWCASE_NOTICE_TEXT.key)}} /></p>
    <p className="mb-4 text-sm text-text-muted"><SfProjectMessage id="/source_8b3d60bbfc3578bbf956a5d7" /></p>
    <a className="lf-action lf-action-primary" href="https://github.com/yuanbw2025/storyforge" target="_blank" rel="noreferrer"><SfProjectMessage id="/source_033b2e99a8da5bdb00dbc3e4" /></a>
  </section>
}
