import { serviceMessageFields } from '../../i18n/service-message'
import { ProjectCopyText as ServiceText } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { CommunityGatewayRequestV1, CommunityGatewayResponseV1 } from './gateway'

type CommunityHandlerV1 = (request: CommunityGatewayRequestV1) => Promise<CommunityGatewayResponseV1>

function normalizeOrigin(value: string): string {
  const url = new URL(value)
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password
    || url.pathname !== '/' || url.search || url.hash) {
    throw new SfProjectCopyError("/source_96111431d1ce09a296051524", '[community-fetch:configuration] allowedOrigins 必须是纯 http(s) origin')
  }
  return url.origin
}

function json(status: number, body: unknown, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), { status, headers })
}

export function createCommunityFetchHandlerV1(input: {
  gateway: CommunityHandlerV1
  allowedOrigins: string[]
  serviceVersion?: string
  maximumBodyBytes?: number
}) {
  const origins = new Set(input.allowedOrigins.map(normalizeOrigin))
  if (origins.size !== input.allowedOrigins.length) throw new SfProjectCopyError("/source_5dcb4dca65c629d018398bfb", '[community-fetch:configuration] allowedOrigins 不能重复')
  const maximumBodyBytes = input.maximumBodyBytes ?? 64_000
  if (!Number.isInteger(maximumBodyBytes) || maximumBodyBytes < 1_024 || maximumBodyBytes > 1_000_000) {
    throw new SfProjectCopyError("/source_922cd6e657daa1c889cffe98", '[community-fetch:configuration] maximumBodyBytes 无效')
  }
  const serviceVersion = input.serviceVersion?.trim() || 'development'
  if (serviceVersion.length > 100 || /[\r\n]/.test(serviceVersion)) {
    throw new SfProjectCopyError("/source_1624646d55e502a1eb39c1be", '[community-fetch:configuration] serviceVersion 无效')
  }
  return async (request: Request): Promise<Response> => {
    const url = new URL(request.url)
    const origin = request.headers.get('origin')
    const normalized = origin ? (() => { try { return normalizeOrigin(origin) } catch { return null } })() : null
    const allowed = !origin || (normalized != null && origins.has(normalized))
    const headers: Record<string, string> = {
      'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
      'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
      'permissions-policy': 'camera=(), microphone=(), geolocation=()',
      'cross-origin-resource-policy': 'cross-origin', 'x-storyforge-service-version': serviceVersion,
      vary: 'origin',
    }
    if (allowed && normalized) headers['access-control-allow-origin'] = normalized
    if (!allowed) return json(403, { code: 'origin_forbidden', ...serviceMessageFields(new ServiceText('/source_fc51636b3a6b565cbe54fc5e', '请求 Origin 未获社区服务授权')) }, headers)
    if (request.method.toUpperCase() === 'OPTIONS') {
      return new Response(null, { status: 204, headers: {
        ...headers, 'access-control-allow-methods': 'POST, OPTIONS',
        'access-control-allow-headers': 'authorization, content-type, accept', 'access-control-max-age': '600',
      } })
    }
    if (url.search || url.hash) return json(400, { code: 'query_forbidden', ...serviceMessageFields(new ServiceText('/source_cda6c9a5b89535b7d24505f4', '社区 API 不接受 query 或 fragment')) }, headers)
    if (url.pathname === '/healthz/community') {
      return request.method.toUpperCase() === 'GET'
        ? json(200, { status: 'ok', protocolVersion: 1, serviceVersion }, headers)
        : json(405, { code: 'method_not_allowed', ...serviceMessageFields(new ServiceText('/source_9383a3ae2272840a6a436dab', '健康检查只支持 GET')) }, headers)
    }
    const contentLength = request.headers.get('content-length')
    if (contentLength && (!/^\d+$/.test(contentLength) || Number(contentLength) > maximumBodyBytes)) {
      return json(413, { code: 'payload_too_large', ...serviceMessageFields(new ServiceText('/source_fcbd5afbf0ed65b57ce793d2', `请求体超过 ${maximumBodyBytes} bytes`, { p0: maximumBodyBytes })) }, headers)
    }
    let raw: string
    try { raw = await request.text() } catch {
      return json(400, { code: 'body_unreadable', ...serviceMessageFields(new ServiceText('/source_c10fd00c80f96b3c4d753414', '无法读取请求体')) }, headers)
    }
    if (new TextEncoder().encode(raw).byteLength > maximumBodyBytes) {
      return json(413, { code: 'payload_too_large', ...serviceMessageFields(new ServiceText('/source_fcbd5afbf0ed65b57ce793d2', `请求体超过 ${maximumBodyBytes} bytes`, { p0: maximumBodyBytes })) }, headers)
    }
    let body: unknown
    try { body = JSON.parse(raw) } catch {
      return json(400, { code: 'invalid_json', ...serviceMessageFields(new ServiceText('/source_f92e4d96a46a0e7f1a4d44ae', '请求体不是合法 JSON')) }, headers)
    }
    try {
      const response = await input.gateway({
        method: request.method, path: url.pathname,
        contentType: request.headers.get('content-type') ?? '',
        headers: Object.fromEntries(request.headers.entries()), body,
      })
      return json(response.status, response.body, { ...headers, ...response.headers })
    } catch {
      return json(500, { code: 'service_unavailable', ...serviceMessageFields(new ServiceText('/source_75ea5a4e33ea04f28bbdbb01', '社区服务暂时不可用')) }, headers)
    }
  }
}
