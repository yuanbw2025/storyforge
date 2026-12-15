import fs from 'node:fs/promises'
import { buildAdventurePlayerTemplate } from './adventure-player-template.mjs'

const archive = await buildAdventurePlayerTemplate({ root: process.cwd(), writeAssets: true })
await fs.mkdir('public/player', { recursive: true })
await fs.writeFile('public/player/adventure-player-template.zip', archive)
console.log('Independent adventure player template built.')
