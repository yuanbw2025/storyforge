import fs from 'node:fs'
import ts from 'typescript'
import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { displayMasterUI } from '../../src/i18n/master-ui'
import { COMPANION_POSES, companionPoseLabel } from '../../src/components/agent/CompanionPortrait'

const files = [
  'src/components/agent/ChatCopilotPanel.tsx',
  'src/components/agent/CandidateDraftEditor.tsx',
  'src/components/agent/CreativeArtifactSummary.tsx',
  'src/components/agent/CopilotGenerationStatus.tsx',
  'src/components/worldview/StoryCorePanel.tsx',
  'src/components/worldview/WorldviewReadBoundary.tsx',
  'src/components/shared/AIFieldModeTabs.tsx',
  'src/components/agent/LegacySettingHistory.tsx',
  'src/components/agent/MasterFailure.tsx',
  'src/components/agent/MasterMessageText.tsx',
  'src/components/agent/CompanionSettings.tsx',
  'src/components/agent/HarnessEvidencePanel.tsx',
  'src/components/shared/PromptInfluenceInfo.tsx',
  'src/components/agent/useCompanionVoice.ts',
  'src/stores/companion.ts',
  'src/lib/longform-voice/contract.ts',
  'src/lib/longform-voice/session.ts',
  'src/components/longform/LongformAgentProgress.tsx',
  'src/lib/agent/longform-progress.ts',
  'src/lib/agent/legacy-setting-history.ts',
]
it('keeps maintained shell text in resources and owned backend failures behind finite identities', () => {
  for (const file of files) {
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    const violations: string[] = []
    const record = (node: ts.Node) => violations.push(`${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}: ${node.getText(source)}`)
    const visit = (node: ts.Node) => {
      if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) && /\p{Script=Han}/u.test(node.text)) record(node)
      if (ts.isJsxText(node) && /[A-Za-z]/.test(node.text)) record(node)
      if (ts.isJsxAttribute(node) && ['title', 'placeholder', 'aria-label'].includes(node.name.getText(source)) && node.initializer && ts.isStringLiteral(node.initializer) && /\p{Letter}/u.test(node.initializer.text)) record(node)
      if (ts.isNewExpression(node) && node.expression.getText(source) === 'Error') record(node)
      ts.forEachChild(node, visit)
    }
    visit(source); expect(violations, file).toEqual([])
  }
})
it('projects all six canonical portrait states without changing source labels, pose identities or image coordinates', () => {
  for (const [pose, value] of Object.entries(COMPANION_POSES)) {
    const key = pose as keyof typeof COMPANION_POSES
    expect(displayMasterUI('zh-CN', `pose_${key}`)).toBe(value.label)
    for (const locale of SUPPORTED_LOCALES) {
      const native = companionPoseLabel(locale, key)
      expect(native.trim()).not.toBe('')
      if (locale !== 'zh-CN') expect(native).not.toMatch(/\p{Script=Han}/u)
    }
  }
})
it('keeps native error and master presenters passive so compiled leaf chunks cannot initialize stores through their base class', () => {
  const allowed = new Set(['./catalog', './types', './domain-error', './core', './project-copy-value', './inspiration-ui', './character-authoring-source', './prose-authoring-source', './world-field-labels', './world-field-generation-catalogs', './master-ui', './story-core-presentation', './story-arc-generation-source', './prompt-library', '../lib/agent/harness-evidence', './content-signature.mjs', './message-contract.mjs', '@noble/hashes/sha2.js'])
  for (const file of ['project-copy-value', 'inspiration-ui', 'character-authoring-source', 'prose-authoring-source', 'world-field-labels', 'world-field-generation-catalogs', 'story-arc-generation-source', 'domain-error', 'master-ui', 'master-ui-errors', 'voice-errors', 'master-message-presentation', 'master-budget-messages', 'master-evidence', 'prompt-evidence', 'prompt-library', 'prompt-library-labels', 'master-candidate-label', 'story-core-presentation']) {
    const source = ts.createSourceFile(file, fs.readFileSync(`src/i18n/${file}.ts`, 'utf8'), ts.ScriptTarget.Latest, true)
    for (const node of source.statements.filter(ts.isImportDeclaration)) {
      if (node.importClause?.isTypeOnly) continue
      const path = (node.moduleSpecifier as ts.StringLiteral).text
      if (file === 'project-copy-value' && path === './domain-error.js') {
        const resolved = ts.resolveModuleName(path, `src/i18n/${file}.ts`, {
          module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext,
        }, ts.sys).resolvedModule
        expect(resolved?.resolvedFileName).toBe('src/i18n/domain-error.ts')
        continue
      }
      expect(allowed.has(path) || /^\.\/domains\/(master-ui|inspiration-ui|voice-errors|prose-generation|prose-authoring|prompt-library|character-authoring|world-field-generation|story-arc-generation)\/[^/]+\.json$/.test(path), `${file}: ${path}`).toBe(true)
    }
  }
  const evidence = ts.createSourceFile('harness-evidence.ts', fs.readFileSync('src/lib/agent/harness-evidence.ts', 'utf8'), ts.ScriptTarget.Latest, true)
  expect(evidence.statements.filter(ts.isImportDeclaration).every(node => node.importClause?.isTypeOnly)).toBe(true)
})
