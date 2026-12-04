import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import ProductFrame from '../navigation/ProductFrame'
import type { Project } from '../../lib/types'
import './adventure-layout.css'

export default function AdventureProductFrame(props: {
  projects: Project[]
  projectId?: number
  libraryPath: string
  productionPath: string
  producing: boolean
  page: string
  navigation: readonly { label: string; path: string; active?: boolean }[]
  onChooseProject(id: string): void
  children: ReactNode
}) {
  const sfProjectCopy = useSfProjectCopy()

  return <ProductFrame product="adventure" title={sfProjectCopy.text("/source_1da628b0961ffbd71dfa58b4")} page={props.page}
    productPath={props.libraryPath} navigationLabel={sfProjectCopy.text("/source_e2c1c1a60ed26f136320fc05")}
    className="adventure-product-page adventure-compact-ui" navigation={props.navigation}>
    <div className="adventure-workspace-toolbar">
      <nav aria-label={sfProjectCopy.text("/source_59e8d0a5c089a0e0d2354311")}>
        <Link to={props.libraryPath} aria-current={!props.producing ? 'page' : undefined}><SfProjectMessage id="/source_6ab5652fbfff81843dc2bf57" /></Link>
        <Link to={props.productionPath} aria-current={props.producing ? 'page' : undefined}><SfProjectMessage id="/source_6f5d79874bdf61deb4d9daa0" /></Link>
      </nav>
      <label className="adventure-workspace-select"><SfProjectMessage id="/source_cba48705cb6d8af537779b70" params={{p0: (<select aria-label={sfProjectCopy.text("/source_a638c1cfb79aeefb56aa27a5")} value={props.projectId ?? ''} onChange={event => props.onChooseProject(event.target.value)}>
          <option value=""><SfProjectMessage id="/source_c6b2b6e8c8d956769bd1ea58" /></option>
          {props.projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
        </select>)}} /></label>
    </div>
    {props.children}
  </ProductFrame>
}
