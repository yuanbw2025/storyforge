import { useTranslation } from '../../i18n'
import { useHomeLabels } from './home-labels'
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy } from "../../i18n/project-copy-react"
import type { ReactNode } from 'react'
import { workLabel, workPath, type HomeWork } from '../../lib/home/catalog'
import type { HomeOpen } from './HomeTools'
import type { HomeData } from './useHomeData'


const PRODUCT_RESULT_ROUTES = new Map<HomeData['products'][number]['productType'], string>([
  ['ttrpg', 'ttrpg/release'],
  ['character-interaction', 'chat/release'],
  ['ai-town', 'town/release'],
  ['avg', 'avg/release'],
  ['text-open-world', 'openworld/runtime'],
])

export function HomeResults({ data, open, renderWorkCard }: {
  data: Pick<HomeData, 'releases' | 'products' | 'rows' | 'works'>
  open: HomeOpen
  renderWorkCard: (row: HomeWork) => ReactNode
}) {
  const { lang } = useTranslation()
  const copy=useProjectCopy()
  const {workLabel:nativeWorkLabel}=useHomeLabels()
const PRODUCT_LABELS: Record<string, string> = {
  ttrpg: copy.text("/source_0f6269e3d60e6a02069ccd86"),
  'character-interaction': copy.text("/source_22b735e5c74bb1573b885323"),
  'ai-town': copy.text("/source_4e29953d0fcc6c7b69d144ab"),
  avg: copy.text("/source_c100d745af0e93dd28196f59"),
  'text-adventure': copy.text("/source_fdd98c4e5429081e3775c316"),
  'open-world': copy.text("/source_78aae56382b0cb425ad90007"),
  'text-open-world': copy.text("/source_78aae56382b0cb425ad90007"),
}
  const completedLongform = data.works.filter(row => workLabel(row.work) === '长篇' && row.work.status === 'completed')

  return (
    <>
      <section className="lf-paper">
        <h3><SfProjectMessage id="/source_f4202b2aeae846736cd5b036" /></h3>
        <p><SfProjectMessage id="/source_97a50086602ef1d774ea3e87" /></p>
        {data.releases.map(release => {
          const row = data.rows.find(work => work.work.id === release.workId)!
          return (
            <article className="home-task" key={release.id}>
              <div>
                <small>{nativeWorkLabel(row.work)} · {new Date(release.createdAt).toLocaleString(lang)}</small>
                <h4><SfProjectMessage id="/source_fe985ae40a56044f9712d862" params={{p0: (row.work.title), p1: (release.version)}} /></h4>
                <p>{release.label}</p>
              </div>
              <button className="lf-action" onClick={() => void open(workPath(row, 'versions'), row)}><SfProjectMessage id="/source_7af5d8d8d5b102f761a19d4e" /></button>
            </article>
          )
        })}
        {!data.releases.length && <p><SfProjectMessage id="/source_56201d369e20caff327a979e" /></p>}
      </section>
      <section className="lf-paper">
        <h3><SfProjectMessage id="/source_ccf45f80e28bb12e2dff2fb9" /></h3>
        {data.products.map(release => {
          const route = PRODUCT_RESULT_ROUTES.get(release.productType) ?? 'adventure/runtime'
          const path = `/${route}?project=${release.projectId}&work=${release.workId}`
          const row = data.rows.find(work => work.work.id === release.workId)
          return (
            <article className="home-task" key={release.id}>
              <div>
                <h4><SfProjectMessage id="/source_fe985ae40a56044f9712d862" params={{p0: (release.label), p1: (release.version)}} /></h4>
                <p>{PRODUCT_LABELS[release.productType] || release.productType} · {new Date(release.createdAt).toLocaleString(lang)}</p>
                <small><SfProjectMessage id="/source_4e323ce2b57512be939d9cea" params={{p0: (release.contentHash.slice(0, 16))}} /></small>
              </div>
              <button className="lf-action" onClick={() => void open(path, row)}><SfProjectMessage id="/source_fa1e4c5e36bdd11dd9f0a0b5" /></button>
            </article>
          )
        })}
        {!data.products.length && <p><SfProjectMessage id="/source_1336c8224dd79b40714aad6a" /></p>}
      </section>
      <section className="lf-paper">
        <h3><SfProjectMessage id="/source_97d4a46fb0de14e4f6108b93" /></h3>
        {completedLongform.map(renderWorkCard)}
        {!completedLongform.length && <p><SfProjectMessage id="/source_4c5a5a68fb7dcf0982abc503" /></p>}
      </section>
    </>
  )
}
