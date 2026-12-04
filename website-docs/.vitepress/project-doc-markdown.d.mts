/* eslint no-unused-vars: "off" -- Ambient type signatures have no runtime variable uses. */
import type { createMarkdownRenderer } from 'vitepress'
import type { LangCode } from '../../src/i18n/catalog'

export function documentPathLocale(relativePath?: string): LangCode
export function installProjectDocMarkdown(md: Awaited<ReturnType<typeof createMarkdownRenderer>>, text: (locale: LangCode, key: 'copy') => string, compatibility?: { sources: Array<{source: string; headings: Array<{anchor: string; aliases: string[]}>}> }): void
