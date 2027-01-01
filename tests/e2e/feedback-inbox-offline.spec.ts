import { expect, test } from '@playwright/test'

test('an open feedback inbox reflects offline state and receives a due update after reconnecting', async ({ page, context }) => {
  const id = 'd2026112-7270-4000-8000-000000000690', token = '1'.repeat(64), now = Date.now()
  let revision = 1
  const calls: { revoke: boolean; acknowledgment: { readRevision: number } }[] = []
  const unexpected: string[] = []
  await page.route('https://storyforge-lab.com/v1/client-support/**', async route => {
    const pathname = new URL(route.request().url()).pathname
    if (pathname.endsWith('/capabilities')) return route.fulfill({ json: { diagnosticContext: 1, feedbackForm: 2, feedbackImages: 1, feedbackFollowup: 1 } })
    if (pathname.endsWith('/feedback-followup')) {
      const body = route.request().postDataJSON()
      expect(body).toMatchObject({ id, token })
      calls.push(body)
      return route.fulfill({ json: body.revoke ? { revoked: true } : { progress: {
        revision, stage: revision === 1 ? 'investigating' : 'merged',
        message: revision === 1 ? '隔离验收：排查中。' : '隔离验收：已合并，待发行。',
        issueUrl: 'https://github.com/yuanbw2025/storyforge/issues/690', updatedAt: now, expiresAt: now + 86400_000,
      } } })
    }
    unexpected.push(pathname); return route.fulfill({ status: 503, json: {} })
  })
  await page.addInitScript(({ id, token, now }) => {
    localStorage.setItem('storyforge_guide_completed', 'feedback-inbox-isolated')
    localStorage.setItem('storyforge_feedback_followup_v1', JSON.stringify({ version: 1, entries: [{
      id, token, title: '隔离反馈联网恢复', createdAt: now, state: 'active', readRevision: 0,
      notifiedRevision: 0, failures: 0, nextCheckAt: 0,
    }] }))
  }, { id, token, now })
  await page.goto('home/settings')
  await page.getByRole('button', { name: '查看我的反馈', exact: true }).click()
  const inbox = page.getByRole('dialog', { name: '我的反馈', exact: true })
  await expect(inbox.getByText('排查中', { exact: true })).toBeVisible()
  await inbox.getByRole('button', { name: '标为已读', exact: true }).click()
  await expect.poll(() => calls.some(call => call.acknowledgment.readRevision === 1)).toBe(true)
  await expect(inbox.getByRole('button', { name: '检查进展', exact: true })).toBeEnabled()
  const persisted = await page.evaluate(() => localStorage.getItem('storyforge_feedback_followup_v1'))
  await context.setOffline(true)
  await page.clock.install()
  await expect(inbox.getByRole('button', { name: '检查进展', exact: true })).toBeDisabled()
  await expect(inbox.getByText('当前离线，下次联网打开应用后补收。', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('storyforge_feedback_followup_v1'))).toBe(persisted)
  const beforeReconnect = calls.length
  revision = 2
  await page.clock.fastForward(11 * 60_000)
  expect(calls).toHaveLength(beforeReconnect)
  await context.setOffline(false)
  await expect(inbox.getByRole('button', { name: '检查进展', exact: true })).toBeEnabled()
  await expect(inbox.getByText('当前离线，下次联网打开应用后补收。', { exact: true })).toHaveCount(0)
  await expect(inbox.getByText('已合并，待发行', { exact: true })).toBeVisible()
  await expect(inbox.getByText('修复已上线', { exact: true })).toHaveCount(0)
  await inbox.getByRole('button', { name: '停止跟进并移除', exact: true }).click()
  await expect(inbox.getByText('隔离反馈联网恢复', { exact: true })).toHaveCount(0)
  expect(calls.some(call => call.revoke)).toBe(true)
  expect(unexpected).toEqual([])
})

test('an open feedback inbox survives a failed background module and can still receive progress', async ({ page }) => {
  const now = Date.now()
  const progress = {
    revision: 1, stage: 'investigating', message: '正在核查加载问题',
    issueUrl: 'https://github.com/yuanbw2025/storyforge/issues/1269', updatedAt: now, expiresAt: now + 86400_000,
  }
  await page.addInitScript(({ now, progress }) => {
    localStorage.setItem('storyforge_guide_completed', 'feedback-inbox-isolated')
    localStorage.setItem('storyforge_feedback_followup_v1', JSON.stringify({ version: 1, entries: [{
      id: 'd2026112-7270-4000-8000-000000001269', token: '1'.repeat(64), title: '隔离反馈模块加载',
      createdAt: now, state: 'active', readRevision: 0, notifiedRevision: 0, failures: 0, nextCheckAt: now + 600_000, progress,
    }] }))
  }, { now, progress })
  await page.route('https://storyforge-lab.com/v1/client-support/**', route => {
    if (!route.request().url().endsWith('/feedback-followup')) return route.fulfill({ json: {} })
    return route.fulfill({ json: { progress: { ...progress, revision: 2, stage: 'merged', message: '已修复，等待发行验证' } } })
  })
  // Fail the lazy import only after the notification has opened the inbox.
  let disconnect!: () => void
  const pending = new Promise<void>(resolve => { disconnect = resolve })
  await page.route(url => /\/AutoBackupStatusNotice(?:\.tsx|-[\w-]+\.js)$/.test(url.pathname), async route => {
    await pending
    await route.abort('internetdisconnected')
  })
  const inbox = page.getByRole('dialog', { name: '我的反馈', exact: true })
  try {
    await page.goto('home/settings', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: '查看我的反馈', exact: true }).click()
    await expect(inbox.getByText('排查中', { exact: true })).toBeVisible()
  } finally {
    disconnect()
  }
  await expect(page.locator('[data-diagnostic-action="retry"]')).toBeVisible()
  await expect(inbox).toBeVisible()
  await inbox.getByRole('button', { name: '检查进展', exact: true }).click()
  await expect(inbox.getByText('已合并，待发行', { exact: true })).toBeVisible()
  await expect(inbox.getByRole('button', { name: '标为已读', exact: true })).toBeEnabled()
})

test('reading the seventh item sends its own acknowledgment and keeps the incoming revision unread', async ({ page }) => {
  const now = Date.now()
  const selected = 'd2026112-7270-4000-8000-000000000007'
  const calls: { id: string; read: number }[] = []
  const progress = {
    revision: 1, stage: 'investigating', message: '隔离验收排查中',
    issueUrl: 'https://github.com/yuanbw2025/storyforge/issues/1261', updatedAt: now, expiresAt: now + 86400_000,
  }
  await page.route('https://storyforge-lab.com/v1/client-support/**', async route => {
    if (!route.request().url().endsWith('/feedback-followup')) return route.fulfill({ json: {} })
    const body = route.request().postDataJSON()
    calls.push({ id: body.id, read: body.acknowledgment.readRevision })
    return route.fulfill({ json: { progress: { ...progress, revision: 2, message: '隔离验收新进展' } } })
  })
  await page.addInitScript(({ now, progress, selected }) => {
    localStorage.setItem('storyforge_guide_completed', 'feedback-inbox-isolated')
    const entries = Array.from({ length: 7 }, (_, i) => ({
      id: selected.slice(0, -1) + (i + 1), token: String(i + 1).repeat(64), title: '隔离反馈' + (i + 1),
      state: 'active', createdAt: now, failures: i === 6 ? 0 : 5, nextCheckAt: now + 600_000,
      readRevision: i === 6 ? 0 : 1, notifiedRevision: 0, progress,
    }))
    localStorage.setItem('storyforge_feedback_followup_v1', JSON.stringify({ version: 1, entries }))
  }, { now, progress, selected })
  await page.goto('home/settings')
  await page.getByRole('button', { name: '查看我的反馈', exact: true }).click()
  const inbox = page.getByRole('dialog', { name: '我的反馈', exact: true })
  const read = inbox.getByRole('button', { name: '标为已读', exact: true })
  await read.click()
  await expect(inbox.getByText('隔离验收新进展', { exact: true })).toBeVisible()
  await expect(read).toBeEnabled()
  expect(calls).toEqual([{ id: selected, read: 1 }])
})

test('manual progress check waits for the poll lock and picks up a paused subscription', async ({ page }) => {
  const id = 'd2026112-7270-4000-8000-000000001336'
  const now = Date.now()
  const progress = {
    revision: 1, stage: 'investigating', message: '隔离验收排查中',
    issueUrl: 'https://github.com/yuanbw2025/storyforge/issues/1336', updatedAt: now, expiresAt: now + 86400_000,
  }
  const calls: string[] = []
  await page.route('https://storyforge-lab.com/v1/client-support/**', async route => {
    if (!route.request().url().endsWith('/feedback-followup')) return route.fulfill({ json: {} })
    calls.push(route.request().postDataJSON().id)
    return route.fulfill({ json: { progress: { ...progress, revision: 2, message: '隔离验收新进展' } } })
  })
  await page.addInitScript(({ id, now, progress }) => {
    localStorage.setItem('storyforge_guide_completed', 'feedback-inbox-isolated')
    const entries = [{
      id, token: 'a'.repeat(64), title: '隔离反馈', state: 'active', createdAt: now, failures: 5,
      nextCheckAt: now + 600_000, readRevision: 0, notifiedRevision: 0, progress,
    }]
    localStorage.setItem('storyforge_feedback_followup_v1', JSON.stringify({ version: 1, entries }))
  }, { id, now, progress })
  await page.goto('home/settings')
  await page.getByRole('button', { name: '查看我的反馈', exact: true }).click()
  const inbox = page.getByRole('dialog', { name: '我的反馈', exact: true })
  await page.evaluate(() => new Promise<void>(acquired => {
    void navigator.locks.request('storyforge-feedback-poll-v1', () => new Promise<void>(release => {
      window.addEventListener('release-feedback-poll', () => release(), { once: true })
      acquired()
    }))
  }))
  try {
    await inbox.getByRole('button', { name: '检查进展', exact: true }).click()
    await expect.poll(() => page.evaluate(async () =>
      (await navigator.locks.query()).pending?.some(lock => lock.name === 'storyforge-feedback-poll-v1')
    )).toBe(true)
    expect(calls).toEqual([])
  } finally {
    await page.evaluate(() => { window.dispatchEvent(new Event('release-feedback-poll')) })
  }
  await expect(inbox.getByText('隔离验收新进展', { exact: true })).toBeVisible()
  await expect(inbox.getByRole('button', { name: '标为已读', exact: true })).toBeEnabled()
  expect(calls).toEqual([id])
})
