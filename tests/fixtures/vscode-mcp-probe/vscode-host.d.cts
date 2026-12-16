declare module 'vscode' {
  export const version: string

  export class LanguageModelTextPart {
    readonly value: string
  }

  export namespace commands {
    function executeCommand(command: string, ...args: unknown[]): PromiseLike<unknown>
  }

  export namespace lm {
    const tools: readonly { readonly name: string }[]
    function invokeTool(name: string, options: { input: object; toolInvocationToken: undefined }):
      PromiseLike<{ readonly content: readonly unknown[] }>
  }
}
