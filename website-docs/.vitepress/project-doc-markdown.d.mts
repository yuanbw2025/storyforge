/* eslint no-unused-vars: "off" -- Ambient type signatures have no runtime variable uses. */
import type { createMarkdownRenderer } from 'vitepress'
import type { DocLocale } from './project-doc-copy.mjs'

export function documentPathLocale(relativePath?: string): DocLocale
export function installProjectDocMarkdown(md: Awaited<ReturnType<typeof createMarkdownRenderer>>, text: (locale: DocLocale, key: 'copy') => string, compatibility?: { sources: Array<{source: string; headings: Array<{anchor: string; aliases: string[]}>}> }): void
