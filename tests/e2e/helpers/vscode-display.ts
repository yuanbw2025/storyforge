import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { _electron } from 'playwright'

type EditorOptions = NonNullable<Parameters<typeof _electron.launch>[0]>

/** Use an isolated X11 server so VS Code never opens on the user's display. */
export async function launchIsolatedVsCode(options: EditorOptions) {
  if (process.platform !== 'linux') throw new Error('VS Code acceptance requires a Linux virtual display.')
  const server = spawn('Xvfb', ['-displayfd', '1', '-nolisten', 'tcp', '-screen', '0', '1440x900x24'],
    { stdio: ['ignore', 'pipe', 'inherit'] })
  const output = createInterface({ input: server.stdout })
  function stopDisplay() {
    if (server.pid && server.exitCode === null && server.signalCode === null) server.kill()
  }
  try {
    const [displayNumber] = await Promise.race([
      once(output, 'line', { signal: AbortSignal.timeout(10_000) }),
      once(server, 'exit').then(() => { throw new Error('The VS Code virtual display stopped during startup.') }),
    ])
    if (typeof displayNumber !== 'string' || !/^\d+$/.test(displayNumber)) throw new Error('Invalid VS Code virtual display.')
    const editor = await _electron.launch({ ...options, args: [...(options.args ?? []), '--ozone-platform=x11'],
      env: { ...options.env, DISPLAY: ':' + displayNumber, WAYLAND_DISPLAY: '' } })
    return { editor, close: async () => { try { await editor.close() } finally { stopDisplay() } } }
  } catch (error) {
    stopDisplay()
    throw error
  } finally { output.close() }
}
