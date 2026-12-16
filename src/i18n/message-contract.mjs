/** Shared by the runtime and the build check; no React, DOM, database or network. */
const pluralCategories = new Set(['zero', 'one', 'two', 'few', 'many', 'other'])
/** @typedef {import('./types.js').MessageParams} MessageParams */
/** @typedef {import('./types.js').PluralMessage} PluralMessage */
/** @typedef {Map<string, { plural: boolean; parameters: string[] }>} CatalogMessages */
/** @param {unknown} value @returns {value is Record<string, unknown>} */
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
/** @param {object} value @param {PropertyKey} key */
const owns = (value, key) => Object.prototype.hasOwnProperty.call(value, key)

export class MessageContractError extends Error {
  /** @param {string} code @param {string} locale @param {string} key */
  constructor(code, locale, key) {
    super(`[${code}] ${locale}:${key}`)
    this.name = 'MessageContractError'
    this.code = code
    this.locale = locale
    this.key = key
  }
}

/** @param {unknown} value @returns {value is PluralMessage} */
export function isPluralMessage(value) {
  return record(value) && Object.keys(value).length === 1 && record(value.$plural)
    && typeof value.$plural.other === 'string'
    && Object.entries(value.$plural).every(([key, text]) => pluralCategories.has(key) && typeof text === 'string' && text.trim())
}

/** UI slots use {name}; doubled braces are literal text. Prompt rendering is separate.
 * @param {unknown} text */
function parseMessage(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('Invalid message')
  const tokens = []
  let literal = ''
  for (let i = 0; i < text.length;) {
    const pair = text.slice(i, i + 2)
    if (pair === '{{' || pair === '}}') { literal += pair[0]; i += 2; continue }
    if (text[i] === '{') {
      if (literal) { tokens.push(literal); literal = '' }
      const end = text.indexOf('}', i + 1)
      const name = text.slice(i + 1, end)
      if (end < 0 || !/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) throw new Error('Invalid message placeholder')
      tokens.push({ name })
      i = end + 1
    } else {
      if (text[i] === '}') throw new Error('Invalid closing brace')
      literal += text[i++]
    }
  }
  if (literal) tokens.push(literal)
  return tokens
}

/** @param {unknown} text */
export function messageParameters(text) {
  return [...new Set(parseMessage(text).filter(token => typeof token !== 'string').map(token => token.name))].sort()
}

/** @param {string} locale @param {string} key @param {unknown} value @param {MessageParams} params */
function preparedMessage(locale, key, value, params) {
  /** @type {(code: string) => never} */
  const fail = code => { throw new MessageContractError(code, locale, key) }
  if (!record(params)) fail('I18N_INVALID_PARAMETER')
  let message = value
  const plural = isPluralMessage(value)
  if (plural) {
    if (typeof params.count !== 'number' || !Number.isFinite(params.count)) fail('I18N_INVALID_COUNT')
    message = value.$plural[new Intl.PluralRules(locale).select(params.count)] ?? value.$plural.other
  }
  let required
  try { required = messageParameters(message) } catch { return fail('I18N_INVALID_MESSAGE') }
  if (plural && !required.includes('count')) required.push('count')
  if (!record(params) || Object.keys(params).some(name => !required.includes(name))) fail('I18N_UNEXPECTED_PARAMETER')
  for (const name of required) {
    if (!owns(params, name)) fail('I18N_MISSING_PARAMETER')
    const v = params[name]
    if (typeof v !== 'string' && (typeof v !== 'number' || !Number.isFinite(v))) fail('I18N_INVALID_PARAMETER')
  }
  return parseMessage(message)
}

/** @param {string} locale @param {string | number} value */
function parameterText(locale, value) {
  return typeof value === 'number' ? new Intl.NumberFormat(locale).format(value) : value
}

/** @param {string} locale @param {string} key @param {unknown} value @param {MessageParams} [params] */
export function formatMessage(locale, key, value, params = {}) {
  return preparedMessage(locale, key, value, params).map(token => typeof token === 'string' ? token
    : parameterText(locale, params[token.name])).join('')
}

/** Preserve parameter boundaries so views can mark exact original leaves without
 * exempting the translated sentence or parsing author text a second time.
 * @param {string} locale @param {string} key @param {unknown} value @param {MessageParams} [params]
 * @returns {import('./message-contract.mjs').MessagePart[]} */
export function formatMessageParts(locale, key, value, params = {}) {
  return preparedMessage(locale, key, value, params).map(token => typeof token === 'string'
    ? { kind: 'literal', text: token }
    : { kind: 'parameter', name: token.name, text: parameterText(locale, params[token.name]) })
}

/** Emits every issue, rather than accepting equal key counts as coverage.
 * @param {Record<string, unknown>} catalogs @param {readonly string[]} localeCodes @param {string} [sourceLocale] */
export function validateMessageCatalogs(catalogs, localeCodes, sourceLocale = 'zh-CN') {
  /** @type {{code: string; locale: string; key: string}[]} */
  const issues = []
  /** @param {string} code @param {string} locale @param {string} key */
  const issue = (code, locale, key) => issues.push({ code, locale, key })
  /** @param {unknown} node @param {string} locale @param {string} [prefix]
   * @param {CatalogMessages} [result] @returns {CatalogMessages} */
  const flatten = (node, locale, prefix = '', result = new Map()) => {
    if (typeof node === 'string' || (record(node) && owns(node, '$plural'))) {
      const forms = typeof node === 'string' ? [node] : isPluralMessage(node) ? Object.values(node.$plural) : null
      if (!forms) { issue('I18N_INVALID_MESSAGE', locale, prefix); return result }
      let args
      for (const text of forms) {
        try {
          const current = messageParameters(text)
          if (typeof node !== 'string' && !current.includes('count')) current.push('count')
          current.sort()
          if (args && JSON.stringify(args) !== JSON.stringify(current)) issue('I18N_VARIANT_PARAMETERS', locale, prefix)
          args = current
        } catch { issue('I18N_INVALID_MESSAGE', locale, prefix) }
      }
      result.set(prefix, { plural: typeof node !== 'string', parameters: args ?? [] })
    } else if (record(node) && Object.keys(node).length) {
      for (const [name, value] of Object.entries(node)) {
        if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name) || ['constructor', 'prototype', '__proto__'].includes(name)) {
          issue('I18N_INVALID_KEY', locale, prefix ? `${prefix}.${name}` : name)
        }
        flatten(value, locale, prefix ? `${prefix}.${name}` : name, result)
      }
    } else issue('I18N_INVALID_CATALOG', locale, prefix)
    return result
  }
  /** @type {Map<string, CatalogMessages>} */
  const maps = new Map()
  for (const locale of localeCodes) {
    if (!owns(catalogs, locale)) { issue('I18N_MISSING_RESOURCE', locale, ''); continue }
    maps.set(locale, flatten(catalogs[locale], locale))
  }
  for (const locale of Object.keys(catalogs)) if (!localeCodes.includes(locale)) issue('I18N_UNEXPECTED_LOCALE', locale, '')
  const source = maps.get(sourceLocale)
  if (!source?.size) issue('I18N_MISSING_SOURCE', sourceLocale, '')
  else for (const [locale, map] of maps) {
    for (const [key, expected] of source) {
      const actual = map.get(key)
      if (!actual) issue('I18N_MISSING_MESSAGE', locale, key)
      else if (JSON.stringify(actual) !== JSON.stringify(expected)) issue('I18N_MESSAGE_SHAPE', locale, key)
    }
    for (const key of map.keys()) if (!source.has(key)) issue('I18N_UNEXPECTED_MESSAGE', locale, key)
  }
  return issues
}
