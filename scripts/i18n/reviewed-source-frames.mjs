import { createHash } from 'node:crypto'

// Closed caller reviews are recorded in the i18n control fixture. This metadata
// never loads user data or grants permission to translate arbitrary programs.
/** @typedef {'archive-program'|'shell-comments'|'flow'|'tree'|'api-description'|'example-root'|'tsx-label'|'markup'|
 * 'motion-example'|'service-example'|'locale-example'} FrameMode */
/** @typedef {'text'|'attribute'|'locale'|'single-quoted'|'double-quoted'} FrameRole */
/** @typedef {{start: number; end: number; role: FrameRole; source: string}} FrameRange */
/** @type {ReadonlyMap<string, FrameMode>} */
const modes = new Map([
  ["e1f32dc1b74c5334b492fd41f7b5bac069cb0fc14a6c4a26d2db983cc204fdf7", "archive-program"],
  ["659b878d2eda9ecbc5a8c97919727421726fc43d261fd938167f878f409aacb2", "shell-comments"],
  ["026b4218bf13d34ec4eb7ca0cde798e7634fc084338852c1b3bb277cf7f9b281", "flow"],
  ["2f589792fe5975e310ac8e979e40a721405bfa0c63714e82c30afbfc576a81b8", "tree"],
  ["0da5f1699770cee8059e957d970c21455e38bdf15c148f65a6a9b9d67280f71d", "shell-comments"],
  ["a21ba128b59c0bd2aebb9ef873d203bc18853ad692a85ba85a915161f2ce65e0", "flow"],
  ["7a4d5747389c1618eaebd5c9fe6764194ecb9b1508f65cb2594d5beddf216932", "api-description"],
  ["0f9dc012e64976352d8da71799b920981267e84dcec6f910ea272b9cdfd40f31", "flow"],
  ["de9785ac6a16973acf10b3ab6bc0eb45a68c4fc288af4900384d15086271ef6c", "tree"],
  ["3839c30070a3625c9a0f32359e713ce32aca6196640837f7d162d20ba94c8cd8", "example-root"],
  ["630ec1dc6b84adc8561ac8b51dd611179476b8d269fc66512708ca0633a8bbff", "flow"],
  ["bc88bbe2d5631a5969ea9a6d90aed9f2bdfe243713160aa37cd3f6fc1f1348b6", "tsx-label"],
  ["89f2b3167ab1a4705be5bc63620e4b7d5d3af7be0febfcc4b360cc6f7f2b0e59", "markup"],
  ["5af81958d0dfbf80a2e6cefdcdde7734d462743f3e655e7b2cf70daaa2011194", "markup"],
  ["291e182ed9afaeff623470491cec2235e952ecc261b3170d973f124b1089d2d1", "markup"],
  ["5de648f975b3deb72be07031b8b8bcb8731bdb6b00fe8ca470f67c94eea22028", "motion-example"],
  ["64e2b17da9246f041a1cfbed08135f2e6fa36355207fb2b7b7f13e6113958ff2", "motion-example"],
  ["ffa98e41ddd2b34a7506d62617eeb2d43659787c3562ec5713510ce07815feb6", "service-example"],
  ["1c61551e027af0b0ba6a63eaaa0e8557a4cb68500a71dc0fdb1cf57911839d5f", "service-example"],
  ["94e2bc9c2aaca919067181b76857093f6833976420dda3e2bf44ddf63d149b3c", "locale-example"],
])
/** @param {string} value */
const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** @param {unknown} source */
export function reviewedSourceFrameMode(source) {
  return typeof source === 'string' ? modes.get(createHash('sha256').update(source).digest('hex')) : undefined
}

/** @param {string} source @param {FrameMode} mode */
function rangesFor(source, mode) {
  /** @type {FrameRange[]} */
  const ranges = []
  /** @param {number} start @param {number} end @param {FrameRole} role */
  const add = (start, end, role = 'text') => { if (end > start) ranges.push({ start, end, role, source: source.slice(start, end) }) }
  /** @param {RegExp} pattern @param {number} group @param {FrameRole} role */
  const capture = (pattern, group = 1, role = 'text') => {
    for (const match of source.matchAll(pattern)) {
      const start = match.index + match[0].indexOf(match[group])
      add(start, start + match[group].length, role)
    }
  }
  if (mode === 'markup') {
    // Skip script and style bodies entirely; preserve their exact source bytes.
    const excluded = [...source.matchAll(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi)].map(m => [m.index, m.index + m[0].length])
    for (const match of source.matchAll(/>([^<>]+)</g)) {
      if (excluded.some(([a, z]) => match.index >= a && match.index < z)) continue
      let offset = match.index + 1
      for (const line of match[1].split('\n')) {
        const text = line.trim()
        if (text && !/^\{p\d+\}$/.test(text)) { const start = offset + line.indexOf(text); add(start, start + text.length) }
        offset += line.length + 1
      }
    }
    capture(/aria-label="([^"\r\n]+)"/g, 1, 'attribute')
    capture(/<html lang="([^"\r\n]+)"/g, 1, 'locale')
  } else if (mode === 'tsx-label') capture(/aria-label="([^"\r\n]+)"/g, 1, 'attribute')
  else if (mode === 'shell-comments') capture(/#[ \t]+([^\r\n]+)/g)
  else if (mode === 'archive-program') {
    capture(/^#[ \t]+([^\r\n]+)/gm)
    capture(/SystemExit\(f'([^'\r\n]+)'\)/g, 1, 'single-quoted')
    capture(/echo '([^'\r\n]+)'/g, 1, 'single-quoted')
    capture(/chore\(traffic\): ([^"$\r\n]+)/g, 1, 'double-quoted')
    capture(/\$\(date -u \+%F\)([^"\r\n]+)/g, 1, 'double-quoted')
  } else if (mode === 'locale-example') {
    add(0, source.indexOf('{{'))
    capture(/"contentLanguage":"([^"\r\n]+)"/g, 1, 'locale')
  } else if (mode === 'api-description') {
    for (const m of source.matchAll(/^(?:describe|search|read|readOriginalEvidence)\(([^)]+)\) → ([^\r\n]+)/gm)) {
      const first = m.index + m[0].indexOf('(') + 1
      let at = first
      for (const argument of m[1].split(',')) { const text = argument.trim(); const start = at + argument.indexOf(text); add(start, start + text.length); at += argument.length + 1 }
      add(m.index + m[0].indexOf('→ ') + 2, m.index + m[0].length)
    }
  } else {
    let at = 0
    for (const line of source.split('\n')) {
      if (line && !line.startsWith('```')) {
        if (mode === 'tree') {
          const m = /^(?:.*?\S[ \t]{2,})(\S.*)$/.exec(line)
            ?? /^[ \t]+[\w./<>-]+ (\S.*)$/.exec(line)
          if (m) add(at + line.length - m[1].length, at + line.length)
        } else if (mode === 'example-root') {
          if (line === '我的小说/') add(at, at + line.length - 1)
        } else if (mode === 'service-example') {
          const m = /^@故事熔炉bot (?:\/生图 )?(.+)$/.exec(line)
          if (m) add(at + line.length - m[1].length, at + line.length)
        } else if (mode === 'motion-example') {
          let start = 0
          const heading = /^【([^】]+)】/.exec(line)
          if (heading) { add(at + 1, at + 1 + heading[1].length); start = heading[0].length }
          else { const fixed = /^(?:@(?:图片|音频)\d+：|\[\d+(?:\.\d+)?s-\d+(?:\.\d+)?s\] )/.exec(line); if (fixed) start = fixed[0].length }
          add(at + start, at + line.length)
        } else if (mode === 'flow') {
          const start = line.startsWith('→ ') ? 2 : 0
          add(at + start, at + line.length)
        }
      }
      at += line.length + 1
    }
  }
  ranges.sort((a, z) => a.start - z.start)
  if (!ranges.length || ranges.some((r, i) => i && r.start < ranges[i - 1].end)) return null
  // Every source Han occurrence belongs to a human slot or one of the exact
  // existing selectors/references below. A missed text slot cannot silently
  // become an immutable untranslated part of the frame.
  const identities = [...source.matchAll(/@故事熔炉bot(?: \/生图)?|@(?:图片|音频)\d+|#variant-[甲乙]|长篇\|节点\|世界引擎\|TTRPG\|漫画/g)]
    .map(m => ({ start: m.index, end: m.index + m[0].length }))
  if ([...source.matchAll(/\p{Script=Han}/gu)].some(m => ![...ranges, ...identities].some(r => m.index >= r.start && m.index < r.end))) return null
  return ranges
}

/** @param {unknown} source @param {unknown} translated */
export function reviewedSourceFrame(source, translated = source) {
  const mode = reviewedSourceFrameMode(source)
  if (typeof source !== 'string' || typeof translated !== 'string' || !mode) return null
  const ranges = rangesFor(source, mode)
  if (!ranges) return null
  let pattern = '^', end = 0
  for (const r of ranges) {
    pattern += escape(source.slice(end, r.start)) + '([^\r\n]*?)'
    end = r.end
  }
  const match = new RegExp(pattern + escape(source.slice(end)) + '$', 'u').exec(translated)
  if (!match || match.length !== ranges.length + 1) return null
  return { mode, leaves: ranges.map((r, i) => ({ ...r, translation: match[i + 1] })) }
}
