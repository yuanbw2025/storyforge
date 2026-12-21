import { hostCopy, commandLanguage } from './project-copy.mjs'
import express from 'express'
import multer from 'multer'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'

/** @param {{githubToken:string,uploadDir:string,publicUploadPrefix?:string,githubFetch?:typeof fetch,receiptDir?:string}} options */
export function createFeedbackApp({ githubToken, uploadDir, publicUploadPrefix, githubFetch = fetch, receiptDir = path.join(uploadDir, '../receipts') }) {
const app = express()
const GITHUB_TOKEN = githubToken
const GITHUB_REPO = 'yuanbw2025/storyforge'
fs.mkdirSync(receiptDir, { recursive: true, mode: 0o700 })
const UPLOAD_DIR = uploadDir
const PUBLIC_UPLOAD_PREFIX = publicUploadPrefix
const MAX_IMAGE = 10 * 1024 * 1024
const MAX_VIDEO = 100 * 1024 * 1024
const MAX_OTHER = 30 * 1024 * 1024
const MAX_TOTAL = 145 * 1024 * 1024
const MAX_FILES = 3

fs.mkdirSync(UPLOAD_DIR, { recursive: true })

/** @type {Record<string,{type:string,mimes:string[]}>} */
const fileRules = {
  '.png':  { type: 'image', mimes: ['image/png'] },
  '.jpg':  { type: 'image', mimes: ['image/jpeg'] },
  '.jpeg': { type: 'image', mimes: ['image/jpeg'] },
  '.gif':  { type: 'image', mimes: ['image/gif'] },
  '.webp': { type: 'image', mimes: ['image/webp'] },

  '.mp4':  { type: 'video', mimes: ['video/mp4', 'application/octet-stream'] },
  '.webm': { type: 'video', mimes: ['video/webm', 'application/octet-stream'] },
  '.mov':  { type: 'video', mimes: ['video/quicktime', 'application/octet-stream'] },

  '.txt':  { type: 'other', mimes: ['text/plain', 'application/octet-stream'] },
  '.log':  { type: 'other', mimes: ['text/plain', 'application/octet-stream'] },
  '.json': { type: 'other', mimes: ['application/json', 'text/plain', 'application/octet-stream'] },
  '.zip':  { type: 'other', mimes: ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'] }
}

/** @param {Express.Multer.File} file */
function getRule(file) {
  const ext = path.extname(file.originalname || '').toLowerCase()
  const rule = fileRules[ext]

  if (!rule) return null
  if (!rule.mimes.includes(file.mimetype)) return null

  return { ...rule, ext }
}

/** @param {Express.Request['files']} files */
const filesOf = files => Array.isArray(files) ? files : Object.values(files ?? {}).flat()

/** @param {Express.Request['files']} [files] */
function removeFiles(files = []) {
  for (const file of filesOf(files)) {
    try {
      if (file?.path && fs.existsSync(file.path)) {
        fs.unlinkSync(file.path)
      }
    } catch (err) {
      console.error('删除临时附件失败:', err)
    }
  }
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_DIR)
  },

  filename: (_req, file, cb) => {
    const rule = getRule(file)

    if (!rule) {
      return cb(new Error(hostCopy(_req.headers['accept-language'], 'zh-CN').text('/source_138f37aa42f4620a9981e296')), '')
    }

    cb(
      null,
      `${Date.now()}-${crypto.randomUUID()}${rule.ext}`
    )
  }
})

const upload = multer({
  storage,

  limits: {
    files: MAX_FILES,
    fileSize: MAX_VIDEO
  },

  fileFilter: (_req, file, cb) => {
    if (!getRule(file)) {
      return cb(new Error(hostCopy(_req.headers['accept-language'], 'zh-CN').text('/source_138f37aa42f4620a9981e296')))
    }

    cb(null, true)
  }
})

/** @type {Map<string,number[]>} */
const rateMap = new Map()

/** @type {import('express').RequestHandler} */
const rateLimit = (req, res, next) => {
  const forwarded = req.headers['x-forwarded-for']

  const ip = req.method + ':' + String(
    forwarded || req.socket.remoteAddress || ''
  )
    .split(',')[0]
    .trim()

  const now = Date.now()
  const windowMs = 10 * 60 * 1000
  const maxRequests = req.method === 'GET' ? 60 : 5

  const current = rateMap.get(ip) || []
  const recent = current.filter(
    time => now - time < windowMs
  )

  if (recent.length >= maxRequests) {
    return res.status(429).json({
      ok: false,
      error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_dc6c18be3f9e467506c93410')
    })
  }

  recent.push(now)
  rateMap.set(ip, recent)

  next()
}

setInterval(() => {
  const now = Date.now()
  const windowMs = 10 * 60 * 1000

  for (const [ip, times] of rateMap.entries()) {
    const recent = times.filter(
      time => now - time < windowMs
    )

    if (recent.length) {
      rateMap.set(ip, recent)
    } else {
      rateMap.delete(ip)
    }
  }
}, 30 * 60 * 1000).unref()

/** @type {import('express').RequestHandler} */
const originCheck = (req, res, next) => {
  const origin = req.headers.origin

  if (
    origin &&
    origin !== 'https://docs.storyforge-lab.com'
  ) {
    return res.status(403).json({
      ok: false,
      error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_56ffc96ed2705757059b3193')
    })
  }

  next()
}

/** @param {unknown} value */
function clean(value, max = 10000) {
  return String(value ?? '')
    .replace(/\0/g, '')
    .trim()
    .slice(0, max)
}

/** @param {string} type @param {string | undefined} language */
function typeConfig(type, language) {
  if (type === 'bug') {
    return {
      prefix: '[Bug]',
      label: 'bug',
      titleFallback: hostCopy(language, 'zh-CN').text('/source_1d5c3c8201a0fa3bd11a4e26')
    }
  }

  if (type === 'feature') {
    return {
      prefix: '[Feature]',
      label: 'enhancement',
      titleFallback: hostCopy(language, 'zh-CN').text('/source_e699595a731164ca2a5db0ac')
    }
  }

  if (type === 'documentation') {
    return {
      prefix: '[Docs]',
      label: 'documentation',
      titleFallback: hostCopy(language, 'zh-CN').text('/source_dd3b94963a01a9356331f802')
    }
  }

  return null
}

/** @param {Express.Request['files']} [files] @param {string} [language] */
function validateFiles(files = [], language) {
  let total = 0

  for (const file of filesOf(files)) {
    const rule = getRule(file)

    if (!rule) {
      return hostCopy(language, 'zh-CN').text('/source_947ca4ae2ff32c492801caed')
    }

    total += file.size

    if (rule.type === 'image' && file.size > MAX_IMAGE) {
      return hostCopy(language, 'zh-CN').text('/source_080c226c0ec5d34be06fd04a', { p0: file.originalname })
    }

    if (rule.type === 'video' && file.size > MAX_VIDEO) {
      return hostCopy(language, 'zh-CN').text('/source_2c16cd9da0686bf3ffd06a24', { p0: file.originalname })
    }

    if (rule.type === 'other' && file.size > MAX_OTHER) {
      return hostCopy(language, 'zh-CN').text('/source_dcca8379d624f64d10f68cda', { p0: file.originalname })
    }
  }

  if (total > MAX_TOTAL) {
    return hostCopy(language, 'zh-CN').text('/source_72d208a74c95a15eb7917805')
  }

  return null
}

app.disable('x-powered-by')

app.get('/health', (_req, res) => {
  res.json({ ok: true })
})

const headers = { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'StoryForge-Feedback' }
const base = `https://api.github.com/repos/${GITHUB_REPO}`
/** @param {unknown} value */
const issueNumber = value => /^[1-9][0-9]{0,8}$/.test(String(value ?? '')) ? Number(value) : null
/** @param {{number:number,title:string,state:string,locked:boolean,html_url:string,body:string}} row */
const publicIssue = row => ({ number: row.number, title: row.title, state: row.state, locked: row.locked, url: row.html_url, body: row.body })
/** @param {string} url @param {RequestInit} [options] */
async function github(url, options = {}) {
  const response = await githubFetch(url, { ...options, headers: { ...headers, ...options.headers }, signal: AbortSignal.timeout(20000), redirect: 'error' })
  const data = await response.json()
  if (!response.ok) { const error = Object.assign(new Error(hostCopy(commandLanguage(), 'en').text('/source_846435691763e2a3da3186ad')), { status: response.status }); throw error }
  return data
}
app.use(express.json({ limit: '64kb' }))
app.get('/feedback', originCheck, rateLimit, async (req, res) => {
  try {
    const search = clean(req.query.search, 120)
    const page = issueNumber(req.query.page ?? '1')
    if (!page || page > 100) return res.status(400).json({ ok: false, error: hostCopy(req.headers['accept-language'], 'en').text('/source_e83e2de9b3f0354a98c2669f') })
    // Quote each word: input cannot override the fixed repository or is:issue.
    const words = search.split(/\s+/).filter(Boolean).map(word => '"' + word.replace(/["\\]/g, '') + '"').join(' ')
    const data = await github('https://api.github.com/search/issues?' + new URLSearchParams({ q: `repo:${GITHUB_REPO} is:issue ${words}`, per_page: '10', page: String(page), sort: 'updated' }))
    res.json({ ok: true, issues: data.items.filter(/** @param {{pull_request?:unknown,repository_url:string}} x */ x => !x.pull_request && x.repository_url === base).map(publicIssue), total: data.total_count, page })
  } catch { res.status(502).json({ ok: false, error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_51a5db6e499916e314d8fd9b') }) }
})
app.get('/feedback/:number', originCheck, rateLimit, async (req, res) => {
  const number = issueNumber(req.params.number)
  if (!number) return res.status(400).json({ ok: false, error: hostCopy(req.headers['accept-language'], 'en').text('/source_87de02f1b05ad68203df2c7f') })
  try {
    const row = await github(`${base}/issues/${number}`)
    if (row.pull_request) return res.status(400).json({ ok: false, error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_08fe8673166198215339b58c') })
    const page = issueNumber(req.query.page ?? '1')
    if (!page || page > 100) return res.status(400).json({ ok: false, error: hostCopy(req.headers['accept-language'], 'en').text('/source_e83e2de9b3f0354a98c2669f') })
    const comments = await github(`${base}/issues/${number}/comments?per_page=20&page=${page}`)
    res.json({ ok: true, issue: publicIssue(row), comments: comments.map(/** @param {{body:string,html_url:string,created_at:string,user?:{login:string}}} x */ x => ({ body: x.body, url: x.html_url, createdAt: x.created_at, author: x.user?.login })), page, hasMore: comments.length === 20 })
  } catch (e) { res.status(e instanceof Error && 'status' in e && e.status === 404 ? 404 : 502).json({ ok: false, error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_4c2a558f38cec6387bbc5ead') }) }
})

app.post(
  '/feedback',
  originCheck,
  rateLimit,
  upload.array('attachments', MAX_FILES),

  async (req, res) => {
    let dispatched = false
    try {
      /*
       * 隐藏字段。
       * 正常用户看不到，简单机器人可能自动填写。
       */
      if (clean(req.body.website, 200)) {
        removeFiles(req.files)

        return res.status(400).json({
          ok: false,
          error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_8a46489e03470483e0513623')
        })
      }

      const fileError = validateFiles(req.files, req.headers['accept-language'])

      if (fileError) {
        removeFiles(req.files)

        return res.status(413).json({
          ok: false,
          error: fileError
        })
      }

      const cfg = typeConfig(
        clean(req.body.type, 30), req.headers['accept-language']
      )

      if (!cfg) {
        removeFiles(req.files)

        return res.status(400).json({
          ok: false,
          error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_61cb2fc66f968dd6d0ddf813')
        })
      }

      const action = req.body.action || 'create'
      const target = issueNumber(req.body.issueNumber)
      if (!['create','comment'].includes(action) || (action === 'comment' && !target) || (action === 'create' && req.body.issueNumber)) {
        removeFiles(req.files); return res.status(400).json({ ok: false, error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_a5a7f30fcddaea76efe22acb') })
      }
      if (action === 'comment') {
        let row
        try { row = await github(`${base}/issues/${target}`) } catch { removeFiles(req.files); return res.status(404).json({ ok: false, error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_5b2cc9f4f1e4d4a7fa98faca') }) }
        if (row.pull_request || row.locked) { removeFiles(req.files); return res.status(409).json({ ok: false, error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_a9ff4ea485cefa64595a64aa') }) }
      }
      const title =
        clean(req.body.title, 180) ||
        cfg.titleFallback

      const description =
        clean(req.body.description, 12000)

      if (!description) {
        removeFiles(req.files)

        return res.status(400).json({
          ok: false,
          error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_0ec186360c0ee81bde434f0b')
        })
      }

      const fields = [
        [hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_cbeef2541ec5a7e12753e538'), clean(req.body.type, 30)],
        [hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_2350eb7f97ab2436891d72da'), clean(req.body.version, 100)],
        [hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_360480034cc3e9d32da9e262'), clean(req.body.os, 100)],
        [hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_e19c3b9e266c69c952f9f265'), clean(req.body.browser, 100)],
        [hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_a945ebfe1e88d60af102dc54'), clean(req.body.module, 150)],
        [hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_f28836158814b44a3192c501'), clean(req.body.model, 150)],
        [hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_888864b0c36f1dcefffbaf9c'), clean(req.body.page, 500)],
        [hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_9e38f453fe8574c6d0cfc1cd'), clean(req.body.contact, 300)]
      ].filter(([, value]) => value)

      const extraSections = [
        [hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_4356ef02c285358ccff09b8e'), clean(req.body.problem, 12000)],
        [hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_ce3597f37f12637d47a21061'), clean(req.body.steps, 12000)],
        [hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_834bf2ae9b7b04e1cd1557a0'), clean(req.body.expected, 12000)],
        [hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_89e6cbdf5bc4936d95560e37'), clean(req.body.actual, 12000)],
        [hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_fde16844cd3ad5bc864115d4'), clean(req.body.solution, 12000)],
        [hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_7df746425e352ec3d5fcf38c'), clean(req.body.correction, 12000)],
        [hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_dbf4d7a56557eb459cb9a723'), clean(req.body.extra, 12000)]
      ].filter(([, value]) => value)

      let body =
        hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_b4d86c1c3ab7679217c612f1', { p0: description })

      if (fields.length) {
        body += hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_799f0f1f3a308e9a99a4884c')

        for (const [key, value] of fields) {
          body += `- **${key}：** ${value}\n`
        }
      }

      for (const [heading, value] of extraSections) {
        body += `\n## ${heading}\n\n${value}\n`
      }

      if (filesOf(req.files).length) {
        body +=
          hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_dd23e2f2266cdc40e1ee79ce')

        for (const file of filesOf(req.files)) {
          const url =
            `${PUBLIC_UPLOAD_PREFIX}/${encodeURIComponent(file.filename)}`

          const original =
            clean(file.originalname, 200)

          body += `- [${original}](${url})\n`
        }
      }

      body +=
        hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_09d82ca27f7da335b532047e')

      if (body.length > 60000) { removeFiles(req.files); return res.status(413).json({ ok: false, error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_165f2dc68aacbae10784c154') }) }
      let receiptPath
      if (req.body.requestId) {
        if (!/^[0-9a-f-]{36}$/i.test(req.body.requestId)) { removeFiles(req.files); return res.status(400).json({ ok: false, error: hostCopy(req.headers['accept-language'], 'en').text('/source_afbfcc9dd1152cc3ae2b7940') }) }
        receiptPath = path.join(receiptDir, req.body.requestId + '.json')
        const input = { ...req.body }; delete input.requestId
        const digest = crypto.createHash('sha256').update(JSON.stringify(Object.entries(input).sort()))
        for (const file of filesOf(req.files)) { digest.update(JSON.stringify([file.originalname, file.mimetype, file.size])); for await (const chunk of fs.createReadStream(file.path)) digest.update(chunk) }
        const hash = digest.digest('hex')
        if (fs.existsSync(receiptPath)) {
          const prior = JSON.parse(fs.readFileSync(receiptPath, 'utf8')); removeFiles(req.files)
          if (prior.hash !== hash) return res.status(409).json({ ok: false, error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_3fcb1192a8fb586a1ea0a88e') })
          if (prior.result) return res.json(prior.result)
          return res.status(409).json({ ok: false, error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_9f9b47f99a1443c79e85bcfa') })
        }
        if (fs.readdirSync(receiptDir).length >= 10000) { removeFiles(req.files); return res.status(503).json({ ok: false, error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_8016a0e6752dca4c96fb5d29') }) }
        fs.writeFileSync(receiptPath, JSON.stringify({ hash }), { flag: 'wx', mode: 0o600 })
      }
      dispatched = true
      const response = await githubFetch(
        `${base}/issues${action === 'comment' ? `/${target}/comments` : ''}`,
        {
          method: 'POST',
          signal: AbortSignal.timeout(20000), redirect: 'error',

          headers: {
            Authorization: `Bearer ${GITHUB_TOKEN}`,
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'Content-Type': 'application/json',
            'User-Agent': 'StoryForge-Feedback'
          },

          body: JSON.stringify(action === 'comment' ? { body: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_84aac2812253a939b8174a7f', { p0: body }) } : { title: `${cfg.prefix} ${title}`, body, labels: [cfg.label] })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        console.error('GitHub API error:', response.status)

        removeFiles(req.files)

        return res.status(502).json({
          ok: false,
          error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_dc7fc5badd2bdf5e5d9146b7')
        })
      }

      if (typeof data.html_url !== 'string' || !data.html_url.startsWith('https://github.com/yuanbw2025/storyforge/issues/') || (action === 'create' && !Number.isSafeInteger(data.number))) throw new Error(hostCopy(req.headers['accept-language'], 'en').text('/source_7dc513d20851aecac7972cb0'))
      const result = {
        ok: true,
        issueNumber: action === 'comment' ? target : data.number,
        action, url: data.html_url
      }
      if (receiptPath) { const prior = JSON.parse(fs.readFileSync(receiptPath, 'utf8')); const temporary = receiptPath + '.tmp'; fs.writeFileSync(temporary, JSON.stringify({ hash: prior.hash, result }), { mode: 0o600 }); fs.renameSync(temporary, receiptPath) }
      res.json(result)
    } catch {
      console.error('feedback request failed')

      if (!dispatched) removeFiles(req.files)

      res.status(502).json({
        ok: false,
        error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_f8d3ef6bd2a32d6291c5e27d')
      })
    }
  }
)

/** @type {import('express').ErrorRequestHandler} */
const handleError = (error, req, res, next) => {
  void next // Express identifies error middleware by its four parameters.
  console.error('feedback request failed')

  removeFiles(req.files)

  if (error?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      ok: false,
      error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_d53758f2baeb33a25657ffe7')
    })
  }

  if (error?.code === 'LIMIT_FILE_COUNT') {
    return res.status(413).json({
      ok: false,
      error: hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_171747707b5358edee5104a1')
    })
  }

  return res.status(400).json({
    ok: false,
    error: error?.message || hostCopy(req.headers['accept-language'], 'zh-CN').text('/source_219481a6dde7d8a575d5ae39')
  })
}
app.use(handleError)

return app
}
