import type { LangCode } from '../../i18n/catalog'
import { WORLD_ENGINE_CATALOGS, displayWorldEngine, type WorldEngineKey } from '../../i18n/world-engine'
import { WORLD_PAGES, WORLD_CONTENT_PAGES } from './navigation'
import type { WorldDomainSummary } from '../../lib/world-engine/domain'

/** Canonical IDs, order, routes and metadata remain unchanged. This is display only. */
export function assertWorldNavigationSources(): void {
  const source = WORLD_ENGINE_CATALOGS['zh-CN'] as Record<string, unknown>, expected = new Set<string>()
  for (const page of WORLD_PAGES) {
    for (const [prefix, value] of [['page_', page.label], ['description_', page.description]]) {
      const key = prefix + page.id.replaceAll('-', '_'); expected.add(key)
      if (source[key] !== value) throw new Error(`I18N_WORLD_NAV_SOURCE_STALE:${key}`)
    }
    for (const [id, label] of page.modules ?? []) {
      const key = 'module_' + id.replaceAll('-', '_'); expected.add(key)
      if (source[key] !== label) throw new Error(`I18N_WORLD_NAV_SOURCE_STALE:${key}`)
    }
  }
  for (const key of Object.keys(source).filter(key => /^(page_|description_|module_)/.test(key))) {
    if (!expected.has(key)) throw new Error(`I18N_WORLD_NAV_SOURCE_STALE:${key}`)
  }
}
export function getWorldNavigation(locale: LangCode) {
  assertWorldNavigationSources()
  const pages = WORLD_PAGES.map(page => ({ ...page,
    label: displayWorldEngine(locale, `page_${page.id.replaceAll('-', '_')}` as WorldEngineKey),
    description: displayWorldEngine(locale, `description_${page.id.replaceAll('-', '_')}` as WorldEngineKey),
    modules: page.modules?.map(([id]) => [id, displayWorldEngine(locale, `module_${id.replaceAll('-', '_')}` as WorldEngineKey)] as const),
  }))
  const content = new Set(WORLD_CONTENT_PAGES.map(page => page.id))
  return { pages, contentPages: pages.filter(page => content.has(page.id)), primaryPages: pages.filter(page => !content.has(page.id)) }
}
export function worldDomainLabel(locale: LangCode, domain: Pick<WorldDomainSummary, 'key' | 'label'>): string {
  const key = `domain_${domain.key.replaceAll('-', '_')}` as WorldEngineKey
  if (WORLD_ENGINE_CATALOGS['zh-CN'][key] !== domain.label) throw new Error(`I18N_WORLD_DOMAIN_SOURCE_STALE:${domain.key}`)
  return displayWorldEngine(locale, key)
}
