import assert from 'node:assert/strict'
import test from 'node:test'
import ts from 'typescript'
import { createSourceCodeRoles, isMachineApiArgument } from './source-code-roles.mjs'
import { collectCodeText } from './collect-source-text.mjs'

/** @param {string} source */
function argumentsIn(source) {
  const tree = ts.createSourceFile('src/roles.ts', source, ts.ScriptTarget.Latest, true)
  const roles = createSourceCodeRoles(tree)
  /** @type {Array<{text: string, role: string | undefined, api: boolean}>} */
  const result = []
  /** @param {ts.Node} node */
  function visit(node) {
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      node.arguments?.forEach((argument, index) => {
        if (ts.isStringLiteralLike(argument)) result.push({ text: argument.text,
          role: roles.roleForArgument(node, index), api: isMachineApiArgument(node, index) })
      })
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return result
}

test('local matching-only parameters retain source boundaries without hiding displayed labels', () => {
  const found = argumentsIn(`
    import { foreign } from './never-read-or-executed';
    function block(source: string, from: string, to: string, message: string) {
      const start = source.indexOf(from), end = source.indexOf(to, start + from.length);
      if (start < 0) throw new Error(message);
      return source.slice(start, end);
    }
    block(text, 'export const OPEN_FACT_PREDICATES', 'export interface End', 'The boundary is missing');
    function visible(source: string, label: string) { return source.includes(label) ? label : 'Unknown' }
    visible(text, 'A human label');
    function page(block: (text: string) => string) { block('A shadowed human message') }
    foreign(text, 'An imported human message');
    let changed = (source: string, anchor: string) => source.indexOf(anchor);
    changed = (source: string, message: string) => message;
    changed(text, 'A reassigned human message');
    function wrapped(source: string, marker: string) { return source.indexOf((marker as string)) }
    wrapped(text, 'An exact matching marker');
  `)
  assert.deepEqual(found.filter(item => item.role).map(item => [item.text, item.role]), [
    ['export const OPEN_FACT_PREDICATES', 'local-matching-rule'], ['export interface End', 'local-matching-rule'],
    ['An exact matching marker', 'local-matching-rule'],
  ])
  assert.ok(found.filter(item => /human|missing/.test(item.text)).every(item => item.role === undefined))
})

test('local function and arrow code parameters preserve identities at their exact positions', () => {
  const found = argumentsIn(`
    function fail(code: string, message: string) { throw new Error(message) }
    fail('scope', 'The run belongs to another work');
    const reject = (path: string, code: string, message: string) => message;
    reject('artifact', 'invalid', 'The artifact is invalid');
    const guard = (function(code: string, detail: string) { return detail });
    guard('owner', 'No owner is available');
    function failMessage(message: string) { throw new Error(message) }
    failMessage('The world is unavailable');
    const p = (title: string, description: string) => ({ title, description });
    p('A complete page title', 'A complete page description');
  `)
  assert.deepEqual(found.filter(item => item.role).map(item => [item.text, item.role]), [
    ['scope', 'local-code-identity'], ['invalid', 'local-code-identity'], ['owner', 'local-code-identity'],
  ])
  assert.ok(found.filter(item => /complete page|belongs|invalid$|unavailable$|available$/.test(item.text))
    .filter(item => item.text !== 'invalid').every(item => item.role === undefined))
})

test('retains only the protocol state argument of the actual imported MCP error constructor', () => {
  const found = argumentsIn(`
    import { McpActionError } from './lib/storyforge-mcp/action-error';
    import { McpActionError as AuthorizedError } from '@/lib/storyforge-mcp/authorization';
    import type { McpActionError as TypeOnly } from '@/lib/storyforge-mcp/action-error';
    import { McpActionError as ForeignError } from './another-module';
    new McpActionError('conflict', 'The manuscript has changed');
    new AuthorizedError('not_available', 'The original is unavailable');
    new AuthorizedError('invalid_input', 'conflict');
    new TypeOnly('conflict', 'This is no runtime import');
    new ForeignError('conflict', 'This name is unrelated');
    new AuthorizedError('Invalid display message', 'Unknown protocol value');
    AuthorizedError('conflict', 'This is no construction');
    function shadow(AuthorizedError: new (...args: string[]) => Error) {
      return new AuthorizedError('conflict', 'This binding is shadowed');
    }
  `)
  assert.deepEqual(found.filter(item => item.role).map(item => [item.text, item.role]), [
    ['conflict', 'mcp-action-state-identity'],
    ['not_available', 'mcp-action-state-identity'],
    ['invalid_input', 'mcp-action-state-identity'],
  ])
  assert.equal(found.filter(item => item.text === 'conflict' && item.role === undefined).length, 5)
})

test('the source inventory retains MCP protocol evidence and still collects the visible error message', () => {
  const file = 'src/lib/storyforge-mcp/example.ts'
  const source = `import { McpActionError } from './action-error'
    throw new McpActionError('conflict', 'The selected manuscript changed. Review its recorded revision.')`
  const result = collectCodeText(file, source, { includeEnglish: true })
  const retained = result.retained.filter(entry => entry.kind === 'mcp-action-state-identity')
  assert.deepEqual(retained.map(entry => source.slice(entry.start, entry.end)), ["'conflict'"])
  assert.deepEqual(result.records.map(entry => entry.text), ['The selected manuscript changed. Review its recorded revision.'])
})

test('world contract errors preserve the first argument of proven constructors and functions', () => {
  const file = 'src/lib/world-engine/example.ts'
  const source = `import { narrativeFail as report, NarrativeContractErrorV1 } from './narrative-json'
    import { worldQueryFailV1 as unsupported, WorldQueryErrorV1 } from '@/lib/context-gateway/world-query-contract'
    import { worldQueryFailV1 } from './unrelated'
    report('owner', 'The saved source belongs to another owner.')
    unsupported('access-unavailable', 'Your access to the world has expired.')
    new NarrativeContractErrorV1('release-reference', 'A released record is missing.')
    new WorldQueryErrorV1('scope', 'This query belongs to another scope.')
    worldQueryFailV1('The title remains human copy.', 'An unrelated API.')
    function page(report) { report('The record needs author review.', 'A shadowed API.') }`
  const result = collectCodeText(file, source, { includeEnglish: true })
  const retained = result.retained.filter(entry => entry.kind === 'world-contract-error-code-identity')
  assert.deepEqual(retained.map(entry => source.slice(entry.start, entry.end)), ["'owner'", "'access-unavailable'", "'release-reference'", "'scope'"])
  assert.deepEqual(result.records.map(entry => entry.text), [
    'The saved source belongs to another owner.', 'Your access to the world has expired.',
    'A released record is missing.', 'This query belongs to another scope.', 'The title remains human copy.',
    'An unrelated API.', 'The record needs author review.', 'A shadowed API.',
  ])
})

test('lexical shadows, imports and mutations cannot borrow another declaration code role', () => {
  const found = argumentsIn(`
    import { foreign } from './never-read-or-executed';
    function fail(code: string, message: string) { return message }
    function page(fail: (message: string) => void) { fail('Parameter human message') }
    { const fail = (message: string) => message; fail('Block human message') }
    function nested() { function fail(message: string) { return message }; fail('Nested human message') }
    fail('scope', 'Outer human message');
    foreign('Imported human message');
    let changed = (code: string) => code;
    changed = (message: string) => message;
    changed('Reassigned human message');
    function replaced(code: string) { return code }
    ({ replaced } = implementations);
    replaced('Destructured human message');
    function rest(...code: string[]) { return code }
    rest('Rest human message');
    fail(...args, 'Spread human message');
  `)
  assert.deepEqual(found.filter(item => item.role).map(item => item.text), ['scope'])
})

test('overloads, nested arrows and named function recursion use their own implementations', () => {
  const found = argumentsIn(`
    function typed(code: string): string;
    function typed(code: string) { return code }
    typed('typed-code');
    function outer() {
      const fail = ((code: string, message: string) => message) satisfies Function;
      fail('nested-code', 'Nested message');
    }
    const recursive = function inner(code: string) { inner('recursive-code'); return code };
    recursive('outer-code');
  `)
  assert.deepEqual(found.filter(item => item.role).map(item => item.text),
    ['typed-code', 'nested-code', 'recursive-code', 'outer-code'])
})

test('selector, event and XML APIs retain machine arguments while preserving values and options', () => {
  const found = argumentsIn(`
    page.locator('.VPNavBarSearch button', 'Human options');
    root.querySelectorAll('button, input, textarea');
    event.target.closest('a,button,input');
    element.matches('[contenteditable=true]');
    row.getAttribute('Id');
    row.setAttribute('aria-label', 'Human label');
    row.getAttributeNS('urn:example', 'Target');
    row.setAttributeNS('urn:example', 'label', 'Human namespaced label');
    ipcRenderer.on('client-update:changed', 'Human listener');
    page.once('response', 'Human response handler');
    addEventListener('keydown', 'Human handler');
    window.removeEventListener('keydown', 'Human handler');
    p('A page title');
    object.looksLikeQuerySelector('Human text');
    row.setAttribute('title', ...args, 'Human spread value');
  `)
  assert.deepEqual(found.filter(item => item.role).map(item => [item.text, item.role]), [
    ['.VPNavBarSearch button', 'selector-identity'], ['button, input, textarea', 'selector-identity'],
    ['a,button,input', 'selector-identity'], ['[contenteditable=true]', 'selector-identity'],
    ['Id', 'xml-attribute-identity'], ['aria-label', 'xml-attribute-identity'],
    ['urn:example', 'xml-attribute-identity'], ['Target', 'xml-attribute-identity'],
    ['urn:example', 'xml-attribute-identity'], ['label', 'xml-attribute-identity'],
    ['client-update:changed', 'event-identity'], ['response', 'event-identity'],
    ['keydown', 'event-identity'], ['keydown', 'event-identity'], ['title', 'xml-attribute-identity'],
  ])
  assert.ok(found.filter(item => item.text.startsWith('Human') || item.text === 'A page title')
    .every(item => item.role === undefined && item.api === false))
})

test('a local function named like a global event API remains human text', () => {
  const found = argumentsIn(`
    function addEventListener(message: string) { return message }
    addEventListener('The listener is unavailable');
    function page(removeEventListener: (message: string) => void) {
      removeEventListener('Please remove this listener');
    }
  `)
  assert.ok(found.every(item => item.role === undefined))
})

test('local regex factories retain only transparent pattern operands of an unshadowed RegExp', () => {
  const found = argumentsIn(`
    const expression = (body: string) => new RegExp('^' + body + '$', 'g');
    expression('不得超过\\\\s*(\\\\d+)字');
    function wrapped(body: string) { return RegExp(\`^(?:\${body})$\`) }
    wrapped('匹配规则');
    function visible(body: string) { new RegExp(body); return body }
    visible('Displayed human pattern');
    function logged(body: string) { console.log(body); return new RegExp(body) }
    logged('Logged human pattern');
    function local(body: string) { const RegExp = (message: string) => message; return RegExp(body) }
    local('Shadowed human pattern');
    function indirect(body: string) { return new RegExp(transform(body)) }
    indirect('Transformed human pattern');
  `)
  assert.deepEqual(found.filter(item => item.role).map(item => item.text), ['不得超过\\s*(\\d+)字', '匹配规则'])
  assert.ok(found.filter(item => /human/.test(item.text)).every(item => item.role === undefined))
})

test('native player field readers retain only imported selectors at their exact contract positions', () => {
  const found = argumentsIn(`
    import { textOpenWorldRuntimeFailureFieldTextV1 as text, textOpenWorldPlayerIssueFieldCopyV1 as copy } from '@/i18n/open-world-player-errors.generated';
    text('en', failure, 'message');
    text('en', failure, 'recovery');
    copy(issue, 'guidance');
    text('message', failure, 'Display this sentence');
    text(...args, failure, 'message');
    text?.('en', failure, 'message');
    function nested(text) { text('en', failure, 'message') }
  `)
  assert.deepEqual(found.filter(item => item.role === 'project-field-selector-identity').map(item => item.text), ['message', 'recovery', 'guidance'])
  assert.ok(found.filter(item => item.text === 'Display this sentence').every(item => item.role === undefined))
})

test('an unrelated or type-only player reader import cannot exempt a field-looking word', () => {
  for (const declaration of [
    "import { textOpenWorldRuntimeFailureFieldTextV1 as text } from './unrelated'",
    "import type { textOpenWorldRuntimeFailureFieldTextV1 as text } from '@/i18n/open-world-player-errors.generated'",
  ]) assert.equal(argumentsIn(declaration + "; text('en', failure, 'message')").filter(item => item.role).length, 0)
})
