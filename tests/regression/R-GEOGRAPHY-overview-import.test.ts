import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { applyChunkResult } from '../../src/lib/import/chunk-writer'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { seedCurrentWorkspace } from '../helpers/current-workspace'

beforeEach(async () => { await db.delete(); await db.open() })
afterEach(() => db.close())

describe('overview-only geography document imports', () => {
  it('creates an editable geography through adoption and preserves it across backup roundtrip', async () => {
    const { scope } = await seedCurrentWorkspace('地理导入')
    await applyChunkResult(scope, { geography: { overview: '北方山脉临海。' } })
    const first = (await db.geographies.toArray())[0]
    expect(first).toMatchObject({ overview: '北方山脉临海。', locations: '[]', worldMapData: '', worldId: scope.worldId })
    const imported = await importProjectJSON(await exportProjectJSON(scope.projectId))
    expect((await exportProjectJSON(imported)).geographies[0]).toMatchObject({
      overview: first.overview, locations: first.locations, worldMapData: first.worldMapData,
    })
  })

  it('merges overview text without resetting the author’s existing places or map', async () => {
    const { scope } = await seedCurrentWorkspace('已有地理')
    await applyChunkResult(scope, { geography: { overview: '旧总述。' } })
    const first = (await db.geographies.toArray())[0]
    const locations = JSON.stringify([{ id: 'port', name: '旧港', type: 'city', description: '作者地点', significance: '', parentId: null, order: 0 }])
    await db.geographies.update(first.id!, { locations, worldMapData: '{"authorMap":true}' })
    await applyChunkResult(scope, { geography: { overview: '新段落补充北方山脉。' } })
    expect(await db.geographies.get(first.id!)).toMatchObject({
      locations, worldMapData: '{"authorMap":true}', worldId: scope.worldId,
      overview: '旧总述。\n\n新段落补充北方山脉。',
    })
  })
})
