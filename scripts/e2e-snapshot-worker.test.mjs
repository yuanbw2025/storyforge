import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { keepFrozenWorker } from '../tests/helpers/e2e-snapshot-worker.mjs'

const original = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const root = 'http://127.0.0.1:4178/storyforge/'
const fixture = root + 'frozen-fixture-modules.js'

/** @param {string} html */
async function startup(html, overrides = {}) {
  const script = html.split('<script>').find(part => part.includes('getRegistrations()'))
  assert.ok(script, 'Expected the loopback worker cleanup script')
  const cleanup = script.split('</script>')[0]
  const controller = { scriptURL: fixture }
  /** @type {string[]} */
  const calls = []
  const registrations = [
    { scope: root, active: controller, unregister: () => calls.push('unregister'), ...overrides },
    { scope: root + 'other/', active: { scriptURL: root + 'old.js' }, unregister: () => calls.push('other') },
  ]
  const caches = {
    keys: async () => ['old-cache'],
    /** @param {string} key */
    delete: key => calls.push(key),
  }
  runInNewContext(cleanup, {
    location: { hostname: '127.0.0.1', origin: new URL(root).origin, reload: () => calls.push('reload') },
    navigator: { serviceWorker: { controller, getRegistrations: async () => registrations } },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    caches, window: { caches },
  })
  await new Promise(resolve => setImmediate(resolve))
  return calls.sort()
}

test('only the snapshot retains its active module worker across navigation', async () => {
  assert.deepEqual(await startup(keepFrozenWorker(original)), ['old-cache', 'other'])
  assert.deepEqual(await startup(original), ['old-cache', 'other', 'reload', 'unregister'])
})

test('wrong scope, inactive or changing workers still trigger cleanup on loopback', async () => {
  for (const registration of [{ scope: root + 'nested/' }, { active: null }, { active: { scriptURL: fixture } },
    { waiting: {} }, { installing: {} }]) {
    assert.deepEqual(await startup(keepFrozenWorker(original), registration), ['old-cache', 'other', 'reload', 'unregister'])
  }
})

test('fail closed on a missing or duplicated cleanup hook', () => {
  assert.throws(() => keepFrozenWorker(''), /loopback worker/)
  assert.throws(() => keepFrozenWorker(original + original), /loopback worker/)
})
