import { adventurePages } from '../../i18n/adventure-navigation'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ADVENTURE_AUTHOR_PAGES, textGameAuthorSectionId } from '../../components/text-game/author-navigation'
import { TOWN_PAGES } from '../../components/ai-town/author-navigation'
import { AVG_PAGES } from '../../components/avg/navigation'
import { CHAT_PAGES } from '../../components/character-interaction/navigation'
import { TTRPG_PAGES } from '../../components/ttrpg/author-navigation'
import { characterChatPath } from '../character-interaction/navigation'
import { COMIC_PAGES, comicPagePath } from '../../components/comic/navigation'
import {
  LONGFORM_MODES, LONGFORM_SECTIONS, LONGFORM_SETTINGS, LONGFORM_STEPS,
  LONGFORM_VERSIONS, longformWorkspacePath,
} from '../../components/longform/navigation'
import { MOTION_PAGES, motionPagePath } from '../../components/motion-drama/navigation'
import { SCREENPLAY_PAGES, screenplayPagePath } from '../../components/screenplay/navigation'
import { SHORTFORM_PAGES, shortformPagePath } from '../../components/short-novel/navigation'
import { WORLD_PAGES, worldModulePath, worldPagePath } from '../../components/world-engine/navigation'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { readMountedProjectSection } from '../workspace/mounted-project-section'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { mcpUnavailable, readAuthorizedWorkspace, workspaceProduct, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type ProjectSection = { id: string; label: string; path: string }

function fromPages(pages: readonly (readonly [string, string, ...string[]])[], pathFor: (page: string) => string): ProjectSection[] {
  return pages.filter(([id]) => id !== 'library').map(([id, label]) => ({ id, label, path: pathFor(id) }))
}

function longformSections(owner: Owner): ProjectSection[] {
  const { projectId } = owner.scope
  const steps = LONGFORM_STEPS.flatMap(step => step.modules)
    .filter(([id]) => id !== 'world-overview' || owner.project.enableMultiWorld)
  const panels = [...steps, ...LONGFORM_VERSIONS, ...LONGFORM_SETTINGS, ['import-doc', getProjectCopy().text('/source_7b6e9c534654f0e0728fc6d8')] as const]
    .map(([id, label]) => ({ id, label, path: longformWorkspacePath(projectId, id) }))
  const worldSections = LONGFORM_SECTIONS
    .filter(([id]) => id === 'derive' || id === 'community')
    .map(([id, label]) => ({ id, label, path: longformWorkspacePath(projectId, 'info', { section: id }) }))
  const modes = LONGFORM_MODES
    .filter(([id]) => id === 'agent' || id === 'nodes' && evaluateCurrentProductEntryV1('authoring.nodes').visible)
    .map(([mode, label]) => ({
      id: mode === 'nodes' ? 'visual-workflows' : mode,
      label,
      path: longformWorkspacePath(projectId, mode === 'nodes' ? 'visual-workflows' : 'info', { mode }),
    }))
  return [...panels, ...worldSections, ...modes]
}

function workbenchSections(owner: Owner): ProjectSection[] {
  const { projectId, workId } = owner.scope
  const authorPath = (base: string, page: string) => `/${base}/${page}?project=${projectId}&work=${workId}`
  switch (workspaceProduct(owner)) {
    case 'upper.avg': return fromPages(AVG_PAGES, page => authorPath('avg', page))
    case 'upper.ai-town': return fromPages(TOWN_PAGES, page => authorPath('town', page))
    case 'upper.ttrpg': return fromPages(TTRPG_PAGES, page => authorPath('ttrpg', page))
    case 'upper.character-interaction': return fromPages(CHAT_PAGES, page => characterChatPath(page, owner.scope))
    case 'independent.longform': return longformSections(owner)
    case 'independent.shortform': return fromPages(SHORTFORM_PAGES, page => shortformPagePath(page, projectId, workId))
    case 'independent.screenplay': return fromPages(SCREENPLAY_PAGES, page => screenplayPagePath(page, workId))
    case 'independent.comic': return fromPages(COMIC_PAGES, page => comicPagePath(page, workId))
    case 'independent.motion-drama': return fromPages(MOTION_PAGES, page => motionPagePath(page, workId))
    case 'world-engine': return WORLD_PAGES.filter(page => page.id !== 'worlds').flatMap(page =>
      page.modules?.map(([id, label]) => ({ id, label, path: worldModulePath(projectId, id) }))
        ?? { id: page.id, label: page.label, path: worldPagePath(page.id, projectId) })
    default: throw mcpUnavailable()
  }
}

function projectSections(owner: Owner) {
  const sections = workbenchSections(owner)
  const product = workspaceProduct(owner)
  const { projectId, workId } = owner.scope
  const query = new URLSearchParams({ project: String(projectId), work: String(workId) })
  if (product === 'world-engine' && evaluateCurrentProductEntryV1('upper.text-adventure').enterable) {
    const localized = adventurePages()
    for (const [page] of ADVENTURE_AUTHOR_PAGES) {
      const id = textGameAuthorSectionId(false, page)
      if (id) sections.push({ id, label: getProjectCopy().text('/source_f69f045e3375532dede87c07', { p0: localized[page].label }), path: '/adventure/' + page + '?' + query })
    }
  }
  if ((product === 'world-engine' || product === 'independent.longform' || product === 'independent.shortform')
    && evaluateCurrentProductEntryV1('upper.text-open-world').enterable) {
    query.set('mode', 'production')
    sections.push({ id: textGameAuthorSectionId(true, 'runtime')!, label: getProjectCopy().text('/source_f6078f1c62cc39d7906fa78d'), path: '/openworld/runtime?' + query })
  }
  return sections
}

export function listMcpProjectSections(owner: Owner) {
  const sections = projectSections(owner)
  const selected = readMountedProjectSection(owner.scope)
  return { sections, activeSection: sections.find(section => section.id === selected) ?? null }
}

export function resolveMcpProjectSection(owner: Owner, id: string) {
  const section = projectSections(owner).find(candidate => candidate.id === id)
  if (!section) throw mcpUnavailable()
  return section
}

export async function verifyMcpProjectSection(auth: McpAuthorization, owner: Owner, section: ProjectSection, isOpen: () => boolean) {
  const deadline = performance.now() + 8_000
  const matches = () => isOpen() && readMountedProjectSection(owner.scope) === section.id
  while (!auth.signal.aborted && isOpen() && !matches() && performance.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  await readAuthorizedWorkspace(auth)
  const sectionOpened = matches()
  return sectionOpened
    ? { state: 'completed' as const, result: { ...section, projectId: owner.scope.projectId, sectionOpened } }
    : { state: 'needs_verification' as const,
      result: { ...section, projectId: owner.scope.projectId, sectionOpened },
      message: 'The connected window did not confirm the selected native project section.' }
}
