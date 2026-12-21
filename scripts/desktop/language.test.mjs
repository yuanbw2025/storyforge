import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { desktopMenuTemplate } from './application-menu.mjs'
import { CLIENT_LOCALES, createDesktopLanguage, installLanguageBridge, nativeClientText, readDesktopLocale } from './language.mjs'

test('native locale persists separately without changing the author profile or rewriting user text', () => {
  const root = mkdtempSync(join(tmpdir(), 'storyforge-native-language-'))
  try {
    const app = { isPackaged: true, getPath: () => root, getLocale: () => 'de-AT' }
    writeFileSync(join(root, 'author-original'), '原稿 {folder} $& <script>')
    const language = createDesktopLanguage({ app })
    assert.equal(language.getLocale(), 'de')
    language.setLocale('en')
    assert.equal(language.text('folderWrite', { folder: '原稿 {folder} $& <script>' }), 'Allow StoryForge to read and write the selected folder “原稿 {folder} $& <script>”?')
    assert.equal(createDesktopLanguage({ app }).getLocale(), 'en')
    assert.equal(readFileSync(join(root, 'author-original'), 'utf8'), '原稿 {folder} $& <script>')
    assert.throws(() => language.setLocale('xx', true), /SF_NATIVE_LOCALE_UNSUPPORTED/)
    assert.equal(language.getLocale(), 'en')
    for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es']) {
      language.setLocale(locale)
      assert.equal(createDesktopLanguage({ app }).getLocale(), locale)
    }
    writeFileSync(join(root, 'client-language.json'), '{broken')
    assert.equal(createDesktopLanguage({ app }).getLocale(), 'de')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('busy exit keeps the window open with both messages in the selected desktop language', () => {
  for (const key of ['/source_096250a369c562ec8f345c3d', '/source_9ba995716754ff1cf1b12725']) {
    const messages = Object.keys(CLIENT_LOCALES.catalog).map(locale => nativeClientText(locale, key))
    assert.equal(new Set(messages).size, 6)
    for (const message of messages) assert.ok(message.trim() && !message.includes(key))
  }
})

test('an early startup failure uses the saved language before OS locale discovery', () => {
  const root = mkdtempSync(join(tmpdir(), 'storyforge-native-language-startup-'))
  try {
    const unavailable = () => { throw new Error('not ready') }
    const app = { isPackaged: true, getPath: () => root, getLocale: unavailable }
    const file = join(root, 'client-language.json')
    assert.equal(readDesktopLocale(app), 'en')
    for (const locale of Object.keys(CLIENT_LOCALES.catalog)) {
      const preference = JSON.stringify({ version: 1, locale })
      writeFileSync(file, preference)
      const selected = readDesktopLocale(app)
      assert.equal(selected, locale)
      for (const key of ['startupTitle', 'startupDetail']) {
        assert.equal(nativeClientText(selected, key), CLIENT_LOCALES.messages[locale][key])
      }
      assert.equal(readFileSync(file, 'utf8'), preference)
    }
    assert.equal(readDesktopLocale({ ...app, getPath: unavailable, getLocale: () => 'fr_CA' }), 'fr')
    assert.equal(readDesktopLocale({ ...app, getPath: unavailable }), 'en')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('only the trusted main document can change a packaged native preference', () => {
  const root = mkdtempSync(join(tmpdir(), 'storyforge-native-language-ipc-'))
  try {
    const app = { isPackaged: true, getPath: () => root, getLocale: () => 'zh-CN' }
    const language = createDesktopLanguage({ app })
    const frame = { url: 'http://localhost:17831/storyforge/' }
    const window = { isDestroyed: () => false, webContents: { mainFrame: frame } }
    /** @type {(event:{sender:unknown,senderFrame:unknown},value:unknown)=>void} */
    let handler = () => { throw new Error('Language bridge not installed') }
    /** @type {typeof handler} */
    let read = () => { throw new Error('Language reader not installed') }
    installLanguageBridge({ language, window, app, origin: 'http://localhost:17831', ipcMain: { handle: (key, callback) => {
      if (key === 'client-language:get') read = callback
      if (key === 'client-language:set') handler = callback
    } } })
    const event = { sender: window.webContents, senderFrame: frame }
    assert.deepEqual(read(event, undefined), { locale: null })
    assert.throws(() => read({ ...event, senderFrame: { url: frame.url } }, undefined), /SF_NATIVE_LOCALE_UNTRUSTED_CALLER/)
    assert.throws(() => handler(event, { locale: 'xx' }), /SF_NATIVE_LOCALE_UNSUPPORTED/)
    for (const value of [null, [], { locale: 'en', extra: true }, { locale: 'xx' }, { locale: 12 }]) assert.throws(() => handler(event, value))
    assert.throws(() => handler({ ...event, senderFrame: { url: frame.url } }, { locale: 'en' }), /SF_NATIVE_LOCALE_UNTRUSTED_CALLER/)
    assert.throws(() => handler({ ...event, sender: {} }, { locale: 'en' }), /SF_NATIVE_LOCALE_UNTRUSTED_CALLER/)
    frame.url = 'https://example.com/storyforge/?i18nPreview=1'
    assert.throws(() => read(event, undefined), /SF_NATIVE_LOCALE_UNTRUSTED_CALLER/)
    assert.throws(() => handler(event, { locale: 'en' }), /SF_NATIVE_LOCALE_UNTRUSTED_CALLER/)
    frame.url = 'http://localhost:17831/storyforge/'
    handler(event, { locale: 'en' })
    assert.equal(language.text('exitTitle'), 'Quit StoryForge?')
    handler(event, { locale: 'fr' })
    assert.deepEqual(read(event, undefined), { locale: 'fr' })
    assert.equal(language.text('exitTitle'), CLIENT_LOCALES.messages.fr.exitTitle)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('the installed desktop menus follow ordinary language changes and restart with the saved choice', () => {
  const root = mkdtempSync(join(tmpdir(), 'storyforge-menu-'))
  try {
    const app = { isPackaged: true, getPath: () => root, getLocale: () => 'de-AT' }
    /** @type {string[]} */
    const rendered = []
    /** @param {string} locale */
    const onLocaleChange = locale => {
      const menu = desktopMenuTemplate(locale, 'darwin')
      rendered.push(menu.find(group => group.role === 'fileMenu')?.label ?? '')
    }
    const language = createDesktopLanguage({ app, onLocaleChange })
    const origin = 'http://localhost:17831'
    const frame = { url: origin + '/storyforge/' }
    const window = { isDestroyed: () => false, webContents: { mainFrame: frame } }
    /** @type {(event:{sender:unknown,senderFrame:unknown}, value:unknown)=>void} */
    let apply = () => assert.fail('No desktop language handler')
    installLanguageBridge({ app, origin, window, language, ipcMain: { handle: (key, fn) => { if (key === 'client-language:set') apply = fn } } })
    const event = { sender: window.webContents, senderFrame: frame }
    assert.throws(() => apply({ ...event, sender: {} }, { locale: 'fr' }), /UNTRUSTED/)
    for (const locale of ['de', 'en', 'en', 'fr', 'zh-CN', 'it', 'es']) apply(event, { locale })
    createDesktopLanguage({ app, onLocaleChange })
    assert.deepEqual(rendered, ['Datei', 'File', 'Fichier', '文件', 'File', 'Archivo', 'Archivo'])
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('all platform menu commands retain their roles across all six languages', () => {
  /** @param {Electron.MenuItemConstructorOptions[]} entries
   * @returns {Electron.MenuItemConstructorOptions[]} */
  const flat = entries => entries.flatMap(entry => [entry, ...flat(Array.isArray(entry.submenu) ? entry.submenu : [])])
  /** @type {NodeJS.Platform[]} */
  const platforms = ['darwin', 'win32', 'linux']
  for (const platform of platforms) {
    const shape = flat(desktopMenuTemplate('en', platform)).map(item => item.role ?? item.type)
    assert.equal(shape.includes('pasteAndMatchStyle'), platform === 'darwin')
    assert.equal(shape.includes('front'), platform === 'darwin')
    assert.equal(shape.filter(role => role === 'quit').length, 1)
    for (const [locale, messages] of Object.entries(CLIENT_LOCALES.messages)) {
      const items = flat(desktopMenuTemplate(locale, platform))
      assert.deepEqual(items.map(item => item.role ?? item.type), shape)
      for (const entry of items) {
        assert.equal(entry.click, undefined)
        assert.equal(entry.accelerator, undefined)
        if (entry.type === 'separator' || entry.role === 'appMenu') continue
        assert.ok(entry.label && entry.label.trim())
        assert.ok(Object.values(messages).includes(entry.label))
        if (locale !== 'zh-CN') assert.doesNotMatch(entry.label, /\p{Script=Han}|\/source_|\{\w+\}/u)
      }
      assert.equal(items.find(item => item.role === 'undo')?.label, messages.menuUndo)
      assert.equal(items.find(item => item.role === 'togglefullscreen')?.label, messages.menuFullScreen)
    }
  }
})

test('desktop and Android receive the same generated native corpus and strict parameters', () => {
  const android = JSON.parse(readFileSync(new URL('../../android/app/src/main/assets/storyforge-native-locales.json', import.meta.url), 'utf8'))
  assert.deepEqual(android, CLIENT_LOCALES)
  assert.throws(() => nativeClientText('en', 'downloadTitle'), /I18N_MISSING_PARAM/)
  assert.throws(() => nativeClientText('en', 'downloadTitle', { version: '4.0.1', extra: 'x' }), /I18N_UNEXPECTED_PARAM/)
  assert.throws(() => nativeClientText('en', 'unknown'), /I18N_INVALID_MESSAGE/)
})
