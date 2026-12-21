import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { readClientAccount, signOutClient, type ClientAccountWindow } from '../account/client-account'
import { hashCanonicalValue } from '../agent/run/hash'
import { getLang } from '../../i18n'
import { diagnosticContextEnabled } from '../diagnostics/operation-trail'
import { CLIENT_LEGAL_VERSION, CLIENT_TERMS, clientAgreementAccepted, clientAgreementRequired, clientLegalLinks } from '../feedback/client-legal'
import { clientTelemetryAvailable, telemetryPreferences } from '../feedback/client-telemetry'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'

type AccountControl = McpToolArguments['storyforge_device_account_control']
let windowRevisionKey: string | undefined

function assertAccountWindow(auth: McpAuthorization, window: ClientAccountWindow | null | undefined): asserts window is ClientAccountWindow {
  assertMcpAuthorization(auth)
  if (auth.capability !== 'device-account' || !window?.read().required) throw mcpUnavailable()
}

function changedAccountWindow() {
  return new McpActionError('conflict', new ProjectCopyText('/source_21b6aed01d0ca26e34eba979', 'The native account window changed. Check its current state before requesting an action.'))
}

export async function readMcpAccountWindow(auth: McpAuthorization, window: ClientAccountWindow | null | undefined) {
  assertAccountWindow(auth, window)
  const native = window.read()
  windowRevisionKey ??= crypto.randomUUID()
  const revision = await hashCanonicalValue({ native, session: auth.accountSession, salt: windowRevisionKey })
  assertAccountWindow(auth, window)
  if (JSON.stringify(window.read()) !== JSON.stringify(native)) throw changedAccountWindow()
  const phase = native.signedIn ? 'signed-in' : native.workbenchOpen ? 'local-work' : 'sign-in-required'
  return { phase, loginVisible: native.loginVisible, canOpenExistingWork: native.canOpenExistingWork, revision }
}

export function readMcpClientPrivacy(auth: McpAuthorization, window: ClientAccountWindow | null | undefined) {
  assertAccountWindow(auth, window)
  return {
    agreement: { version: CLIENT_LEGAL_VERSION, sections: CLIENT_TERMS, accepted: clientAgreementAccepted(),
      requiredForTelemetry: clientAgreementRequired() },
    links: clientLegalLinks(getLang() === 'zh-CN'),
    telemetry: { runtimeAvailable: clientTelemetryAvailable(), preferences: telemetryPreferences() },
    localDiagnostics: { contextCollectionEnabled: diagnosticContextEnabled() },
  }
}

export async function reviewMcpAccountAction(auth: McpAuthorization, window: ClientAccountWindow | null | undefined, input: AccountControl) {
  const status = await readMcpAccountWindow(auth, window)
  if (status.revision !== input.expectedRevision) throw changedAccountWindow()
  if ((input.action === 'open-existing-work' && !status.canOpenExistingWork) || (input.action === 'sign-out' && status.phase !== 'signed-in')) {
    throw mcpUnavailable()
  }
  return { action: input.action, phase: status.phase }
}

export type McpAccountReview = Awaited<ReturnType<typeof reviewMcpAccountAction>>

export async function executeMcpAccountAction(auth: McpAuthorization, window: ClientAccountWindow | null | undefined, input: AccountControl) {
  assertAccountWindow(auth, window)
  await reviewMcpAccountAction(auth, window, input)
  assertAccountWindow(auth, window)
  if (input.action === 'open-login') {
    if (!window.read().loginVisible) window.openLogin()
    const status = await readMcpAccountWindow(auth, window)
    if (!status.loginVisible) throw mcpUnavailable()
    return { state: 'completed' as const, result: { action: input.action, phase: status.phase, loginVisible: true } }
  }
  if (input.action === 'open-existing-work') {
    const opened = await window.openExistingWork(() => assertAccountWindow(auth, window))
    if (!opened) throw changedAccountWindow()
    return { state: 'committed' as const, result: { action: input.action, phase: 'local-work', reconnectRequired: true } }
  }
  // The native sign-out releases the local session first, while its remote logout
  // is best-effort. The original account can recover the local result after reauthorization.
  await new Promise<void>((resolve, reject) => { void signOutClient(resolve).catch(reject) })
  if (readClientAccount()) throw new ProjectCopyError('/source_739bcdaa2b24f2e4f48f9178', 'The local account sign-out could not be verified.')
  return { state: 'committed' as const, result: { action: input.action, signedOutLocally: true, reconnectRequired: true } }
}
