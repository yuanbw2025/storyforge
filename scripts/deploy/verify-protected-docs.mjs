import assert from 'node:assert/strict'

const origin = 'https://docs.storyforge-lab.com'
for (const path of ['/', '/en/', '/guides/tutorials.html', '/en/guides/tutorials.html']) {
  const response = await fetch(origin + path, { redirect: 'manual', signal: AbortSignal.timeout(15000) })
  assert.equal(response.status, 401, 'Anonymous docs must stay protected')
  assert.deepEqual(await response.json(), { error: 'ACCOUNT_REQUIRED' })
  assert.match(response.headers.get('cache-control') ?? '', /no-store/)
  const browser = await fetch(origin + path, {
    redirect: 'manual', signal: AbortSignal.timeout(15000),
    headers: { Accept: 'text/html', 'Sec-Fetch-Dest': 'document' },
  })
  assert.equal(browser.status, 303, 'A browser must reach the existing login flow')
  assert.equal(browser.headers.get('location'), '/account/start?return=' + encodeURIComponent(path))
}
console.log('Protected docs: anonymous content denied and browser login navigation verified (4 routes).')
