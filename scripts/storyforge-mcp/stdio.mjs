#!/usr/bin/env node
import process from 'node:process'
import { StdioServerTransport, serveStdio } from '@modelcontextprotocol/server/stdio'
import { createStoryForgeLocalClient } from './local-client.mjs'
import { createStoryForgeMcpServer } from './server.mjs'

try {
  const request = createStoryForgeLocalClient(process.env.STORYFORGE_MCP_ENDPOINT ?? '', process.env.STORYFORGE_MCP_TOKEN)
  serveStdio(() => createStoryForgeMcpServer(request), {
    transport: new StdioServerTransport(process.stdin, process.stdout, { maxBufferSize: 256 * 1024 }),
    onerror: () => process.stderr.write('StoryForge MCP could not read an MCP message.\n'),
  })
} catch {
  process.stderr.write('StoryForge MCP requires a local endpoint and authorization from StoryForge settings.\n')
  process.exitCode = 1
}
