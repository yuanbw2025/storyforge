import type { IncomingMessage } from 'node:http'
import type { Connect, Plugin } from 'vite'

interface AccountOptions { directory?: string; serviceOrigin?: string }

export const PREFIX: '/storyforge/local-account/v1'
export function allowedRequest(req: IncomingMessage): boolean
export function createAccountMiddleware(options?: AccountOptions): Connect.NextHandleFunction
export function wrapAccountEntry(html: string): string
export function localAccountPlugin(options?: AccountOptions): Plugin
