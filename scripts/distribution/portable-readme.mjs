import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { hostCopy } from './project-copy.mjs'

const [, , output, version] = process.argv
for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es']) {
  const name = locale === 'zh-CN' ? 'README.txt' : 'README.' + locale + '.txt'
  const text = hostCopy(locale, 'zh-CN').text('/source_bafad8fad8c0ea8daeb9580b', { p0: version })
  writeFileSync(join(output, name), text, 'utf8')
}
