/**
 * R-E-group-ui-and-divine · 6 月 17 日 E 组收尾
 *
 * E-2: 自适应二级导航不再固定 w-48；紧凑世界起源导航由 compact-workspaces.spec.ts 验证。
 * E-4: 章节编辑器提供完整状态选择器。
 */
import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { CHAPTER_STATUS_VALUES } from '../../src/lib/types/outline'
import { editorUiTextV1 } from '../../src/i18n/editor-ui'

const root = process.cwd()
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8')

describe('R-E-group-ui-and-divine · E 组收尾', () => {
  it('E-2: 自然与人文二级导航使用内容自适应宽度', () => {
    // Story fields now wrap above the editor on phones; real viewport coverage
    // lives in longform-step-quality.spec.ts instead of a fixed class string.
    const files = [
      'src/components/worldview/WorldviewNaturalPanel.tsx',
      'src/components/worldview/WorldviewHumanityPanel.tsx',
    ]
    for (const file of files) {
      const source = read(file)
      expect(source).toMatch(/w-(?:fit|max) min-w-32 max-w-/)
    }
  })

  it('E-4: 章节编辑器提供五种状态并写回 status', () => {
    const editorSource = read('src/components/editor/ChapterEditor.tsx')
    const headerSource = read('src/components/editor/ChapterEditorHeader.tsx')
    expect(editorSource).toContain('<ChapterEditorHeader')
    expect(editorSource).toContain('onStatusChange={status =>')
    expect(editorSource).toContain('void handleStatusChange(status)')
    expect(editorSource).toContain('buildChapterStatusPatchV1(html, wc, status)')
    expect(headerSource).toContain("aria-label={editorUiTextV1(getLang(), 'ChapterEditorHeader_471fa5e0')}")
    expect(editorUiTextV1('zh-CN', 'ChapterEditorHeader_471fa5e0')).toBe('章节状态')
    expect(CHAPTER_STATUS_VALUES).toEqual(['outline', 'draft', 'revised', 'polished', 'final'])
    expect(headerSource).toContain('CHAPTER_STATUS_VALUES.map(')
    expect(headerSource).toContain('onStatusChange(event.target.value as ChapterStatus)')
  })
})
