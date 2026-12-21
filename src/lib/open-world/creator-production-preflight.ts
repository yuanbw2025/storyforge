import { getProjectCopy } from '../../i18n/project-copy-browser'
import type { LangCode } from '../../i18n/catalog'
import { ProjectCopyText as FixedPreflightCopy } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  AIConfig,
  AIProvider,
  TextOpenWorldCreatorBriefV1,
  TextOpenWorldCreatorPriceQuoteV1,
  TextOpenWorldCreatorProductionEstimateV1,
  TextOpenWorldCreatorProductionPreflightConfirmationV1,
  TextOpenWorldCreatorProductionPreflightV1,
  TextOpenWorldCreatorProviderBindingV1,
  TextOpenWorldProductionBudgetProfileV1,
} from '../types'
import { TEXT_OPEN_WORLD_CREATOR_ENDING_COUNT_ERROR_V1, isTextOpenWorldCreatorEndingCountV1 } from './creator-ending-count'
import { PROVIDER_PRESETS } from '../types'
import { hashCanonicalValue } from '../agent/run/hash'
import { resolveRequestConfig } from '../ai/client'
import {
  AI_MODEL_PRICE_CATALOG_AS_OF_V1,
  AI_MODEL_PRICE_CATALOG_VERSION_V1,
  knownProviderModelPrice,
} from '../ai/usage-log'
import { isProviderQuotaRejectionV1 } from '../ai/provider-rejection'
import {
  hashConfiguredTextEndpointRouteV1,
  TEXT_OPEN_WORLD_PRODUCTION_TEXT_CATEGORY_V1,
} from '../product-production/capabilities'
import { textOpenWorldProductionRecommendedCallsV1 } from './production-contract'
import {
  textOpenWorldProductionEstimateProfileV1,
  textOpenWorldProductionResourceProfileV1,
} from './production-budget'
import { verifyTextOpenWorldCreatorBriefV1 } from './creator-brief-persistence'
import { getAIConfigPresetSessionApiKey, useAIConfigStore } from '../../stores/ai-config'

export const TEXT_OPEN_WORLD_CREATOR_PRODUCTION_RESOURCE_LIMITS_V1 = Object.freeze({
  maximumDurationMs: 7_200_000,
  maximumStorageBytes: 200_000_000,
})

export type TextOpenWorldCreatorPricingModeV1 = 'catalog' | 'manual' | 'local-zero'

export interface TextOpenWorldCreatorManualPriceV1 {
  inputUsdPerMillionTokens: number | null
  outputUsdPerMillionTokens: number | null
  sourceLabel: string
  asOf: string
  accountZeroCostConfirmed?: boolean
}

export interface TextOpenWorldCreatorPricingSelectionV1 {
  mode: TextOpenWorldCreatorPricingModeV1
  manual?: TextOpenWorldCreatorManualPriceV1
}

export interface TextOpenWorldCreatorPreflightAcknowledgementV1 {
  credentialPolicyReviewed: boolean
  providerAndModelReviewed: boolean
  priceAndBudgetReviewed: boolean
  mediaCostBoundaryReviewed: boolean
}

export interface TextOpenWorldProviderFailureDisplayV1 {
  kind: 'insufficient-balance' | 'authorization' | 'rate-limit' | 'timeout' | 'network' | 'unknown-result'
  message: string
  retryHint: string
}

interface SafeCreatorEndpointV1 {
  origin: string
  route: string
  local: boolean
  secureTransport: boolean
  embeddedSensitiveParts: boolean
}

function safeEndpoint(baseUrl: string): SafeCreatorEndpointV1 | null {
  try {
    const parsed = new URL(baseUrl)
    if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) return null
    const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '')
    const local = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1'
    const pathname = parsed.pathname.replace(/\/+$/, '') || '/'
    if (parsed.origin.length > 2_000) return null
    return {
      // URL.origin excludes username, password, path, query and fragment.
      origin: parsed.origin,
      // Kept only in ephemeral memory so different same-origin gateways cannot
      // silently reuse a confirmation. Only its hash leaves this function.
      route: `${parsed.origin}${pathname}`,
      local,
      secureTransport: parsed.protocol === 'https:' || local,
      embeddedSensitiveParts: Boolean(parsed.username || parsed.password || parsed.search || parsed.hash),
    }
  } catch {
    return null
  }
}

function officialCatalogRoute(provider: AIProvider): string | null {
  const configured = PROVIDER_PRESETS[provider]?.baseUrl
  return typeof configured === 'string' ? safeEndpoint(configured)?.route ?? null : null
}

function catalogPricingEligible(provider: AIProvider, endpoint: SafeCreatorEndpointV1 | null): boolean {
  const official = officialCatalogRoute(provider)
  return Boolean(official && endpoint?.secureTransport && !endpoint.embeddedSensitiveParts
    && endpoint.route === official)
}

export function safeTextOpenWorldCreatorEndpointOriginV1(baseUrl: string): string | null {
  return safeEndpoint(baseUrl)?.origin ?? null
}

export function isTextOpenWorldCreatorLocalEndpointV1(baseUrl: string): boolean {
  return safeEndpoint(baseUrl)?.local === true
}

export function defaultTextOpenWorldCreatorPricingModeV1(
  config: AIConfig,
  projectId: number,
): TextOpenWorldCreatorPricingModeV1 {
  const resolved = resolveRequestConfig(config, {
    category: TEXT_OPEN_WORLD_PRODUCTION_TEXT_CATEGORY_V1,
    projectId,
  }).config
  const endpoint = safeEndpoint(resolved.baseUrl)
  if (['ollama', 'custom'].includes(resolved.provider) && endpoint?.local) return 'local-zero'
  return knownProviderModelPrice(resolved.provider, resolved.model)
    && catalogPricingEligible(resolved.provider, endpoint) ? 'catalog' : 'manual'
}

function safeManualSourceLabel(value: string): string | null {
  const label = value.trim()
  if (!label || label.length > 100 || /[\u0000-\u001f\u007f]|:\/\/|[?#@=&]/.test(label)) return null
  return label
}

function containsCredentialMaterial(value: string, credential: string): boolean {
  const secret = credential.trim()
  if (!secret) return false
  const candidates = new Set([secret, encodeURIComponent(secret)])
  try { candidates.add(decodeURIComponent(secret)) } catch { /* malformed percent encoding */ }
  let decodedValue = value
  try { decodedValue = decodeURIComponent(value) } catch { /* inspect the raw value only */ }
  return [...candidates].some(candidate => candidate.length > 0
    && (value.includes(candidate) || decodedValue.includes(candidate)))
}

function containsCredentialLikeText(value: string): boolean {
  return /(?:\bBearer\s+\S{6,}|\bsk-[A-Za-z0-9_-]{8,}|\bapi[_ -]?key\s*[:=]\s*\S{4,})/i.test(value)
}

function assertCredentialFreeText(
  values: readonly string[],
  credential: string,
  label: string | SfProjectCopyFragment,
): void {
  if (values.some(value => containsCredentialMaterial(value, credential)
    || containsCredentialLikeText(value))) {
    preflightFail(((sfDetailP0)=>new SfProjectCopyText("/source_ee35aa5981cc029419bb1b24",`${sfDetailP0} 疑似包含凭证内容`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  }
}

function validRate(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1_000_000
}

async function createPriceQuote(input: {
  provider: AIProvider
  model: string
  endpointIsLocal: boolean
  catalogPricingEligible: boolean
  credentialValue: string
  pricing: TextOpenWorldCreatorPricingSelectionV1
  blockers: string[]
}): Promise<TextOpenWorldCreatorPriceQuoteV1 | null> {
  let body: Omit<TextOpenWorldCreatorPriceQuoteV1, 'quoteHash'> | null = null
  if (input.pricing.mode === 'catalog') {
    const price = knownProviderModelPrice(input.provider, input.model)
    if (!price || !input.catalogPricingEligible) {
      input.blockers.push(PREFLIGHT_FIXED_MESSAGES[0].original)
      return null
    }
    body = {
      schema: 'storyforge.text-open-world-creator-price-quote', version: 1,
      provider: input.provider, model: input.model,
      source: 'storyforge-catalog',
      sourceLabel: PREFLIGHT_FIXED_MESSAGES[1].original,
      catalogVersion: AI_MODEL_PRICE_CATALOG_VERSION_V1,
      asOf: AI_MODEL_PRICE_CATALOG_AS_OF_V1,
      currency: 'USD',
      inputUsdPerMillionTokens: price.input,
      outputUsdPerMillionTokens: price.output,
    }
  } else if (input.pricing.mode === 'local-zero') {
    if (!input.endpointIsLocal || !['ollama', 'custom'].includes(input.provider)) {
      input.blockers.push(PREFLIGHT_FIXED_MESSAGES[2].original)
      return null
    }
    body = {
      schema: 'storyforge.text-open-world-creator-price-quote', version: 1,
      provider: input.provider, model: input.model,
      source: 'author-confirmed-local-zero',
      sourceLabel: PREFLIGHT_FIXED_MESSAGES[3].original,
      catalogVersion: null,
      asOf: 'local-runtime',
      currency: 'USD', inputUsdPerMillionTokens: 0, outputUsdPerMillionTokens: 0,
    }
  } else {
    const manual = input.pricing.manual
    const rawLabel = manual?.sourceLabel ?? ''
    const label = containsCredentialMaterial(rawLabel, input.credentialValue)
      || containsCredentialLikeText(rawLabel) ? null : safeManualSourceLabel(rawLabel)
    const asOf = manual?.asOf.trim() ?? ''
    const inputRate = manual?.inputUsdPerMillionTokens
    const outputRate = manual?.outputUsdPerMillionTokens
    const accountZero = inputRate === 0 && outputRate === 0
      && input.provider === 'agnes' && input.catalogPricingEligible
      && manual?.accountZeroCostConfirmed === true
    if (!validRate(inputRate) || !validRate(outputRate) || (inputRate + outputRate <= 0 && !accountZero)) {
      input.blockers.push(PREFLIGHT_FIXED_MESSAGES[4].original)
    }
    if (!label) input.blockers.push(PREFLIGHT_FIXED_MESSAGES[5].original)
    if (!isCalendarDate(asOf)) input.blockers.push(PREFLIGHT_FIXED_MESSAGES[6].original)
    if (!validRate(inputRate) || !validRate(outputRate) || (inputRate + outputRate <= 0 && !accountZero)
      || !label || !isCalendarDate(asOf)) return null
    body = {
      schema: 'storyforge.text-open-world-creator-price-quote', version: 1,
      provider: input.provider, model: input.model,
      source: accountZero ? 'author-confirmed-account-zero' : 'author-provided',
      sourceLabel: label, catalogVersion: null, asOf,
      currency: 'USD', inputUsdPerMillionTokens: inputRate,
      outputUsdPerMillionTokens: outputRate,
    }
  }
  return { ...body, quoteHash: await hashCanonicalValue(body) }
}

function normalizedGenerationNumber(value: number, fallback: number, maximum: number): number {
  return Number.isFinite(value) && value >= 0 && value <= maximum ? value : fallback
}

const MAXIMUM_TEMPERATURE_V1 = 2
const MINIMUM_EXPLICIT_MAX_TOKENS_V1 = 1_024
const MAXIMUM_EXPLICIT_MAX_TOKENS_V1 = 65_536
const MAXIMUM_CONTEXT_WINDOW_V1 = 1_000_000_000

function validExplicitMaxTokens(value: number): boolean {
  return Number.isSafeInteger(value)
    && (value === 0 || (value >= MINIMUM_EXPLICIT_MAX_TOKENS_V1
      && value <= MAXIMUM_EXPLICIT_MAX_TOKENS_V1))
}

function validContextWindow(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0 && value <= MAXIMUM_CONTEXT_WINDOW_V1
}

const PREFLIGHT_HASH = /^[a-f0-9]{64}$/
const PREFLIGHT_STABLE_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/
const PREFLIGHT_PROVIDERS = new Set<AIProvider>([
  'deepseek', 'openai', 'qwen', 'doubao', 'minimax', 'glm', 'wenxin', 'gemini',
  'poe', 'kimi', 'claude', 'modelscope', 'nvidia', 'agnes', 'longcat', 'opencode',
  'ollama', 'custom',
])

function preflightFail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_f65e7db20f7e35629a4bb718", `[text-open-world-preflight] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function runtimeRecord(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) preflightFail(((sfDetailP02)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP02} 必须是对象`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    preflightFail(((sfDetailP03)=>new SfProjectCopyText("/source_af199aad8ee00832bda97497",`${sfDetailP03} 字段不精确`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  }
}

function runtimeText(value: unknown, label: string | SfProjectCopyFragment, maximum: number, allowEmpty = false): string {
  if (typeof value !== 'string') preflightFail(((sfDetailP04)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP04} 必须是字符串`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  const normalized = value.trim().normalize('NFC')
  if ((!allowEmpty && !normalized) || normalized.length > maximum) preflightFail(((sfDetailP05)=>new SfProjectCopyText("/source_cf7a17e1a1147277c73b3e4b",`${sfDetailP05} 为空或过长`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return normalized
}

function runtimeHash(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string' || !PREFLIGHT_HASH.test(value)) preflightFail(((sfDetailP06)=>new SfProjectCopyText("/source_178b47f2205c5c0e38f0c51e",`${sfDetailP06} 必须是 SHA-256`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value
}

function runtimeBoolean(value: unknown, label: string | SfProjectCopyFragment): boolean {
  if (typeof value !== 'boolean') preflightFail(((sfDetailP07)=>new SfProjectCopyText("/source_33300df302e1bfe6ca19aa2e",`${sfDetailP07} 必须是布尔值`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return value
}

function runtimeFinite(value: unknown, label: string | SfProjectCopyFragment, minimum = 0, maximum = 1_000_000_000): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum || value > maximum) {
    preflightFail(((sfDetailP08)=>new SfProjectCopyText("/source_a5f4dd704e7af86937912010",`${sfDetailP08} 必须是有界有限数值`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  }
  return value
}

function runtimeInteger(value: unknown, label: string | SfProjectCopyFragment, maximum = Number.MAX_SAFE_INTEGER): number {
  const parsed = runtimeFinite(value, label, 0, maximum)
  if (!Number.isSafeInteger(parsed)) preflightFail(((sfDetailP09)=>new SfProjectCopyText("/source_e437037fa207f946acc0dd7d",`${sfDetailP09} 必须是安全整数`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  return parsed
}

function runtimeHashList(value: unknown, label: string | SfProjectCopyFragment): string[] {
  if (!Array.isArray(value) || value.length > 50) preflightFail(((sfDetailP010)=>new SfProjectCopyText("/source_2da57908d5d3ba4d8c0a323b",`${sfDetailP010} 必须是有界数组`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  const result = value.map((item, index) => runtimeText(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 2_000))
  if (new Set(result).size !== result.length) preflightFail(((sfDetailP011)=>new SfProjectCopyText("/source_af2e07fcd1ac22b98f055c1c",`${sfDetailP011} 不得重复`,{p0:sfDetailP011}))(sfCopyParameter(label)))
  return result
}

function runtimeProvider(value: unknown, label: string | SfProjectCopyFragment): AIProvider {
  const provider = runtimeText(value, label, 40) as AIProvider
  if (!PREFLIGHT_PROVIDERS.has(provider)) preflightFail(((sfDetailP012)=>new SfProjectCopyText("/source_b06aab7710c7cb5f65c32477",`${sfDetailP012} 不受支持`,{p0:sfDetailP012}))(sfCopyParameter(label)))
  return provider
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

async function parseProviderBinding(
  value: unknown,
): Promise<TextOpenWorldCreatorProviderBindingV1> {
  const row = runtimeRecord(value, 'providerBinding')
  exactKeys(row, [
    'schema', 'version', 'provider', 'model', 'endpointOrigin', 'credentialMode',
    'endpointRouteHash', 'catalogPricingEligible', 'credentialPresent', 'credentialReady',
    'temperature', 'maxTokens', 'contextWindow', 'bindingHash',
  ], 'providerBinding')
  if (row.schema !== 'storyforge.text-open-world-creator-provider-binding' || row.version !== 1) {
    preflightFail(new SfProjectCopyText("/source_201497cacd64fd08a70c2601",'providerBinding schema/version 无效'))
  }
  const provider = runtimeProvider(row.provider, 'providerBinding.provider')
  const model = runtimeText(row.model, 'providerBinding.model', 500, true)
  const endpointOrigin = runtimeText(row.endpointOrigin, 'providerBinding.endpointOrigin', 2_000, true)
  if (endpointOrigin) {
    const endpoint = safeEndpoint(endpointOrigin)
    if (!endpoint || endpoint.origin !== endpointOrigin) preflightFail(new SfProjectCopyText("/source_0e61bf4c302a32612eff1d4b",'providerBinding endpoint 不是安全 origin'))
  }
  const endpointRouteHash = runtimeHash(row.endpointRouteHash, 'providerBinding.endpointRouteHash')
  const catalogEligible = runtimeBoolean(
    row.catalogPricingEligible,
    'providerBinding.catalogPricingEligible',
  )
  if (!['session', 'remembered-browser', 'local-no-key', 'missing'].includes(String(row.credentialMode))) {
    preflightFail(new SfProjectCopyText("/source_d382dcda6f29c02676df1728",'providerBinding credentialMode 无效'))
  }
  const credentialMode = row.credentialMode as TextOpenWorldCreatorProviderBindingV1['credentialMode']
  const credentialPresent = runtimeBoolean(row.credentialPresent, 'providerBinding.credentialPresent')
  const credentialReady = runtimeBoolean(row.credentialReady, 'providerBinding.credentialReady')
  const temperature = runtimeFinite(
    row.temperature,
    'providerBinding.temperature',
    0,
    MAXIMUM_TEMPERATURE_V1,
  )
  const maxTokens = runtimeInteger(
    row.maxTokens,
    'providerBinding.maxTokens',
    MAXIMUM_EXPLICIT_MAX_TOKENS_V1,
  )
  if (!validExplicitMaxTokens(maxTokens)) preflightFail(new SfProjectCopyText("/source_fa936bc9309b7e5a37c3b2a1",'providerBinding.maxTokens 超出设置合同'))
  const contextWindow = row.contextWindow == null
    ? null : runtimeInteger(row.contextWindow, 'providerBinding.contextWindow', MAXIMUM_CONTEXT_WINDOW_V1)
  if (contextWindow != null && !validContextWindow(contextWindow)) {
    preflightFail(new SfProjectCopyText("/source_b8961f23da415801597a9a44",'providerBinding.contextWindow 超出设置合同'))
  }
  const localNoKey = !credentialPresent && ['ollama', 'custom'].includes(provider)
    && isTextOpenWorldCreatorLocalEndpointV1(endpointOrigin)
  const expectedMode: TextOpenWorldCreatorProviderBindingV1['credentialMode'] = credentialPresent
    ? (credentialMode === 'remembered-browser' ? 'remembered-browser' : 'session')
    : localNoKey ? 'local-no-key' : 'missing'
  if (credentialMode !== expectedMode || credentialReady !== (credentialPresent || localNoKey)) {
    preflightFail(new SfProjectCopyText("/source_c6c34d94c188f20d6caaeeef",'providerBinding 凭证状态自相矛盾'))
  }
  const bindingHash = runtimeHash(row.bindingHash, 'providerBinding.bindingHash')
  const body = {
    schema: row.schema, version: row.version, provider, model, endpointOrigin,
    endpointRouteHash, catalogPricingEligible: catalogEligible,
    credentialMode, credentialPresent, credentialReady, temperature, maxTokens, contextWindow,
  }
  if (await hashCanonicalValue(body) !== bindingHash) preflightFail(new SfProjectCopyText("/source_d0180a89775f866ed9a6381d",'模型绑定 Hash 不匹配'))
  return { ...body, bindingHash } as TextOpenWorldCreatorProviderBindingV1
}

async function parsePriceQuote(
  value: unknown,
  binding: TextOpenWorldCreatorProviderBindingV1,
  credentialValue: string,
): Promise<TextOpenWorldCreatorPriceQuoteV1 | null> {
  if (value == null) return null
  const row = runtimeRecord(value, 'priceQuote')
  exactKeys(row, [
    'schema', 'version', 'provider', 'model', 'source', 'sourceLabel', 'catalogVersion',
    'asOf', 'currency', 'inputUsdPerMillionTokens', 'outputUsdPerMillionTokens', 'quoteHash',
  ], 'priceQuote')
  if (row.schema !== 'storyforge.text-open-world-creator-price-quote' || row.version !== 1
    || row.currency !== 'USD') preflightFail(new SfProjectCopyText("/source_4e2f292b91e4b1aa5bc3083c",'priceQuote schema/version/currency 无效'))
  const provider = runtimeProvider(row.provider, 'priceQuote.provider')
  const model = runtimeText(row.model, 'priceQuote.model', 500, true)
  if (provider !== binding.provider || model !== binding.model) preflightFail(new SfProjectCopyText("/source_5fb13d504d16f78dca4afeec",'价格快照与模型绑定不一致'))
  if (!['storyforge-catalog', 'author-provided', 'author-confirmed-local-zero', 'author-confirmed-account-zero'].includes(String(row.source))) {
    preflightFail(new SfProjectCopyText("/source_7803109fff025f594e1747e5",'priceQuote source 无效'))
  }
  const source = row.source as TextOpenWorldCreatorPriceQuoteV1['source']
  const sourceLabel = runtimeText(row.sourceLabel, 'priceQuote.sourceLabel', 100)
  const catalogVersion = row.catalogVersion == null
    ? null : runtimeText(row.catalogVersion, 'priceQuote.catalogVersion', 200)
  const asOf = runtimeText(row.asOf, 'priceQuote.asOf', 40)
  const inputRate = runtimeFinite(row.inputUsdPerMillionTokens, 'priceQuote.inputRate', 0, 1_000_000)
  const outputRate = runtimeFinite(row.outputUsdPerMillionTokens, 'priceQuote.outputRate', 0, 1_000_000)
  if (source === 'storyforge-catalog') {
    const known = knownProviderModelPrice(provider, model)
    if (!binding.catalogPricingEligible || !known
      || catalogVersion !== AI_MODEL_PRICE_CATALOG_VERSION_V1
      || asOf !== AI_MODEL_PRICE_CATALOG_AS_OF_V1
      || sourceLabel !== PREFLIGHT_FIXED_MESSAGES[1].original
      || inputRate !== known.input || outputRate !== known.output) {
      preflightFail(new SfProjectCopyText("/source_e2478e48fa28891a03a192ba",'内置价格快照与当前版本化目录不一致'))
    }
  } else if (source === 'author-provided' || source === 'author-confirmed-account-zero') {
    const validAccountZero = provider === 'agnes' && binding.catalogPricingEligible
      && inputRate === 0 && outputRate === 0
    if (catalogVersion !== null
      || (source === 'author-provided' ? inputRate + outputRate <= 0 : !validAccountZero)
      || safeManualSourceLabel(sourceLabel) !== sourceLabel
      || containsCredentialMaterial(sourceLabel, credentialValue)
      || containsCredentialLikeText(sourceLabel)
      || !isCalendarDate(asOf)) {
      preflightFail(new SfProjectCopyText("/source_efd3b60163d83c2111397e85",'作者价格快照不符合人工报价合同'))
    }
  } else if (catalogVersion !== null || asOf !== 'local-runtime'
    || sourceLabel !== PREFLIGHT_FIXED_MESSAGES[3].original
    || inputRate !== 0 || outputRate !== 0
    || !['ollama', 'custom'].includes(provider)
    || !isTextOpenWorldCreatorLocalEndpointV1(binding.endpointOrigin)) {
    preflightFail(new SfProjectCopyText("/source_066516d4cb2c2d3a280569d7",'本地零费用快照不符合本地服务合同'))
  }
  const quoteHash = runtimeHash(row.quoteHash, 'priceQuote.quoteHash')
  const body = {
    schema: row.schema, version: row.version, provider, model, source, sourceLabel,
    catalogVersion, asOf, currency: 'USD' as const,
    inputUsdPerMillionTokens: inputRate, outputUsdPerMillionTokens: outputRate,
  }
  if (await hashCanonicalValue(body) !== quoteHash) preflightFail(new SfProjectCopyText("/source_b61b54e3faccd9a711081328",'价格快照 Hash 不匹配'))
  return { ...body, quoteHash } as TextOpenWorldCreatorPriceQuoteV1
}

async function parseEstimate(value: unknown): Promise<TextOpenWorldCreatorProductionEstimateV1> {
  const row = runtimeRecord(value, 'estimate')
  exactKeys(row, [
    'schema', 'version', 'recommendedModelCalls', 'maximumModelCalls', 'reservedInputTokens',
    'reservedOutputTokens', 'estimatedTextCostUsd', 'maximumCostUsd', 'maximumDurationMs',
    'maximumStorageBytes', 'mediaCostPolicy', 'estimateHash',
    ...(row.version === 2 ? ['resourceProfile'] : []),
  ], 'estimate')
  if (row.schema !== 'storyforge.text-open-world-creator-production-estimate'
    || (row.version !== 1 && row.version !== 2)
    || (row.version === 2 && row.resourceProfile !== 'bounded-repair-v1')
    || row.mediaCostPolicy !== 'deferred-until-media-plan') preflightFail(new SfProjectCopyText("/source_a98b65a55a63e4eba983ac29",'estimate schema/version/policy 无效'))
  const body = {
    schema: 'storyforge.text-open-world-creator-production-estimate' as const,
    ...(row.version === 2
      ? { version: 2 as const, resourceProfile: 'bounded-repair-v1' as const }
      : { version: 1 as const }),
    recommendedModelCalls: runtimeInteger(row.recommendedModelCalls, 'estimate.recommendedModelCalls'),
    maximumModelCalls: runtimeInteger(row.maximumModelCalls, 'estimate.maximumModelCalls'),
    reservedInputTokens: runtimeInteger(row.reservedInputTokens, 'estimate.reservedInputTokens'),
    reservedOutputTokens: runtimeInteger(row.reservedOutputTokens, 'estimate.reservedOutputTokens'),
    estimatedTextCostUsd: row.estimatedTextCostUsd == null
      ? null : runtimeFinite(row.estimatedTextCostUsd, 'estimate.estimatedTextCostUsd'),
    maximumCostUsd: runtimeFinite(row.maximumCostUsd, 'estimate.maximumCostUsd'),
    maximumDurationMs: runtimeInteger(row.maximumDurationMs, 'estimate.maximumDurationMs'),
    maximumStorageBytes: runtimeInteger(row.maximumStorageBytes, 'estimate.maximumStorageBytes'),
    mediaCostPolicy: row.mediaCostPolicy,
  }
  const estimateHash = runtimeHash(row.estimateHash, 'estimate.estimateHash')
  if (await hashCanonicalValue(body) !== estimateHash) preflightFail(new SfProjectCopyText("/source_27598ba106a88c09f7ecdb6c",'生产预算 Hash 不匹配'))
  return { ...body, estimateHash } as TextOpenWorldCreatorProductionEstimateV1
}

export interface TextOpenWorldCreatorPreflightRuntimeV1 {
  projectId: number
  aiConfig: AIConfig
  rememberApiKey: boolean
}

function resolvedCredentialMode(input: {
  credentialPresent: boolean
  localNoKey: boolean
  presetId: string | null
  rememberApiKey: boolean
}): TextOpenWorldCreatorProviderBindingV1['credentialMode'] {
  if (!input.credentialPresent) return input.localNoKey ? 'local-no-key' : 'missing'
  if (input.presetId) {
    const state = useAIConfigStore.getState()
    const preset = state.presets.find(item => item.id === input.presetId)
    if (preset?.config.apiKey.trim()) return 'remembered-browser'
    if (getAIConfigPresetSessionApiKey(input.presetId).trim()) return 'session'
    // A routed preset may intentionally borrow the global Key when its
    // provider connection is identical. In that case the global policy owns
    // the persistence label.
    return state.rememberApiKey ? 'remembered-browser' : 'session'
  }
  return input.rememberApiKey ? 'remembered-browser' : 'session'
}

async function currentProviderBinding(input: TextOpenWorldCreatorPreflightRuntimeV1): Promise<{
  binding: TextOpenWorldCreatorProviderBindingV1
  endpoint: SafeCreatorEndpointV1 | null
  credentialValue: string
  blockers: string[]
}> {
  const resolution = resolveRequestConfig(input.aiConfig, {
    category: TEXT_OPEN_WORLD_PRODUCTION_TEXT_CATEGORY_V1,
    projectId: input.projectId,
  })
  const aiConfig = resolution.config
  const blockers: string[] = []
  const credentialValue = aiConfig.apiKey.trim()
  const credentialInEndpoint = containsCredentialMaterial(aiConfig.baseUrl, credentialValue)
    || containsCredentialLikeText(aiConfig.baseUrl)
  const inspectedEndpoint = safeEndpoint(aiConfig.baseUrl)
  const endpoint = credentialInEndpoint ? null : inspectedEndpoint
  const rawModel = aiConfig.model.trim().normalize('NFC')
  const credentialInModel = containsCredentialMaterial(rawModel, credentialValue)
    || containsCredentialLikeText(rawModel)
  const model = rawModel.length <= 500 && !credentialInModel ? rawModel : ''
  const credentialPresent = Boolean(credentialValue)
  const localNoKey = !credentialPresent && endpoint?.local === true
    && ['ollama', 'custom'].includes(aiConfig.provider)
  const credentialMode = resolvedCredentialMode({
    credentialPresent,
    localNoKey,
    presetId: resolution.presetId,
    rememberApiKey: input.rememberApiKey,
  })
  const temperature = normalizedGenerationNumber(
    aiConfig.temperature,
    0,
    MAXIMUM_TEMPERATURE_V1,
  )
  const maxTokens = validExplicitMaxTokens(aiConfig.maxTokens) ? aiConfig.maxTokens : 0
  const contextWindow = null
  if (credentialInEndpoint) {
    blockers.push(PREFLIGHT_FIXED_MESSAGES[7].original)
  } else if (!endpoint) blockers.push(PREFLIGHT_FIXED_MESSAGES[8].original)
  if (endpoint && !endpoint.secureTransport) {
    blockers.push(PREFLIGHT_FIXED_MESSAGES[9].original)
  }
  if (inspectedEndpoint?.embeddedSensitiveParts) {
    blockers.push(PREFLIGHT_FIXED_MESSAGES[10].original)
  }
  if (credentialInModel) blockers.push(PREFLIGHT_FIXED_MESSAGES[11].original)
  else if (!model) blockers.push(rawModel ? PREFLIGHT_FIXED_MESSAGES[12].original : PREFLIGHT_FIXED_MESSAGES[13].original)
  if (!credentialPresent && !localNoKey) blockers.push(PREFLIGHT_FIXED_MESSAGES[14].original)
  if (!Number.isFinite(aiConfig.temperature) || aiConfig.temperature < 0
    || aiConfig.temperature > MAXIMUM_TEMPERATURE_V1) blockers.push(PREFLIGHT_FIXED_MESSAGES[15].original)
  if (!validExplicitMaxTokens(aiConfig.maxTokens)) blockers.push(PREFLIGHT_FIXED_MESSAGES[16].original)
  const endpointRouteHash = await hashConfiguredTextEndpointRouteV1(endpoint?.route ?? '')
  const providerBindingBody = {
    schema: 'storyforge.text-open-world-creator-provider-binding' as const,
    version: 1 as const,
    provider: aiConfig.provider,
    model,
    endpointOrigin: endpoint?.origin ?? '',
    endpointRouteHash,
    catalogPricingEligible: catalogPricingEligible(aiConfig.provider, endpoint),
    credentialMode,
    credentialPresent,
    credentialReady: credentialPresent || localNoKey,
    temperature,
    maxTokens,
    contextWindow,
  }
  const binding: TextOpenWorldCreatorProviderBindingV1 = {
    ...providerBindingBody,
    bindingHash: await hashCanonicalValue(providerBindingBody),
  }
  return { binding, endpoint, credentialValue, blockers }
}

/**
 * Builds a no-write production readiness snapshot from the confirmed Creator
 * Brief and the current global AI configuration. Secrets are inspected only as
 * a boolean and are never copied into the return value or any hash input.
 */
export async function createTextOpenWorldCreatorProductionPreflightV1(input: {
  resourceProfile?: TextOpenWorldProductionBudgetProfileV1
  brief: TextOpenWorldCreatorBriefV1
  projectId: number
  aiConfig: AIConfig
  rememberApiKey: boolean
  pricing: TextOpenWorldCreatorPricingSelectionV1
}): Promise<TextOpenWorldCreatorProductionPreflightV1> {
  const brief = await verifyTextOpenWorldCreatorBriefV1(input.brief)
  if (!isTextOpenWorldCreatorEndingCountV1(brief.draft.scale.endings)) {
    throw new Error('[text-open-world-preflight] ' + TEXT_OPEN_WORLD_CREATOR_ENDING_COUNT_ERROR_V1)
  }
  const current = await currentProviderBinding(input)
  const blockers: string[] = [...current.blockers]
  const warnings: string[] = []
  const providerBinding = current.binding
  const provider = providerBinding.provider
  const model = providerBinding.model
  const priceQuote = await createPriceQuote({
    provider,
    model,
    endpointIsLocal: current.endpoint?.local === true,
    catalogPricingEligible: providerBinding.catalogPricingEligible,
    credentialValue: current.credentialValue,
    pricing: input.pricing, blockers,
  })
  const resourceProfile = input.resourceProfile ?? 'standard-v1'
  const budget = textOpenWorldProductionResourceProfileV1(resourceProfile)
  const estimatedTextCostUsd = priceQuote == null ? null
    : budget.maximumInputTokens / 1_000_000 * priceQuote.inputUsdPerMillionTokens
      + budget.maximumOutputTokens / 1_000_000 * priceQuote.outputUsdPerMillionTokens
  const estimateBody = {
    schema: 'storyforge.text-open-world-creator-production-estimate' as const,
    ...(resourceProfile === 'bounded-repair-v1'
      ? { version: 2 as const, resourceProfile }
      : { version: 1 as const }),
    recommendedModelCalls: textOpenWorldProductionRecommendedCallsV1(resourceProfile),
    maximumModelCalls: budget.maximumCalls,
    reservedInputTokens: budget.maximumInputTokens,
    reservedOutputTokens: budget.maximumOutputTokens,
    estimatedTextCostUsd,
    maximumCostUsd: budget.maximumEstimatedCostUsd,
    maximumDurationMs: budget.maximumDurationMs,
    maximumStorageBytes: budget.maximumStorageBytes,
    mediaCostPolicy: 'deferred-until-media-plan' as const,
  }
  const estimate = { ...estimateBody, estimateHash: await hashCanonicalValue(estimateBody) }
  if (estimate.recommendedModelCalls > estimate.maximumModelCalls) {
    blockers.push(PREFLIGHT_FIXED_MESSAGES[17].original)
  }
  if (estimatedTextCostUsd != null && estimatedTextCostUsd > budget.maximumEstimatedCostUsd) {
    blockers.push(getProjectCopy().text('/source_c2ac6335de68ecdd7b4eea78', { p0: `${(estimatedTextCostUsd.toFixed(2))}`, p1: `${(budget.maximumEstimatedCostUsd.toFixed(2))}` }))
  }
  if (priceQuote?.source === 'storyforge-catalog') {
    warnings.push(PREFLIGHT_FIXED_MESSAGES[18].original)
  } else if (priceQuote?.source === 'author-provided') {
    warnings.push(PREFLIGHT_FIXED_MESSAGES[19].original)
  } else if (priceQuote?.source === 'author-confirmed-local-zero') {
    warnings.push(PREFLIGHT_FIXED_MESSAGES[20].original)
  } else if (priceQuote?.source === 'author-confirmed-account-zero') {
    warnings.push(PREFLIGHT_FIXED_MESSAGES[21].original)
  }
  warnings.push(PREFLIGHT_FIXED_MESSAGES[22].original)
  if (providerBinding.credentialMode === 'remembered-browser') {
    warnings.push(PREFLIGHT_FIXED_MESSAGES[23].original)
  }
  const body = {
    schema: 'storyforge.text-open-world-creator-production-preflight' as const,
    version: 1 as const,
    productInstanceKey: brief.productInstanceKey,
    briefHash: brief.briefHash,
    sourceBindingHash: brief.sourceBindingHash,
    providerBinding,
    priceQuote,
    estimate,
    blockers: [...new Set(blockers)],
    warnings: [...new Set(warnings)],
    ready: blockers.length === 0,
  }
  return { ...body, preflightHash: await hashCanonicalValue(body) }
}

export async function verifyTextOpenWorldCreatorProductionPreflightV1(
  value: unknown,
  expected: TextOpenWorldCreatorPreflightRuntimeV1 & { brief: unknown },
): Promise<TextOpenWorldCreatorProductionPreflightV1> {
  const row = runtimeRecord(value, 'preflight')
  exactKeys(row, [
    'schema', 'version', 'productInstanceKey', 'briefHash', 'sourceBindingHash',
    'providerBinding', 'priceQuote', 'estimate', 'blockers', 'warnings', 'ready',
    'preflightHash',
  ], 'preflight')
  if (row.schema !== 'storyforge.text-open-world-creator-production-preflight' || row.version !== 1) {
    preflightFail(new SfProjectCopyText("/source_d74e682b1c762dbb0ff54c08",'preflight schema/version 无效'))
  }
  const productInstanceKey = runtimeText(row.productInstanceKey, 'preflight.productInstanceKey', 200)
  if (!PREFLIGHT_STABLE_KEY.test(productInstanceKey)) preflightFail(new SfProjectCopyText("/source_588ce4a0bf9f842be0120a36",'productInstanceKey 无效'))
  const briefHash = runtimeHash(row.briefHash, 'preflight.briefHash')
  const sourceBindingHash = runtimeHash(row.sourceBindingHash, 'preflight.sourceBindingHash')
  const current = await currentProviderBinding(expected)
  const providerBinding = await parseProviderBinding(row.providerBinding)
  const priceQuote = await parsePriceQuote(
    row.priceQuote,
    providerBinding,
    current.credentialValue,
  )
  const estimate = await parseEstimate(row.estimate)
  const blockers = runtimeHashList(row.blockers, 'preflight.blockers')
  const warnings = runtimeHashList(row.warnings, 'preflight.warnings')
  assertCredentialFreeText(blockers, current.credentialValue, 'preflight.blockers')
  assertCredentialFreeText(warnings, current.credentialValue, 'preflight.warnings')
  const ready = runtimeBoolean(row.ready, 'preflight.ready')
  const preflightHash = runtimeHash(row.preflightHash, 'preflight.preflightHash')
  const body = {
    schema: row.schema,
    version: row.version,
    productInstanceKey,
    briefHash,
    sourceBindingHash,
    providerBinding,
    priceQuote,
    estimate,
    blockers,
    warnings,
    ready,
  }
  if (await hashCanonicalValue(body) !== preflightHash) {
    preflightFail(new SfProjectCopyText("/source_baeff70080f678a51cd1d318",'生产前检查快照 Hash 不匹配'))
  }
  const resourceProfile = textOpenWorldProductionEstimateProfileV1(estimate)
  const budget = textOpenWorldProductionResourceProfileV1(resourceProfile)
  if (estimate.recommendedModelCalls !== textOpenWorldProductionRecommendedCallsV1(resourceProfile)
    || estimate.maximumModelCalls !== budget.maximumCalls
    || estimate.reservedInputTokens !== budget.maximumInputTokens
    || estimate.reservedOutputTokens !== budget.maximumOutputTokens
    || estimate.maximumCostUsd !== budget.maximumEstimatedCostUsd
    || estimate.maximumDurationMs !== budget.maximumDurationMs
    || estimate.maximumStorageBytes !== budget.maximumStorageBytes) {
    preflightFail(new SfProjectCopyText("/source_199037d553e7ab17f041df0d",'生产预算不符合当前产品硬保护'))
  }
  if (priceQuote) {
    const expectedCost = estimate.reservedInputTokens / 1_000_000
      * priceQuote.inputUsdPerMillionTokens
      + estimate.reservedOutputTokens / 1_000_000
      * priceQuote.outputUsdPerMillionTokens
    if (estimate.estimatedTextCostUsd == null
      || Math.abs(estimate.estimatedTextCostUsd - expectedCost) > 1e-9) {
      preflightFail(new SfProjectCopyText("/source_034de9e05412943c43a182eb",'文本费用估算与冻结单价不一致'))
    }
  } else if (estimate.estimatedTextCostUsd != null) {
    preflightFail(new SfProjectCopyText("/source_97b5f946174c609651fcc380",'未知价格不能形成费用数值'))
  }
  const endpoint = providerBinding.endpointOrigin ? safeEndpoint(providerBinding.endpointOrigin) : null
  const structurallyReady = blockers.length === 0
    && modelIdentityReady(providerBinding)
    && endpoint?.secureTransport === true
    && priceQuote != null
    && providerBinding.credentialReady
    && estimate.recommendedModelCalls <= estimate.maximumModelCalls
    && estimate.estimatedTextCostUsd != null
    && estimate.estimatedTextCostUsd <= estimate.maximumCostUsd
  if (ready !== structurallyReady) {
    preflightFail(new SfProjectCopyText("/source_a3c89112a4132a87e7ca59c6",'ready 与模型、端点、凭证、报价和预算事实不一致'))
  }
  const brief = await verifyTextOpenWorldCreatorBriefV1(expected.brief)
  if (productInstanceKey !== brief.productInstanceKey || briefHash !== brief.briefHash
    || sourceBindingHash !== brief.sourceBindingHash) {
    preflightFail(new SfProjectCopyText("/source_9e7f9ad039f243229e4fe20a",'预检与已确认 Creator Brief 不一致'))
  }
  if (current.binding.bindingHash !== providerBinding.bindingHash) {
    preflightFail(new SfProjectCopyText("/source_87e23f62038481447ee19cb0",'当前任务路由、模型、端点或凭证状态已变化'))
  }
  if (current.blockers.some(blocker => !blockers.includes(blocker))) {
    preflightFail(new SfProjectCopyText("/source_b5ae1b103cf7281042c34ee7",'当前模型配置的强制阻断项缺失'))
  }
  return { ...body, preflightHash } as TextOpenWorldCreatorProductionPreflightV1
}

function modelIdentityReady(binding: TextOpenWorldCreatorProviderBindingV1): boolean {
  return Boolean(binding.model && binding.endpointOrigin)
}

export async function confirmTextOpenWorldCreatorProductionPreflightV1(input: {
  brief: TextOpenWorldCreatorBriefV1
  preflight: TextOpenWorldCreatorProductionPreflightV1
  projectId: number
  aiConfig: AIConfig
  rememberApiKey: boolean
  acknowledgement: TextOpenWorldCreatorPreflightAcknowledgementV1
  confirmedAt?: number
}): Promise<TextOpenWorldCreatorProductionPreflightConfirmationV1> {
  const preflight = await verifyTextOpenWorldCreatorProductionPreflightV1(
    input.preflight,
    {
      brief: input.brief,
      projectId: input.projectId,
      aiConfig: input.aiConfig,
      rememberApiKey: input.rememberApiKey,
    },
  )
  if (!preflight.ready || preflight.blockers.length || !preflight.priceQuote) {
    throw new SfProjectCopyError("/source_1e7f5f2fb9fd6ee14bc5d733", '[text-open-world-preflight] 当前模型、凭证、价格或预算尚未通过检查')
  }
  const acknowledgement = runtimeRecord(input.acknowledgement, 'acknowledgement')
  exactKeys(acknowledgement, [
    'credentialPolicyReviewed', 'providerAndModelReviewed', 'priceAndBudgetReviewed',
    'mediaCostBoundaryReviewed',
  ], 'acknowledgement')
  if (Object.values(acknowledgement).some(value => value !== true)) {
    throw new SfProjectCopyError("/source_839030ef266de790e3d83deb", '[text-open-world-preflight] 必须逐项确认凭证、模型、价格预算与媒资费用边界')
  }
  const body = {
    schema: 'storyforge.text-open-world-creator-production-preflight-confirmation' as const,
    version: 1 as const,
    productInstanceKey: preflight.productInstanceKey,
    briefHash: preflight.briefHash,
    providerBindingHash: preflight.providerBinding.bindingHash,
    priceQuoteHash: preflight.priceQuote.quoteHash,
    estimateHash: preflight.estimate.estimateHash,
    acknowledgement: {
      credentialPolicyReviewed: true as const,
      providerAndModelReviewed: true as const,
      priceAndBudgetReviewed: true as const,
      mediaCostBoundaryReviewed: true as const,
    },
    confirmedAt: input.confirmedAt ?? Date.now(),
  }
  return { ...body, confirmationHash: await hashCanonicalValue(body) }
}

export async function verifyTextOpenWorldCreatorProductionPreflightConfirmationV1(input: {
  brief: unknown
  preflight: unknown
  confirmation: unknown
  projectId: number
  aiConfig: AIConfig
  rememberApiKey: boolean
}): Promise<TextOpenWorldCreatorProductionPreflightConfirmationV1> {
  const brief = await verifyTextOpenWorldCreatorBriefV1(input.brief)
  const preflight = await verifyTextOpenWorldCreatorProductionPreflightV1(
    input.preflight,
    {
      brief,
      projectId: input.projectId,
      aiConfig: input.aiConfig,
      rememberApiKey: input.rememberApiKey,
    },
  )
  const row = runtimeRecord(input.confirmation, 'confirmation')
  exactKeys(row, [
    'schema', 'version', 'productInstanceKey', 'briefHash', 'providerBindingHash',
    'priceQuoteHash', 'estimateHash', 'acknowledgement', 'confirmedAt', 'confirmationHash',
  ], 'confirmation')
  if (row.schema !== 'storyforge.text-open-world-creator-production-preflight-confirmation'
    || row.version !== 1) preflightFail(new SfProjectCopyText("/source_2452a905ed38038b32b1fe3d",'confirmation schema/version 无效'))
  const acknowledgement = runtimeRecord(row.acknowledgement, 'confirmation.acknowledgement')
  exactKeys(acknowledgement, [
    'credentialPolicyReviewed', 'providerAndModelReviewed', 'priceAndBudgetReviewed',
    'mediaCostBoundaryReviewed',
  ], 'confirmation.acknowledgement')
  if (Object.values(acknowledgement).some(value => value !== true)) {
    preflightFail(new SfProjectCopyText("/source_e8eb06f40a326aba6a208e51",'confirmation 作者确认项不完整'))
  }
  const body = {
    schema: 'storyforge.text-open-world-creator-production-preflight-confirmation' as const,
    version: 1 as const,
    productInstanceKey: runtimeText(row.productInstanceKey, 'confirmation.productInstanceKey', 200),
    briefHash: runtimeHash(row.briefHash, 'confirmation.briefHash'),
    providerBindingHash: runtimeHash(row.providerBindingHash, 'confirmation.providerBindingHash'),
    priceQuoteHash: runtimeHash(row.priceQuoteHash, 'confirmation.priceQuoteHash'),
    estimateHash: runtimeHash(row.estimateHash, 'confirmation.estimateHash'),
    acknowledgement: {
      credentialPolicyReviewed: true as const,
      providerAndModelReviewed: true as const,
      priceAndBudgetReviewed: true as const,
      mediaCostBoundaryReviewed: true as const,
    },
    confirmedAt: runtimeInteger(row.confirmedAt, 'confirmation.confirmedAt'),
  }
  const confirmationHash = runtimeHash(row.confirmationHash, 'confirmation.confirmationHash')
  if (await hashCanonicalValue(body) !== confirmationHash) {
    preflightFail(new SfProjectCopyText("/source_b128199cdb4a42929b141d44",'生产前确认 Hash 不匹配'))
  }
  if (!preflight.ready || !preflight.priceQuote
    || body.productInstanceKey !== preflight.productInstanceKey
    || body.productInstanceKey !== brief.productInstanceKey
    || body.briefHash !== preflight.briefHash
    || body.providerBindingHash !== preflight.providerBinding.bindingHash
    || body.priceQuoteHash !== preflight.priceQuote.quoteHash
    || body.estimateHash !== preflight.estimate.estimateHash) {
    preflightFail(new SfProjectCopyText("/source_89ba0d8b7242f042dad09686",'Brief、模型、价格或预算已经变化，请重新确认'))
  }
  return { ...body, confirmationHash }
}

function failureStatus(cause: unknown): { status: number; message: string; name: string } {
  if (!cause || typeof cause !== 'object') return { status: 0, message: '', name: '' }
  const row = cause as { status?: unknown; body?: unknown; message?: unknown; name?: unknown }
  return {
    status: typeof row.status === 'number' ? row.status : 0,
    message: [row.message, row.body].filter(value => typeof value === 'string').join(' '),
    name: typeof row.name === 'string' ? row.name : '',
  }
}

/** Safe, credential-free provider failure copy shared by creator UI and G6. */
export function describeTextOpenWorldProviderFailureV1(cause: unknown): TextOpenWorldProviderFailureDisplayV1 {
  const failure = failureStatus(cause)
  if (isProviderQuotaRejectionV1({ status: failure.status, message: failure.message })) return {
    kind: 'insufficient-balance',
    message: getProjectCopy().text('/source_d5b8feb8571b842d130ed34c'),
    retryHint: getProjectCopy().text('/source_bce4af85627d3bef31a0ca9c'),
  }
  if ([401, 403].includes(failure.status)) return {
    kind: 'authorization',
    message: getProjectCopy().text('/source_f26c6c4361570e97655fee90'),
    retryHint: getProjectCopy().text('/source_5fcddd2aea4b249356a0141c'),
  }
  if (failure.status === 429) return {
    kind: 'rate-limit',
    message: getProjectCopy().text('/source_971936a0415fcd60ea6a388b'),
    retryHint: getProjectCopy().text('/source_c442887ec08cb714c5dc9d49'),
  }
  if (failure.name === 'AbortError' || /timeout|超时/i.test(failure.message)) return {
    kind: 'timeout', message: getProjectCopy().text('/source_a9600ac63f99e75e27e2bcfb'),
    retryHint: getProjectCopy().text('/source_8a82d67de50eb88048fbed17'),
  }
  if (failure.name === 'TypeError' || /failed to fetch|network|断网|网络/i.test(failure.message)) return {
    kind: 'network', message: getProjectCopy().text('/source_6e93ba72d29b0dc533f6cbb8'),
    retryHint: getProjectCopy().text('/source_ea755cb4667ccaa1e6781595'),
  }
  return {
    kind: 'unknown-result', message: getProjectCopy().text('/source_1024db13a807422836477ce5'),
    retryHint: getProjectCopy().text('/source_507bb0fc1e8aadce8a3722bd'),
  }
}

// Canonical report bytes remain unchanged for their hashes and receipts. Only
// these project-owned diagnostics are presented through their master keys.
const PREFLIGHT_FIXED_MESSAGES = [
  new FixedPreflightCopy("/source_c75e02aceeb326982b7099fa", "当前提供商、模型与商业端点没有可验证的内置价格，请录入供应商报价快照。"),
  new FixedPreflightCopy("/source_d3cd6d3d452dbc60a817571f", "StoryForge 内置工程估价表"),
  new FixedPreflightCopy("/source_489c35f912e5f7851663e8ba", "零 token 费用只允许用于 localhost/127.0.0.1/::1 上的 Ollama 或自定义本地服务。"),
  new FixedPreflightCopy("/source_0ab85ddd6c635fe3b7479a9e", "作者确认的本地自托管 token 费用"),
  new FixedPreflightCopy("/source_6148ee5f1b0ad316b0c16ea9", "请填写非负且不同时为零的输入、输出 token 单价。"),
  new FixedPreflightCopy("/source_eecf1045ecaba200729f26b1", "请用不含 URL、查询参数或任何凭证内容的短文字注明人工报价来源。"),
  new FixedPreflightCopy("/source_7604f154f1f7c03315d2c00e", "请填写真实有效的人工报价核对日期（YYYY-MM-DD）。"),
  new FixedPreflightCopy("/source_37edd32f92c310a2224ea836", "模型服务地址疑似包含凭证内容；已拒绝写入检查快照，请在设置中清理地址。"),
  new FixedPreflightCopy("/source_a848ead872009e0183e2f931", "模型服务地址无效；请在设置中填写有效的 HTTP(S) 地址。"),
  new FixedPreflightCopy("/source_374ccbe479baad88510c5bed", "远程模型必须使用 HTTPS；HTTP 只允许本机 loopback 服务。"),
  new FixedPreflightCopy("/source_244e13b8e061e5577c58ee09", "模型服务基地址不能包含用户名、密码、查询参数或 fragment。"),
  new FixedPreflightCopy("/source_501696d84457d688c6977042", "模型名称包含凭证内容；已拒绝写入检查快照。"),
  new FixedPreflightCopy("/source_2e8f12fe9035ea839b36792a", "模型名称过长；请填写不超过 500 个字符的模型 ID。"),
  new FixedPreflightCopy("/source_85682e81a57f7f07f3546214", "模型名称为空；请先在设置中选择或填写模型。"),
  new FixedPreflightCopy("/source_2edac3c4319bb4c6209f0455", "当前远程模型没有可用 API Key。"),
  new FixedPreflightCopy("/source_268b8f4fff84a6e6574ba51c", "模型温度配置无效。"),
  new FixedPreflightCopy("/source_b3b7fa99952e2de67afbe99a", "模型输出上限配置无效。"),
  new FixedPreflightCopy("/source_3044b424b03851e8c6fbe71b", "完整生产 DAG 的推荐调用数已经超过产品硬上限。"),
  new FixedPreflightCopy("/source_e5a6877dbd5670a08a3a3f7b", "内置价格是版本化工程估算，不是供应商账单；开始生产前仍需作者核对。"),
  new FixedPreflightCopy("/source_2b307d41d6ebb3a842007a0c", "人工价格由作者负责核对，StoryForge 不会把它冒充供应商实时账单。"),
  new FixedPreflightCopy("/source_63513ac702b0e5dbaf44e111", "零 token 费用不包含本地硬件、电力或托管基础设施成本。"),
  new FixedPreflightCopy("/source_ed9e99180e39789c586492f8", "零费用来自作者对当前 Agnes 账户的确认，不代表供应商对所有账户永久免费；调用、token、时长和失败恢复保护仍然生效。"),
  new FixedPreflightCopy("/source_b562a8304b5f9651ef973a42", "当前估算只覆盖文本模型；头像、背景等媒资在 G5-08 形成实际排产后必须单独报价确认。"),
  new FixedPreflightCopy("/source_99229af9a90fcc4fd91ecbae", "当前 Key 由作者选择保存在浏览器本地；默认会话存储更适合共享设备。"),
] as const

export function presentTextOpenWorldPreflightDiagnosticV1(message: string, locale: LangCode): string {
  const fixed = PREFLIGHT_FIXED_MESSAGES.find(copy => copy.original === message)
  return fixed ? fixed.formatNative(locale) : message
}
