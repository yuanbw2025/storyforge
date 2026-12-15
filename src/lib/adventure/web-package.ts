import { getLang } from '../../i18n'
import { prepareProjectCopyLocale } from '../../i18n/project-copy'
import type { LangCode } from '../../i18n/catalog'
import { ProjectCopyError as SfProjectCopyError, readPreparedProjectCopy } from "../../i18n/project-copy-value"
import JSZip from 'jszip'
import { isAdventureWebAssetPath } from './web-player-policy'
import { verifyTextAdventureCommunityPackageV1, type TextAdventureCommunityPackageV1 } from './community-package'

export const MAXIMUM_ADVENTURE_WEB_METADATA_BYTES_V1 = 24 * 1024 * 1024

const CHUNK_BYTES = 8 * 1024 * 1024
const MAXIMUM_BYTES = 350 * 1024 * 1024
const FILE_PATH = /^media\/[a-f0-9]{64}-\d+\.bin$/

export interface AdventureWebPackageV1 {
  schema: 'storyforge.adventure-web-package'
  version: 1
  /** Original verified envelope; only base64 media moves to binary files. */
  candidate: TextAdventureCommunityPackageV1
  media: Array<{ assetKey: string; byteSize: number; paths: string[] }>
}

export async function exportAdventureWebPackageFromBrowserV1(input: {
  locale?: LangCode
  candidate: TextAdventureCommunityPackageV1
  signal?: AbortSignal
  createZip?: typeof createAdventureWebZipV1
}) {
  const locale = input.locale ?? getLang()
  await prepareProjectCopyLocale(locale)
  const response = await fetch(`${import.meta.env.BASE_URL}player/adventure-player-template.zip`, { cache: 'no-store', signal: input.signal })
  if (!response.ok) throw new SfProjectCopyError('/source_66ea245db371393d6ab6f648', '独立播放器模板不可用，无法导出网页包。')
  const template = await response.arrayBuffer()
  return (input.createZip ?? createAdventureWebZipV1)({ candidate: input.candidate, template, locale })
}

function toBase64(bytes: Uint8Array): string {
  const chunks: string[] = []
  for (let offset = 0; offset < bytes.length; offset += 32768) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 32768)))
  }
  return btoa(chunks.join(''))
}

/** Verify the original candidate again after every byte has been reassembled. */
export async function readAdventureWebPackageV1(
  value: unknown,
  expectedHash: string,
  read: (path: string, maximumBytes: number) => Promise<Uint8Array>,
): Promise<TextAdventureCommunityPackageV1> {
  const envelope = value as AdventureWebPackageV1
  if (!envelope || envelope.schema !== 'storyforge.adventure-web-package' || envelope.version !== 1
    || !Array.isArray(envelope.media) || !envelope.candidate?.distributionBundle?.media
    || envelope.candidate.candidatePackageHash !== expectedHash || !/^[a-f0-9]{64}$/.test(expectedHash)) {
    throw new SfProjectCopyError("/source_b65509f91451f26bc0c513d4", '网页游戏包身份或格式无效。')
  }
  const candidate = structuredClone(envelope.candidate)
  const assets = candidate.distributionBundle.media
  if (assets.length !== envelope.media.length || assets.length > 1000) throw new SfProjectCopyError("/source_fe13ec3c8c4388755385a9d3", '游戏媒资清单不闭合。')
  let total = 0
  for (let index = 0; index < assets.length; index++) {
    const { asset, dataBase64 } = assets[index]
    const entry = envelope.media[index]
    if (!entry || entry.assetKey !== asset.assetKey || entry.byteSize !== asset.byteSize || dataBase64 !== ''
      || !Number.isSafeInteger(entry.byteSize) || entry.byteSize <= 0
      || !Array.isArray(entry.paths) || entry.paths.length !== Math.ceil(entry.byteSize / CHUNK_BYTES)
      || (total += entry.byteSize) > MAXIMUM_BYTES) throw new SfProjectCopyError("/source_d5686eeb44431a797ed2a097", '游戏媒资大小或绑定无效。')
    const bytes = new Uint8Array(entry.byteSize)
    let offset = 0
    for (const [part, path] of entry.paths.entries()) {
      if (typeof path !== 'string' || !FILE_PATH.test(path) || path !== `media/${asset.blobContentHash}-${part}.bin`) {
        throw new SfProjectCopyError("/source_d99413b81307b8b4d1ba4d40", '游戏媒资路径无效。')
      }
      const expectedSize = Math.min(CHUNK_BYTES, entry.byteSize - offset)
      const chunk = await read(path, expectedSize)
      if (chunk.byteLength !== expectedSize) throw new SfProjectCopyError("/source_b29c5e20fea41dcca7a6f23e", '游戏媒资缺失或大小不一致。')
      bytes.set(chunk, offset)
      offset += chunk.length
    }
    assets[index].dataBase64 = toBase64(bytes)
  }
  return verifyTextAdventureCommunityPackageV1(candidate)
}

/** Export only the software shell. The package contents, identity and save scope are untouched. */
export function renderAdventureWebShell(html: string, locale: LangCode): string {
  const copy = readPreparedProjectCopy(locale)
  const labels: Record<string, string> = {
    STORYFORGE_UI_LANG: locale,
    STORYFORGE_UI_TITLE: copy.text('/source_a1f4ba4bcd91310484de9ac1'),
    STORYFORGE_UI_OPENING: copy.text('/source_f0e2609dc0fd8108f14361cc'),
    STORYFORGE_UI_FILE_HELP: copy.text('/source_7f5c1a5c3dddf2f93f4624d6'),
    STORYFORGE_UI_NOTICE: copy.text('/source_3f1604cc64491799e3ad5de3'),
    STORYFORGE_UI_JS: copy.text('/source_7bb7b00e982bf46938b80f38'),
  }
  return html.replace(/STORYFORGE_UI_[A-Z_]+/g, token => labels[token]
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'))
}

export async function createAdventureWebZipV1(input: {
  locale: LangCode
  candidate: unknown
  template: ArrayBuffer
}): Promise<{ blob: Blob; filename: string }> {
  const verified = await verifyTextAdventureCommunityPackageV1(input.candidate)
  const zip = await JSZip.loadAsync(input.template)
  const html = await zip.file('index.html')?.async('string')
  if (!html?.includes('STORYFORGE_GAME_HASH') || !html.includes('STORYFORGE_UI_LANG') || !zip.file('LICENSE.runtime.txt') || !zip.file('THIRD-PARTY-NOTICES.txt')) throw new SfProjectCopyError("/source_f00b73f52a9eb4aa0ff73a5b", '独立播放器模板缺失或版本不符，请重新构建项目。')
  // A template is built locally from this same revision, never downloaded from a third party.
  const fontNotices = new Set(Object.keys(zip.files).flatMap(path => {
    const font = /^assets\/([\w.-]+)-[\w-]{8}\.woff2$/.exec(path)
    return font && !zip.files[path].dir ? ['font-notices/' + font[1] + '-OFL.txt'] : []
  }))
  if (Object.keys(zip.files).some(path => !['index.html', 'LICENSE.runtime.txt', 'THIRD-PARTY-NOTICES.txt'].includes(path)
    && !fontNotices.has(path)
    && !isAdventureWebAssetPath(path) && !zip.files[path].dir)) {
    throw new SfProjectCopyError("/source_a9185ca8c84198c1aeed93dc", '独立播放器模板含有非播放器文件。')
  }
  const candidate = structuredClone(verified)
  const media: AdventureWebPackageV1['media'] = []
  for (const row of candidate.distributionBundle.media) {
    const binary = atob(row.dataBase64)
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0))
    const paths: string[] = []
    for (let offset = 0, part = 0; offset < bytes.length; offset += CHUNK_BYTES, part++) {
      const path = `media/${row.asset.blobContentHash}-${part}.bin`
      zip.file(path, bytes.slice(offset, offset + CHUNK_BYTES))
      paths.push(path)
    }
    row.dataBase64 = ''
    media.push({ assetKey: row.asset.assetKey, byteSize: row.asset.byteSize, paths })
  }
  const envelope: AdventureWebPackageV1 = { schema: 'storyforge.adventure-web-package', version: 1, candidate, media }
  zip.file('index.html', renderAdventureWebShell(html, input.locale).replace('STORYFORGE_GAME_HASH', verified.candidatePackageHash))
  const metadata = JSON.stringify(envelope)
  if (new TextEncoder().encode(metadata).length > MAXIMUM_ADVENTURE_WEB_METADATA_BYTES_V1) throw new SfProjectCopyError("/source_83960e3679ad664b3add5a58", '游戏剧情与验收元数据超过独立网页包上限。')
  zip.file('game.json', metadata)
  zip.file('README.txt', readPreparedProjectCopy(input.locale).text('/source_89c037a6f1f083b3fa54987b'))
  return {
    blob: await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } }),
    filename: `adventure-web-${verified.candidatePackageHash.slice(0, 12)}.zip`,
  }
}

/** Bound streaming reader prevents an oversized/corrupt host response consuming unbounded memory. */
export async function readAdventureWebFileV1(path: string, maximumBytes: number): Promise<Uint8Array> {
  const response = await fetch(new URL(path, new URL('.', location.href)), { credentials: 'omit', redirect: 'error' })
  if (!response.ok || !response.body) throw ((sfErrorP02) => new SfProjectCopyError("/source_9b5abb7053359d72fd513614", `游戏文件无法读取：${sfErrorP02}`, {p0: sfErrorP02}))(`${(path)}`)
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const result = await reader.read()
      if (result.done) break
      size += result.value.length
      if (size > maximumBytes) throw ((sfErrorP0) => new SfProjectCopyError("/source_367354541e8eaf098f803fad", `游戏文件超出大小上限：${sfErrorP0}`, {p0: sfErrorP0}))(`${(path)}`)
      chunks.push(result.value)
    }
  } catch (cause) { await reader.cancel().catch(() => undefined); throw cause }
  finally { reader.releaseLock() }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
  return bytes
}
