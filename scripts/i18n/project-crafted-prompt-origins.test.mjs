import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { craftedPromptOrigins, assertStaticCraftFactory } from './project-crafted-prompt-origins.mjs'

/** @param {string | Buffer} text */
const sha = text => createHash('sha256').update(text).digest('hex')
function fixture(extra = '') {
  const source = `const CRAFT_SYSTEM='固定规范';
function craft(spec:any){return {assetId:\`CRAFT-\${spec.id}\`,scope:'system',moduleKey:spec.moduleKey,
 name:\`工坊｜\${spec.name}\`,description:spec.description,systemPrompt:CRAFT_SYSTEM,
 userPromptTemplate:\`\${spec.task}\\n【材料】\${spec.inputLabel}{{text}}\`,
 variableBindings:[{variable:'text',label:spec.inputLabel,placeholder:spec.placeholder}],isActive:false}}
export const CRAFT_PROMPT_SEEDS=[craft({id:'ONE',moduleKey:'novel',name:'固定任务',description:'功能说明',task:'完整任务',inputLabel:'输入材料',placeholder:'项目示例'${extra}})]`
  const seed = { assetId: 'CRAFT-ONE', scope: 'system', moduleKey: 'novel', name: '工坊｜固定任务', description: '功能说明',
    systemPrompt: '固定规范', userPromptTemplate: '完整任务\n【材料】输入材料{{text}}',
    variableBindings: [{ variable: 'text', label: '输入材料', placeholder: '项目示例' }], isActive: false }
  const native = { ...seed, name: 'Workshop | Task', description: 'Description', systemPrompt: 'Fixed contract',
    userPromptTemplate: 'Complete task\nInput {{text}}', variableBindings: [{ variable: 'text', label: 'Input', placeholder: 'Example' }] }
  /** @type {(Omit<typeof seed, 'userPromptTemplate'> & {userPromptTemplate?: string})[]} */
  const cells = [seed, ...Array.from({ length: 5 }, () => structuredClone(native))]
  /** @type {import('./translation-table.mjs').TranslationRow} */
  const row = ['prompts', '/CRAFT-ONE', ...cells]
  return { root: process.cwd(), source, templates: [{ seed, hash: 'a'.repeat(64) }],
    rows: new Map([['CRAFT-ONE', row]]), cells }
}

test('compiled factory origins restore every field and project complete native instruction fields', async () => {
  const input = fixture(), result = await craftedPromptOrigins(input)
  assert.equal(result.remaining.length, 0)
  assert.equal(result.compilerTrace.templates, 1)
  assert.equal(result.compilerTrace.fullCompiledContentRestoredExactly, true)
  const label = result.bindings.find(b => b.textHash === sha('输入材料'))
  assert.ok(label)
  assert.ok(label.projections.some(p => p.property === '/variableBindings/0/label'))
  assert.ok(label.projections.some(p => p.property === '/userPromptTemplate'))
  const instruction = label.projections.find(p => p.property === '/userPromptTemplate')
  const fixtureInstruction = input.cells[1].userPromptTemplate
  assert.ok(instruction && fixtureInstruction)
  assert.equal(instruction.localeValueHashes.en, sha(fixtureInstruction))
  assert.ok(result.bindings.every(b => b.projections.every(p => p.valueRole === 'compiled-native-field')))
})

test('equal unused source text does not inherit another origin binding', async () => {
  const result = await craftedPromptOrigins(fixture(",unused:'固定任务'"))
  assert.equal(result.remaining.length, 1)
  assert.equal(result.bindings.filter(b => b.textHash === sha('固定任务')).length, 1)
})

test('only reviewed literal data and the closed factory can execute; missing or stale resource fields reject', async () => {
  const input = fixture()
  for (const source of [
    "import {readFileSync} from 'node:fs';" + input.source,
    input.source + '\nfetch("https://invalid.example")',
    input.source.replace('description:spec.description', 'description:readSecret()'),
    input.source.replace("name:'固定任务'", 'name:externalValue'),
    input.source.replace('function craft(spec:any)', 'function craft(spec:any=fetch("x"))'),
  ]) assert.throws(() => assertStaticCraftFactory(source), /I18N_CRAFT_PROMPT_ORIGIN_INVALID/)
  const stale = fixture(); stale.cells[0].name = 'Unexpected'
  await assert.rejects(craftedPromptOrigins(stale), /I18N_CRAFT_PROMPT_ORIGIN_INVALID/)
  const missing = fixture(); delete missing.cells[2].userPromptTemplate
  await assert.rejects(craftedPromptOrigins(missing), /I18N_CRAFT_PROMPT_ORIGIN_INVALID/)
})
