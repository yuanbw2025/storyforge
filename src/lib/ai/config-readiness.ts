import { ProjectCopyText, ProjectCopyDiagnosticError } from '../../i18n/project-copy-value'
import type { AIConfig, AIProvider } from '../types'

const EMPTY_KEY_COMPATIBLE_PROVIDERS = new Set<AIProvider>(['ollama', 'custom', 'codex'])

export function aiProviderAllowsEmptyKey(provider: AIProvider): boolean {
  return EMPTY_KEY_COMPATIBLE_PROVIDERS.has(provider)
}

export function isAIConfigReady(config: Pick<AIConfig, 'apiKey' | 'provider'>): boolean {
  return Boolean(config.apiKey || aiProviderAllowsEmptyKey(config.provider))
}

/** Canonical legacy diagnostics stay exact. UI boundaries keep the explicit copy identity. */
export function getAIConfigRequiredMessage(config: Pick<AIConfig, 'provider'>): string {
  return String(getAIConfigRequiredCopy(config))
}

export function getAIConfigRequiredCopy(config: Pick<AIConfig, 'provider'>): ProjectCopyText {
  if (config.provider === 'codex') return new ProjectCopyText("/source_7c918602cc3beef9dee6be72", "请在「设置」中连接本机 Codex 并选择模型。")
  return aiProviderAllowsEmptyKey(config.provider)
    ? new ProjectCopyText("/source_8bb146339f8463d3d7de5782", "请先在「设置」中配置模型服务地址和模型名称。")
    : new ProjectCopyText("/source_b82c52ac0afe60b359b6532b", "请先在「设置」中配置 AI API Key。")
}

export function getAIConfigRequiredError(config: Pick<AIConfig, 'provider'>): ProjectCopyDiagnosticError {
  return new ProjectCopyDiagnosticError(getAIConfigRequiredCopy(config))
}
