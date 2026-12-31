import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { collectNativeText } from './collect-native-text.mjs'

test('native Java bindings distinguish the reviewed ClientLanguage readers from unrelated text methods', () => {
  const key='/source_7679de29c98a1ea9bc68e71b'
  const source=`class ClientUpdatePlugin { private String text(String key) { return ClientLanguage.text(getContext(), key); } void run() { call.reject(text("${key}")); } }`
  const file='android/app/src/main/java/com/storyforge/client/ClientUpdatePlugin.java'
  assert.equal(collectNativeText(file,source,{includeEnglish:true}).bindings?.length,1)
  assert.equal(collectNativeText('other/ClientUpdatePlugin.java',source,{includeEnglish:true}).bindings?.length,0)
  assert.equal(collectNativeText(file,source.replace('ClientLanguage.text(getContext(), key)','other(key)'),{includeEnglish:true}).bindings?.length,0)
  assert.equal(collectNativeText(file,source.replace('void run()', 'String text(String other) {return other;} void run()'),{includeEnglish:true}).bindings?.length,0)
  assert.throws(()=>collectNativeText(file,source.replace(`text("${key}")`,`text("${key}", extra)`),{includeEnglish:true}),/ARGUMENTS_INVALID/)
  const http='android/app/src/main/java/com/storyforge/client/StoryForgeHttpPlugin.java'
  assert.equal(collectNativeText(http,`class Http { void run() {call.reject(ClientLanguage.text(getContext(),"${key}"));} }`,{includeEnglish:true}).bindings?.length,1)
})

test('extracts fixed native messages while preserving protocol, lookup, resource and format identities', () => {
  const source = String.raw`@CapacitorPlugin(name = "StoryForgeFiles")
class NativeCopy {
  String 状态 = "已就绪";
  void show() {
    // 工程注释 "不是文案"
    call.reject("Invalid chunked transfer");
    throw new IllegalStateException("Client language resources unavailable");
    dialog.setTitle("Ready");
    dialog.setMessage("下载完成");
    call.reject("保存失败", "SF_NATIVE_FILE_SAVE");
    result.put("稳定字段", "协议数据");
    ClientLanguage.text(getContext(), "nativeNetworkFailed", "version", version);
    text("cancel"); changed("checking"); failed("androidNetwork");
    if (status.equals("完成") || "取消".equals(status) || status == "等待") {}
    Pattern.compile("[中文]+"); value.replaceAll("匹配", "替换");
    new File(cache, "exports"); new URL("https://example.invalid/file.json");
    String mime = "application/octet-stream", path = "中文资源.json";
    new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
    String.format("%02x", 1); String.format("Downloaded %1$d files", count);
    String suffix = "版本：" + version + "，请重启。";
    char brace = '{', c = '中';
    /* "工程块注释" */
  }
}`
  const found = collectNativeText('android/NativeCopy.java', source, { includeEnglish: true })
  assert.equal(found.parseErrors, 0)
  assert.deepEqual(found.records.map(row => row.text), ['已就绪', 'Invalid chunked transfer', 'Client language resources unavailable', 'Ready', '下载完成', '保存失败', '协议数据', 'Downloaded %1$d files', '版本：', '，请重启。'])
  assert.equal(found.records.find(row => row.text === 'Invalid chunked transfer')?.sourceLanguage, 'en')
  const nativeSaveFailure = found.records.find(row => row.text === '保存失败')
  assert.ok(nativeSaveFailure)
  assert.equal(nativeSaveFailure.sourceLanguage, undefined)
  assert.ok(found.records.every(row => row.params.length === 0))
  assert.deepEqual(found.records.filter(row => row.composition).map(row => row.text), ['版本：', '，请重启。'])
  const downloadComplete = found.records.find(row => row.text.startsWith('Downloaded'))
  assert.ok(downloadComplete)
  assert.equal(downloadComplete.binding, 'requires-native-format-review')
  assert.deepEqual(downloadComplete.formatControls, [{ value: '%1$d', index: 11 }])
  for (const kind of ['engineering-comment', 'stable-identifier', 'comparison-identity', 'lookup-or-matching-rule', 'registered-native-message-identity', 'native-annotation-identity', 'native-error-code-identity', 'native-resource-or-protocol-path', 'native-format-control', 'java-character-literal-requires-review']) assert.ok(found.retained.some(row => row.kind === kind), kind)
  assert.equal(found.retained.filter(row => row.kind === 'engineering-comment').length, 2)
  assert.ok(found.retained.some(row => source.slice(row.start, row.end) === '"稳定字段"'))
  assert.deepEqual(collectNativeText('NativeCopy.java', source).records.map(row => row.text), ['已就绪', '下载完成', '保存失败', '协议数据', '版本：', '，请重启。'])
})

test('decodes Java escapes before lexing and keeps raw UTF-16 source offsets and physical lines', () => {
  const source = '// 🐈 中文注释\r\n' + String.raw`class Copy { String a = "\u4e2d\u6587\n\"确认\"\141";` + '\r\n'
    + String.raw`String b = "\\u4e2d"; String c = "\uuuu4e2d"; String d = "转义\\\u4e2d";` + '\n'
    + String.raw`\u002f\u002f "隐藏中文"` + '\n'
    + String.raw`String e = "\u005cn中文"; char c = '\u4e2d'; }`
  const found = collectNativeText('Copy.java', source, { includeEnglish: true })
  assert.equal(found.parseErrors, 0)
  assert.deepEqual(found.records.map(row => row.text), ['中文\n"确认"a', '中', '转义\\中', '\n中文'])
  assert.deepEqual(found.records.map(row => row.line), [2, 3, 3, 5])
  assert.equal(found.records[0].start, source.indexOf('"\\u4e2d'))
  assert.equal(source.slice(found.records[0].start, found.records[0].end), String.raw`"\u4e2d\u6587\n\"确认\"\141"`)
  assert.ok(found.retained.some(row => row.kind === 'engineering-comment' && source.slice(row.start, row.end).startsWith('\\u002f\\u002f')))
  assert.ok(found.retained.some(row => row.kind === 'java-character-literal-requires-review' && source.slice(row.start, row.end) === String.raw`'\u4e2d'`))
})

test('surfaces unsupported native syntax and lexical failures without treating them as translated copy', () => {
  const source = 'class Copy { String a = """\n文本块\n"""; String b = "bad\\q中文"; char c = \'ab\'; }'
  const found = collectNativeText('Copy.java', source, { includeEnglish: true })
  assert.equal(found.records.length, 0)
  assert.equal(found.parseErrors, 3)
  assert.deepEqual(found.diagnostics.map(row => row.kind), ['unsupported-java-text-block', 'invalid-java-literal', 'invalid-java-literal'])
  const textBlock = found.retained.find(row => row.kind === 'unsupported-java-text-block')
  assert.ok(textBlock)
  assert.equal(source.slice(textBlock.start, textBlock.end), '"""\n文本块\n"""')
  for (const [broken, kind] of [['class X { String a="未结束', 'unterminated-java-literal'], ['/* 未结束', 'unterminated-java-comment'], [String.raw`class X { String a="\u12x4中文"; }`, 'invalid-java-unicode-escape'], ['class X {', 'unclosed-java-delimiter']]) assert.ok(collectNativeText('X.java', broken).diagnostics.some(row => row.kind === kind), kind)
  assert.equal(collectNativeText('Copy.kt', '"中文"').diagnostics[0].kind, 'unsupported-native-source-language')
})

test('inventories actual production Java English failures without executing application source', () => {
  const directory = new URL('../../android/app/src/main/java/com/storyforge/client/', import.meta.url)
  const results = fs.readdirSync(directory).filter(file => file.endsWith('.java')).map(file => ({ file, ...collectNativeText('android/app/src/main/java/com/storyforge/client/' + file, fs.readFileSync(new URL(file, directory), 'utf8'), { includeEnglish: true }) }))
  assert.deepEqual(results.map(result => result.file).sort(), [
    'ClientDiagnosticsPlugin.java', 'ClientLanguage.java', 'ClientUpdatePlugin.java', 'MainActivity.java',
    'ManuscriptBoundary.java', 'ManuscriptWebView.java', 'ReleasePolicy.java', 'StoryForgeFilesPlugin.java',
    'StoryForgeHttpPlugin.java',
  ])
  for (const name of ['ManuscriptBoundary.java', 'ManuscriptWebView.java']) {
    const result = results.find(entry => entry.file === name)
    assert.ok(result)
    assert.deepEqual(result.records, [])
    assert.deepEqual(result.bindings, [])
    const source = fs.readFileSync(new URL(name, directory), 'utf8')
    const identities = result.retained.filter(row => row.kind !== 'engineering-comment')
      .map(row => [row.kind, source.slice(row.start, row.end)])
    assert.deepEqual(identities, name === 'ManuscriptBoundary.java' ? [] : [
      ['native-symbolic-identity', '"StoryForgeParagraph"'],
      ['native-resource-or-protocol-path', '"https://localhost"'],
    ])
  }
  assert.ok(results.every(result => result.parseErrors === 0))
  const messages = results.flatMap(result => result.records.map(row => row.text))
  for (const expected of ['Unsupported client locale', 'Client language resources unavailable', 'Invalid stable version']) assert.ok(messages.includes(expected), expected)
  assert.ok(!messages.includes('Invalid client locale'))
  assert.deepEqual(results.find(result => result.file === 'ClientUpdatePlugin.java')?.bindings?.map(binding => binding.key).sort(), ['/source_7679de29c98a1ea9bc68e71b', '/source_ead668629ee3c9cc6f0302af'])
  for (const localized of ['Invalid chunked transfer', 'Invalid chunk data', 'Invalid chunk size', 'Inconsistent chunked transfer', 'Invalid or busy transfer', 'Transfer closed']) assert.ok(!messages.includes(localized), localized)
  assert.ok(!messages.some(message => message === 'nativeNetworkFailed' || message === 'StoryForge-Android' || message === 'yyyy-MM-dd\'T\'HH:mm:ss.SSS\'Z\'' || message === '%02x'))
})
