import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CLIENT_LOCALES, createDesktopLanguage, installLanguageBridge, nativeClientText } from './language.mjs'

test('native locale persists separately without changing the author profile or rewriting user text', () => {
  const root = mkdtempSync(join(tmpdir(), 'storyforge-native-language-'))
  try {
    const app = { isPackaged: false, getPath: () => root, getLocale: () => 'en-US' }
    writeFileSync(join(root, 'author-original'), '原稿 {folder} $& <script>')
    const language = createDesktopLanguage({ app })
    assert.equal(language.getLocale(), 'zh-CN') // Other locales are still private previews.
    language.setLocale('en', true)
    assert.equal(language.text('folderWrite', { folder: '原稿 {folder} $& <script>' }), 'Allow StoryForge to read and write the selected folder “原稿 {folder} $& <script>”?')
    assert.equal(createDesktopLanguage({ app }).getLocale(), 'en')
    assert.equal(readFileSync(join(root, 'author-original'), 'utf8'), '原稿 {folder} $& <script>')
    assert.throws(() => language.setLocale('xx', true), /SF_NATIVE_LOCALE_UNSUPPORTED/)
    assert.equal(language.getLocale(), 'en')
    assert.equal(createDesktopLanguage({ app: { ...app, isPackaged: true } }).getLocale(), 'zh-CN')
    writeFileSync(join(root, 'client-language.json'), '{broken')
    assert.equal(createDesktopLanguage({ app }).getLocale(), 'zh-CN')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('only the trusted main document can change a native preference, with the same preview gate', () => {
  const root = mkdtempSync(join(tmpdir(), 'storyforge-native-language-ipc-'))
  try {
    const app = { isPackaged: false, getPath: () => root, getLocale: () => 'zh-CN' }
    const language = createDesktopLanguage({ app })
    const frame = { url: 'http://localhost:17831/storyforge/' }
    const window = { isDestroyed: () => false, webContents: { mainFrame: frame } }
    /** @type {(event:{sender:unknown,senderFrame:unknown},value:unknown)=>void} */
    let handler = () => { throw new Error('Language bridge not installed') }
    installLanguageBridge({ language, window, app, origin: 'http://localhost:17831', ipcMain: { handle: (_key, callback) => { handler = callback } } })
    const event = { sender: window.webContents, senderFrame: frame }
    assert.throws(() => handler(event, { locale: 'en' }), /SF_NATIVE_LOCALE_UNSUPPORTED/)
    frame.url += '?i18nPreview=1'
    for (const value of [null, [], { locale: 'en', extra: true }, { locale: 'xx' }, { locale: 12 }]) assert.throws(() => handler(event, value))
    assert.throws(() => handler({ ...event, senderFrame: { url: frame.url } }, { locale: 'en' }), /SF_NATIVE_LOCALE_UNTRUSTED_CALLER/)
    assert.throws(() => handler({ ...event, sender: {} }, { locale: 'en' }), /SF_NATIVE_LOCALE_UNTRUSTED_CALLER/)
    frame.url = 'https://example.com/storyforge/?i18nPreview=1'
    assert.throws(() => handler(event, { locale: 'en' }), /SF_NATIVE_LOCALE_UNTRUSTED_CALLER/)
    frame.url = 'http://localhost:17831/storyforge/?i18nPreview=1'
    handler(event, { locale: 'en' })
    assert.equal(language.text('exitTitle'), 'Quit StoryForge?')
    handler(event, { locale: 'fr' })
    assert.equal(language.text('exitTitle'), CLIENT_LOCALES.messages.fr.exitTitle)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('desktop and Android receive the same generated native corpus and strict parameters', () => {
  const android = JSON.parse(readFileSync(new URL('../../android/app/src/main/assets/storyforge-native-locales.json', import.meta.url), 'utf8'))
  assert.deepEqual(android, CLIENT_LOCALES)
  assert.throws(() => nativeClientText('en', 'downloadTitle'), /I18N_MISSING_PARAM/)
  assert.throws(() => nativeClientText('en', 'downloadTitle', { version: '4.0.1', extra: 'x' }), /I18N_UNEXPECTED_PARAM/)
  assert.throws(() => nativeClientText('en', 'unknown'), /I18N_INVALID_MESSAGE/)
})
