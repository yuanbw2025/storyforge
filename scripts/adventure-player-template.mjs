import { hostCopy } from './distribution/project-copy.mjs'
import { build } from 'vite'
import fs from 'node:fs/promises'
import path from 'node:path'
import JSZip from 'jszip'

/** @param {{root: string; writeAssets?: boolean}} options */
export async function buildAdventurePlayerTemplate({ root, writeAssets = false }) {
  const result = await build({ root, configFile: path.join(root, 'vite.adventure-player.config.ts'), mode: 'adventure-player',
    envFile: false, build: { write: writeAssets } })
  const outputs = (Array.isArray(result) ? result : [result]).flatMap(item => 'output' in item ? item.output : [])
  const byName = [...outputs].sort((left, right) => left.fileName.localeCompare(right.fileName, 'en'))
  if (!byName.some(output => output.fileName === 'adventure-web.html')) throw new Error('The independent player build is missing its HTML entry.')
  const zip = new JSZip()
  for (const output of byName) {
    const filename = output.fileName === 'adventure-web.html' ? 'index.html' : output.fileName
    zip.file(filename, output.type === 'chunk' ? output.code : output.source)
  }
  zip.file('LICENSE.runtime.txt', await fs.readFile(path.join(root, 'LICENSE')))
  // Self-hosted fonts sit outside the npm packages inspected below.
  for (const name of (await fs.readdir(path.join(root, 'src/assets/fonts'))).sort()) {
    if (!name.endsWith('.woff2')) continue
    const stem = name.slice(0, -'.woff2'.length)
    if (!zip.filter(relative => relative.startsWith(`assets/${stem}-`) && relative.endsWith('.woff2')).length) continue
    const license = `${stem}-OFL.txt`
    zip.file(`font-notices/${license}`, await fs.readFile(path.join(root, 'src/assets/fonts', license)))
  }
  // Preserve notices for packages that are actually present in the player's
  // bundle. The template contains no author workspace or development assets.
  const packageRoots = new Set()
  for (const chunk of outputs) {
    if (chunk.type !== 'chunk') continue
    for (const moduleId of Object.keys(chunk.modules)) {
      const normalized = moduleId.replace(/^\0+/, '').replaceAll('\\', '/')
      if (!normalized.startsWith('/') && !/^[a-z]:\//i.test(normalized)) continue
      const marker = normalized.lastIndexOf('/node_modules/')
      if (marker < 0) continue
      const rest = normalized.slice(marker + '/node_modules/'.length).split('/')
      const packageName = rest[0].startsWith('@') ? rest.slice(0, 2).join('/') : rest[0]
      packageRoots.add(normalized.slice(0, marker) + '/node_modules/' + packageName)
    }
  }
  const notices = [['en', 'zh-CN', 'fr', 'de', 'it', 'es'].map(locale => hostCopy(locale, 'en').text('/source_145c02db43d0719649d3bc74')).join(' / ')]
  for (const packageRoot of [...packageRoots].sort()) {
    const metadata = JSON.parse(await fs.readFile(path.join(packageRoot, 'package.json'), 'utf8'))
    notices.push(`\n${metadata.name} ${metadata.version}\nLicense: ${typeof metadata.license === 'string' ? metadata.license : JSON.stringify(metadata.license ?? ['en', 'zh-CN', 'fr', 'de', 'it', 'es'].map(locale => hostCopy(locale, 'en').text('/source_6801d9339f48457b87deed14')).join(' / '))}\n`)
    const entries = await fs.readdir(packageRoot, { withFileTypes: true })
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
      if (entry.isFile() && /^(?:licen[cs]e|notice|copying)(?:[.-].*)?$/i.test(entry.name)) {
        notices.push(`${entry.name}\n${await fs.readFile(path.join(packageRoot, entry.name), 'utf8')}`)
      }
    }
  }
  zip.file('THIRD-PARTY-NOTICES.txt', notices.join('\n'))
  const zipEpoch = new Date('1980-01-01T00:00:00Z')
  zip.forEach((_, entry) => { entry.date = zipEpoch })
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
}
