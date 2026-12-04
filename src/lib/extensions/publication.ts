import Dexie, { type Table, type Transaction } from 'dexie'
import { db } from '../db/schema'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { hashCanonicalValue, canonicalStringify } from '../agent/run/hash'
import { adopt } from '../registry/adopt'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import type { CodexCategory, CodexEntry, TtrpgRulePackRecordV1 } from '../types'
import { activePackages, checkActiveProfile, isCurrentSavedExtensionRecord, listExtensionRecords, matchesExtensionScope } from './store'
import { domainScope } from './domain'
import { parseManifest, verifyInstalledPackage } from './package'
import { isObject } from './schema'
import type { ExtensionReviewRequest } from './types'

export interface ExtensionPublicationBoundary<Effect> {
  tables: readonly Table[]
  assertCurrent(transaction: Transaction): Promise<void>
  record(effect: Effect, transaction: Transaction): Promise<void>
}

type WorldEffect = { category: CodexCategory; entries: CodexEntry[]; changed: boolean }
type RuleEffect = { record: TtrpgRulePackRecordV1; changed: boolean }

const sourceTables = [db.extensionProfiles, db.extensionContracts, db.extensionPackages]

async function declaration(request: ExtensionReviewRequest) {
  const active = (await activePackages(request.scope)).find(({ profile }) => profile.id === request.profileId)
  const profile = active?.profile
  if (!active || !profile || profile.pluginId !== request.pluginId || profile.digest !== request.digest
    || !matchesExtensionScope(profile, request.scope)) throw new Error('贡献来源或作用域已改变')
  await checkActiveProfile(profile)
  const contract = await db.extensionContracts.where('[profileId+digest]').equals([profile.id!, profile.digest]).first()
  if (!contract || !matchesExtensionScope(profile, contract)) throw new Error('贡献声明不存在')
  return { profile, pkg: active.pkg, manifest: parseManifest(contract.manifest), scope: await domainScope(profile) }
}

export async function previewWorldSemantics(request: ExtensionReviewRequest) {
  const { profile, manifest, scope } = await declaration(request)
  const spec = manifest.worldSemantics?.find(item => item.id === request.semanticId)
  const keys = request.recordKeys
  if (request.kind !== 'world-semantics' || !profile.worldId || !spec || !manifest.permissions.includes('world.publish')
    || !keys?.length || keys.length > 100 || new Set(keys).size !== keys.length) throw new Error('世界语义贡献无效')
  const all = await listExtensionRecords(profile, spec.schemaId)
  const entries = await Promise.all(keys.map(async key => {
    const row = all.find(item => item.key === key && isCurrentSavedExtensionRecord(profile, item))
    if (!row || !isObject(row.payload)) throw new Error('语义记录不存在或不符合 schema')
    const payload = row.payload
    const name = String(payload[spec.titleField] ?? '').trim()
    const summary = String(payload[spec.summaryField] ?? '')
    const description = String(payload[spec.descriptionField] ?? '')
    if (!name || name.length > 200 || summary.length > 2000 || description.length > 20000) throw new Error('世界语义标题、摘要或描述超过限制')
    const semanticFields = Object.fromEntries(spec.fields.map(key => [key, String(payload[key] ?? '')]))
    const source = { pluginId: profile.pluginId, version: profile.version, digest: profile.digest, semanticId: spec.id,
      schemaId: row.schemaId, schemaVersion: row.schemaVersion, recordKey: row.key }
    const fields = { ...semanticFields, extensionSource: canonicalStringify(source) }
    return { key: row.key, revision: row.revision, name, summary, description, fields,
      sourceContentHash: await Dexie.waitFor(hashCanonicalValue({ source, name, summary, description, semanticFields })) }
  }))
  if (new Set(entries.map(entry => entry.name)).size !== entries.length) throw new Error('选中的记录包含重复词条标题，请先区分名称')
  const fieldSchema = JSON.stringify([
    ...spec.fields.map(key => ({ key, label: manifest.schemas[spec.schemaId].schema.properties![key].description || key, type: 'longtext' })),
    { key: 'extensionSource', label: '扩展来源与版本', type: 'longtext' },
  ])
  const categoryName = `${spec.title} · ${manifest.id} ${manifest.version}`
  const body = { profile, spec, scope, entries, fieldSchema, categoryName }
  return { ...body, hash: await Dexie.waitFor(hashCanonicalValue(body)) }
}

function matchesPublishedEntry(row: CodexEntry, entry: Awaited<ReturnType<typeof previewWorldSemantics>>['entries'][number]) {
  return row.name === entry.name && row.sourceContentHash === entry.sourceContentHash && row.summary === entry.summary
    && row.description === entry.description && row.fields === canonicalStringify(entry.fields)
}

export async function publishWorldSemantics(request: ExtensionReviewRequest, expectedPreviewHash: string,
  boundary?: ExtensionPublicationBoundary<WorldEffect>): Promise<number[]> {
  const preview = await previewWorldSemantics(request)
  if (preview.hash !== expectedPreviewHash) throw new Error('预览后内容已改变，请重新检查')
  const tables = scopeTransactionTables(...sourceTables, db.extensionRecords, db.codexCategories, db.codexEntries, ...(boundary?.tables ?? []))
  return db.transaction('rw', tables, async transaction => {
    if (boundary) await boundary.assertCurrent(transaction)
    const current = await previewWorldSemantics(request)
    if (current.hash !== expectedPreviewHash) throw new Error('确认期间语义记录已改变')
    const { scope, spec, fieldSchema, categoryName, entries } = current
    let changed = false
    let category = (await readOwnedRows<CodexCategory>(scope, 'codexCategories', { owner: 'world' }))
      .find(row => row.name === categoryName && row.domain === spec.domain && row.parentId == null)
    if (category && category.fieldSchema !== fieldSchema) throw new Error('目标分类已被作者修改，请保留原分类并使用新插件版本')
    if (!category) {
      const result = await adopt({ projectId: scope.projectId, scope, target: 'codexCategories', mode: 'add',
        data: { name: categoryName, domain: spec.domain, parentId: null, fieldSchema, order: 1000 } })
      if (result.written.length !== 1) throw new Error('未能建立世界语义分类')
      category = await db.codexCategories.get(result.written[0].id)
      changed = true
    }
    if (!category?.id) throw new Error('语义分类不存在')
    const categoryId = category.id
    const existing = (await readOwnedRows<CodexEntry>(scope, 'codexEntries', { owner: 'world' })).filter(row => row.categoryId === categoryId)
    const ids: number[] = []
    for (const entry of entries) {
      const old = existing.find(row => row.name === entry.name)
      if (old) {
        if (!matchesPublishedEntry(old, entry)) throw new Error(`“${entry.name}”已有不同正式内容；请在世界词条中人工合并或为新版本改名`)
        ids.push(old.id!)
        continue
      }
      const result = await adopt({ projectId: scope.projectId, scope, target: 'codexEntries', mode: 'add',
        data: { categoryId, name: entry.name, summary: entry.summary, description: entry.description,
          fields: canonicalStringify(entry.fields), refs: '{}', tags: '[]', origin: 'import', sourceEvidenceQuotes: '[]',
          sourceContentHash: entry.sourceContentHash, producerRunId: null, producerCandidateHash: null,
          order: existing.length + ids.length, worldGroupId: null } })
      if (result.written.length !== 1) throw new Error('语义词条未完整写入')
      ids.push(result.written[0].id)
      changed = true
    }
    if (boundary) {
      const saved = await db.codexEntries.bulkGet(ids)
      const verified = await Promise.all(saved.map(async (row, index) => {
        if (!row || row.id !== ids[index] || row.categoryId !== categoryId || !matchesPublishedEntry(row, entries[index])
          || !await assertRecordInScope(scope, 'codexEntries', row, { owner: 'world' })) throw new Error('已发布语义词条无法回读')
        return row
      }))
      await boundary.record({ category, entries: verified, changed }, transaction)
    }
    return ids
  })
}

export async function previewExtensionRulePack(request: ExtensionReviewRequest) {
  const { profile, pkg, manifest, scope } = await declaration(request)
  const spec = manifest.rulePacks?.find(item => item.id === request.ruleId)
  const work = await db.works.get(scope.workId)
  if (request.kind !== 'rule-pack' || !spec || !profile.workId || !manifest.permissions.includes('product.rules')
    || work?.kind !== 'ttrpg') throw new Error('此规则贡献只适用于当前跑团作品')
  const verified = await verifyInstalledPackage(pkg)
  const text = await verified.zip.file(spec.asset)!.async('string')
  if (text.length > 1000000) throw new Error('规则包超过 1 MB')
  const { parseRulePackV1, runRulePackFixturesV1 } = await import('../ttrpg/rule-pack')
  const rulePack = parseRulePackV1(JSON.parse(text))
  runRulePackFixturesV1(rulePack)
  if (rulePack.ruleSystemId !== `${manifest.id}.${spec.id}` || rulePack.ruleSystemVersion !== manifest.version) {
    throw new Error('规则身份必须为插件命名空间.规则 id，版本必须与插件一致')
  }
  return { rulePack, hash: await hashProductProductionValueV2(rulePack), scope, profile }
}

export async function installExtensionRulePack(request: ExtensionReviewRequest, expectedHash: string,
  boundary?: ExtensionPublicationBoundary<RuleEffect>): Promise<number> {
  const preview = await previewExtensionRulePack(request)
  if (preview.hash !== expectedHash) throw new Error('规则预览已经变化')
  const { saveTtrpgRulePackV1 } = await import('../ttrpg/rule-pack-library')
  const saved = await saveTtrpgRulePackV1({ scope: preview.scope, rulePack: preview.rulePack, status: 'validated', immutable: true,
    boundary: {
      tables: [...sourceTables, ...(boundary?.tables ?? [])],
      async assertCurrent(transaction) {
        if (boundary) await boundary.assertCurrent(transaction)
        const current = await declaration(request)
        if (current.profile.revision !== preview.profile.revision || current.profile.generation !== preview.profile.generation
          || current.scope.workId !== preview.scope.workId || (await db.works.get(preview.scope.workId))?.kind !== 'ttrpg') {
          throw new Error('确认期间插件规则或作品已改变')
        }
      },
      async record(record, changed, transaction) {
        if (boundary) await boundary.record({ record, changed }, transaction)
      },
    },
  })
  return saved.id!
}
