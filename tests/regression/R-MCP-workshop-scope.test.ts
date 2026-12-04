import { readFile } from 'node:fs/promises'
import JSZip from 'jszip'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { saveClientAccount } from '../../src/lib/account/client-account'
import { db } from '../../src/lib/db/schema'
import { installPackage } from '../../src/lib/extensions/store'
import { enableWorkshopPreview } from '../../src/lib/extensions/workshop-preferences'
import { prepareMcpGrant } from '../../src/lib/storyforge-mcp/authorization'
import { changeMcpExtensionScope, listMcpExtensionScope, prepareMcpExtensionChange,
  readMcpExtensionChangeReceipt } from '../../src/lib/storyforge-mcp/workshop-scope'
import { seedCurrentWorkspace } from '../helpers/current-workspace'

beforeEach(async () => {
  await db.delete()
  await db.open()
  saveClientAccount(null)
  enableWorkshopPreview()
})

afterEach(() => {
  saveClientAccount(null)
  localStorage.removeItem('storyforge.plugins.preview')
  db.close()
})

it('rolls back the profile, contract, initial data and native event if authority ends during receipt creation', async () => {
  const { scope } = await seedCurrentWorkspace('撤权时保留作品')
  const zip = await JSZip.loadAsync(await readFile('public/workshop/packages/storyforge.writing-notes-1.0.0.sfplugin'))
  const manifest = JSON.parse(await zip.file('manifest.json')!.async('string'))
  manifest.content = [{ schemaId: 'note', key: 'first', payload: { text: '同事务保存的初始数据' } }]
  zip.file('manifest.json', JSON.stringify(manifest))
  const pkg = await installPackage(await zip.generateAsync({ type: 'arraybuffer' }))
  const controller = new AbortController()
  const expiresAt = Date.now() + 60_000
  const auth = { ...await prepareMcpGrant('workspace-author', scope.projectId), signal: controller.signal, expiresAt }
  const scopeRead = listMcpExtensionScope(auth, { owner: 'work' })
  await expect(scopeRead).resolves.toMatchObject({ profiles: [] })
  const { revision } = await scopeRead
  const request = { owner: 'work', requestKey: 'rollback-plugin-scope-change', expectedRevision: revision,
    change: { kind: 'enable', packageId: pkg.id!, digest: pkg.digest } } as const
  const preparation = prepareMcpExtensionChange(auth, request)
  await expect(preparation).resolves.toMatchObject({ review: { kind: 'enable' } })
  const approved = await preparation
  const operation = { id: 'op_' + crypto.randomUUID(), expiresAt }
  const revoke = () => { controller.abort() }
  db.extensionScopeActionReceipts.hook('creating', revoke)
  try {
    await expect(changeMcpExtensionScope(auth, request, approved, operation)).rejects.toBeDefined()
  } finally {
    db.extensionScopeActionReceipts.hook('creating').unsubscribe(revoke)
  }
  expect(controller.signal.aborted).toBe(true)
  expect(await db.extensionProfiles.count()).toBe(0)
  expect(await db.extensionRecords.count()).toBe(0)
  expect(await db.extensionContracts.count()).toBe(0)
  expect(await db.extensionOperations.count()).toBe(0)
  expect(await db.extensionScopeActionReceipts.count()).toBe(0)
  expect(await db.extensionPackages.get(pkg.id!)).toBeDefined()

  const allowed = { ...auth, signal: new AbortController().signal }
  const recovered = changeMcpExtensionScope(allowed, request, approved, operation)
  await expect(recovered).resolves.toMatchObject({ effects: [{ kind: 'enable' }] })
  const actual = await recovered
  expect(actual.effects).toMatchObject([{ kind: 'enable', pluginId: pkg.pluginId, enabled: true, generation: 1 }])
  expect(await readMcpExtensionChangeReceipt(allowed, 'work', operation.id)).toEqual(actual)
  saveClientAccount({ userId: crypto.randomUUID(), token: 'a'.repeat(43), email: 'author@example.test', verifiedAt: Date.now() })
  const another = { ...await prepareMcpGrant('workspace-author', scope.projectId), signal: new AbortController().signal, expiresAt }
  expect(await readMcpExtensionChangeReceipt(another, 'work', operation.id)).toBeUndefined()
})
