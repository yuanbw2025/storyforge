import type { WorldGroup, WorldGroupLink } from '../types/world-group'
import { translateRegisteredContextSource, type RegisteredContextTranslator } from '../../i18n/registered-context-source'

/** The caller supplies already scoped, ordered rows. Protocol IDs stay exact. */
export function formatWorldGroupDirectory(
  groups: readonly Pick<WorldGroup, 'id' | 'name' | 'type' | 'description'>[],
  links: readonly Pick<WorldGroupLink, 'fromGroupId' | 'toGroupId' | 'linkType' | 'name'>[],
  t: RegisteredContextTranslator = translateRegisteredContextSource,
): string {
  if (!groups.length) return [t('worldGroupsHeading'), t('worldGroupsEmptyNote')].join('\n')
  const names = new Map(groups.flatMap(group => group.id == null ? [] : [[group.id, group.name] as const]))
  const lines = groups.map(group => t('worldDirectoryRow', {
    id: String(group.id ?? '?'), name: String(group.name), type: String(group.type),
    description: group.description ? t('worldDirectoryDetail', { text: group.description.slice(0, 180) }) : '',
  }))
  if (links.length) lines.push(t('worldLinksHeading'), ...links.slice(0, 80).map(link => t('worldDirectoryLinkRow', {
    from: String(names.get(link.fromGroupId) ?? `#${link.fromGroupId}`),
    to: String(names.get(link.toGroupId) ?? `#${link.toGroupId}`), type: String(link.linkType),
    name: link.name ? t('worldDirectoryDetail', { text: link.name }) : '',
  })))
  return [t('worldGroupsHeading'), ...lines].join('\n')
}
