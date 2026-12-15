import { afterEach, expect, it, vi } from 'vitest'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { projectCopyErrorMessage } from '../../src/i18n/project-copy-value'
import { db } from '../../src/lib/db/schema'
import {
  assertProductProductionRecoveryControlChainV1,
  ProductProductionContextBudgetErrorV1,
  ProductProductionRecoveryDirectiveErrorV1,
} from '../../src/lib/product-production/context'
import type { ProductBuildRecordV1, WorkspaceScope } from '../../src/lib/types'

afterEach(() => { vi.restoreAllMocks() })

it('rejects an invalid recovery epoch before storage while retaining a switchable diagnostic and exact legacy error evidence', async () => {
  const read = vi.spyOn(db.productProductionCommands, 'where')
  // This invalid ordering must fail before any scope or stored owner is read.
  const error = await assertProductProductionRecoveryControlChainV1({
    scope: { projectId: 17 } as WorkspaceScope,
    build: {} as ProductBuildRecordV1,
    failedControlEpoch: 4, targetControlEpoch: 3,
  }).catch(value => value) as ProductProductionRecoveryDirectiveErrorV1
  expect(error).toBeInstanceOf(ProductProductionRecoveryDirectiveErrorV1)
  expect(error.message).toBe('[product-production-context] 修复来源暂停/恢复命令链不闭合')
  expect(read).not.toHaveBeenCalled()
  const legacy = error.message, json = JSON.stringify(error)
  await prepareProjectCopyLocale('en')
  await prepareProjectCopyLocale('fr')
  expect(error.formatNative('en')).not.toMatch(/\p{Script=Han}/u)
  expect(error.formatNative('fr')).not.toMatch(/\p{Script=Han}/u)
  expect(error.formatNative('fr')).not.toBe(error.formatNative('en'))
  const message = projectCopyErrorMessage(error)!
  expect(message).toBeDefined()
  for (const Constructor of [ProductProductionContextBudgetErrorV1, ProductProductionRecoveryDirectiveErrorV1]) {
    const forwarded = new Constructor(message)
    expect(forwarded.message).toBe(legacy)
    expect(forwarded.formatNative('en')).toBe(error.formatNative('en'))
    expect(forwarded.formatNative('fr')).toBe(error.formatNative('fr'))
    expect(JSON.stringify(forwarded)).toBe('{}')
  }
  expect(error.message).toBe(legacy)
  expect(JSON.stringify(error)).toBe(json)
  expect(read).not.toHaveBeenCalled()
})

it.each([ProductProductionContextBudgetErrorV1, ProductProductionRecoveryDirectiveErrorV1])('%s retains default Error semantics and unknown author diagnostics verbatim', Constructor => {
  const empty = new Constructor()
  expect(empty.message).toBe(new Error().message)
  expect(empty.name).toBe(new Error().name)
  const original = 'Author 原文 / texte libre {keep} 😀'
  const error = new Constructor(original)
  expect(error.formatNative('en')).toBe(original)
  expect(error.formatNative('fr')).toBe(original)
  expect(projectCopyErrorMessage(error)).toBeUndefined()
  expect(error.message).toBe(original)
  expect(Object.keys(error)).toEqual([])
  expect(JSON.stringify(error)).toBe('{}')
})
