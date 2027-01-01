import console from 'node:console'
import process from 'node:process'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const activeRootDocuments = [
  'AGENTS.md',
  'CHANGELOG.md',
  'CLAUDE.md',
  'CONTRIBUTING.md',
  'README.md',
  'README.en.md',
  'README.fr.md',
  'README.de.md',
  'README.it.md',
  'README.es.md',
  'README.pt.md',
  'README.ja.md',
  'README.ko.md',
  'SECURITY.md',
  'SECURITY.de.md',
  'SECURITY.es.md',
  'SECURITY.fr.md',
  'SECURITY.it.md',
  'SECURITY.zh-CN.md',
]

const activeDocs = [
  'docs/README.md',
  'docs/PROJECT-MASTER-CHARTER.md',
  'docs/DOCUMENT-AUTHORITY.md',
  'docs/CONTEXT-ROUTING.md',
  'docs/ARCHITECTURE.md',
  'docs/DATA-GOVERNANCE.md',
  'docs/HARNESS-QUALITY-STANDARD.md',
  'docs/ENGINEERING-QUALITY-STANDARD.md',
  'docs/COLLAB-WORKFLOW.md',
  'docs/LOCAL-API-CONFIG.md',
  'docs/ROADMAP.md',
  'docs/AI-FUNCTIONS-MANUAL.generated.md',
  'docs/AI-FUNCTIONS-MANUAL.semantic.md',
  'docs/AI-FUNCTIONS-MANUAL.generated.en.md',
  'docs/AI-FUNCTIONS-MANUAL.generated.fr.md',
  'docs/AI-FUNCTIONS-MANUAL.generated.de.md',
  'docs/AI-FUNCTIONS-MANUAL.generated.it.md',
  'docs/AI-FUNCTIONS-MANUAL.generated.es.md',
  'docs/AI-FUNCTIONS-MANUAL.semantic.en.md',
  'docs/AI-FUNCTIONS-MANUAL.semantic.fr.md',
  'docs/AI-FUNCTIONS-MANUAL.semantic.de.md',
  'docs/AI-FUNCTIONS-MANUAL.semantic.it.md',
  'docs/AI-FUNCTIONS-MANUAL.semantic.es.md',
  'docs/guides/CLIENT-DISTRIBUTION.en.md',
  'docs/guides/CLIENT-DISTRIBUTION.fr.md',
  'docs/guides/CLIENT-DISTRIBUTION.de.md',
  'docs/guides/CLIENT-DISTRIBUTION.it.md',
  'docs/guides/CLIENT-DISTRIBUTION.es.md',
  'docs/roadmap/internationalization-ai-manual-manifest.json',
  'docs/roadmap/internationalization-ai-semantic-guide-manifest.json',
  'docs/roadmap/internationalization-client-distribution-guide-manifest.json',
  'docs/roadmap/internationalization-release-4.0.15-manifest.json',
  'docs/roadmap/internationalization-release-4.0.14-manifest.json',
  'docs/roadmap/internationalization-release-4.0.13-manifest.json',
  'docs/roadmap/internationalization-narration-preview-guide-manifest.json',
  'docs/roadmap/internationalization-showcase-guide-manifest.json',
  'docs/roadmap/internationalization-srd-attribution-guide-manifest.json',
  'docs/roadmap/internationalization-ttrpg-originals-guide-manifest.json',
  'docs/MEMORY-WORKSPACE-GUIDE.de.md',
  'docs/MEMORY-WORKSPACE-GUIDE.en.md',
  'docs/MEMORY-WORKSPACE-GUIDE.es.md',
  'docs/MEMORY-WORKSPACE-GUIDE.fr.md',
  'docs/MEMORY-WORKSPACE-GUIDE.it.md',
  'docs/roadmap/internationalization-atlas-art-guide-manifest.json',
  'docs/roadmap/internationalization-atlas-study-guide-manifest.json',
  'docs/roadmap/internationalization-avg-local-audio-guide-manifest.json',
  'docs/roadmap/internationalization-avg-local-foreground-guide-manifest.json',
  'docs/roadmap/internationalization-avg-local-music-guide-manifest.json',
  'docs/roadmap/internationalization-avg-local-voice-guide-manifest.json',
  'docs/roadmap/internationalization-companion-guide-manifest.json',
  'docs/roadmap/internationalization-feedback-service-guide-manifest.json',
  'docs/roadmap/internationalization-local-account-guide-manifest.json',
  'docs/roadmap/internationalization-memory-workspace-guide-manifest.json',
  'docs/roadmap/internationalization-paper-fonts-guide-manifest.json',
  'docs/roadmap/internationalization-prototype-license-guide-manifest.json',
  'docs/roadmap/internationalization-security-policy-guide-manifest.json',
  'docs/roadmap/internationalization-ttrpg-local-tts-guide-manifest.json',
  'docs/roadmap/internationalization-ui-preview-guide-manifest.json',
  'docs/roadmap/internationalization-map-study-media-manifest.json',
  'docs/CONSISTENCY-COVERAGE-MAP.md',
  'docs/MEMORY-WORKSPACE-GUIDE.md',
  'docs/assets/support/afdian-aloneone.jpeg',
  'docs/assets/readme/home-current.png',
  'docs/assets/readme/longform-create-current.png',
  'docs/assets/readme/longform-outline-current.png',
  'docs/assets/readme/ttrpg-current.png',
  'docs/assets/readme/data-current.png',
  'docs/guides/I18N.md',
  'docs/guides/CLIENT-DISTRIBUTION.md',
  'docs/products/README.md',
  'docs/products/LONGFORM-AND-NODE.md',
  'docs/products/INDEPENDENT-CREATION.md',
  'docs/products/MOTION-DRAMA.md',
  'docs/products/WORLD-ENGINE.md',
  'docs/products/UPPER-PRODUCTS.md',
  'docs/products/TTRPG-AI-KP.md',
  'docs/roadmap/TTRPG-DEVELOPMENT-PLAN.md',
  'docs/products/TEXT-ADVENTURE.md',
  'docs/products/AVG.md',
  'docs/products/avg-production/README.md',
  'docs/products/avg-production/01-AGENT-SKILLS-AND-ARTIFACTS.md',
  'docs/products/avg-production/02-SYSTEMS-AND-RUNTIME.md',
  'docs/products/avg-production/03-MEDIA-PRODUCTION-AND-BINDING.md',
  'docs/products/avg-production/04-QUALITY-REPAIR-AND-FIRST-SCENE.md',
  'docs/products/text-adventure-production/README.md',
  'docs/products/text-adventure-production/01-DELIVERY-CONTRACT.md',
  'docs/products/text-adventure-production/02-AGENT-TEAM-AND-SKILLS.md',
  'docs/products/text-adventure-production/03-SOURCE-SUFFICIENCY-AND-ADAPTATION.md',
  'docs/products/text-adventure-production/04-STORY-TO-QUEST-AND-SCENE.md',
  'docs/products/text-adventure-production/05-PRODUCTION-DAG-AND-ARTIFACTS.md',
  'docs/products/text-adventure-production/06-RUNTIME-MEDIA-PLAYER-AND-DISTRIBUTION.md',
  'docs/products/text-adventure-production/07-QUALITY-EVAL-AND-ACCEPTANCE.md',
  'docs/products/text-adventure-production/08-IMPLEMENTATION-AND-DELIVERY-PLAN.md',
  'docs/products/text-adventure-production/09-MEDIA-AUTHORING-AND-REVISION.md',
  'docs/products/text-adventure-production/10-MEDIA-QUALITY-AND-BINDING.md',
  'docs/products/text-adventure-production/11-HUMAN-VISUAL-REVIEW-AND-RECOMMENDATION.md',
  'docs/products/text-adventure-production/12-PRODUCT-PACKAGE-IMPORT-AND-COMMUNITY-CANDIDATE.md',
  'docs/products/text-adventure-production/13-FIRST-FLAGSHIP-PRODUCTION-AND-SHOWCASE.md',
  'docs/products/TEXT-OPEN-WORLD-VISION-AND-EVOLUTION.md',
  'docs/products/TEXT-OPEN-WORLD-PRODUCT-ARCHITECTURE.md',
  'docs/products/TEXT-OPEN-WORLD-NARRATIVE-BASE-ARCHITECTURE.md',
  'docs/products/TEXT-OPEN-WORLD-SALT-RIDGE-BRIEF.md',
  'docs/roadmap/README.md',
  'docs/roadmap/INTERNATIONALIZATION-IMPLEMENTATION-PLAN.md',
  'docs/roadmap/internationalization-work-matrix.json',
  'docs/roadmap/internationalization-artifact-captions-manifest.json',
  'docs/roadmap/internationalization-builtin-prompt-manifest.json',
  'docs/roadmap/internationalization-novel-prompt-manifest.json',
  'docs/roadmap/internationalization-player-error-manifest.json',
  'docs/roadmap/internationalization-preview-catalog-manifest.json',
  'docs/roadmap/internationalization-readme-manifest.json',
  'docs/roadmap/internationalization-reference-plugin-manifest.json',
  'docs/roadmap/internationalization-source-label-manifest.json',
  'docs/roadmap/internationalization-world-rule-source-manifest.json',
  'docs/roadmap/internationalization-chat-action-instructions.json',
  'docs/roadmap/internationalization-fact-predicate-copy-manifest.json',
  'docs/roadmap/internationalization-native-navigation-manifest.json',
  'docs/roadmap/internationalization-node-catalog-copy-manifest.json',
  'docs/roadmap/internationalization-preset-copy-manifest.json',
  'docs/roadmap/internationalization-provider-model-copy-manifest.json',
  'docs/roadmap/internationalization-public-media-manifest.json',
  'docs/roadmap/internationalization-registry-field-captions-manifest.json',
  'docs/roadmap/internationalization-shared-captions-codex-manifest.json',
  'docs/roadmap/internationalization-shared-captions-work-manifest.json',
  'docs/roadmap/internationalization-skill-copy-manifest.json',
  'docs/roadmap/internationalization-source-index/ai-context-governance.json',
  'docs/roadmap/internationalization-source-index/application.json',
  'docs/roadmap/internationalization-source-index/assets-examples-packages.json',
  'docs/roadmap/internationalization-source-index/engineering-documents.json',
  'docs/roadmap/internationalization-source-index/github-and-distribution.json',
  'docs/roadmap/internationalization-source-index/index.json',
  'docs/roadmap/internationalization-source-index/language-resources.json',
  'docs/roadmap/internationalization-source-index/native-clients.json',
  'docs/roadmap/internationalization-source-index/public-knowledge-base.json',
  'docs/roadmap/internationalization-source-index/root-and-other.json',
  'docs/roadmap/internationalization-source-index/tests-and-fixtures.json',
  'docs/roadmap/internationalization-source-index/tooling-services.json',
  'docs/roadmap/internationalization-source-index/website-and-preview.json',
  'docs/roadmap/CHARACTER-CHAT-DEVELOPMENT-PLAN.md',
  'docs/roadmap/COMMUNITY-WORKS-LIBRARY-PLAN.md',
  'docs/roadmap/CODEX-PROVIDER.md',
  'docs/roadmap/PLUGIN-WORKSHOP-V1.md',
  'docs/guides/PLUGIN-DEVELOPMENT.md',
  'docs/roadmap/TEXT-OPEN-WORLD-IMPLEMENTATION-PLAN.md',
  'docs/roadmap/TEXT-OPEN-WORLD-WORK-PACKAGE-CARDS.md',
  'docs/roadmap/AVG-IMPLEMENTATION-PLAN.md',
  'docs/roadmap/AVG-WORK-PACKAGE-CARDS.md',
  'docs/roadmap/CAPABILITY-BASELINE.md',
  'docs/roadmap/LONGFORM-SYSTEM-FICTION-QUALITY-PLAN.md',
  'docs/roadmap/LONGFORM-STEP-STABILITY-PLAN.md',
  'docs/roadmap/longform-step-stability-matrix.json',
  'docs/roadmap/INDEPENDENT-CREATION-DEVELOPMENT-PLAN.md',
  'docs/roadmap/SHORT-NOVEL-DEVELOPMENT-PLAN.md',
  'docs/roadmap/NOVEL-TO-SCREENPLAY-DEVELOPMENT-PLAN.md',
  'docs/roadmap/NOVEL-TO-COMIC-DEVELOPMENT-PLAN.md',
  'docs/roadmap/MOTION-DRAMA-PREPRODUCTION-DEVELOPMENT-PLAN.md',
  'docs/roadmap/MOTION-DRAMA-CONTENT-PRODUCTION-FLOW.md',
  'docs/roadmap/INDEPENDENT-CREATION-PLAN-AUDIT.md',
  'docs/roadmap/MOTION-DRAMA-PLAN-AUDIT.md',
  'docs/roadmap/COMPLETED.md',
  'docs/audits/CURRENT-ARCHITECTURE-AUDIT-20260903.md',
  'docs/audits/PROJECT-QUALITY-AUDIT-20261029-ARCHIVE.md',
  'docs/audits/evidence/quality-audit-20261029/original-task-plan.json',
  'docs/audits/NOVEL-PROMPT-CRAFT-20260927.md',
  'docs/audits/SYSTEM-FICTION-Q01-BASELINE.md',
  'docs/audits/SYSTEM-FICTION-Q02-TECHNIQUE-CARDS.md',
  'docs/audits/TEXT-OPEN-WORLD-CAPABILITY-AUDIT-20260906.md',
  'docs/audits/TEXT-OPEN-WORLD-PR134-STAGE-SUMMARY-20261026.md',
  'docs/audits/TTRPG-DELIVERY-20261027.md',
  'docs/audits/GAME-PRODUCT-LIFECYCLE-COMPLETENESS-REVIEW-20260927.md',
  'docs/audits/AVG-PRODUCTION-RESEARCH-20261013.md',
  'docs/audits/AVG-PROFESSIONAL-METHODS-20261013.md',
  'docs/audits/evidence/avg-scenes-20261013/public-frame-observations.json',
  'docs/audits/evidence/avg-final-acceptance-20261026/acceptance-receipt.json',
  'docs/audits/AVG-SYSTEMS-AND-MEDIA-RESEARCH-20261013.md',
  'docs/audits/evidence/avg-systems-media-20261013/official-manual-observation.json',
  'docs/ttrpg/licenses/SRD-5.2.1-CC-BY-4.0.md',
  'docs/ttrpg/licenses/SRD-5.2.1-CC-BY-4.0.de.md',
  'docs/ttrpg/licenses/SRD-5.2.1-CC-BY-4.0.en.md',
  'docs/ttrpg/licenses/SRD-5.2.1-CC-BY-4.0.es.md',
  'docs/ttrpg/licenses/SRD-5.2.1-CC-BY-4.0.fr.md',
  'docs/ttrpg/licenses/SRD-5.2.1-CC-BY-4.0.it.md',
]

const failures = []
const activeSet = new Set(activeDocs)
const publicReadmes = activeRootDocuments.filter(file => /^README(?:\.[a-z]+)?\.md$/.test(file))
const canonicalStageNames = ['S1 世界封存', 'S2 产品定向', 'S3 产品执行']
const canonicalStageDocuments = [
  'AGENTS.md',
  'CLAUDE.md',
  'docs/PROJECT-MASTER-CHARTER.md',
  'docs/ARCHITECTURE.md',
  'docs/DATA-GOVERNANCE.md',
  'docs/HARNESS-QUALITY-STANDARD.md',
  'docs/products/UPPER-PRODUCTS.md',
]
const retiredStageTitles = [
  '阶段一：世界引擎',
  '阶段二：用户交互与发指令',
  '阶段三：产品执行与交付',
  '阶段一 · 世界引擎',
  '阶段二 · 用户交互与发指令',
  '阶段三 · 产品执行与交付',
]
const canonicalStageHandoffs = [
  {
    file: 'docs/PROJECT-MASTER-CHARTER.md',
    required: [
      'S1 -->|"可引用的 WorldRelease 身份与能力画像"| S2',
      'S2 -->|"开始授权 + WorldReference + ConfirmedProductBrief + ProductSourcePlan"| S3',
    ],
  },
  {
    file: 'docs/products/UPPER-PRODUCTS.md',
    required: [
      'W -->|"可引用 WorldRelease"| R',
      'A -->|"WorldReference + ConfirmedProductBrief + ProductSourcePlan"| P',
    ],
  },
  {
    file: 'docs/ARCHITECTURE.md',
    required: [
      'WR -->|"用户选定版本后生成并校验"| RF',
      'I -->|"用户明确开始\\nWorldReference + Brief + SourcePlan"| P',
    ],
  },
]

for (const file of publicReadmes) {
  const absolute = path.join(root, file)
  if (!fs.existsSync(absolute)) continue
  const source = fs.readFileSync(absolute, 'utf8')
  const navigation = source.match(/<!-- readme-languages:start -->([\s\S]*?)<!-- readme-languages:end -->/)
  if (!navigation) {
    failures.push(`missing README language navigation: ${file}`)
    continue
  }
  const targets = [...navigation[1].matchAll(/\[[^\]]+\]\(\.\/([^)]*)\)/g)].map(match => match[1])
  if (targets.length !== publicReadmes.length || publicReadmes.some(target => !targets.includes(target))) {
    failures.push(`incomplete README language navigation: ${file}`)
  }
}

// Check deployable repository files, including new source; local ignored archives are not authority.
const repositoryDocs = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z', '--', 'docs'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean)

for (const file of [...activeRootDocuments, ...activeDocs]) {
  if (!fs.existsSync(path.join(root, file))) failures.push(`missing active document: ${file}`)
}

for (const file of canonicalStageDocuments) {
  const absolute = path.join(root, file)
  if (!fs.existsSync(absolute)) continue
  const source = fs.readFileSync(absolute, 'utf8')
  for (const stageName of canonicalStageNames) {
    if (!source.includes(stageName)) failures.push(`canonical stage name missing: ${file} -> ${stageName}`)
  }
  for (const retiredTitle of retiredStageTitles) {
    if (source.includes(retiredTitle)) failures.push(`retired stage title restored: ${file} -> ${retiredTitle}`)
  }
}

for (const { file, required } of canonicalStageHandoffs) {
  const source = fs.readFileSync(path.join(root, file), 'utf8')
  for (const snippet of required) {
    if (!source.includes(snippet)) failures.push(`canonical stage handoff missing: ${file} -> ${snippet}`)
  }
}

const masterCharter = fs.readFileSync(path.join(root, 'docs/PROJECT-MASTER-CHARTER.md'), 'utf8')
for (const stageStep of ['S3.1 生产', 'S3.2 验收', 'S3.3 发布', 'S3.4 运行与演化']) {
  if (!masterCharter.includes(stageStep)) failures.push(`master charter missing product-execution locator: ${stageStep}`)
}

for (const file of repositoryDocs) {
  if (!activeSet.has(file)) failures.push(`unregistered file in active docs library: ${file}`)
}

const markdownLink = /\[[^\]]+\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g
for (const file of [...activeRootDocuments, ...activeDocs]) {
  const absolute = path.join(root, file)
  if (!fs.existsSync(absolute) || path.extname(file) !== '.md') continue
  const source = fs.readFileSync(absolute, 'utf8')
  for (const match of source.matchAll(markdownLink)) {
    const target = match[1]
    if (/^(?:https?:|mailto:|#)/.test(target)) continue
    const clean = decodeURIComponent(target.split('#')[0])
    if (!clean) continue
    if (!fs.existsSync(path.resolve(path.dirname(absolute), clean))) {
      failures.push(`broken active-document link: ${file} -> ${target}`)
    }
  }
}

const archivedAuthority =
  /MASTER-BLUEPRINT|ROADMAP-LEGACY|FEATURE-GUIDE|docs\/(?:refactor|completion|text-game|pitch|brand|evals|product-platform|readme|adr|archive)\//
const archivedAssetReference = /docs\/assets\/(?!support\/afdian-aloneone\.jpeg|readme\/(?:home-current|longform-create-current|longform-outline-current|ttrpg-current|data-current)\.png)/
for (const file of [...activeRootDocuments, ...activeDocs]) {
  if (
    file === 'CHANGELOG.md' ||
    file === 'docs/DOCUMENT-AUTHORITY.md' ||
    file.startsWith('docs/audits/')
  ) {
    continue
  }
  const absolute = path.join(root, file)
  if (!fs.existsSync(absolute) || path.extname(file) !== '.md') continue
  const source = fs.readFileSync(absolute, 'utf8')
  if (archivedAuthority.test(source) || archivedAssetReference.test(source)) {
    failures.push(`active document references archived authority: ${file}`)
  }
}

const authorityPath = path.join(root, 'docs', 'DOCUMENT-AUTHORITY.md')
if (fs.existsSync(authorityPath)) {
  const authority = fs.readFileSync(authorityPath, 'utf8')
  for (const file of activeDocs) {
    if (!authority.includes(file.replace(/^docs\//, '')) && !authority.includes(file)) {
      failures.push(`DOCUMENT-AUTHORITY.md does not register: ${file}`)
    }
  }
  for (const marker of [
    'https://www.kdocs.cn/mine/556058861849',
    'https://www.kdocs.cn/l/cidJLBJJTi03',
    'https://www.kdocs.cn/l/chgdLLD82FoA',
    '80992125d26a4692b1a01537c568fd4a7f7ea90bf8acce57ee546a9ce12710ae',
  ]) {
    if (!authority.includes(marker)) failures.push(`archive evidence missing from authority: ${marker}`)
  }
}

if (failures.length) {
  console.error('document authority check failed:')
  for (const failure of failures) console.error(`- ${failure}`)
  process.exit(1)
}

console.log(`document authority check passed: ${activeDocs.length} governed docs, no stale files or links`)
