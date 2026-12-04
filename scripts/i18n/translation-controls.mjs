import { messageParameters } from '../../src/i18n/message-contract.mjs'
import { findHan } from './inventory.mjs'
import ts from 'typescript'

const textFields = new Set(['title', 'description', 'label', 'text', 'content', 'message', 'summary', 'instruction', 'prompt', 'systemPrompt', 'userPromptTemplate', 'note', 'placeholder', 'helpText'])
const machineFields = new Set(['id', 'key', 'type', 'kind', 'status', 'mode', 'action', 'format', 'path', 'url', 'uri', 'href', 'src', 'mime', 'role', 'method', 'operation', 'event', 'code', 'locale', 'language', 'field', 'sourceKey', 'moduleKey', 'assetId', '$id', '$ref', '$schema'])
const fixedSubtrees = new Set(['enum', 'const', 'required', 'options'])
// Registered narrative wire values, not localized display labels. These closed
// sets match the trigger/thread types and action/discovery parsers.
const narrativeChoiceSets = [
  ['scene-start', 'player-response', 'continue', 'return', 'player-seed'],
  ['open', 'blocked', 'paused', 'resolved', 'abandoned', 'transformed'],
  ['speak', 'attempt', 'complete', 'pause'],
  ['discovered', 'not-discovered', 'inconclusive'],
].map(values => new Set(values))
// Closed project identities reviewed at the callers recorded in
// tests/fixtures/i18n/reviewed-contract-identity-groups-v1.json. Unlisted
// slash groups remain ambiguous; do not infer a vocabulary from their shape.
const contractIdentityGroups = new Set([
  "provider/model",
  "work/world",
  "prototype/internal",
  "bad/neutral/good",
  "session/run",
  "step/attempt",
  "attempt/epoch",
  "epoch/attempt",
  "key/hash",
  "title/description",
  "accepted/revised",
  "commit/tree",
  "plan/manifest",
  "schema/version/hash",
  "stale/reuse",
  "attempt/true",
  "audio/image",
  "before/after",
  "candidate/receipt/lineage",
  "chapter/hash/version",
  "character/faction",
  "codec/hash",
  "collect/interact/investigate",
  "complete/false",
  "complete/true",
  "condition/effects",
  "continuity/consequences",
  "draft/release",
  "front/fact",
  "generator/verifier",
  "hash/version",
  "narration/action",
  "owner/hash",
  "owner/ledger/manifest",
  "owner/locator",
  "package/lock",
  "package/quality",
  "pause/false",
  "pause/true",
  "producer/ledger",
  "production/build/release/session",
  "quest/misc",
  "quest/objective",
  "release/hash",
  "release/session",
  "revision/epoch",
  "revision/hash",
  "row/hash",
  "run/step",
  "scene/block/revision",
  "schema/version/kind",
  "schema/version/policy",
  "schema/version/portable",
  "schema/version/product",
  "schema/version/status",
  "speak/false",
  "speak/true",
  "status/carried",
  "summary/handoff",
  "transcript/outcome",
  "version/digest",
  "warning/uncertain",
  "accept/restart",
  "accepted/carried-forward",
  "act/part",
  "active/inactive/committing",
  "active/passive",
  "active/queued",
  "actor/debug",
  "actor/faction",
  "actor/faction/enemy/encounter/item/equipment/material/skill/recipe/vendor/reward/action/location-interaction",
  "actor/moral",
  "actor/schedule",
  "adaptation/source/decision",
  "added/removed",
  "apply-status/remove-status",
  "artifacts/gates",
  "asset/shot/reference",
  "attack/recovery/resource",
  "attack/status/resource/recovery",
  "attempt/timeout",
  "balanced/brute/swift/armored",
  "beneficial/harmful/neutral",
  "binding/hash",
  "bytes/hash/header",
  "call/failure",
  "candidate/receipt/ledger",
  "candidate/step/receipt",
  "candidate/warning",
  "capability/provider/model",
  "cast/source/asset",
  "check/attribute/dice",
  "checkpoint/lineage/dependencies",
  "checkpoint/terminal",
  "confirmed/candidate/conflict/omitted",
  "content/policy",
  "content/world-source",
  "continuity/player-agency",
  "continuity/visibility",
  "contract/parent",
  "cost/failure",
  "cycle/boundary",
  "description/kind",
  "description/tags",
  "dialogue/investigate/explore/combat/collect/craft/trade/choice/travel/interact",
  "dormant/active/climax/resolved/abandoned",
  "draft/base",
  "duration/subject/source",
  "echoed/resolved",
  "effects/next-template",
  "envelope/status",
  "epoch/number",
  "epoch/status",
  "epoch/task",
  "epoch/version",
  "established/belief/intent",
  "events/checkpoints",
  "evidence/hint",
  "evidence/usage",
  "failure/call",
  "family/lover/friend/rival/enemy/master/student/ally/subordinate/other",
  "field/revision",
  "fixture/input/plan",
  "fixture/mock/simulated",
  "format/frames",
  "from/to",
  "full/original",
  "gain/consume",
  "generation/hash",
  "generation/retry",
  "good/neutral/evil",
  "hard/advisory",
  "hash/boundary",
  "hash/key",
  "hash/rights/provider",
  "hash/schema/capability",
  "hash/token",
  "herbs/minerals/others",
  "human/hybrid",
  "id/selector",
  "id/version/name/description/author/kind/owner/url/digest/dependencies",
  "id/version/normalization",
  "identity/hash",
  "identity/owner/name/category/era/chapter",
  "identity/parent",
  "identity/request",
  "identity/source/permission",
  "image/audio",
  "increase/decrease",
  "initial/minimum",
  "input/profile",
  "inspiration/prompt-config",
  "intent/base/handoff",
  "intentional/ambiguous",
  "investigation/exploration/choice",
  "item/reward",
  "key/effect",
  "key/kind",
  "key/name",
  "key/order",
  "key/role",
  "key/version",
  "keyword/field",
  "kind/coverage",
  "kind/profile",
  "kind/ref",
  "kind/status/required",
  "label/description/target",
  "lawful/neutral/chaotic",
  "ledger/candidate/receipt",
  "ledger/checkpoint",
  "ledger/lineage",
  "likelihood/entries",
  "line/speaker",
  "linear/branching/node-based/sandbox",
  "lock/priority/retry/failure/reuse",
  "logic/consistency/plot/character/timeline/other",
  "main/secondary/npc/extra",
  "main/sub",
  "mainline-stage/significant-stage",
  "manifest/quality/hash",
  "maximum/cost",
  "maximum/reset",
  "model-call/segment",
  "model/deterministic",
  "name/type/description",
  "near/medium/far",
  "null/unknown",
  "observation/confirmed",
  "open/scripted",
  "open/unknown",
  "operation/plan",
  "operation/scope/policy/filter",
  "ordinary/dangerous/boss",
  "ordinary/template",
  "origin/producer",
  "original/release",
  "outcome/action/handoff",
  "output/usage",
  "owner/base",
  "owner/branch",
  "owner/branch/revision",
  "owner/chapter-link",
  "owner/key",
  "owner/kind",
  "owner/metadata",
  "owner/profile",
  "owner/worker",
  "packet/request",
  "packet/request/response",
  "page/panel/subject/asset/revision",
  "parcel/tool",
  "party/public",
  "payload/hash",
  "payload/metadata/quality/rights/blob",
  "pending/rebuilding/verified/stale",
  "plan/material",
  "plan/release",
  "planted/echoed/resolved",
  "policy/manifest",
  "power/vitality/agility",
  "power/vitality/agility/null",
  "preimage/hash",
  "preview/internal/experimental",
  "primary/traversal/instance/parallel/ascension/custom",
  "private/party",
  "producer/input/validation",
  "product/build/session",
  "production/build/release",
  "production/build/release/runtime",
  "production/media/runtime",
  "profile/transport",
  "profile/worker",
  "progress/crossings",
  "project/kind/hash",
  "project/world/work/product",
  "protocol/input",
  "publish/data",
  "purpose/source",
  "query/validate/simulate",
  "quest/stage",
  "question/own-action",
  "question/wait",
  "rate/origin",
  "raw/request/usage",
  "read/token",
  "receipt/subject",
  "recipe/receipt/payload/plan",
  "recipe/vendor",
  "record/reference",
  "recovery/resource",
  "region/faction/same-kind",
  "region/location",
  "release/compatibility",
  "release/filter",
  "release/plan/run",
  "release/policy",
  "removed/added",
  "renderer/main",
  "repair/media/budget",
  "request/result",
  "request/selection",
  "required/permission",
  "required/prohibited",
  "research-desk/tool-desk",
  "revision/hash/status",
  "revision/license",
  "revision/production",
  "revision/release",
  "ridge/wood/desert/marsh",
  "role/controller/seat",
  "root/child",
  "root/join",
  "root/plan/contract",
  "row/raw-config/revision",
  "rule/world/mechanical/player-decision",
  "run/code",
  "run/step/attempt",
  "run/step/attempt/scope/hash",
  "runtime/job",
  "runtime/session",
  "safe/ordinary/dangerous",
  "scene/beat",
  "scene/dialogue/sound",
  "scene/ending",
  "scene/initiative",
  "scene/line",
  "scene/line/consumer",
  "schedule/actor",
  "schema/app",
  "schema/kind",
  "schema/product",
  "schema/regions",
  "schema/required",
  "schema/version/currency",
  "schema/version/sequence",
  "scope/branch",
  "scope/build/epoch",
  "scope/event",
  "scope/production/build",
  "score/rationale",
  "scripted/open",
  "segment/sample",
  "selected/omitted",
  "self/single-enemy/all-enemies",
  "series/episode",
  "severity/score",
  "shared/consumptive",
  "short-novel/screenplay/comic/motion-drama",
  "sibling/base",
  "siblings/ledger",
  "size/type",
  "source/decision",
  "source/field",
  "source/plan",
  "source/request",
  "source/tool",
  "speaker/sample",
  "speech/self-action-performed",
  "stage/objective",
  "stage/variant",
  "stale/identity/audience/safety",
  "stale/source-missing/invalid-range",
  "stale/unknown",
  "start-combat/resolve-combat",
  "start/action/end",
  "start/end",
  "status/epoch",
  "stdout/stderr",
  "step/run",
  "story-core/core-conflict",
  "structure/act",
  "subject/version/shot",
  "summary/focused/index",
  "system/user",
  "target/base",
  "target/old",
  "target/stale/reuse",
  "task-query/cancellation",
  "task/artifact",
  "task/ledger",
  "task/sibling",
  "templates/shared/consumptive",
  "terminal/gate",
  "text/type",
  "title/purpose",
  "title/summary",
  "token/phoneme",
  "tool-result/raw-response/responded",
  "transaction/receipt",
  "traversal/instance/parallel/ascension/custom",
  "uncertain/null/empty",
  "unknown/mistaken",
  "verdict/subtype",
  "version/commit",
  "version/rollout",
  "version/schema",
  "visual/content/world-source",
  "weapon/armor/accessory",
  "work/adaptation",
  "work/episode",
  "work/instance",
  "work/revision/range/hash",
  "world/work",
  "x/y"
])

// Natural alternatives reviewed at the callers recorded in
// tests/fixtures/i18n/reviewed-prose-choice-groups-v1.json. These words are
// human descriptions; this grants no exemption to code spans or JSON values.
const proseChoiceGroups = new Set([
  "attention/decoder",
  "audio/model",
  "binding/assembly",
  "composition/caret",
  "consumers/providers",
  "cross/gap",
  "deadline/cancellation",
  "dependency/replacement",
  "disabling/re-enabling",
  "discovery/download",
  "duplicates/crosses",
  "encode/decode",
  "endpoint/protocol/tool",
  "eval/test",
  "export/import",
  "failure/recovery",
  "fan-out/fan-in",
  "gap/overlap",
  "import/export",
  "instructions/screenshots",
  "uninstall/reinstall"
])

// Exact inline-code identities reviewed in the same caller-provenance fixture.
// This is separate from JSON value roles: e.g. a field named `name` in code
// does not determine whether a JSON name value is human text or an identity.
const inlineMachineIdentities = new Set([
  "main",
  "name",
  "genres",
  "characters",
  "WorldReference",
  "chapters",
  "order",
  "ProductSourcePlan",
  "WorldRelease",
  "inspiration",
  "pack",
  "ProductRelease",
  "ProductSourceManifest",
  "dimension",
  "Work",
  "check",
  "storyforge",
  "World",
  "AdoptionSchema",
  "brief",
  "category",
  "ConfirmedProductBrief",
  "data",
  "foreshadows",
  "location",
  "ready",
  "references",
  "work",
  "worldviews",
  "connectors",
  "consumes",
  "entries",
  "evidence",
  "history",
  "icon",
  "importance",
  "network",
  "origin",
  "overview",
  "problem",
  "ProductRuntimeSession",
  "profile",
  "Project",
  "provides",
  "severity",
  "suggestion",
  "works",
  "world",
  "appearance",
  "beats",
  "calendar",
  "codex",
  "conflict",
  "core",
  "dialogue",
  "digest",
  "disabled",
  "ed9f",
  "fields",
  "flows",
  "genre",
  "goal",
  "histories",
  "identity",
  "license",
  "localhost",
  "locations",
  "materials",
  "media",
  "narration",
  "notes",
  "omitted",
  "outline",
  "pacman",
  "pending",
  "plan",
  "ProductReleaseLineage",
  "prohibitions",
  "project",
  "projects",
  "PromptModuleKey",
  "rationale",
  "ReviewPanel",
  "rg",
  "rules",
  "scene",
  "services",
  "source",
  "stages",
  "statement",
  "tags",
  "ui",
  "version",
  "views",
  "workshop",
  "worlds",
  "yourname",
  "abilities",
  "accepted",
  "AIConfig",
  "allowed",
  "any",
  "api",
  "arc",
  "atmosphere",
  "author",
  "auxiliary",
  "AvgPage",
  "avoid",
  "background",
  "belief",
  "bible",
  "blocks",
  "BrandIcon",
  "budget",
  "bundle",
  "chapter",
  "ChapterEditor",
  "character",
  "ClientAgreement",
  "composition",
  "concept",
  "confidence",
  "context",
  "CreativeAudioArtifactV1",
  "date",
  "dependencies",
  "depth",
  "design",
  "domain",
  "domains",
  "draft",
  "emotion",
  "enabled",
  "ending",
  "entry",
  "era",
  "error",
  "eval",
  "evaluation",
  "events",
  "expand",
  "experimental",
  "export",
  "fears",
  "feature",
  "feedback",
  "fictionalization",
  "finished",
  "foreshadowing",
  "fragments",
  "frame",
  "generated",
  "geographies",
  "geography",
  "goals",
  "habits",
  "HarnessEvidencePanel",
  "heading",
  "hidden",
  "historical",
  "HomePage",
  "idea",
  "impact",
  "incomplete",
  "input",
  "instruct",
  "instructions",
  "insufficient",
  "keyscale",
  "legacy",
  "lettering",
  "levels",
  "lighting",
  "lit",
  "logline",
  "longtext",
  "MainActivity",
  "makepkg",
  "manuscript",
  "mcp",
  "metadata",
  "missing",
  "moment",
  "motivation",
  "num2words",
  "objective",
  "ok",
  "outcome",
  "output",
  "overrides",
  "owner",
  "palette",
  "parameters",
  "payload",
  "performance",
  "permissions",
  "personality",
  "polish",
  "previous",
  "ProductHubPage",
  "profiles",
  "progress",
  "promise",
  "purpose",
  "put",
  "pykakasi",
  "quantity",
  "questions",
  "range",
  "reader",
  "reads",
  "refs",
  "relation",
  "relationships",
  "released",
  "result",
  "rewrite",
  "samples",
  "scenes",
  "schemas",
  "scope",
  "settled",
  "shot",
  "Sidebar",
  "signal",
  "significance",
  "snapshots",
  "states",
  "storage",
  "storyline",
  "strengths",
  "style",
  "synopsis",
  "todo",
  "tone",
  "transition",
  "trigger",
  "ttrpg",
  "TtrpgOpenIntentV1",
  "turn",
  "Unidecode",
  "urgency",
  "v1",
  "v2",
  "value",
  "values",
  "versions",
  "weaknesses",
  "words",
  "WorldRequirementAdapter",
  "worldview",
  "writes",
  "X"
])

// Exact MIME operands used by the project's HTTP, Blob and recorder callers.
// These protocol names remain intact inside translated human diagnostics.
const protocolMediaTypes = new Set(['application/json', 'application/xml', 'application/wasm', 'application/pdf',
  'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/webm',
  'image/png', 'image/jpeg', 'image/webp', 'image/x-icon',
  'text/plain', 'text/html', 'text/css', 'text/javascript', 'font/woff', 'font/woff2'])
// Exact historical identities in guides/qqbot.md. The service is discontinued;
// translating these tokens would invent different accounts/commands. Preserve
// only source-bound code spans, never surrounding prose or example arguments.
const serviceIdentities = new Set(['@故事熔炉bot', '/帮助', '/状态', '/最新', '/生图',
  '/生图，', '/生图：', '@故事熔炉bot /最新'])
const documentedCommandExamples = new Map([
  ['/生图 描述', '/生图'], ['/生图，描述', '/生图，'], ['/生图：描述', '/生图：'],
])
// A mixed hexadecimal fingerprint in code formatting has an exact identity;
// require both a digit and a hex letter so ordinary code-styled words still
// require a role decision rather than becoming immutable by capitalization.
const hexFingerprint = /^(?=[a-fA-F\d]{7,64}$)(?=.*[a-fA-F])(?=.*\d)[a-fA-F\d]+$/
const printf = /%(?:\d+\$)?[-#+ 0,(<]*(?:\d+)?(?:\.\d+)?(?:[tT][A-Za-z]|[bBhHsScCdoxXeEfgGaAn%])/g

function printfControls(source) {
  return bag([...source.matchAll(printf)].filter(match => {
    // In prose, "12% of", "90%, then" and "16%, 40%" are percentage
    // quantities, not format directives. Standalone, positional, width and
    // precision directives remain under the exact-token gate.
    const quantity = /(?:\d|\{[A-Za-z_]\w*\})[ \t\u00a0\u202f]*$/.test(source.slice(0, match.index))
    const wordTail = /^(?:\p{Letter}|['’]\p{Letter})/u.test(source.slice(match.index + match[0].length))
    const proseWord = wordTail && /^%[, \t]+(?:[A-Za-z]|[tT][A-Za-z])$/.test(match[0])
    const nextPercentage = /^%,[ \t]+\d+%$/.test(match[0])
    return !(quantity && (proseWord || nextPercentage))
  }).map(match => match[0]))
}
const freeze = value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.values(value).forEach(freeze); Object.freeze(value) }
  return value
}
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right)
const pointer = key => String(key).replaceAll('~', '~0').replaceAll('/', '~1')
const bag = values => [...values.reduce((result, value) => result.set(value, (result.get(value) ?? 0) + 1), new Map())].sort(([a], [b]) => a.localeCompare(b))

function indexedFieldPaths(source) {
  return [...source.matchAll(/(?<![\w$])(?:\{p\d+\}|[A-Za-z_$][\w$]*)(?:\.[A-Za-z_$][\w$]*|\[(?:\d+|\{p\d+\})\])+/g)]
    .filter(match => /\[\{p\d+\}\]/.test(match[0]))
    .map(match => ({ start: match.index, end: match.index + match[0].length, text: match[0] }))
}

function sourceLinks(source) {
  const links = []
  const add = (start, text) => { if (text) links.push({ start, end: start + text.length, text }) }
  // These bounded Markdown targets contain no whitespace or nested brackets;
  // link labels and optional human titles remain translatable.
  for (const match of source.matchAll(/!?\[[^\]\r\n]*\]\(([^\s()]+)(?:[ \t]+(?:"[^"\r\n]*"|'[^'\r\n]*'))?\)/g)) add(match.index + match[0].indexOf('](') + 2, match[1])
  for (const tag of source.matchAll(/<[A-Za-z][^>\r\n]*>/g)) for (const attribute of tag[0].matchAll(/\bhref\s*=\s*(["'])([^"'\r\n]*)\1/gi)) {
    add(tag.index + attribute.index + attribute[0].indexOf(attribute[1]) + 1, attribute[2])
  }
  for (const match of source.matchAll(/\b(?:https?|file|content):\/\/[^\s<>"'`\u3000-\u303f\uff00-\uffef]+/gu)) {
    if (links.some(link => match.index >= link.start && match.index < link.end)) continue
    let text = match[0].replace(/[.,;:!?]+$/, '')
    // An enclosing prose parenthesis is not part of a URL. Balanced URL-path
    // parentheses remain exact machine content.
    while (text.endsWith(')') && [...text].filter(char => char === ')').length > [...text].filter(char => char === '(').length) text = text.slice(0, -1)
    add(match.index, text)
  }
  return links
}

function headingAnchors(source) {
  return [...source.matchAll(/^ {0,3}#{1,6}[ \t]+[^\r\n]*?[ \t]+(\{#[^\s{}]+\}|\{\{#[^\s{}]+\}\})[ \t]*$/gm)]
    .map(match => { const start = match.index + match[0].lastIndexOf(match[1]); return { start, end: start + match[1].length, text: match[1] } })
}

// JSON is parsed as data, never evaluated. Retain numeric spelling, object keys
// and exact container shape while leaving explicit prose fields translatable.
function jsonNode(text, start) {
  let cursor = start
  const white = () => { while (/\s/.test(text[cursor] ?? '') && cursor < text.length) cursor++ }
  const string = () => {
    const first = cursor++
    while (cursor < text.length) {
      if (text[cursor++] === '"') return { kind: 'string', value: JSON.parse(text.slice(first, cursor)), start: first, end: cursor }
      if (text[cursor - 1] === '\\') cursor++
    }
    throw Error('Unclosed JSON string')
  }
  function read() {
    white(); const first = cursor
    if (text[cursor] === '"') return string()
    if (text[cursor] === '{') {
      cursor++; white(); const properties = []
      if (text[cursor] !== '}') for (;;) {
        if (text[cursor] !== '"') throw Error('Invalid JSON key')
        const key = string(); white()
        if (text[cursor++] !== ':') throw Error('Invalid JSON colon')
        const value = read(); properties.push({ key: key.value, keyNode: key, value }); white()
        if (text[cursor] !== ',') break
        cursor++; white()
      }
      if (text[cursor++] !== '}') throw Error('Invalid JSON object')
      return { kind: 'object', properties, start: first, end: cursor }
    }
    if (text[cursor] === '[') {
      cursor++; white(); const elements = []
      if (text[cursor] !== ']') for (;;) {
        elements.push(read()); white()
        if (text[cursor] !== ',') break
        cursor++
      }
      if (text[cursor++] !== ']') throw Error('Invalid JSON array')
      return { kind: 'array', elements, start: first, end: cursor }
    }
    const literal = text.slice(cursor).match(/^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/)?.[0]
    if (!literal) throw Error('Invalid JSON value')
    cursor += literal.length
    return { kind: 'scalar', value: literal, start: first, end: cursor }
  }
  const node = read()
  JSON.parse(text.slice(start, node.end))
  return node
}

function jsonExamples(source, reviews, indexes = indexedFieldPaths(source)) {
  const views = [{ text: source, positions: null }]
  // A source-table string can contain doubled literal braces. Try that form in
  // addition to raw JSON, retaining original UTF-16 offsets for both views.
  let decoded = ''; const positions = []
  for (let i = 0; i < source.length;) {
    const pair = source.slice(i, i + 2), width = pair === '{{' || pair === '}}' ? 2 : 1
    decoded += source[i]; positions.push({ start: i, end: i + width }); i += width
  }
  if (decoded !== source) views.push({ text: decoded, positions })
  const found = [], suspects = []
  for (const view of views) for (let start = 0; start < view.text.length; start++) {
    if (!['{', '['].includes(view.text[start])) continue
    // A Markdown-escaped opening bracket is displayed text, not the start
    // of a JSON array. Even runs of slashes do not escape that bracket.
    if (view.text[start] === '[') {
      let slashes = 0
      for (let i = start - 1; i >= 0 && view.text[i] === '\\'; i--) slashes++
      if (slashes % 2 === 1) continue
    }
    const rawStart = view.positions?.[start].start ?? start
    if (indexes.some(index => rawStart >= index.start && rawStart < index.end)) continue
    const next = view.text.slice(start + 1).trimStart()
    if (view.text[start] === '{' && !/^["}]/.test(next)) continue
    if (view.text[start] === '[' && !/^(?:["{[\]\d-]|true\b|false\b|null\b)/.test(next)) continue
    try {
      const node = jsonNode(view.text, start)
      const rawStart = view.positions?.[start].start ?? start, rawEnd = view.positions?.[node.end - 1].end ?? node.end
      const braces = []
      const visit = item => {
        if (item.kind === 'object' || item.kind === 'array') {
          for (const index of [item.start, item.end - 1]) {
            const location = view.positions?.[index] ?? { start: index, end: index + 1 }
            for (let i = location.start; i < location.end; i++) braces.push(i)
          }
          if (item.kind === 'object') item.properties.forEach(property => visit(property.value))
          else item.elements.forEach(visit)
        }
      }
      visit(node); found.push({ start: rawStart, end: rawEnd, node, braces, positions: view.positions }); start = node.end - 1
    } catch { suspects.push(view.positions?.[start].start ?? start) }
  }
  found.sort((a, b) => a.start - b.start || b.end - a.end)
  const examples = found.filter((item, index) => !found.slice(0, index).some(parent => item.start >= parent.start && item.end <= parent.end))
  for (const start of [...new Set(suspects)]) if (!examples.some(item => start >= item.start && start < item.end)) reviews.push({ code: 'JSON_EXAMPLE_UNPARSED', start })
  return examples
}

function jsonFixedScope(fixed, field) {
  // enum/const/required remain immutable even inside an options example.
  if (fixed && fixed !== 'options') return fixed
  return fixedSubtrees.has(field) ? field : fixed
}

function optionsReviewReason(field, fixed, parent) {
  if (field !== 'reason' || fixed !== 'options' || parent?.kind !== 'object'
    || !same(parent.properties.map(property => property.key).sort(), ['check', 'passed', 'reason'])) return false
  const fields = Object.fromEntries(parent.properties.map(property => [property.key, property.value]))
  // narrative-options binds these records through parseChatNarrativeActionReviewV1:
  // check is an identity, passed is boolean, and reason is free human text.
  // Other options, arbitrary reason fields and schema literals stay frozen.
  const checks = ['continuity', 'permissions', 'player-agency', 'visibility', 'consequences', 'meaningful-direction']
  return fields.check.kind === 'string' && (checks.includes(fields.check.value) || fields.check.value === checks.join('|'))
    && fields.passed.kind === 'scalar' && ['true', 'false'].includes(fields.passed.value) && fields.reason.kind === 'string'
}

function jsonStringRole(field, fixed, parent) {
  if (optionsReviewReason(field, fixed, parent)) return 'text'
  if (fixed || machineFields.has(field) || field === 'default' && parent?.properties.some(property => property.key === 'enum')) return 'machine'
  return textFields.has(field) ? 'text' : 'review'
}

function jsonShape(node, errors, reviews, path = '', field = '', fixed = false, parent = null) {
  if (node.kind === 'object') {
    const keys = node.properties.map(property => property.key)
    if (new Set(keys).size !== keys.length) errors.push({ code: 'JSON_DUPLICATE_KEY', path })
    return { kind: 'object', properties: node.properties.map(property => [property.key,
      jsonShape(property.value, errors, reviews, path + '/' + pointer(property.key), property.key, jsonFixedScope(fixed, property.key), node)]).sort(([a], [b]) => a.localeCompare(b)) }
  }
  if (node.kind === 'array') return { kind: 'array', elements: node.elements.map((item, index) => jsonShape(item, errors, reviews, path + '/' + index, field, fixed, parent)) }
  if (node.kind === 'scalar') return { kind: 'scalar', value: node.value }
  const role = jsonStringRole(field, fixed, parent)
  if (role === 'machine') return { kind: 'string', role, value: node.value }
  if (role === 'text') return { kind: 'string', role, blank: !node.value.trim() }
  reviews.push({ code: 'JSON_STRING_ROLE_UNRESOLVED', path })
  return { kind: 'string', role: 'review' }
}

function pluginInstructionExample(text) {
  if (!text.startsWith('ctx.ai.propose(')) return null
  const tree = ts.createSourceFile('plugin-example.ts', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  if (tree.parseDiagnostics.length || tree.statements.length !== 1 || !ts.isExpressionStatement(tree.statements[0])) return null
  const call = tree.statements[0].expression
  if (!ts.isCallExpression(call) || call.questionDotToken || call.typeArguments?.length
    || call.expression.getText(tree) !== 'ctx.ai.propose' || call.arguments.length !== 3
    || !call.arguments.every(ts.isStringLiteral)) return null
  const [task, record, instruction] = call.arguments
  if (![task, record].every(arg => /^[A-Za-z0-9_-]{1,100}$/.test(arg.text))) return null
  // Public ExtensionContext and runtime agree: only argument3 is human text.
  // Task/record identities and call shape remain exact; no code is evaluated.
  return { callee: 'ctx.ai.propose', taskId: task.text, recordKey: record.text,
    instruction: { role: 'text', blank: !instruction.text.trim() } }
}

function inlineCode(source, reviews, examples) {
  const immutable = [], fences = [], instructionExamples = []; let spans = 0
  for (let i = 0; i < source.length;) {
    if (source[i] !== '`' || source[i - 1] === '\\') { i++; continue }
    const start = i
    while (source[i] === '`') i++
    const marker = source.slice(start, i)
    const end = source.indexOf(marker, i)
    if (end < 0) { reviews.push({ code: 'BACKTICK_UNCLOSED', start }); break }
    const text = source.slice(i, end)
    if (marker.length >= 3) {
      const newline = text.indexOf('\n'), language = (newline < 0 ? text : text.slice(0, newline)).trim()
      fences.push({ marker, language })
      const contentStart = newline < 0 ? end : i + newline + 1
      const parsedJson = examples.some(item => item.start >= contentStart && item.end <= end
        && !source.slice(contentStart, item.start).trim() && !source.slice(item.end, end).trim())
      if (!/^(?:json)?$/i.test(language) || !parsedJson) reviews.push({ code: 'CODE_FENCE_REQUIRES_REVIEW', start })
    } else {
      spans++
      const value = text.trim()
      const instructionExample = pluginInstructionExample(value)
      // Inline JSON has the same prose/machine boundary as fenced JSON. Do not
      // freeze its human values just because braces appear inside backticks.
      const json = examples.some(item => item.start >= i && item.end <= end
        && !source.slice(i, item.start).trim() && !source.slice(item.end, end).trim())
      const commandPrefix = documentedCommandExamples.get(value)
      const machine = machineFields.has(value) || textFields.has(value) || inlineMachineIdentities.has(value) || serviceIdentities.has(value) || hexFingerprint.test(value)
        || /(?:^[^\s]+[/\\][^\s]+$|[A-Za-z_$][\w$]*[.[(]|^[A-Z][A-Z\d_]+$|^[a-z]+[A-Z][A-Za-z\d]*$|^[\w$]+[-_][\w$-]+$|[{}=<>]|\B--[\w-]+|^[\w-]+(?:\s*\|\s*[\w-]+)+$|^-?\d+(?:\.\d+)?$|^(?:true|false|null)$)/.test(value)
      if (instructionExample) instructionExamples.push({ marker, ...instructionExample })
      else if (!json && commandPrefix) immutable.push({ marker, text: commandPrefix })
      else if (!json && machine) immutable.push({ marker, text })
      else if (!json && (/^[\p{Letter}\p{Number}_$]+$/u.test(value) || /^["'][\s\S]*["']$/.test(value))) reviews.push({ code: 'INLINE_CODE_ROLE_UNRESOLVED', start })
    }
    i = end + marker.length
  }
  return { immutable: bag(immutable.map(item => JSON.stringify(item))), spans, fences,
    ...(instructionExamples.length ? { instructionExamples: bag(instructionExamples.map(item => JSON.stringify(item))) } : {}) }
}

function bareMachineControls(source, reviews, links) {
  const tokens = []
  const codeRanges = [...source.matchAll(/(`+)[\s\S]*?\1/g)].map(match => [match.index, match.index + match[0].length])
  // A leading ASCII [module/submodule] is a diagnostic identity, not prose
  // describing arbitrary slash-separated alternatives elsewhere in a message.
  const diagnosticPrefix = source.match(/^\[[A-Za-z][\w-]*(?:\/[A-Za-z][\w-]*)+\](?=[ \t]|$)/)?.[0]
  if (diagnosticPrefix) tokens.push('diagnostic-prefix:' + diagnosticPrefix)
  for (const match of source.matchAll(/\b(?:[a-z]+(?:[A-Z][A-Za-z\d]*)+|[A-Za-z][A-Za-z\d]*_[A-Za-z\d_]+)\b/g)) tokens.push('identifier:' + match[0])
  for (const match of source.matchAll(/\b[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*|\[\d+\])+/g)) {
    if (!['e.g', 'i.e'].includes(match[0])) tokens.push('path:' + match[0])
  }
  const field = '[A-Za-z_$][\\w$]*(?:\\.[A-Za-z_$][\\w$]*|\\[\\d+\\])*'
  const assignment = new RegExp('\\b(' + field + '(?:/' + field + ')*)\\s*=(?!=|>)\\s*(null|true|false|-?\\d+(?:\\.\\d+)?|\\[\\s*\\]|\\{\\s*\\}|[A-Za-z][\\w-]*)(?![\\w-])', 'g')
  for (const match of source.matchAll(assignment)) for (const name of match[1].split('/')) tokens.push('assignment:' + name + '=' + match[2].replace(/\s/g, ''))
  // These two hyphenated values are explicit choices in narrative-actions.ts;
  // ordinary hyphenated English prose is not treated as an enum vocabulary.
  for (const match of source.matchAll(/\b(?:player-response|player-followup|null)\b/g)) tokens.push('literal:' + match[0])
  const states = new Set(['active', 'paused', 'fulfilled', 'abandoned', 'pending', 'running', 'completed', 'failed', 'cancelled', 'canceled', 'draft', 'ready', 'idle', 'error', 'done', 'accepted', 'rejected'])
  for (const match of source.matchAll(/\b[a-z][a-z-]*(?:\/[a-z][a-z-]*)+\b/g)) {
    const values = match[0].split('/')
    if (diagnosticPrefix && match.index + match[0].length < diagnosticPrefix.length) continue
    // The paired schema/version diagnostic names the actual envelope fields.
    // Other groups need an exact caller-reviewed identity below. An unknown
    // suffix never inherits permission from a recognized prefix.
    if (protocolMediaTypes.has(match[0])) tokens.push('media-type:' + match[0])
    else if (match[0] === 'schema/version') tokens.push('field-names:schema/version')
    else if (contractIdentityGroups.has(match[0]) && !/^(?:[/\\]|\.[A-Za-z_$\d])/.test(source.slice(match.index + match[0].length))) tokens.push('contract-identities:' + match[0])
    else if (proseChoiceGroups.has(match[0]) && !/^(?:[/\\]|\.[A-Za-z_$\d])/.test(source.slice(match.index + match[0].length))) continue
    else if (values.every(value => states.has(value))) values.forEach(value => tokens.push('state-choice:' + value))
    else if (narrativeChoiceSets.some(choices => values.every(value => choices.has(value)))) values.forEach(value => tokens.push('narrative-choice:' + value))
    else if (!codeRanges.some(([start, end]) => match.index >= start && match.index + match[0].length <= end)
      && !links.some(link => match.index >= link.start && match.index + match[0].length <= link.end)
      && !/[./\\]/.test(source[match.index + match[0].length] ?? '')) reviews.push({ code: 'BARE_CHOICE_REQUIRES_REVIEW', start: match.index })
  }
  return bag(tokens)
}

/** Inventory controls for one string cell. Structured PromptSeed/plural cells
 * remain governed by their existing contracts; this helper does not infer them.
 * Unknown syntax/roles require review, and cannot produce an automatic pass.
 */
export function inspectSourceMessage(source) {
  const controls = { slots: [], escapedBraces: [], templates: [], json: [], code: {}, printf: [], bare: [], indexedFields: [], links: [], headingAnchors: [] }
  const errors = [], reviews = []
  if (typeof source !== 'string' || !source.trim()) {
    errors.push({ code: typeof source === 'string' ? 'MESSAGE_EMPTY' : 'MESSAGE_UNSUPPORTED_SOURCE_TYPE' })
    return freeze({ controls, errors, reviewRequired: true, reviews })
  }
  const indexes = indexedFieldPaths(source), links = sourceLinks(source), anchors = headingAnchors(source)
  controls.indexedFields = bag(indexes.map(index => index.text)); controls.links = bag(links.map(link => link.text)); controls.headingAnchors = bag(anchors.map(anchor => anchor.text))
  const examples = jsonExamples(source, reviews, indexes), jsonBraces = new Set(examples.flatMap(item => item.braces))
  controls.json = examples.map(item => jsonShape(item.node, errors, reviews))
  const expressions = [...source.matchAll(/\$\{[^{}]*\}/g)]
  const expressionRanges = new Map(expressions.map(match => [match.index, match[0]]))
  const slots = []
  for (let i = 0; i < source.length;) {
    const anchor = anchors.find(anchor => anchor.start === i)
    if (anchor) { i = anchor.end; continue }
    const expression = expressionRanges.get(i)
    if (expression) { controls.templates.push(expression); i += expression.length; continue }
    const pair = source.slice(i, i + 2)
    if (pair === '{{' || pair === '}}') { controls.escapedBraces.push(pair); i += 2; continue }
    if (jsonBraces.has(i)) { i++; continue }
    if (source[i] === '{') {
      const end = source.indexOf('}', i + 1), candidate = source.slice(i, end + 1)
      try { const parameters = messageParameters(candidate); if (parameters.length !== 1) throw Error('Invalid slot'); slots.push(parameters[0]); i = end + 1 }
      catch { errors.push({ code: 'MESSAGE_INVALID_BRACE', start: i }); i++ }
    } else {
      if (source[i] === '}') errors.push({ code: 'MESSAGE_INVALID_BRACE', start: i })
      i++
    }
  }
  controls.slots = bag(slots)
  const blocks = []
  for (const match of source.matchAll(/\{{2,}[^{}]*\}{2,}/g)) {
    if (anchors.some(anchor => match.index >= anchor.start && match.index + match[0].length <= anchor.end)) continue
    if (examples.some(item => match.index < item.end && match.index + match[0].length > item.start)) continue
    // {{{pN}}} is an escaped pair surrounding a real collected-message slot.
    if (/^\{\{\{p\d+\}\}\}$/.test(match[0])) continue
    controls.templates.push(match[0])
    const body = match[0].replace(/^\{+|\}+$/g, '').trim()
    if (body.startsWith('#')) {
      const name = body.match(/^#([A-Za-z_][\w-]*)\b/)?.[1]
      if (name) blocks.push(name)
      else reviews.push({ code: 'TEMPLATE_BLOCK_REQUIRES_REVIEW', start: match.index })
    } else if (body.startsWith('/')) {
      if (body.slice(1).trim() !== blocks.pop()) reviews.push({ code: 'TEMPLATE_BLOCK_UNBALANCED', start: match.index })
    } else if (/^else\b/.test(body) && !blocks.length) reviews.push({ code: 'TEMPLATE_BLOCK_UNBALANCED', start: match.index })
    else if (/[,:]/.test(body) && !/^[A-Za-z_$][\w$]*(?:\s*,\s*[A-Za-z_$][\w$]*)+$/.test(body)) {
      reviews.push({ code: 'TEMPLATE_VALUE_ROLE_REQUIRES_REVIEW', start: match.index })
    }
  }
  if (blocks.length) reviews.push({ code: 'TEMPLATE_BLOCK_UNBALANCED' })
  controls.printf = printfControls(source)
  controls.code = inlineCode(source, reviews, examples)
  controls.bare = bareMachineControls(source, reviews, links)
  // Source-only project instructions that require Chinese need semantic review;
  // translating them cannot silently create a new output-language policy.
  if (/(?:必须|一律|只能)[^。！？\n]{0,24}中文[^。！？\n]{0,12}(?:输出|回答|返回|写作|书写)|(?:必须|一律|只能)[^。！？\n]{0,12}(?:输出|回答|返回|写作|书写)[^。！？\n]{0,12}中文|(?:用|使用)中文(?:进行)?(?:输出|回答|返回|写作|书写)|(?:必须|一律|只能)(?:使用|用)?中文(?=[。！？\n，,；;]|$)/.test(source)) reviews.push({ code: 'PROJECT_LANGUAGE_ASSUMPTION_REQUIRES_REVIEW' })
  return freeze({ controls, errors, reviewRequired: reviews.length > 0, reviews })
}

// Only project translation results reach this check. Exempt exact, source-bound
// machine occurrences, never all matching source characters or all JSON text.
function inspectTargetHan(source, translated, expected, actual, errors, reviews, reviewedIdentityRanges = []) {
  const sourceExamples = jsonExamples(source, []), targetExamples = jsonExamples(translated, [])
  const allowed = [...reviewedIdentityRanges], ambiguous = []
  const permit = (example, node) => allowed.push([example.positions?.[node.start].start ?? node.start,
    example.positions?.[node.end - 1].end ?? node.end])
  for (const [index, example] of targetExamples.entries()) {
    if (!sourceExamples[index] || !same(expected.controls.json[index], actual.controls.json[index])) continue
    function visit(before, after, field = '', fixed = false, parent = null) {
      if (before.kind === 'object' && after.kind === 'object') {
        for (const property of after.properties) {
          const original = before.properties.find(item => item.key === property.key)
          if (!original) continue
          permit(example, property.keyNode)
          visit(original.value, property.value, property.key, jsonFixedScope(fixed, property.key), before)
        }
      } else if (before.kind === 'array' && after.kind === 'array') before.elements.forEach((item, i) => visit(item, after.elements[i], field, fixed, parent))
      else if (before.kind === 'string' && after.kind === 'string' && before.value === after.value && jsonStringRole(field, fixed, parent) === 'machine') permit(example, after)
    }
    visit(sourceExamples[index].node, example.node)
  }
  const identifier = '[$_\\p{ID_Start}][$_\\p{ID_Continue}]*'
  const fieldPath = new RegExp('^' + identifier + '(?:\\.' + identifier + '|\\[(?:\\d+|"[^"\\n]+"|\'[^\'\\n]+\')\\])+$', 'u')
  const block = new RegExp('^#(?:if|unless|each|with)\\s+' + identifier + '(?:\\.' + identifier + ')*$', 'u')
  const simpleExpression = new RegExp('^' + identifier + '(?:\\.' + identifier + ')*$', 'u')
  for (const match of translated.matchAll(/\$\{[^{}]*\}|\{{2,}[^{}]*\}{2,}/g)) {
    if (!expected.controls.templates.includes(match[0]) || targetExamples.some(item => match.index < item.end && match.index + match[0].length > item.start)) continue
    const body = match[0].startsWith('${') ? match[0].slice(2, -1).trim() : match[0].replace(/^\{+|\}+$/g, '').trim()
    const certain = match[0].startsWith('${') ? simpleExpression.test(body) : fieldPath.test(body) || block.test(body)
    ;(certain ? allowed : ambiguous).push([match.index, match.index + match[0].length])
  }
  for (const [encoded] of actual.controls.code.immutable ?? []) {
    const item = JSON.parse(encoded)
    if (!(expected.controls.code.immutable ?? []).some(([value]) => value === encoded)) continue
    const path = serviceIdentities.has(item.text) || /^(?:\.{0,2}\/|[A-Za-z]:\\)[^\s]+$/.test(item.text)
      || /^[^\s]+[/\\][^\s]+\.[A-Za-z0-9]{1,10}$/.test(item.text) || fieldPath.test(item.text)
    const raw = item.marker + item.text + item.marker
    for (let start = translated.indexOf(raw); start >= 0; start = translated.indexOf(raw, start + raw.length)) {
      ;(path ? allowed : ambiguous).push([start, start + raw.length])
    }
  }
  if (same(expected.controls.links, actual.controls.links)) for (const link of sourceLinks(translated)) allowed.push([link.start, link.end])
  if (same(expected.controls.headingAnchors, actual.controls.headingAnchors)) for (const anchor of headingAnchors(translated)) allowed.push([anchor.start, anchor.end])
  const lineStarts = [0]
  for (let i = translated.indexOf('\n'); i >= 0; i = translated.indexOf('\n', i + 1)) lineStarts.push(i + 1)
  for (const hit of findHan(translated)) for (const span of hit.spans) {
    const start = lineStarts[hit.line - 1] + span.column - 1, end = start + span.length
    if (allowed.some(([a, b]) => start >= a && end <= b)) continue
    const issue = { code: 'MESSAGE_UNTRANSLATED_HAN', side: 'translation', start, end, form: span.form }
    if (ambiguous.some(([a, b]) => start >= a && end <= b)) reviews.push({ ...issue, code: 'MESSAGE_HAN_CONTROL_REQUIRES_REVIEW' })
    else errors.push(issue)
  }
}

function reviewedExampleViews(source, translated, role) {
  if (typeof source !== 'string' || typeof translated !== 'string') return null
  const spans = value => [...value.matchAll(/(?<!`)(`{1,2})([^`\r\n]+)\1(?!`)/g)]
  const normalize = (value, span) => value.slice(0, span.index) + span[1] + 'REVIEWED_EXAMPLE' + span[1] + value.slice(span.index + span[0].length)
  if (role === 'example-project-directory') {
    const parse = value => value.match(/^([A-Za-z]:)(\\{1,2})StoryForge\2([^\\/\r\n`]+)\2$/u)
    const before = spans(source).filter(span => parse(span[2])), after = spans(translated).filter(span => parse(span[2]))
    if (before.length !== 1 || after.length !== 1) return null
    const a = parse(before[0][2]), b = parse(after[0][2])
    if (a[1] !== b[1] || a[2] !== b[2] || before[0][1] !== after[0][1]
      || !/\p{Script=Han}/u.test(a[3]) || /\p{Script=Han}/u.test(b[3])
      || !/^[\p{Letter}\p{Number}][\p{Letter}\p{Mark}\p{Number} _'’-]*[\p{Letter}\p{Number}]$/u.test(b[3])) return null
    return { source: normalize(source, before[0]), translated: normalize(translated, after[0]) }
  }
  if (role === 'engineering-baseline-command-example') {
    const parse = value => {
      const match = value.match(/^npm run check:engineering -- --capture-baseline (\/[\p{Letter}\p{Mark}\p{Number}_./-]+\.json) --report (\/[\p{Letter}\p{Mark}\p{Number}_./-]+\.json)$/u)
      return match && match.slice(1).every(path => path.split('/').slice(1).every(part => part && part !== '.' && part !== '..')) ? match : null
    }
    const before = spans(source).filter(span => parse(span[2])), after = spans(translated).filter(span => parse(span[2]))
    if (before.length !== 1 || after.length !== 1 || before[0][1] !== after[0][1]
      || !/\p{Script=Han}/u.test(before[0][2]) || /\p{Script=Han}/u.test(after[0][2])) return null
    return { source: normalize(source, before[0]), translated: normalize(translated, after[0]) }
  }
  if (role === 'preview-document-description') {
    const parse = value => value.match(/^([\p{Letter}\p{Mark}\p{Number} _'’-]+)\.([A-Za-z0-9]{1,12}) · (\d[\d,. \u00a0\u202f]*) ([\p{Letter}\p{Mark} ]+)$/u)
    const a = parse(source), b = parse(translated)
    const digits = value => value.replace(/[,. \u00a0\u202f]/g, '')
    if (!a || !b || a[2] !== b[2] || digits(a[3]) !== digits(b[3])
      || !/\p{Script=Han}/u.test(a[1]) || /\p{Script=Han}/u.test(b[1])) return null
    return { source: source.replace(a[1] + '.' + a[2], 'PREVIEW.' + a[2]),
      translated: translated.replace(b[1] + '.' + b[2], 'PREVIEW.' + b[2]) }
  }
  return null
}

// narrative-annotation-durable.ts uses these two illustrative reference shapes.
// Their human placeholders are examples, while every key, null and root marker
// is protocol syntax. This role is explicit; ordinary templates stay exact.
function reviewedTypedReferenceExampleViews(source, translated, targetLocale) {
  if (typeof source !== 'string' || typeof translated !== 'string') return null
  const parse = value => {
    const uid = [...value.matchAll(/\{\{characterId:null,sourceUid:"([^"\\{}\r\n]{1,100})"\}\}/g)]
    const reference = [...value.matchAll(/\{\{kind,source:([\p{Letter}\p{Mark} '\u2019-]{1,100}),subKey:"root"\}\}/gu)]
    return uid.length === 1 && reference.length === 1 ? { uid: uid[0], reference: reference[0] } : null
  }
  const before = parse(source), after = parse(translated)
  if (!before || !after || before.uid[1] !== '所选角色UID' || before.reference[1] !== '分类型引用'
    || !after.uid[1].trim() || !after.reference[1].trim()
    || targetLocale !== 'zh-CN' && /\p{Script=Han}/u.test(after.uid[1] + after.reference[1])) return null
  const normalize = (value, spans) => value.replace(spans.uid[0], '{{REFERENCE_UID_EXAMPLE}}')
    .replace(spans.reference[0], '{{TYPED_REFERENCE_EXAMPLE}}')
  return { source: normalize(source, before), translated: normalize(translated, after) }
}

function reviewedServiceIdentityRanges(source, translated) {
  if (typeof source !== 'string' || typeof translated !== 'string') return null
  const pairs = [['“', '”'], ['"', '"'], ['«', '»'], ['„', '“'], ['‘', '’'], ["'", "'"]]
  const quoted = (value, token) => {
    const ranges = new Map()
    for (const [open, close] of pairs) {
      // Both delimiters and tokens are closed literals from the historical
      // account instructions, never caller-supplied regular expressions.
      const pattern = new RegExp(open + '[ \\t\\u00a0\\u202f]*' + token + '[ \\t\\u00a0\\u202f]*' + close, 'gu')
      for (const match of value.matchAll(pattern)) {
        const start = match.index + match[0].indexOf(token)
        ranges.set(start, [start, start + token.length])
      }
    }
    return [...ranges.values()]
  }
  const ranges = []
  for (const token of ['故事熔炉bot', '故事', '熔炉']) {
    const before = quoted(source, token), after = quoted(translated, token)
    if (before.length !== 1 || after.length !== 1) return null
    ranges.push(after[0])
  }
  return ranges
}

/** A result can pass only when exact known controls agree and neither side has
 * unresolved syntax/ownership. Optional targetLocale additionally rejects Han
 * leakage in project translations; this does not detect or constrain author input.
 */
export function validateSourceTranslation(source, translated, options = {}) {
  if (options?.sourceRole === 'typed-reference-instruction-example') {
    const views = reviewedTypedReferenceExampleViews(source, translated, options.targetLocale)
    if (!views) return freeze({ valid: false, errors: [{ code: 'MESSAGE_REVIEWED_REFERENCE_EXAMPLE_CHANGED' }], reviewRequired: false, reviews: [] })
    return validateSourceTranslation(views.source, views.translated, { ...options, sourceRole: undefined })
  }
  const expected = inspectSourceMessage(source), actual = inspectSourceMessage(translated)
  const actualReviews = actual.reviews.filter(issue => issue.code !== 'PROJECT_LANGUAGE_ASSUMPTION_REQUIRES_REVIEW')
  const errors = [...expected.errors.map(issue => ({ ...issue, side: 'source' })), ...actual.errors.map(issue => ({ ...issue, side: 'translation' }))]
  const reviews = [...expected.reviews.map(issue => ({ ...issue, side: 'source' })), ...actualReviews.map(issue => ({ ...issue, side: 'translation' }))]
  let filename = false, exampleViews, reviewedIdentityRanges = []
  if (options?.sourceRole !== undefined) {
    if (options.sourceRole === 'documented-service-identities') {
      const ranges = reviewedServiceIdentityRanges(source, translated)
      if (ranges) reviewedIdentityRanges = ranges
      else errors.push({ code: 'MESSAGE_REVIEWED_SERVICE_IDENTITIES_CHANGED' })
    } else if (['example-project-directory', 'engineering-baseline-command-example', 'preview-document-description'].includes(options.sourceRole)) {
      exampleViews = reviewedExampleViews(source, translated, options.sourceRole)
      if (!exampleViews) errors.push({ code: 'MESSAGE_REVIEWED_EXAMPLE_CHANGED' })
    } else if (['download-filename', 'preview-filename', 'import-filename'].includes(options.sourceRole)) {
      const flat = value => typeof value === 'string' && !/[\p{Cc}<>:"/\\|?*]/u.test(value)
        && /[\p{Letter}\p{Number}]/u.test(value.replace(/\.[A-Za-z0-9]{1,12}$/, ''))
        && value.match(/\.([A-Za-z0-9]{1,12})$/)?.[1]
      const extension = flat(source)
      filename = Boolean(extension && flat(translated) === extension)
      if (!filename) errors.push({ code: 'MESSAGE_DOWNLOAD_FILENAME_CHANGED' })
    } else errors.push({ code: 'MESSAGE_TRANSLATION_SOURCE_ROLE_INVALID' })
  }
  const comparedSource = exampleViews ? inspectSourceMessage(exampleViews.source) : expected
  const comparedTarget = exampleViews ? inspectSourceMessage(exampleViews.translated) : actual
  for (const [field, code] of [['slots', 'MESSAGE_SLOTS_CHANGED'], ['escapedBraces', 'MESSAGE_LITERAL_BRACES_CHANGED'], ['templates', 'MESSAGE_TEMPLATE_CONTROLS_CHANGED'], ['json', 'MESSAGE_JSON_CONTROLS_CHANGED'], ['code', 'MESSAGE_CODE_CONTROLS_CHANGED'], ['printf', 'MESSAGE_FORMAT_CONTROLS_CHANGED'], ['bare', 'MESSAGE_BARE_CONTROLS_CHANGED'], ['indexedFields', 'MESSAGE_INDEXED_FIELD_CONTROLS_CHANGED'], ['links', 'MESSAGE_URL_CONTROLS_CHANGED'], ['headingAnchors', 'MESSAGE_HEADING_ANCHOR_CONTROLS_CHANGED']]) {
    // Only an explicitly reviewed download or static preview basename has a human stem. Its
    // extension, dynamic slots, markup and format controls remain protected.
    if (field === 'bare' && filename) continue
    // An explicitly reviewed example has a human path/basename, not a real
    // resource identity. Normalize only its parsed code/bare view; every other
    // code span, field, slot, URL and template remains under the ordinary gate.
    const before = exampleViews && ['code', 'bare'].includes(field) ? comparedSource : expected
    const after = exampleViews && ['code', 'bare'].includes(field) ? comparedTarget : actual
    if (!same(before.controls[field], after.controls[field])) errors.push({ code, control: field })
  }
  if (!options || typeof options !== 'object' || Array.isArray(options) || Object.keys(options).some(key => !['targetLocale', 'sourceRole'].includes(key))) errors.push({ code: 'MESSAGE_TRANSLATION_OPTIONS_INVALID' })
  else if (options.targetLocale !== undefined) {
    if (!['zh-CN', 'en', 'fr', 'de', 'it', 'es'].includes(options.targetLocale)) errors.push({ code: 'MESSAGE_TARGET_LOCALE_INVALID' })
    else if (options.targetLocale !== 'zh-CN' && typeof source === 'string' && typeof translated === 'string') inspectTargetHan(source, translated, expected, actual, errors, reviews, reviewedIdentityRanges)
  }
  const reviewRequired = expected.reviewRequired || actual.reviewRequired && (actual.reviews.length === 0 || actualReviews.length > 0) || reviews.length > 0
  return freeze({ valid: errors.length === 0 && !reviewRequired, errors, reviewRequired, reviews })
}
