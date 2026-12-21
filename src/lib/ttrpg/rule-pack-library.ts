import type { LangCode } from '../../i18n/catalog'
import { getLang } from '../../i18n'
import { prepareProjectCopyLocale } from '../../i18n/project-copy'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie, { type Table, type Transaction } from 'dexie'
import { db } from '../db/schema'
import { hashProductProductionValueV2 } from '../product-production/hash'
import type { TtrpgRulePackRecordV1, RulePackV1, WorkspaceScope } from '../types'
import { assertRecordInScope, resolveScope, scopeTransactionTables } from '../workspace/scope'
import { parseRulePackV1, runRulePackFixturesV1 } from './rule-pack'
import { createD100InvestigationRulePackV1 } from './d100-investigation-rule-pack'
import { createD20FantasyRulePackV1 } from './d20-fantasy-rule-pack'
import { createRankLiteRulePackV1 } from './rank-lite-rule-pack'
import { createStoryForgeRulePackV1 } from './storyforge-rule-pack'
import type { RulePackV2 } from './open-contract'
import { parseRulePackV2, projectTtrpgRulePackMechanicalCoreV1 } from './rule-pack-v2'
import { applyTtrpgHouseRuleOverlayV3, parseTtrpgHouseRuleOverlayV3 } from './house-rule-v2'

type SaveRulePackInput = {
  scope: WorkspaceScope
  rulePack: RulePackV1 | unknown
  status?: TtrpgRulePackRecordV1['status']
  /** Immutable package imports cannot overwrite another implementation at the same identity. */
  immutable?: boolean
  boundary?: TtrpgRulePackWriteBoundary
}

export interface TtrpgRulePackWriteBoundary {
  tables: readonly Table[]
  assertCurrent(transaction: Transaction): Promise<void>
  record(record: TtrpgRulePackRecordV1, changed: boolean, transaction: Transaction): Promise<void>
}

function parseVersionedRulePack(value: unknown): RulePackV1 | RulePackV2 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new SfProjectCopyError("/source_e5361a1f6050657e6c9d3339", '[ttrpg-rule-pack] RulePack 必须是对象')
  }
  const version = (value as Record<string, unknown>).version
  if (version === 1) return parseRulePackV1(value)
  if (version === 2) return parseRulePackV2(value)
  throw new SfProjectCopyError("/source_0d1c7f09e158ba4051176c32", '[ttrpg-rule-pack] RulePack version 无效')
}

async function verifyRulePackRow(scope: WorkspaceScope, row: TtrpgRulePackRecordV1): Promise<RulePackV1 | RulePackV2> {
  if (!await assertRecordInScope(scope, 'ttrpgRulePacks', row, { owner: 'work' })
    || row.worldId !== scope.worldId) throw new SfProjectCopyError("/source_d8166099d020590ac936fe7b", '[ttrpg-rule-pack] 规则行作用域不匹配')
  const rulePack = parseVersionedRulePack(JSON.parse(row.rulePackJson))
  if (row.ruleSystemId !== rulePack.ruleSystemId || row.ruleSystemVersion !== rulePack.ruleSystemVersion
    || row.title !== rulePack.title) throw new SfProjectCopyError("/source_26162393d9f7e456c225a12e", '[ttrpg-rule-pack] 规则行身份不匹配')
  // Keep only WebCrypto alive across the transaction; database reads must not
  // themselves be inside waitFor (Dexie pauses those operations while waiting).
  if (await Dexie.waitFor(hashProductProductionValueV2(rulePack)) !== row.contentHash) {
    throw new SfProjectCopyError("/source_46bc1f38b3980dc4e0aaae6c", '[ttrpg-rule-pack] contentHash 校验失败')
  }
  if (rulePack.version === 2 && (await db.works.get(scope.workId))?.kind !== 'ttrpg') {
    throw new SfProjectCopyError("/source_387f2f743d820d64efc42200", '[ttrpg-rule-pack] V2 规则只允许读取 ttrpg 作品')
  }
  return rulePack
}

export async function saveTtrpgRulePackV1(input: SaveRulePackInput): Promise<TtrpgRulePackRecordV1> {
  return saveRulePack(input, parseRulePackV1(input.rulePack))
}

export async function saveTtrpgRulePackV2(input: SaveRulePackInput): Promise<TtrpgRulePackRecordV1> {
  return saveRulePack(input, parseRulePackV2(input.rulePack))
}

async function saveRulePack(input: SaveRulePackInput, rulePack: RulePackV1 | RulePackV2): Promise<TtrpgRulePackRecordV1> {
  const scope = await resolveScope({ scope: input.scope })
  runRulePackFixturesV1(rulePack.version === 1 ? rulePack : projectTtrpgRulePackMechanicalCoreV1(rulePack))
  const status = input.status ?? 'validated'
  if (status !== 'draft' && status !== 'validated' && status !== 'archived') {
    throw new SfProjectCopyError("/source_3e536525bb09ee6501556ed0", '[ttrpg-rule-pack] status 无效')
  }
  if (status === 'validated' && (!rulePack.license.commercialUse || !rulePack.license.attribution.trim())) {
    throw new SfProjectCopyError("/source_248c30087bff57622b6b54c4", '[ttrpg-rule-pack] validated RulePack 必须声明商业使用权和署名')
  }
  const contentHash = await hashProductProductionValueV2(rulePack)
  const rulePackJson = JSON.stringify(rulePack)
  const now = Date.now()
  return db.transaction('rw', scopeTransactionTables(db.ttrpgRulePacks, ...(input.boundary?.tables ?? [])), async transaction => {
    await resolveScope({ scope })
    if (input.boundary) await input.boundary.assertCurrent(transaction)
    if (rulePack.version === 2 && (await db.works.get(scope.workId))?.kind !== 'ttrpg') {
      throw new SfProjectCopyError("/source_b5ca843eeec0905e9a859191", '[ttrpg-rule-pack] V2 规则只允许保存到 ttrpg 作品')
    }
    const existing = await db.ttrpgRulePacks
      .where('[workId+ruleSystemId+ruleSystemVersion]')
      .equals([scope.workId, rulePack.ruleSystemId, rulePack.ruleSystemVersion])
      .first()
    let saved: TtrpgRulePackRecordV1
    let changed = true
    if (existing) {
      const previous = await verifyRulePackRow(scope, existing)
      if (previous.version !== rulePack.version) throw new SfProjectCopyError("/source_69a99cbee1fe155c7ad6aae1", '[ttrpg-rule-pack] 相同规则身份不允许跨版本替换')
      if (existing.status === 'validated') {
        if (existing.contentHash !== contentHash || existing.status !== status) {
          throw new SfProjectCopyError("/source_24ecfff1f5bddcd4f09dcb17", '[ttrpg-rule-pack] validated 规则不可修改，请创建新规则版本')
        }
        // Preserve original JSON, timestamps and identity even on explicit repeat saves.
        saved = existing
        changed = false
      } else {
        if (input.immutable && existing.contentHash !== contentHash) throw new SfProjectCopyError('/source_c7e63ab4aea81d9531e66b80', '[ttrpg-rule-pack] 相同规则版本已有不同内容，拒绝替换')
        saved = { ...existing, title: rulePack.title, status, rulePackJson, contentHash, updatedAt: now }
        await db.ttrpgRulePacks.put(saved)
      }
    } else {
      const row: TtrpgRulePackRecordV1 = {
        projectId: scope.projectId,
        worldId: scope.worldId,
        workId: scope.workId,
        ruleSystemId: rulePack.ruleSystemId,
        ruleSystemVersion: rulePack.ruleSystemVersion,
        title: rulePack.title,
        status,
        rulePackJson,
        contentHash,
        createdAt: now,
        updatedAt: now,
      }
      saved = { ...row, id: await db.ttrpgRulePacks.add(row) as number }
    }
    if (input.boundary) {
      const actual = await db.ttrpgRulePacks.get(saved.id!)
      if (!actual || actual.contentHash !== contentHash || actual.status !== status) {
        throw new SfProjectCopyError('/source_f72a9b2c891dde036204ae4d', '[ttrpg-rule-pack] 已保存规则无法回读')
      }
      await verifyRulePackRow(scope, actual)
      await input.boundary.record(actual, changed, transaction)
      return actual
    }
    return saved
  })
}

export async function installBuiltInTtrpgRulePacksV1(scopeInput: WorkspaceScope, locale: LangCode = getLang()): Promise<TtrpgRulePackRecordV1[]> {
  await prepareProjectCopyLocale(locale)
  const scope = await resolveScope({ scope: scopeInput })
  const factories = [createStoryForgeRulePackV1, createRankLiteRulePackV1, createD20FantasyRulePackV1, createD100InvestigationRulePackV1]
  return Promise.all(factories.map(async create => {
    const canonical = create()
    const existing = await db.ttrpgRulePacks.where('[workId+ruleSystemId+ruleSystemVersion]')
      .equals([scope.workId, canonical.ruleSystemId, canonical.ruleSystemVersion]).first()
    if (existing?.status === 'validated') {
      await verifyRulePackRow(scope, existing)
      return existing
    }
    return saveTtrpgRulePackV1({ scope, rulePack: create(locale), status: 'validated' })
  }))
}

export async function listValidatedTtrpgRulePacksV1(scopeInput: WorkspaceScope): Promise<TtrpgRulePackRecordV1[]> {
  return listValidatedRulePacks(scopeInput, 1)
}

export async function listValidatedTtrpgRulePacksV2(scopeInput: WorkspaceScope): Promise<TtrpgRulePackRecordV1[]> {
  return listValidatedRulePacks(scopeInput, 2)
}

async function listValidatedRulePacks(scopeInput: WorkspaceScope, version: 1 | 2): Promise<TtrpgRulePackRecordV1[]> {
  const scope = await resolveScope({ scope: scopeInput })
  const rows = (await db.ttrpgRulePacks.where('workId').equals(scope.workId).toArray())
    .filter(row => row.status === 'validated')
  const verified = await Promise.all(rows.map(async row => ({ row, rule: await verifyRulePackRow(scope, row) })))
  return verified.filter(item => item.rule.version === version)
    .map(item => item.row).sort((left, right) => right.updatedAt - left.updatedAt)
}

/** Read original content after scope, identity and hash validation; never persist a view. */
export async function readTtrpgRulePackVersionedV1(input: {
  scope: WorkspaceScope
  rulePackId: number
}): Promise<{ record: TtrpgRulePackRecordV1; rulePack: RulePackV1 | RulePackV2 }> {
  const scope = await resolveScope({ scope: input.scope })
  const row = await db.ttrpgRulePacks.get(input.rulePackId)
  if (!row || row.status !== 'validated') throw new SfProjectCopyError("/source_80b44d3c3ffc639dc0d505a4", '[ttrpg-rule-pack] 缺少 validated 规则')
  const rulePack = await verifyRulePackRow(scope, row)
  return { record: row, rulePack }
}

/** Prepare a reviewed-rule candidate. Persist only through an explicit saveTtrpgRulePackV2 call. */
export async function prepareTtrpgRulePackOverlayV2(input: {
  scope: WorkspaceScope
  rulePackId: number
  overlay: unknown
  newRuleSystemVersion: string
}) {
  const base = await readTtrpgRulePackVersionedV1(input)
  if (base.rulePack.version !== 2) throw new SfProjectCopyError("/source_d9d3d3a0b2325521617256f1", '[ttrpg-rule-pack] V2 overlay 必须使用 validated V2 规则')
  const applied = await applyTtrpgHouseRuleOverlayV3({
    baseRulePack: base.rulePack,
    overlay: parseTtrpgHouseRuleOverlayV3(input.overlay),
  })
  const rulePack = parseRulePackV2({ ...applied.rulePack, ruleSystemVersion: input.newRuleSystemVersion })
  if (rulePack.ruleSystemVersion === base.rulePack.ruleSystemVersion) {
    throw new SfProjectCopyError("/source_6aeeea4673113513f2e7f015", '[ttrpg-rule-pack] Overlay 候选必须使用新规则版本')
  }
  return {
    baseRecord: base.record,
    rulePack,
    contentHash: await hashProductProductionValueV2(rulePack),
    diff: applied.diff,
  }
}
