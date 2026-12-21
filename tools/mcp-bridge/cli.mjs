#!/usr/bin/env node
import { hostCopy, commandLanguage } from './project-copy.mjs'
import fs from 'node:fs/promises'
import process from 'node:process'
import { randomBytes } from 'node:crypto'
import { startBridge } from './bridge.mjs'
const file = process.argv[2]
if (!file) throw new Error(hostCopy(commandLanguage(), 'en').text('/source_61f4d950ca812787169f554a'))
const config = JSON.parse(await fs.readFile(file, 'utf8'))
const token = randomBytes(32).toString('base64url')
const bridge = await startBridge({ ...config, token })
process.stdout.write(hostCopy(commandLanguage(), 'en').text('/source_5d61895fced8ccbec6b01c8e', { p0: bridge.port, p1: config.origin, p2: token }))
for (const signal of ['SIGINT','SIGTERM']) process.once(signal, () => { void bridge.close().then(() => process.exit(0)) })
