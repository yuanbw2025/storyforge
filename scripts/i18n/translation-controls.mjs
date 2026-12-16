import { messageParameters } from '../../src/i18n/message-contract.mjs'
import { findHan } from './inventory.mjs'
import ts from 'typescript'
import { createHash } from 'node:crypto'
import { reviewedSourceFrame, reviewedSourceFrameMode } from './reviewed-source-frames.mjs'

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
  "slow/medium/fast/climax",
  "create/check/pack",
  "baseline/candidate",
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
  "x/y",
  "candidate/output",
  "page/panel/visual",
  "confirmed/superseded",
  "field/schema/extension",
  "context/write",
  "memory/retrieval",
  "field/schema",
  "draft/intent",
  "build/quality",
  "checkpoint/attempt",
  "build/release",
  "feedback/diagnostics",
  "shared/native",
  "paused/unknown",
  "env/uploads",
  "chat/completions",
  "crop/mask",
  "beliefs/possibilities",
  "category/help",
  "critical/unique",
  "checkpoint/ledger",
  "cg/background",
  "audiences/recipients",
  "frozen/session",
  "fix/avg-production-world-media-reuse",
  "feat/application-dossier",
  "feat/harness-creative-reliability",
  "check/pack"
])

// Natural alternatives reviewed at the callers recorded in
// tests/fixtures/i18n/reviewed-prose-choice-groups-v1.json. These words are
// human descriptions; this grants no exemption to code spans or JSON values.
const proseChoiceGroups = new Set([
  "export/import/delete",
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
  "uninstall/reinstall",
  "parameters/usage",
  "startup/upgrade",
  "clock/filesystem",
  "silk/ink",
  "scrub/desert",
  "no-vocals/no-cover/no-reference",
  "origins/port",
  "names/licenses",
  "window/service",
  "families/splits",
  "candidate/confirmation",
  "reload/unknown",
  "quota/cancellation",
  "tempo/pitch",
  "edit/delete/close/reopen/assignment/labels",
  "loss/restart",
  "quest/later",
  "dialogue/investigation",
  "hidden/future",
  "geometry/lettering",
  "lease/reference-aware",
  "player/discovery",
  "sand/desert",
  "identity/digest",
  "review/edit/confirmation",
  "replacement/service",
  "task/host",
  "read/write",
  "versions/dependencies",
  "network/cost",
  "destinations/tools",
  "history/story",
  "author/license",
  "old/new",
  "store/service",
  "access/refresh",
  "tokenizer/codec",
  "js/npm"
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

// Exact-source JSON value roles reviewed in the same provenance fixture.
// Only these example ordinals/pointers gain a role. Schema literals and real
// machine values remain fixed; reviewed explanatory placeholders can translate.
/** @type {Readonly<Record<string, Readonly<Record<string, 'text' | 'machine'>>>>} */
const reviewedJsonValueRoles = Object.freeze({
  "0073d1c06ba91724b0ffdc7cafd3f1a6870913e20ee1537dcbc7c6e71f6d4ad7": {
    "0:/0": "text",
    "1:/0": "text",
    "2:/0": "text",
    "3:/0": "text",
    "4:/0": "text",
    "5:/0": "text",
    "6:/0": "text",
    "7:/0": "text",
    "8:/0": "text",
    "9:/0": "text",
    "10:/0": "text"
  },
  "8914d3c9001e7314703d3f6cf728bfc7c25ff940b41bc2cdd41a75552730528d": {
    "0:/0": "text",
    "1:/0": "text",
    "2:/0": "text",
    "3:/0": "text",
    "4:/0": "text",
    "5:/0": "text"
  },
  "a191df8e47ee5225d5ac0cf3635c7bfa502448eb6a5f60ac794548d2ca7e60cd": {
    "0:/0": "text",
    "1:/0": "text",
    "2:/0": "text",
    "3:/0": "text",
    "4:/0": "text",
    "5:/0": "text",
    "6:/0": "text",
    "7:/0": "text",
    "8:/0": "text",
    "9:/0": "text",
    "10:/0": "text",
    "11:/0": "text",
    "12:/0": "machine",
    "13:/0": "text",
    "14:/0": "text",
    "15:/0": "text",
    "16:/0": "text",
    "17:/0": "text",
    "18:/0": "text",
    "19:/0": "text",
    "20:/0": "text",
    "21:/0": "text",
    "22:/0": "text",
    "23:/0": "text",
    "24:/0": "text"
  },
  "c3b43b1ee2c23748e3932feab9d5c66a7b8f8dbf8cec52f02b586f38f2bcf8bc": {
    "0:/0": "text",
    "1:/0": "text",
    "2:/0": "text",
    "3:/0": "text",
    "4:/0": "text",
    "5:/0": "text",
    "6:/0": "text",
    "7:/0": "text"
  },
  "a53a014c0b612944891c7b40ce4aa9f6965b25c51500be696d44440d63af572d": {
    "0:/0": "text",
    "1:/0": "text",
    "2:/0": "text",
    "3:/0": "text",
    "4:/0": "text",
    "5:/0": "text",
    "6:/0": "text",
    "7:/0": "text",
    "8:/0": "text",
    "9:/0": "text",
    "10:/0": "text",
    "11:/0": "text",
    "12:/0": "text",
    "13:/0": "text"
  },
  "46260b1169d72a1d14835ce0d860f421ee12559e34b1e89b6aecc170c2f1d1a1": {
    "0:/0": "text",
    "1:/0": "text",
    "2:/0": "text"
  },
  "f61865291e1eaba3913f2877d9e8a6be63b736751d4653bd66b46611c303b047": {
    "0:/0": "text",
    "1:/0": "text",
    "2:/0": "text",
    "3:/0": "text",
    "4:/0": "text",
    "5:/0": "text",
    "6:/0": "text",
    "7:/0": "text",
    "8:/0": "text",
    "9:/0": "text"
  },
  "64efc3d580c9fdb75012ba7988c5cf593133d570cb0746708958ad3b9650761e": {
    "0:/protocol": "machine",
    "0:/tools/0": "machine"
  },
  "2ef9621e4d8a5e419243d45dfe6f1cddb5bcd95a0a82f95b0237280b72b2e6ed": {
    "0:/facts/0/subjectName": "text",
    "0:/facts/0/predicate": "machine",
    "0:/facts/0/value": "text",
    "0:/facts/0/sourceQuote": "text"
  },
  "abb6380a693c4c1a0a3226abfe2888c74c61c410b28564fee0adf9238e3a838f": {
    "0:/0": "text"
  },
  "0566faba1f6b9cce62bfd215bb8d3242349ed3a625cf65846f8ee6385fdb09cb": {
    "0:/0/key": "text",
    "0:/0/value": "text"
  },
  "6b88ac67754748ef864f17d9b5365ebcef409e6c0086338ceea4149d5175e12d": {
    "0:/coveredAnchorIds/0": "machine",
    "0:/evidenceQuotes/0/anchorId": "machine",
    "0:/evidenceQuotes/0/quote": "text"
  },
  "01f082feabd1aa727e87f8f3c93cef72ddbf1a4be7297e386a14217aef98318b": {
    "0:/findings/0/code": "text",
    "0:/findings/0/sourceKey": "text",
    "0:/verdict": "machine",
    "0:/findings/0/severity": "machine",
    "0:/findings/0/candidateQuote": "text",
    "0:/findings/0/sourceQuote": "text"
  },
  "791279a753810203e30fdc4bbb1c729a9b171b2ea00f5a05bc28002fef3f99c9": {
    "0:/issues/0/evidence/0/sourceKey": "text",
    "0:/issues/0/severity": "machine",
    "0:/issues/0/candidateQuote": "text",
    "0:/issues/0/evidence/0/quote": "text",
    "0:/issues/0/reason": "text",
    "0:/issues/0/revisionInstruction": "text"
  },
  "9e3bd02ef466b5a1a8cb7c8acbbc3da8cf0e9ab7057d698f4f2154c85694e046": {
    "0:/decision": "machine",
    "0:/seedKey": "machine",
    "0:/rationale": "machine"
  },
  "cddf35401024475a23327d196ca3a0f6417df8c6bc8a0c032118aace617e4908": {
    "0:/decision": "machine",
    "0:/majorChange/residentKeys/0": "machine",
    "0:/rationale": "machine"
  },
  "06edd782eb0c127e56b72868abb38c552435970873171270406396ec11b043fd": {
    "0:/overallArc": "text",
    "0:/beats/0/sceneGoal": "text",
    "0:/beats/0/emotionTone": "text",
    "0:/beats/0/readerFeeling": "text",
    "0:/beats/0/characterGrowth": "text"
  },
  "ef71254966c82852d72734f7f055fce5f2a7e5d5413204e568a8e02ed7a419a3": {
    "0:/facts/0/subject": "text",
    "0:/facts/0/predicate": "text",
    "0:/facts/0/value": "text",
    "0:/facts/0/object": "text",
    "0:/facts/0/quote": "text"
  },
  "45062e0dfcc0a8d985a57305a7e0b6c2b5fe16881b832c38f27be6c563df8167": {
    "0:/foreshadows/0/name": "text"
  },
  "5d88a20b3615c7c9a3a37210efd63d7d571fc6f49e0fe3bfab3ca525c9ab166b": {
    "0:/0/type": "text",
    "0:/0/name": "text"
  },
  "49ecbb2a4b2e06a1ceee78adeb4c03424805d3e5a257b59f1adb84a25855601d": {
    "1:/0/field": "text",
    "1:/1/field": "text",
    "1:/0/entityName": "text",
    "1:/0/category": "machine",
    "1:/0/oldValue": "text",
    "1:/0/newValue": "text",
    "1:/1/entityName": "text",
    "1:/1/category": "machine",
    "1:/1/oldValue": "text",
    "1:/1/newValue": "text"
  },
  "0ed0d7c858fa39e89b4b5070de5496a4923fb410e91a4514fc5705dd60a786ce": {
    "0:/schema": "machine",
    "0:/operations/0/op": "machine",
    "0:/operations/0/fieldId": "machine",
    "0:/operations/0/baseValueHash": "text",
    "0:/operations/0/value": "text"
  },
  "c8475553975e03ccf13e55543d725657233ee8247d4eb12ac06bb87f6ed6020d": {
    "0:/0/name": "text",
    "0:/0/scaleTier": "machine",
    "0:/0/capitalName": "text",
    "0:/0/source": "machine",
    "0:/0/evidenceQuote": "text",
    "0:/1/name": "text",
    "0:/1/scaleTier": "machine",
    "0:/1/source": "machine",
    "0:/1/evidenceQuote": "text",
    "0:/2/name": "text",
    "0:/2/scaleTier": "machine",
    "0:/2/source": "machine",
    "0:/2/evidenceQuote": "text",
    "1:/0/from": "text",
    "1:/0/to": "text",
    "1:/0/direction": "machine",
    "1:/0/distanceTier": "machine",
    "1:/0/distanceUnit": "machine",
    "1:/0/source": "machine",
    "1:/0/evidenceQuote": "text"
  },
  "ecdb815b20477ac3126442ad7c89146881750c6932bf24c69146737c4d6a9443": {
    "0:/0/name": "text",
    "0:/0/scaleTier": "machine",
    "0:/0/capitalName": "text",
    "0:/0/source": "machine",
    "0:/0/evidenceQuote": "text",
    "0:/1/name": "text",
    "0:/1/scaleTier": "machine",
    "0:/1/source": "machine",
    "0:/1/evidenceQuote": "text",
    "0:/2/name": "text",
    "0:/2/scaleTier": "machine",
    "0:/2/source": "machine",
    "0:/2/evidenceQuote": "text",
    "1:/0/from": "text",
    "1:/0/to": "text",
    "1:/0/direction": "machine",
    "1:/0/distanceTier": "machine",
    "1:/0/distanceUnit": "machine",
    "1:/0/source": "machine",
    "1:/0/evidenceQuote": "text"
  },
  "6d5fc7a51d6f36f5c175990d23b18bb9a36358eaf28f642f83b6c1dba8d64d50": {
    "0:/authorMaterial": "text"
  },
  "f5f8b47a5d40cb37398dd5ab119d909766d85f7112964791d66387b5724bf3b9": {
    "0:/worldview/worldOrigin": "text",
    "0:/worldview/powerHierarchy": "text",
    "0:/worldview/continentLayout": "text",
    "0:/worldview/climateByRegion": "text",
    "0:/worldview/races": "text",
    "0:/worldview/factionLayout": "text",
    "0:/history/overview": "text",
    "0:/storyCore/logline": "text",
    "0:/storyCore/theme": "text",
    "0:/storyCore/centralConflict": "text",
    "0:/storyCore/plotPattern": "text",
    "0:/storyCore/mainPlot": "text",
    "0:/characters/0/name": "text",
    "0:/characters/0/roleWeight": "machine",
    "0:/characters/0/moralAxis": "machine",
    "0:/characters/0/orderAxis": "machine",
    "0:/characters/0/shortDescription": "text",
    "0:/characters/0/personality": "text",
    "0:/characters/0/background": "text",
    "0:/characters/0/motivation": "text",
    "0:/characters/0/arc": "text"
  },
  "116819fb9392e8d10c748519b4682d630246d57a75f2750268aa96cd537feb56": {
    "0:/storyCore/logline": "text",
    "0:/storyCore/theme": "text",
    "0:/storyCore/centralConflict": "text",
    "0:/storyCore/plotPattern": "text",
    "0:/storyCore/mainPlot": "text",
    "0:/worlds/0/name": "text",
    "0:/worlds/0/worldOrigin": "text",
    "0:/worlds/0/powerHierarchy": "text",
    "0:/worlds/0/continentLayout": "text",
    "0:/worlds/0/climateByRegion": "text",
    "0:/worlds/0/historyOverview": "text",
    "0:/worlds/0/races": "text",
    "0:/worlds/0/factionLayout": "text",
    "0:/worlds/0/entryCondition": "text",
    "0:/worlds/0/powerRestriction": "text",
    "0:/characters/0/name": "text",
    "0:/characters/0/roleWeight": "machine",
    "0:/characters/0/moralAxis": "machine",
    "0:/characters/0/orderAxis": "machine",
    "0:/characters/0/shortDescription": "text",
    "0:/characters/0/personality": "text",
    "0:/characters/0/background": "text",
    "0:/characters/0/motivation": "text",
    "0:/characters/0/arc": "text",
    "0:/characters/0/homeWorld": "text"
  },
  "16d9462914efa9b43e4f89c69c7425ee3bb0ec43c7b3dd8d8ec88a59eb0076fc": {
    "0:/worldOrigin": "text",
    "0:/powerHierarchy": "text",
    "0:/continentLayout": "text",
    "0:/climateByRegion": "text",
    "0:/races": "text",
    "0:/factionLayout": "text"
  },
  "e19412959fb01e4325dc250adc22cc83ffc3d1ca08ba4196d93ba24534c9c0f3": {
    "1:/0/name": "machine",
    "1:/0/icon": "machine",
    "1:/0/evidenceQuotes/0": "machine",
    "1:/0/provenance": "machine"
  },
  "f945875277115dbb0113cab09eff4716c77803f33989e4cf2d45351d9a7bd82d": {
    "2:/0/name": "machine",
    "2:/0/icon": "machine",
    "2:/0/provenance": "machine"
  },
  "4865fd8512ea8652a13d2b2f4afd4fdff36a6fd29781a3cf4c23eba5c652a9e3": {
    "0:/0": "text"
  },
  "81349e3de71c38a9e6566e3ebf538cc18139d9c31e0857e90a0f9ebe7b89865f": {
    "0:/answer": "text",
    "0:/changes/0/value": "text",
    "0:/changes/0/reason": "text",
    "0:/changes/0/basis": "machine",
    "0:/changes/0/evidence/0/fragmentKey": "text",
    "0:/changes/0/evidence/0/quote": "text"
  },
  "084b12ea045137faeda491e30bbcd72d320c0eaa940366893b39a5c850645de5": {
    "0:/checks/0/check": "machine",
    "0:/checks/0/reason": "text"
  },
  "cd5a30a049a43e97d43be2626ac0f9a0635e68c4fb9dbe8246c771696c3bdc57": {
    "0:/checks/0/check": "machine",
    "0:/checks/0/reason": "text"
  },
  "f97e74f24b0cffa2f7ccd506c619b7c0da4ba6cf946a7eef56c29ce553ab8143": {
    "0:/location": "text",
    "0:/timeLabel": "text",
    "0:/newFacts/0/factKey": "text",
    "0:/newFacts/0/audienceKeys/0": "machine",
    "0:/newFacts/0/audienceKeys/1": "text",
    "0:/newFacts/0/evidenceFactKeys/0": "text",
    "0:/newFacts/0/seedExcerpt": "text",
    "0:/newGoals/0/goalKey": "text",
    "0:/newGoals/0/actorKey": "text",
    "0:/newGoals/0/desire": "text",
    "0:/newGoals/0/concern": "text",
    "0:/newGoals/0/boundary": "text",
    "0:/newGoals/0/evidenceFactKeys/0": "text",
    "0:/newThreads/0/threadKey": "text",
    "0:/newThreads/0/question": "text",
    "0:/newThreads/0/audienceKeys/0": "machine",
    "0:/newThreads/0/audienceKeys/1": "text",
    "0:/newThreads/0/participantKeys/0": "text",
    "0:/newThreads/0/evidenceFactKeys/0": "text",
    "0:/newThreads/0/closureSignals/0": "text",
    "0:/possibilities/0/actorKey": "text",
    "0:/possibilities/0/evidenceFactKeys/0": "text"
  },
  "601f6729314cc24257dfbd1957b1d8e7d1247e4f5d0841c7aaca58d9bad23cd4": {
    "0:/goalKey": "text",
    "0:/evidenceFactKeys/0": "text",
    "0:/audienceKeys/0": "machine",
    "0:/audienceKeys/1": "text"
  },
  "5402d7cff93710c623fcfd989763ed4a44e23050d673f54c40ea3332b444d65f": {
    "0:/checks/0/check": "machine",
    "0:/checks/0/reason": "text"
  },
  "9be12e53356a2cf16d2321aed5f85d0ab743e0b76dd385f5a681be86e988331e": {
    "0:/checks/0/check": "machine",
    "0:/checks/0/reason": "text"
  },
  "a0ed965652a1e33707f65477be73e7d9032e8a6d3cf6222295fa848247ab5685": {
    "0:/0": "text"
  },
  "da127517fa3c6db4d561958acd60b4579d40921065994e27fd452028551a4181": {
    "0:/checks/0/check": "machine",
    "0:/checks/0/reason": "text"
  },
  "7d507561eee3c7629785f7aa0915931af977ef93a035e0e0799af32600400350": {
    "0:/checks/0/check": "machine",
    "0:/checks/0/reason": "text",
    "0:/disclosureChecks/0/factKey": "text",
    "0:/disclosureChecks/0/reason": "text"
  },
  "616886eac3a594d639319d720a3b4e00cd7c807328f408377b6785e73130e7dd": {
    "0:/checks/0/check": "machine",
    "0:/checks/0/reason": "text"
  },
  "0a98828d075fc2aa0cdeed84abe6707457446b3feffba843adbf3e7a1f04098e": {
    "0:/traits/0/evidence/0/fragmentKey": "text",
    "0:/traits/0/evidence/0/quote": "text"
  },
  "73abf061667d516c4f76e8a17c7049bda02278561deb6c61b128513a39bfe34c": {
    "0:/checks/0/check": "machine",
    "0:/checks/0/reason": "text"
  },
  "bd479b60639095430f38c1067474adaaafd3fab9d9e1ee2a8f9067a0e19b7a91": {
    "0:/suggestions/0/fragmentKey": "text",
    "0:/suggestions/0/purpose": "machine",
    "0:/suggestions/0/interpretation": "text",
    "0:/suggestions/0/caution": "machine",
    "0:/suggestions/0/evidenceQuotes/0": "text"
  },
  "40683d4870813b3cf1fd0880c985f800eb1a36a26f90af327266f00de993e759": {
    "0:/0/fragmentKey": "text",
    "0:/0/unitKey": "text",
    "0:/0/reason": "text"
  },
  "0e8ab16b2cc80c97440155a11790962f62d55fd6d14c226bbf63d5ab3cafe2e5": {
    "0:/fragments/0/fragmentKey": "text",
    "0:/fragments/0/facts/0/quotes/0": "text",
    "0:/fragments/0/constraints/0/quotes/0": "text"
  },
  "e698f59b41e9df891e5440eeef2b45d1b43b1091ebcb630d5addc8ba324c897a": {
    "0:/fragments/0/constraints/0/key": "text",
    "0:/fragments/0/facts/0/key": "text",
    "0:/fragments/0/fragmentKey": "text",
    "0:/fragments/0/reason": "text",
    "0:/fragments/0/facts/0/reason": "text",
    "0:/fragments/0/constraints/0/reason": "text"
  },
  "39aff3baa14b94dd5723fe1ee05e33b151c69e38a5528f8d5f233397070b9b58": {
    "0:/checks/0/check": "machine",
    "0:/checks/0/reason": "text"
  },
  "85e1946e2923bde38abafaf00d88cc350f56b4550f2a0d289b4232a76afdce1a": {
    "0:/reason": "text",
    "0:/evidenceRefs/0": "text"
  },
  "7625cdc855e341b78292ff03c1bb2f3092e96c314e9fba53bbe47fbd2f5083dc": {
    "0:/storyTime": "text",
    "0:/reason": "text",
    "0:/evidenceRefs/0": "text"
  },
  "79f2a692b6f54f5c5c39c100e05996193b555e1adbd5683124a0c95ee1f80015": {
    "0:/events/0/stageId": "machine",
    "0:/events/0/transition": "machine",
    "0:/events/0/trigger": "text",
    "0:/events/0/quote": "text"
  },
  "2a4ffba2ee597ffe972c0445bf3a7550b89c238d8cda929ef80db48da75a1f83": {
    "0:/name": "text",
    "0:/stages/0/keyEvents/0": "text",
    "0:/stages/0/keyEvents/1": "text",
    "0:/stages/0/turningPoint": "text"
  },
  "bb5f82ab18a85697a691098a5d6d4f9ed84e231eb0b09f3d0e4db60c3b630e55": {
    "0:/matchedRequiredFactIds/0": "machine",
    "0:/missingRequiredFactIds/0": "machine"
  },
  "0f7746ede4b11f4900d93d6db5cf8065d3dbb4ddcd680e7f79153a4f77e6a765": {
    "0:/name": "text",
    "0:/stages/0/keyEvents/0": "text"
  },
  "896cc0aa43c009230cdadde7e511f42c95f3417e2245a53f07ff4e54fd430ad9": {
    "0:/matchedRequiredFactIds/0": "machine",
    "0:/missingRequiredFactIds/0": "machine"
  },
  "a7d3e1e32854bac16902eba84e6007292c959b7ecb7779f745399611dd7433b4": {
    "0:/issues/0/id": "text",
    "0:/issues/0/subtype": "text",
    "0:/issues/0/severity": "machine",
    "0:/issues/0/intentClassification": "machine",
    "0:/issues/0/factEvidence/sourceId": "text",
    "0:/issues/0/factEvidence/quote": "text",
    "0:/issues/0/contradictionEvidence/sourceId": "text",
    "0:/issues/0/contradictionEvidence/quote": "text"
  },
  "c84adbd1297e64d75cdce0b29c2dc4f376ae2b08b72bb8eec89c4545885db9c5": {
    "0:/decisions/0/candidateId": "machine",
    "0:/decisions/0/verdict": "machine",
    "0:/decisions/0/subtype": "text",
    "0:/decisions/0/reason": "text"
  },
  "11f25fecb0de966929cc8b53b0ebfb8b2d5906de0d582c76fd3c2f51c6877f9f": {
    "0:/schema": "machine",
    "0:/scores/0/metricKey": "machine",
    "0:/scores/0/rationale": "machine",
    "0:/scores/1/metricKey": "machine",
    "0:/scores/1/rationale": "machine",
    "0:/scores/2/metricKey": "machine",
    "0:/scores/2/rationale": "machine",
    "0:/findings/0": "machine"
  },
  "bc20ca5d592d4f1dea1b0eb83a64b15b7b6eb783cb36ef2658fa06c1a13f44a0": {
    "0:/assertedFacts/0/source": "machine"
  },
  "29758d1e702c65aa8d6101ac15207a7875b03de257d2a078324bc6dc1f78e22b": {
    "0:/schema": "machine",
    "0:/experience/pitch": "machine",
    "0:/experience/playerFantasy": "machine",
    "0:/experience/narrativePillars/0": "text",
    "0:/experience/regionalVarietyPromise": "machine",
    "0:/experience/growthPromise": "machine",
    "0:/experience/toneGuide/0": "machine",
    "0:/experience/sourceClaimKeys/0": "machine",
    "0:/protagonist/displayName": "text",
    "0:/protagonist/identitySummary": "machine",
    "0:/protagonist/motivations/0": "machine",
    "0:/protagonist/personalStakes/0": "machine",
    "0:/protagonist/sourceClaimKeys/0": "machine"
  },
  "67d0d1451a290632951ea91fc973c74fecf1573384c352c74400431240e8f152": {
    "0:/dialogue": "machine"
  },
  "8914161093b384caeccfe5c2e59c06bdf4d224f6c09f47ae9bb8305226731f67": {
    "0:/schema": "machine",
    "0:/scores/0/rationale": "machine"
  },
  "032fce7f9f6f36f767f0435acdca4db37a23b44a7605038b63b738cb30840306": {
    "0:/schema": "machine",
    "0:/quests/0/sourceKind": "machine",
    "0:/quests/0/premise": "machine",
    "0:/quests/0/storyMotivation": "machine",
    "0:/quests/0/intendedPlayerExperience": "machine",
    "0:/quests/0/timePolicy": "machine",
    "0:/quests/0/stages/0/purpose": "machine",
    "0:/quests/0/stages/0/completionIntent": "machine",
    "0:/quests/0/stages/0/objectives/0/playerIntent": "machine",
    "0:/quests/0/stages/0/objectives/0/successDescription": "machine",
    "0:/quests/0/stages/0/objectives/0/requirements/0/requestedTraits/0": "text",
    "0:/quests/0/stages/0/objectives/0/requirements/0/criticality": "machine"
  },
  "3d608cd0dcd817f638094a1d8655ab62ff2d2852e58beccedba38437d0557cdd": {
    "0:/schema": "machine",
    "0:/packs/0/fantasy": "machine",
    "0:/packs/0/localConflict": "machine",
    "0:/packs/0/regionalQuestion": "machine",
    "0:/packs/0/dailyLifeBaseline": "machine",
    "0:/packs/0/distinctivenessStatement": "machine",
    "0:/packs/0/sourceClaimKeys/0": "machine",
    "0:/packs/0/tensions/0/sideA": "machine",
    "0:/packs/0/tensions/0/sideB": "machine",
    "0:/packs/0/tensions/0/stakes": "machine",
    "0:/packs/0/tensions/0/pressureAxis": "machine",
    "0:/packs/0/stateAxes/0/lowExpression": "machine",
    "0:/packs/0/stateAxes/0/middleExpression": "machine",
    "0:/packs/0/stateAxes/0/highExpression": "machine",
    "0:/packs/0/locations/0/dailyLife": "machine",
    "0:/packs/0/locations/0/activityPatterns/0": "machine",
    "0:/packs/0/locations/0/npcRoleNeeds/0": "machine",
    "0:/packs/0/locations/0/rumorHooks/0": "machine",
    "0:/packs/0/locations/0/timeExpressions/0": "machine",
    "0:/packs/0/locations/0/contentRisk": "machine",
    "0:/packs/0/characters/0/tier": "machine",
    "0:/packs/0/characters/0/roleTitle": "machine",
    "0:/packs/0/characters/0/narrativeFunction": "machine",
    "0:/packs/0/characters/0/routine": "machine",
    "0:/packs/0/factions/0/publicGoal": "machine",
    "0:/packs/0/factions/0/localResource": "machine",
    "0:/packs/0/factions/0/visiblePresence": "machine",
    "0:/packs/0/ordinaryQuestSeeds/0/premise": "machine",
    "0:/packs/0/ordinaryQuestSeeds/0/playerActivity": "machine",
    "0:/packs/0/ordinaryQuestSeeds/0/rewardNeeds/0": "text",
    "0:/packs/0/taskTemplateSeeds/0/storyFrame": "machine",
    "0:/packs/0/taskTemplateSeeds/0/variationAxes/0": "text",
    "0:/packs/0/taskTemplateSeeds/0/eligibilitySummary": "machine",
    "0:/packs/0/taskTemplateSeeds/0/cooldownIntent": "machine",
    "0:/packs/0/randomEventSeeds/0/setup": "machine",
    "0:/packs/0/randomEventSeeds/0/playerOpportunity": "machine",
    "0:/packs/0/randomEventSeeds/0/repeatability": "machine",
    "0:/packs/0/rumors/0/pointsTo": "machine",
    "0:/packs/0/rumors/0/spoilerBoundary": "machine",
    "0:/packs/0/rumors/0/sourceClaimKeys/0": "machine",
    "0:/packs/0/rumors/0/truthSummary": "machine",
    "0:/packs/0/rumors/0/reliability": "machine",
    "0:/packs/0/rumors/0/minimumRevealGateKind": "machine"
  },
  "27c99a081935db901533f92b32f14d6b3167c4ad84f4df0c4a3d18641f3696f3": {
    "0:/schema": "machine",
    "0:/packs/0/fantasy": "machine",
    "0:/packs/0/localConflict": "machine",
    "0:/packs/0/regionalQuestion": "machine",
    "0:/packs/0/dailyLifeBaseline": "machine",
    "0:/packs/0/distinctivenessStatement": "machine",
    "0:/packs/0/sourceClaimKeys/0": "machine",
    "0:/packs/0/tensions/0/sideA": "machine",
    "0:/packs/0/tensions/0/sideB": "machine",
    "0:/packs/0/tensions/0/stakes": "machine",
    "0:/packs/0/tensions/0/pressureAxis": "machine",
    "0:/packs/0/stateAxes/0/lowExpression": "machine",
    "0:/packs/0/stateAxes/0/middleExpression": "machine",
    "0:/packs/0/stateAxes/0/highExpression": "machine",
    "0:/packs/0/locations/0/dailyLife": "machine",
    "0:/packs/0/locations/0/activityPatterns/0": "machine",
    "0:/packs/0/locations/0/npcRoleNeeds/0": "machine",
    "0:/packs/0/locations/0/rumorHooks/0": "machine",
    "0:/packs/0/locations/0/timeExpressions/0": "machine",
    "0:/packs/0/locations/0/contentRisk": "machine",
    "0:/packs/0/characters/0/tier": "machine",
    "0:/packs/0/characters/0/roleTitle": "machine",
    "0:/packs/0/characters/0/narrativeFunction": "machine",
    "0:/packs/0/characters/0/routine": "machine",
    "0:/packs/0/factions/0/publicGoal": "machine",
    "0:/packs/0/factions/0/localResource": "machine",
    "0:/packs/0/factions/0/visiblePresence": "machine",
    "0:/packs/0/ordinaryQuestSeeds/0/premise": "machine",
    "0:/packs/0/ordinaryQuestSeeds/0/playerActivity": "machine",
    "0:/packs/0/ordinaryQuestSeeds/0/rewardNeeds/0": "text",
    "0:/packs/0/taskTemplateSeeds/0/storyFrame": "machine",
    "0:/packs/0/taskTemplateSeeds/0/variationAxes/0": "text",
    "0:/packs/0/taskTemplateSeeds/0/eligibilitySummary": "machine",
    "0:/packs/0/taskTemplateSeeds/0/cooldownIntent": "machine",
    "0:/packs/0/randomEventSeeds/0/setup": "machine",
    "0:/packs/0/randomEventSeeds/0/playerOpportunity": "machine",
    "0:/packs/0/randomEventSeeds/0/repeatability": "machine",
    "0:/packs/0/rumors/0/pointsTo": "machine",
    "0:/packs/0/rumors/0/spoilerBoundary": "machine"
  },
  "da5b09e291d75c5766f30c505071b92d47d4a94d4f885c5ad4ac1fc1d6cf39ff": {
    "0:/0": "machine",
    "0:/1": "machine"
  },
  "d03ae4c567aa8f77e799ee248c0e2d96e942a4723894fbbd81fdba6ea41a622a": {
    "0:/schema": "machine",
    "0:/unitKeys/0": "text",
    "0:/claims/0/claimKind": "machine",
    "0:/claims/0/canonicalName": "text",
    "0:/claims/0/statement": "text",
    "0:/claims/0/coverageTags/0": "machine",
    "0:/claims/0/coverageTags/1": "machine",
    "0:/claims/0/evidence/0/unitKey": "text",
    "0:/claims/0/evidence/0/quote": "text",
    "0:/gaps/0/severity": "machine",
    "0:/gaps/0/relatedUnitKeys/0": "text"
  },
  "2f4a16e871a3abfa4f9d8c0e80d1e22bfeeff57ba2155a7e8191121a8f0a27e6": {
    "0:/schema": "machine",
    "0:/mediaSlots/0/creativeBrief": "machine"
  },
  "7d1bc1428ceafb455891a55d4cb46016f43ab503205c0e34fef233fea790534e": {
    "0:/issues/0/issueType": "machine",
    "0:/issues/0/severity": "machine",
    "0:/issues/0/suggestion": "text"
  },
  "17879369d386666ed8c933a247a3232341fa53a82fb8f6c171c90d0fb8239ba2": {
    "0:/coreConflict": "text",
    "0:/characterChange": "text",
    "0:/keyEvents/0": "text",
    "0:/keyEvents/1": "text",
    "0:/keyEvents/2": "text",
    "0:/mainNarrativeTrack": "text"
  },
  "886d835d5897114cc9604ad4f459e8b944df3eb752da16fcf003c969fd5f1a72": {
    "0:/schema": "machine",
    "0:/reviews/0/artifactKey": "machine",
    "0:/reviews/0/contentHash": "text",
    "0:/reviews/0/verdict": "machine",
    "0:/reviews/0/issues/0/severity": "machine",
    "0:/reviews/0/issues/0/category": "machine",
    "0:/reviews/0/issues/0/detail": "machine",
    "0:/reviews/0/issues/0/recommendation": "machine"
  },
  "00b90b9b05095610415eb3bafc0e5d0eda8b737a4e48d4587290943e69dc9e00": {
    "0:/characters/0/role": "text",
    "0:/characters/0/name": "text",
    "0:/characters/0/analysis": "text"
  },
  "5c61eacd027c69468e957e2eaf947b62899c4c19f49ddd227097ba70e571537d": {
    "0:/pacing": "machine"
  },
  "96f16835123dddd69eb8ba02ecd8d3ad1ad23ecbbd14b40e005505bb38d1f6dd": {
    "0:/actionKey": "text",
    "0:/approach": "text"
  },
  "5aa941e3debe77341e28b06235e7f74f88084b6bd0685a4a7a311a1dde703f86": {
    "0:/narration": "text",
    "0:/synthesisFrame/schema": "machine",
    "0:/synthesisFrame/mechanicalOutcome": "text",
    "0:/synthesisFrame/actorFeedback": "text",
    "0:/synthesisFrame/sceneUpdate": "text",
    "0:/synthesisFrame/worldUpdate": "text"
  },
  "7b4cb1a8675d455dd6f9cb51ee5618a33618321abda81d9a31b2f666205dd767": {
    "0:/interpretation": "text"
  },
  "1ed87bc132da4f3c7b04acce6febcbd58398ecc14801fc1eb851d8fbde3dc32a": {
    "0:/proposals/0/templateKey": "text",
    "0:/proposals/0/name": "text"
  },
  "e10883c4a9f4fd075508eef7f0e4c63a246ba6adbf28d4ca0fd69f9c20059904": {
    "0:/paragraphs/0/sourceKeys/0": "machine"
  },
  "7ab78cfe8fdb63c39c3de2d866a340bfe4f40b50ecfd504a3846a4908ef547fc": {
    "0:/paragraphs/0/sourceKeys/0": "machine"
  },
  "17939cc55ce25773c82ec7117f5d91f6b17351cc92e98e96a163f3273b436440": {
    "0:/paragraphs/0/sourceKeys/0": "machine"
  },
  "13a29aef2808c61b3d59eff1a84c5e9cb54176c2edc9bb82b4cb191e62b50c7b": {
    "0:/interpretation": "text",
    "0:/facts/0/subjectRef": "text",
    "0:/facts/0/predicateKey": "machine",
    "0:/facts/0/detail": "text",
    "0:/facts/0/audience": "machine"
  },
  "d535ee754e591f6b8353e8d205b30f0e3db37d20b4c1e665198db9d62fcd2e2b": {
    "0:/actionKey": "text",
    "0:/approach": "text"
  },
  "76d15c654ff33d82c9eb7cfd1c26452e26b9be2c6b3fc480e3f274a788c0b38a": {
    "0:/actorKey": "text",
    "0:/advice": "text"
  },
  "1a89090c64396610f98f5f72244994c032d057141ee2bf7113d7392df70561b3": {
    "0:/mapName": "text",
    "0:/features/0/0": "machine",
    "0:/features/0/1": "text",
    "0:/features/0/3": "machine",
    "0:/features/1/0": "machine",
    "0:/features/1/1": "text",
    "0:/features/1/3": "machine"
  },
  "5fe164b14c371ed1c9781ebf9fcb778453de2ab0ba49cd84233c9a45c394bf56": {
    "0:/version": "machine",
    "0:/name": "text",
    "0:/author": "text",
    "0:/license": "machine"
  },
  "e7aae11f8a1245fc9f6a3488173500b99ad85457d8de468ca897bc0c5d9747c0": {
    "0:/name": "text",
    "0:/entries/0/version": "machine",
    "0:/entries/0/name": "text",
    "0:/entries/0/author": "text",
    "0:/entries/0/owner": "machine",
    "0:/entries/0/digest": "text"
  },
  "44a96afc749f53a53a804ed9962c079cae340f1a13b0a30fd7d98f2f8e264591": {
    "0:/version": "machine",
    "0:/name": "text",
    "0:/author": "text",
    "0:/license": "machine"
  },
  "ae9494f9f1f7b20cf5a374f89f6c1f44bb16c9a4d286e4b5d5e794927a8f3c03": {
    "0:/name": "text",
    "0:/entries/0/version": "machine",
    "0:/entries/0/name": "text",
    "0:/entries/0/author": "text",
    "0:/entries/0/owner": "machine",
    "0:/entries/0/digest": "machine"
  }
})

/** @param {unknown} source */
function jsonValueRolesForSource(source) {
  return typeof source === 'string' ? reviewedJsonValueRoles[createHash('sha256').update(source).digest('hex')] : undefined
}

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

/** @param {string} source */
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
/** @template T @param {T} value @returns {T} */
const freeze = value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.values(value).forEach(freeze); Object.freeze(value) }
  return value
}
/** @param {unknown} left @param {unknown} right */
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right)
/** @param {unknown} key */
const pointer = key => String(key).replaceAll('~', '~0').replaceAll('/', '~1')
/** @param {readonly string[]} values */
const bag = values => [...values.reduce((result, value) => result.set(value, (result.get(value) ?? 0) + 1), /** @type {Map<string, number>} */ (new Map()))].sort(([a], [b]) => a.localeCompare(b))

/** @typedef {{start: number; end: number}} Span */
/** @typedef {Span & {text: string}} TextSpan */
/** @typedef {{code: string; start?: number; end?: number; side?: string; path?: string; control?: string; form?: string}} ControlIssue */
/** @typedef {Span & {kind: 'string'; value: string}} JsonString */
/** @typedef {Span & {kind: 'object'; properties: {key: string; keyNode: JsonString; value: JsonNode}[]}} JsonObject */
/** @typedef {JsonString | JsonObject | (Span & {kind: 'scalar'; value: string}) | (Span & {kind: 'array'; elements: JsonNode[]})} JsonNode */
/** @typedef {Span & {node: JsonNode; braces: number[]; positions: Span[] | null}} JsonExample */
/** @typedef {Readonly<Record<string, 'text' | 'machine'>>} JsonValueRoles */
/** @typedef {{targetLocale?: string; sourceRole?: string}} TranslationOptions */
/** @typedef {{valid: boolean; errors: ControlIssue[]; reviewRequired: boolean; reviews: ControlIssue[]}} TranslationCheck */
/** @typedef {[string, number]} ControlCount */
/** @typedef {[number, number]} TextRange */
/** @typedef {{immutable?: ControlCount[]; spans?: number; fences?: {marker: string; language: string}[];
 * instructionExamples?: ControlCount[]; illustration?: ReturnType<typeof mermaidLabelShape>}} CodeControls */
/** @typedef {{slots: ControlCount[]; escapedBraces: string[]; templates: string[]; json: JsonControl[];
 * code: CodeControls; printf: ControlCount[]; bare: ControlCount[]; indexedFields: ControlCount[];
 * links: ControlCount[]; headingAnchors: ControlCount[]; reviewedFrame?: string} & Record<string, unknown>} MessageControls */
/** @typedef {{controls: MessageControls; errors: ControlIssue[]; reviewRequired: boolean; reviews: ControlIssue[]}} MessageInspection */

/** @param {string} source */
function indexedFieldPaths(source) {
  return [...source.matchAll(/(?<![\w$])(?:\{p\d+\}|[A-Za-z_$][\w$]*)(?:\.[A-Za-z_$][\w$]*|\[(?:\d+|\{p\d+\})\])+/g)]
    .filter(match => /\[\{p\d+\}\]/.test(match[0]))
    .map(match => ({ start: match.index, end: match.index + match[0].length, text: match[0] }))
}

/** @param {string} source */
function sourceLinks(source) {
  /** @type {TextSpan[]} */
  const links = []
  /** @param {number} start @param {string} text */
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

/** @param {string} source */
function headingAnchors(source) {
  return [...source.matchAll(/^ {0,3}#{1,6}[ \t]+[^\r\n]*?[ \t]+(\{#[^\s{}]+\}|\{\{#[^\s{}]+\}\})[ \t]*$/gm)]
    .map(match => { const start = match.index + match[0].lastIndexOf(match[1]); return { start, end: start + match[1].length, text: match[1] } })
}

// JSON is parsed as data, never evaluated. Retain numeric spelling, object keys
// and exact container shape while leaving explicit prose fields translatable.
/** @param {string} text @param {number} start */
function jsonNode(text, start) {
  let cursor = start
  const white = () => { while (/\s/.test(text[cursor] ?? '') && cursor < text.length) cursor++ }
  /** @returns {JsonString} */
  const string = () => {
    const first = cursor++
    while (cursor < text.length) {
      if (text[cursor++] === '"') return { kind: 'string', value: JSON.parse(text.slice(first, cursor)), start: first, end: cursor }
      if (text[cursor - 1] === '\\') cursor++
    }
    throw Error('Unclosed JSON string')
  }
  /** @returns {JsonNode} */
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

/** @param {string} source @param {ControlIssue[]} reviews */
function jsonExamples(source, reviews, indexes = indexedFieldPaths(source)) {
  /** @type {{text: string; positions: Span[] | null}[]} */
  const views = [{ text: source, positions: null }]
  // A source-table string can contain doubled literal braces. Try that form in
  // addition to raw JSON, retaining original UTF-16 offsets for both views.
  let decoded = ''; const positions = []
  for (let i = 0; i < source.length;) {
    const pair = source.slice(i, i + 2), width = pair === '{{' || pair === '}}' ? 2 : 1
    decoded += source[i]; positions.push({ start: i, end: i + width }); i += width
  }
  if (decoded !== source) views.push({ text: decoded, positions })
  const markdown = [...source.matchAll(/!?\[[^\]\r\n]*\]\(([^\s()]+)(?:[ \t]+(?:"[^"\r\n]*"|'[^'\r\n]*'))?\)/g)].map(match => [match.index, match.index + match[0].length])
  /** @type {JsonExample[]} */
  const found = []
  const suspects = []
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
    if (markdown.some(([first, last]) => rawStart >= first && rawStart < last)) continue
    if (indexes.some(index => rawStart >= index.start && rawStart < index.end)) continue
    const next = view.text.slice(start + 1).trimStart()
    if (view.text[start] === '{' && !/^["}]/.test(next)) continue
    if (view.text[start] === '[' && !/^(?:["{[\]\d-]|true\b|false\b|null\b)/.test(next)) continue
    try {
      const node = jsonNode(view.text, start)
      const rawStart = view.positions?.[start].start ?? start, rawEnd = view.positions?.[node.end - 1].end ?? node.end
      /** @type {number[]} */
      const braces = []
      /** @param {JsonNode} item */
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

/** @param {false | string} fixed @param {string} field */
function jsonFixedScope(fixed, field) {
  // enum/const/required remain immutable even inside an options example.
  if (fixed && fixed !== 'options') return fixed
  return fixedSubtrees.has(field) ? field : fixed
}

/** @param {string} field @param {false | string} fixed @param {JsonObject | null} parent */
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

/** @param {string} field @param {false | string} fixed @param {JsonObject | null} parent
 * @param {'text' | 'machine' | undefined} reviewedRole */
function jsonStringRole(field, fixed, parent, reviewedRole) {
  if (optionsReviewReason(field, fixed, parent)) return 'text'
  if (fixed || field === 'default' && parent?.properties.some(property => property.key === 'enum')) return 'machine'
  // Some reviewed examples use wire-named fields for explanatory placeholders.
  // Only their exact source digest and JSON pointer permit translated guidance.
  if (reviewedRole === 'text') return 'text'
  if (machineFields.has(field)) return 'machine'
  if (reviewedRole === 'machine') return reviewedRole
  return textFields.has(field) ? 'text' : 'review'
}

/** @typedef {{kind: 'object'; properties: [string, JsonControl][]} | {kind: 'array'; elements: JsonControl[]}
 * | {kind: 'scalar'; value: string} | {kind: 'string'; role: 'text' | 'machine' | 'review'; value?: string; blank?: boolean}} JsonControl */
/** @param {JsonNode} node @param {ControlIssue[]} errors @param {ControlIssue[]} reviews
 * @param {string} [path] @param {string} [field] @param {false | string} [fixed]
 * @param {JsonObject | null} [parent] @param {JsonValueRoles} [reviewedRoles]
 * @param {number} [example] @returns {JsonControl} */
function jsonShape(node, errors, reviews, path = '', field = '', fixed = false, parent = null, reviewedRoles, example = 0) {
  if (node.kind === 'object') {
    const keys = node.properties.map(property => property.key)
    if (new Set(keys).size !== keys.length) errors.push({ code: 'JSON_DUPLICATE_KEY', path })
    const properties = node.properties.map((/** @type {JsonObject['properties'][number]} */ property) =>
      /** @type {[string, JsonControl]} */ ([property.key, jsonShape(property.value, errors, reviews, path + '/' + pointer(property.key), property.key,
        jsonFixedScope(fixed, property.key), node, reviewedRoles, example)]))
    return { kind: 'object', properties: properties.sort(([a], [b]) => a.localeCompare(b)) }
  }
  if (node.kind === 'array') return { kind: 'array', elements: node.elements.map((item, index) => jsonShape(item, errors, reviews, path + '/' + index, field, fixed, parent, reviewedRoles, example)) }
  if (node.kind === 'scalar') return { kind: 'scalar', value: node.value }
  const role = jsonStringRole(field, fixed, parent, reviewedRoles?.[example + ':' + path])
  if (role === 'machine') return { kind: 'string', role, value: node.value }
  if (role === 'text') return { kind: 'string', role, blank: !node.value.trim() }
  reviews.push({ code: 'JSON_STRING_ROLE_UNRESOLVED', path })
  return { kind: 'string', role: 'review' }
}

/** @param {string} text */
function pluginInstructionExample(text) {
  if (!text.startsWith('ctx.ai.propose(')) return null
  const tree = ts.createSourceFile('plugin-example.ts', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const diagnostics = 'parseDiagnostics' in tree ? tree.parseDiagnostics : undefined
  if (!Array.isArray(diagnostics) || diagnostics.length || tree.statements.length !== 1 || !ts.isExpressionStatement(tree.statements[0])) return null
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

/** @param {string} source @param {ControlIssue[]} reviews @param {JsonExample[]} examples */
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

/** @param {string} source @param {ControlIssue[]} reviews @param {TextSpan[]} links */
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
    else if (values.every(/** @param {string} value */ value => states.has(value))) values.forEach(/** @param {string} value */ value => tokens.push('state-choice:' + value))
    else if (narrativeChoiceSets.some(choices => values.every(/** @param {string} value */ value => choices.has(value)))) values.forEach(/** @param {string} value */ value => tokens.push('narrative-choice:' + value))
    else if (!codeRanges.some(([start, end]) => match.index >= start && match.index + match[0].length <= end)
      && !links.some(link => match.index >= link.start && match.index + match[0].length <= link.end)
      && !/[./\\]/.test(source[match.index + match[0].length] ?? '')) reviews.push({ code: 'BARE_CHOICE_REQUIRES_REVIEW', start: match.index })
  }
  return bag(tokens)
}



// Actual dice-summary text and an integer-validation label. The indexed
// parameter is a display/control span, not an unparsed JSON example. The
// original data value and index remain parameters and are never translated.
const reviewedIndexedDisplaySources = new Set([
  "3e5668762609254b9f3ff42a7805e902cc3b2c2ccd70253ceb56ee2bc1018915",
  "a6072df97773a5b68c6ed8521a70c9de3b7be5e97bab3324b297a882e564317a"
])
/** @param {unknown} value */
const indexedDisplayTokens = value => typeof value === 'string' ? value.match(/\[\{p\d+\}\]/g) ?? [] : []
/** @param {string} value */
const indexedDisplayView = value => value.replace(/\[(\{p\d+\})\]/g, '$1')
/** @param {unknown} source @returns {source is string} */
function isReviewedIndexedDisplay(source) {
  return typeof source === 'string' && reviewedIndexedDisplaySources.has(createHash('sha256').update(source).digest('hex'))
}
/** @param {string} source */
function inspectIndexedDisplay(source) {
  const inspected = inspectMessage(indexedDisplayView(source))
  return freeze({ ...inspected, controls: { ...inspected.controls, indexedFields: bag(indexedDisplayTokens(source)) } })
}
/** @param {string} source @param {unknown} translated @param {TranslationOptions | null} options @returns {TranslationCheck} */
function validateIndexedDisplay(source, translated, options) {
  if (typeof translated !== 'string') return freeze({ valid: false, errors: [{ code: 'MESSAGE_UNSUPPORTED_SOURCE_TYPE' }], reviewRequired: false, reviews: [] })
  const result = validateSourceTranslation(indexedDisplayView(source), indexedDisplayView(translated), options)
  if (same(bag(indexedDisplayTokens(source)), bag(indexedDisplayTokens(translated)))) return result
  return freeze({ ...result, valid: false, errors: [...result.errors, { code: 'MESSAGE_INDEXED_FIELD_CONTROLS_CHANGED', control: 'indexedFields' }] })
}

// Caller-bound human display notation and descriptions of literal syntax.
const reviewedProseNotations = new Map([
  ["54de1b1f0f1c98c2d3dae1708bfe1fe6656b371a95a5abe501f78491fc251aa1", "reviewed-explanatory-prose"],
  ["8eb00d2a19ae6c0cd1364f64dc6d3cdc74c465a1664b079116c2d484379f3bc1", "reviewed-explanatory-prose"],
  ["992a1cfaa0035b8707ba453ea6d668a12e503bcf451e398d91759c3a49beb517", "reviewed-explanatory-prose"],
  ["c1e2c67d8d37238a4a84bc9a1c78e24b35d050d82000300606513ed736119326", "reviewed-explanatory-prose"],

  ["379780cfcb472e37469d23c91febfc28a8ebcffc5e83bf3448085f56a3a6cbc5", "documented-source-filename"],
  ["33c1ed193670eab041946d56af3b2b2baa68912a14f8499d4e264dd5f94e8568", "documented-search-query"],
  ["81cea6fc9aa099b140a52610cecf1e06b9f97ec7995b9efab4f9a00e95f0606e", "documented-checker-paths"],
  ["9ecc5924ff690c82635dab8786d4823f1ef2cfb7f0fc6d86f98356c5a2c894a1", "literal-backticks"],
  ["d46117a041bfba2478dad906e373c38ad8857d7f0869c95e0e55b31d79e08fb6", "optional-cli-flag"],
  ["826559ad6598fa028b9d0165fab602162ae4449640c45329ae330e3ebc84d6b9", "display-brackets"],
  ["4e27f0d22b80a98730d36dfdacab3b849c0db52a7b67395dd981bb2b3ebaaefb", "literal-json-delimiters"],
  ["36204969500d527f852d79fe33da2e814297f4e34f462cd3e71a53a1fdd60473", "source-interval"],
  ["160073b8738ced144fa17cab656fa4e1f12d731eaf0d6f156f52aa5f469b7512", "display-brackets"],
  ["7f83609fa696564b9ccbb34b8dec5ea756b17fda3d2c241a4894cec61bd44220", "display-brackets"],
  ["6556d959626c6cbb20c8a895fd5542874eb9739626ae386b1148a5d2d1d05263", "display-brackets"],
])
/** @param {unknown} source */
function proseNotationMode(source) {
  return typeof source === 'string' ? reviewedProseNotations.get(createHash('sha256').update(source).digest('hex')) : undefined
}
/** @param {unknown} value @param {string} mode */
function proseNotationView(value, mode) {
  if (typeof value !== 'string') return null
  let text = value
  /** @type {string[]} */
  const tokens = []
  /** @type {string[]} */
  const humanQueries = []
  /** @param {RegExp} pattern @param {(match: string) => string} signature @param {(match: string) => string} view */
  const transform = (pattern, signature, view) => text.replace(pattern, match => { tokens.push(signature(match)); return view(match) })
  if (mode === 'reviewed-explanatory-prose') {
    // These four exact README paragraphs describe storage and security in
    // prose. Slash compounds are words; quoted paths and platform identifiers
    // keep their exact byte identity and multiplicity.
    tokens.push('reviewed-explanatory-prose')
    text = transform(/`([^`\r\n]+)`/g, /** @param {string} value */ value => 'inline:' + value, () => 'identity')
    for (const value of ['StoryForge', 'CORS', 'JSON', 'POSIX', 'Host', 'Android', 'Playwright', 'macOS', 'Windows', 'LocalAppData', 'Application Support', 'Linux']) {
      text = transform(new RegExp('(?<![A-Za-z0-9_])' + illustrativeEscape(value) + '(?![A-Za-z0-9_])', 'g'), /** @param {string} token */ token => 'identity:' + token, () => 'identity')
    }
    text = text.replace(/(?<![\p{Letter}\p{Number}_./\\-])[\p{Letter}][\p{Letter}\p{Number}-]*(?:\/[\p{Letter}][\p{Letter}\p{Number}-]*)+(?![\p{Letter}\p{Number}_./\\-])/gu, 'term')
  }
  else if (mode === 'literal-backticks') text = transform(/\x60\x60/g, value => value, () => ' ')
  else if (mode === 'literal-json-delimiters') text = transform(/\x60\x60\x60json|\{\{|\[/g, value => value, () => ' ')
  else if (mode === 'display-brackets') text = transform(/\[[^[\]\r\n]*\{p\d+\}[^[\]\r\n]*\]/g,
    /** @param {string} value */
    value => '[' + (value.match(/\{p\d+\}/g) ?? []).join(',') + ']', value => value.slice(1, -1))
  else if (mode === 'source-interval') text = transform(/\[\{p\d+\},\{p\d+\}\)/g, value => value, /** @param {string} value */ value => '(' + value.slice(1))
  else if (mode === 'documented-checker-paths') text = transform(/website-docs\/\.vitepress\/check-(?:content|i18n|links|preview|feedback)\.mjs/g, value => value, () => 'checker')
  else if (mode === 'documented-source-filename') text = transform(/(?<![\p{Letter}\p{Number}_./\\-])故事熔炉bug收集表\.dbt(?![\p{Letter}\p{Number}_./\\-])/gu, value => value, () => 'source-file.dbt')
  else if (mode === 'documented-search-query') text = text.replace(/\/api\/feedback\?search=([^&\s\x60]+)&page=1/g, (_match, query) => { tokens.push('/api/feedback?search={example}&page=1'); humanQueries.push(query); return '/api/feedback?search=EXAMPLE&page=1' })
  else if (mode === 'optional-cli-flag') text = transform(/\[--output report\.json\]/g, value => value, value => value.slice(1, -1))
  else return null
  if (mode === 'documented-search-query') for (const match of text.matchAll(/`([^`]+)`/g)) tokens.push('inline:' + match[1])
  return tokens.length ? { text, tokens: bag(tokens), humanQueries } : null
}
/** @param {unknown} source @param {string} mode */
function inspectReviewedProseNotation(source, mode) {
  const view = proseNotationView(source, mode)
  return inspectMessage(view?.text ?? source)
}
/** @param {unknown} source @param {unknown} translated @param {TranslationOptions | null} options
 * @param {string} mode @returns {TranslationCheck} */
function validateReviewedProseNotation(source, translated, options, mode) {
  const before = proseNotationView(source, mode), after = proseNotationView(translated, mode)
  if (!before || !after || !same(before.tokens, after.tokens)) return freeze({ valid: false, errors: [{ code: 'MESSAGE_PROSE_NOTATION_CHANGED' }], reviewRequired: false, reviews: [] })
  if (mode === 'documented-search-query' && options?.targetLocale && options.targetLocale !== 'zh-CN') {
    try { if (after.humanQueries.some(query => findHan(decodeURIComponent(query)).length)) return freeze({ valid: false, errors: [{ code: 'MESSAGE_UNTRANSLATED_HAN', side: 'translation' }], reviewRequired: false, reviews: [] }) }
    catch { return freeze({ valid: false, errors: [{ code: 'MESSAGE_PROSE_NOTATION_CHANGED' }], reviewRequired: false, reviews: [] }) }
  }
  return validateSourceTranslation(before.text, after.text, options)
}

// Exact caller-reviewed object/type illustrations. Human placeholders can be
// translated; the complete surrounding code signature remains immutable.
const reviewedIllustrativeObjectSources = new Set([
  "1dfb14ccb395458a6605e2885f1a2e3fde21f73bbde5330556c0864d23b2a8c2",
  "673c5666b377c405035eac9b8920e96a2911204033309dfa292db214f42a39ee",
  "97d098ee575e5946427ac0e49bde102cf93a21627fa9fce756c0f501f7881bd2",
  "da8e451628a3dbc0cd6dcaf9f3246e6c7480e8599325a3f19f3e57eb0b794fcd",
  "f6c596038e27635aa535d1dcdeee8e0543d5a36ba9f7cfe1b3cac4ae929578f2",

  "84920723862480a73a9fbb66160713749f8b8d296dcb040e76bb5544c3d34387",
  "17879369d386666ed8c933a247a3232341fa53a82fb8f6c171c90d0fb8239ba2",
  "c81bc19fc7fe5fdb862be025bb98710907105a592bc1087b5bd239a8cc62c0f4",
  "34f8d625e06aac206983013dae8c4232407c72df22d0ec3f5dc79de5b28b9589",
  "720e5c056673755eb001892e050611b37dffa3ac1fcac14737aacb96808b388c",
  "76a513bab5b937dd59dd1a7c257803760a36a626e7b26b20aadc845fb1df9827",
  "8357460e4164b33bae2c717a3dc8f26c44f195f95473370ec31eec28eab0a352",
  "975d8f8536da67b44ece676db6077a73363e4480090693828835e5fa91a52670",
  "a350340ee648527579013a72724d298e5c979c25bc7b0d28f083711c614f5910",
  "63077a7919b3aa9aa1404424770d0fb48730964a1388b3641369d12165cd12f9",
  "4edf7fa37d30f34ba374079eafc49323681432ed40f02f59c98b6d8c339d86e2",
  "f7f7b751f4c6032c7e47509e72b89af7c235c473ccae0c1378aadf0577740379",
  "1cc7bacec5e291ef48669a4ea1062aa3b5e2dfedaa53d6646cd2cfca5c4389fb",
  "13247392093f68bfb7683d16c84cd379991fad35f07675d116f4cc1a81db5c4d",
  "5715662ab8f76b27a5ce83404d680b900f8f69002564f724ee0e2e6dc18e0fda",
  "11b7b827948102be81cb894bb0124dbd91be84cd9521129c7d053a8047c4cf66",
  "c8475553975e03ccf13e55543d725657233ee8247d4eb12ac06bb87f6ed6020d",
  "ecdb815b20477ac3126442ad7c89146881750c6932bf24c69146737c4d6a9443",
  "c1733d33af8e2efb378003c4c7312c003f789d1c48e94d2379e8819f9d2ce7bf",
  "7ddcb20570dd48ab199db00b2eb9c15a9ca3a9f19e6faf4575f0bd5d106be21f",
  "1e7943d965d25a02cd3ec21fad9c9f712c475729ebbdb0aef52614d7db6482be",
  "4d830aaaad2400dcb58c4a038b1113f8fe681b4cc1895f3d6711e3a5854c21bb",
  "3a6ce4d56777ddba55ef5705fd14b847f1cdcba255d3d19b502dc07c2320c90b",
  "3693d68e7a2f20c587443a579707d7019366b1fa74d511f58ac2ccb5634cd1eb",
  "b0499f78b841b2efe39dbced54e127f3646497b8f5bb7f55822ce6e83edfc02e",
  "e6f6b9c0da711038e927674eeac327b463149865b0ac30d40a5f81641d10ff21",
  "8702ca2fe6b592afb231bfad4b1f4318b511bc328e7a9cdc01cd4f66e4b65095",
  "bceec8ebc5b48051de42810f1bca0e5e497a760f1129366713fb1203896a7ad5",
  "2be1bbae8e0004cfe3aa317a231bed33de1b3b27df949f5378550040d57ef4a3",
  "ab9d7bf7318e9d7ae0412a6d16b3004fa79c6b2e6763153029cb92fcfac47758",
  "96cfe33a14901761fc8a17c85c1d30ea8a6bd379d03c6d568f2d09fd0c7be4bb",
  "ba3fdcb0d3fbc37a47f670e319461515a84a9872f3882f44f0f233dbe04e7f14",
  "70134d506e84fc39e29f4876937cc575a290e049833608fd0f16ab7931ec1889",
  "ef6b4bbda3af4fa861acd49d02a393c266b621cc462cd5f0553542b41b35ea8d",
  "21fe9408ed46af8321a5d7211970f343d7c9a977dcc1818f81abf05a3f0cd820",
  "e63519820cb7b9519b185e99581244ac2d7ba0e9f94b76fd67e949b581cbb713",
  "671dab4fe92f927fdbe6cedd904434e87ae93f287a073139cec7ee2eb3ff0181",
  "350c011bec8ee6b530d8f032836acbbe7e2fc4527f962d6708d8cae7a5a74887",
  "c89cba394124cec8338e485059c52082bac986a53501b204361026cd533606e7",
  "7f7d9a20d43fa84b2e7c9040422cf510eb4a1005fbb77f44f9433870a37a3976",
  "d83672e49c9f305ef73d0dd3176bf1bed962e6e1fc57fa9c4e461fc988899edc",
  "40683d4870813b3cf1fd0880c985f800eb1a36a26f90af327266f00de993e759",
  "7e10f2f1d6353756a855346e706a1a2a2d60df5212d8192e37389c35282a7472",
  "475ddf563293961c0b5d177ec3d8fb66ee8486eb2335c9a799802c7bd3054ea2",
  "803c580b4a3fdd8e670d27b403462ebdb230e7d2bff408f9d3f2c8eade54f903",
  "7cf6a402175d6c98663a1e8c19b398bcca553d4a9a46c316c1299b9c509e23d0",
  "712c126317379df61b6d8708697f7ebef831f790b2f99bbb32d39926cd616829",
  "0f25f788353a6be736938188f69abdaa2d2022a4c731abe7d24580f2cc9e9424",
  "09af7b76816b9376e887889298a396c090e99c358480ac9730b68dfcdaba75ed",
  "13f3408df1aebf23985890cf8a09b9bd6067a0de1cfe226a38c2e0c9b403d9d2",
  "88355c08b660bee317f334f7af235fab5e1e572252bfd828218b6004bf7bac22",
  "53846b329caaae07cea893249722cda150191846fe3a26a3adb7a3ef13869af8",
  "052e09965ffb6dca2ba17ff509c5753e713609410c9a093a5f0c5b0f8915c68b",
  "47df77c140d786a2de846b0ec46eead9e145017f3cc2bead28a8fc11cc291ce2",
  "8985a5604962f1c52b1f7a60df87a43c0cfe1f4fc86ebbed4117f53b309e6bf9",
  "dd006229edde82909b6e0795d383013b66fceb043b567951759220521689a485",
  "3f28863de42312e6c7d22710f35d0081149e21d5de86ac973925400fea0075ff",
  "4fce1b3ef7725fa6a2455a7a6e2bc51ee17f70b276532755c8756fb389fc249f",
  "e31aab37c04b2d9d2a5f8ac8e9afc1b9c9969cf9c3d3174a07cd17ff3696743b",
])
/** @param {unknown} source @returns {source is string} */
function isReviewedIllustrativeObject(source) {
  return typeof source === 'string' && reviewedIllustrativeObjectSources.has(createHash('sha256').update(source).digest('hex'))
}
const reviewedFencedIllustrations = new Set([
  "84920723862480a73a9fbb66160713749f8b8d296dcb040e76bb5544c3d34387",
  "17879369d386666ed8c933a247a3232341fa53a82fb8f6c171c90d0fb8239ba2",
])
/** @param {string} text */
function illustrativeObjectRanges(text) {
  const ranges = []
  for (let i = 0; i < text.length;) {
    if (!text.startsWith('{{', i)) { i++; continue }
    const start = i
    let depth = 0, quote = '', closed = false
    for (; i < text.length; i++) {
      const char = text[i]
      if (quote) {
        if (char === '\\') { i++; continue }
        if (char === quote) quote = ''
        continue
      }
      if (char === '"' || char === "'") { quote = char; continue }
      if (text.startsWith('//', i)) { const end = text.indexOf('\n', i); if (end < 0) break; i = end; continue }
      if (char === '{') depth++
      else if (char === '}' && --depth === 0) {
        let first = start, end = i + 1, left = start - 1, right = end
        while (left >= 0 && /\s/.test(text[left])) left--
        while (right < text.length && /\s/.test(text[right])) right++
        // A sole illustrated object may be enclosed in an example array. Keep
        // that array in its protected signature rather than parsing a sentinel.
        if (text[left] === '[' && text[right] === ']') { first = left; end = right + 1 }
        ranges.push({ start: first, end, text: text.slice(first, end) }); i = end; closed = true; break
      }
    }
    if (!closed) return null
  }
  return ranges.length ? ranges : null
}
/** @param {string} text */
const illustrativeEscape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** @param {string} text */
function illustrativeObjectPattern(text) {
  let pattern = '', i = 0
  /** @type {{body: string; quoted: string}[]} */
  const holes = []
  /** @param {string} body */
  const human = (body, quoted = '', comment = false) => {
    holes.push({ body, quoted })
    pattern += quoted ? '((?:\\\\[\\s\\S]|[^' + illustrativeEscape(quoted) + '\\\\\\r\\n])*)' : comment ? '([^\\r\\n]+?)' : '([^{}\\[\\],:|;\\r\\n]+?)'
  }
  while (i < text.length) {
    if (text.startsWith('//', i)) {
      const end = text.indexOf('\n', i), stop = end < 0 ? text.length : end, line = text.slice(i, stop), first = line.search(/\p{Script=Han}/u)
      if (first >= 0) { pattern += illustrativeEscape(line.slice(0, first)); human(line.slice(first), '', true); i = stop; continue }
    }
    const char = text[i]
    if (char === '"' || char === "'") {
      let end = i + 1
      for (; end < text.length; end++) { if (text[end] === '\\') end++; else if (text[end] === char) break }
      if (end >= text.length) return null
      const body = text.slice(i + 1, end)
      const key = /^\s*:/.test(text.slice(end + 1))
      if (!key && /\p{Script=Han}/u.test(body)) { pattern += illustrativeEscape(char); human(body, char); pattern += illustrativeEscape(char) }
      else pattern += illustrativeEscape(text.slice(i, end + 1))
      i = end + 1; continue
    }
    if (/\p{Script=Han}/u.test(char)) {
      let end = i + 1
      while (end < text.length && !/[{}[\],:|;\r\n]/.test(text[end])) end++
      human(text.slice(i, end)); i = end; continue
    }
    if (/\s/.test(char)) { pattern += '\\s*'; do { i++ } while (i < text.length && /\s/.test(text[i])); continue }
    pattern += illustrativeEscape(char); i++
  }
  return { pattern: new RegExp('^' + pattern + '$', 'u'), holes }
}
/** @param {string} source @param {string} translated */
function illustrativeHumanControls(source, translated) {
  const before = inspectMessage(source), after = inspectMessage(translated)
  if (before.errors.length || after.errors.length || before.reviewRequired || after.reviewRequired) return false
  return same(bag(source.match(/\d+(?:[.,]\d+)*/g) ?? []), bag(translated.match(/\d+(?:[.,]\d+)*/g) ?? []))
    && ['slots', 'escapedBraces', 'templates', 'printf', 'bare', 'links'].every(field => same(before.controls[field], after.controls[field]))
}
/** @param {string} source @param {string} translated */
function illustrativeObjectViews(source, translated) {
  const before = illustrativeObjectRanges(source), after = illustrativeObjectRanges(translated)
  if (!before || !after || before.length !== after.length) return null
  for (let i = 0; i < before.length; i++) {
    const shape = illustrativeObjectPattern(before[i].text)
    if (!shape) return null
    const match = shape.pattern.exec(after[i].text)
    if (!match || match.length !== shape.holes.length + 1) return null
    for (let j = 0; j < shape.holes.length; j++) if (!illustrativeHumanControls(shape.holes[j].body, match[j + 1])) return null
  }
  /** @param {string} text */
  const view = (text, /** @type {Span[]} */ ranges) => { for (let i = ranges.length - 1; i >= 0; i--) text = text.slice(0, ranges[i].start) + '( )' + text.slice(ranges[i].end); return text }
  const views = { source: view(source, before), translated: view(translated, after) }
  // These two complete prompts contain both a JSON example and literal fence
  // instructions. Keep every marker, including the literal ones, in order.
  if (reviewedFencedIllustrations.has(createHash('sha256').update(source).digest('hex'))) {
    /** @param {string} value */
    const markers = value => value.match(/`{3}(?:json)?/g) ?? []
    if (!same(markers(source), markers(translated))) return null
    views.source = views.source.replace(/`{3}(?:json)?/g, ' ')
    views.translated = views.translated.replace(/`{3}(?:json)?/g, ' ')
  }
  return views
}
/** @param {string} source */
function inspectReviewedIllustrativeObject(source) {
  const views = illustrativeObjectViews(source, source)
  if (!views) return inspectMessage(source)
  return inspectMessage(views.source)
}
/** @param {string} source @param {unknown} translated @param {TranslationOptions | null} options @returns {TranslationCheck} */
function validateReviewedIllustrativeObject(source, translated, options) {
  if (!options || typeof options !== 'object' || Array.isArray(options) || Object.keys(options).some(key => key !== 'targetLocale')) return freeze({ valid: false, errors: [{ code: 'MESSAGE_TRANSLATION_OPTIONS_INVALID' }], reviewRequired: false, reviews: [] })
  if (typeof translated !== 'string') return freeze({ valid: false, errors: [{ code: 'MESSAGE_UNSUPPORTED_SOURCE_TYPE' }], reviewRequired: false, reviews: [] })
  const views = illustrativeObjectViews(source, translated)
  if (!views) return freeze({ valid: false, errors: [{ code: 'MESSAGE_ILLUSTRATIVE_OBJECT_CHANGED' }], reviewRequired: false, reviews: [] })
  const result = validateSourceTranslation(views.source, views.translated, options)
  if (options?.targetLocale && options.targetLocale !== 'zh-CN' && findHan(translated).length) return freeze({ ...result, valid: false, errors: [...result.errors, { code: 'MESSAGE_UNTRANSLATED_HAN', side: 'translation' }] })
  return result
}

// Only these complete, caller-reviewed diagrams have display-label slots.
// This is a graph-shape contract, never permission to translate arbitrary code.
const reviewedMermaidSources = new Set([
  "eda7ac06a49a634ef3db5a5471f6c14ae8d65f5358e0889f73a670ea12c25f25",
  "0073d1c06ba91724b0ffdc7cafd3f1a6870913e20ee1537dcbc7c6e71f6d4ad7",
  "8914d3c9001e7314703d3f6cf728bfc7c25ff940b41bc2cdd41a75552730528d",
  "a191df8e47ee5225d5ac0cf3635c7bfa502448eb6a5f60ac794548d2ca7e60cd",
  "c3b43b1ee2c23748e3932feab9d5c66a7b8f8dbf8cec52f02b586f38f2bcf8bc",
  "a53a014c0b612944891c7b40ce4aa9f6965b25c51500be696d44440d63af572d",
  "46260b1169d72a1d14835ce0d860f421ee12559e34b1e89b6aecc170c2f1d1a1",
  "f61865291e1eaba3913f2877d9e8a6be63b736751d4653bd66b46611c303b047"
])
/** @param {unknown} source @returns {source is string} */
function isReviewedMermaid(source) {
  return typeof source === 'string' && reviewedMermaidSources.has(createHash('sha256').update(source).digest('hex'))
}
/** @param {string} source */
function mermaidLabelShape(source) {
  if (!/^\x60{3}mermaid\r?\n[\s\S]*\r?\n\x60{3}$/.test(source)) return null
  const labels = [], ranges = []
  const tokens = /\[(?:"(?:\\.|[^"\\])*"|[^\]\r\n]*)\]|\|(?:"(?:\\.|[^"\\])*"|[^|\r\n]*)\||"(?:\\.|[^"\\])*"/g
  for (const token of source.matchAll(tokens)) {
    const framed = token[0][0] !== '"', inner = framed ? token[0].slice(1, -1) : token[0]
    const quoted = inner.startsWith('"'), offset = (framed ? 1 : 0) + (quoted ? 1 : 0)
    const body = quoted ? inner.slice(1, -1) : inner
    try { if (quoted && (JSON.parse(inner) === null || !inner.endsWith('"'))) return null } catch { return null }
    if (!body.trim()) return null
    const breaks = [...body.matchAll(/\\n|<[^>]*>/g)].map(match => match[0])
    labels.push({ breaks }); ranges.push([token.index + offset, token.index + token[0].length - offset])
  }
  if (!labels.length) return null
  let skeleton = source
  for (let i = ranges.length - 1; i >= 0; i--) skeleton = skeleton.slice(0, ranges[i][0]) + 'I18N_LABEL_' + i + skeleton.slice(ranges[i][1])
  return { skeleton, labels }
}
/** @param {string} source @returns {MessageInspection} */
function inspectReviewedMermaid(source) {
  const shape = mermaidLabelShape(source)
  /** @type {ControlIssue[]} */
  const errors = []
  /** @type {ControlIssue[]} */
  const reviews = []
  /** @type {string[]} */
  let slots = []
  try { slots = messageParameters(source) } catch { errors.push({ code: 'MESSAGE_INVALID_BRACE' }) }
  if (!shape) errors.push({ code: 'MESSAGE_DIAGRAM_SYNTAX_INVALID' })
  const links = sourceLinks(source)
  const controls = { slots: bag(slots), escapedBraces: source.match(/\{\{|\}\}/g) ?? [], templates: [], json: [],
    code: { immutable: [], spans: 0, fences: [{ marker: '\x60\x60\x60', language: 'mermaid' }], illustration: shape },
    // Mermaid's literal \n is a label break, not the first letter of nSkill
    // or another invented identifier. The graph contract preserves each break.
    printf: printfControls(source), bare: bareMachineControls(source.replaceAll('\\n', '\n'), reviews, links), indexedFields: [],
    links: bag(links.map(link => link.text)), headingAnchors: [] }
  return freeze({ controls, errors, reviewRequired: reviews.length > 0, reviews })
}
/** @param {string} source @param {unknown} translated @param {TranslationOptions | null} options @returns {TranslationCheck} */
function validateReviewedMermaid(source, translated, options) {
  if (typeof translated !== 'string' || !translated.trim()) return freeze({ valid: false, errors: [{ code: 'MESSAGE_EMPTY' }], reviewRequired: false, reviews: [] })
  const expected = inspectReviewedMermaid(source), actual = inspectReviewedMermaid(translated)
  /** @type {ControlIssue[]} */
  const errors = [...expected.errors.map(e => ({ ...e, side: 'source' })), ...actual.errors.map(e => ({ ...e, side: 'translation' }))]
  const reviews = [...expected.reviews, ...actual.reviews]
  if (!same(expected.controls.code, actual.controls.code)) errors.push({ code: 'MESSAGE_CODE_CONTROLS_CHANGED', control: 'code' })
  for (const field of ['slots', 'escapedBraces', 'templates', 'printf', 'bare', 'links']) if (!same(expected.controls[field], actual.controls[field])) errors.push({ code: 'MESSAGE_DIAGRAM_CONTROLS_CHANGED', control: field })
  if (!options || typeof options !== 'object' || Array.isArray(options) || Object.keys(options).some(k => k !== 'targetLocale')) errors.push({ code: 'MESSAGE_TRANSLATION_OPTIONS_INVALID' })
  else if (options.targetLocale !== undefined && !['zh-CN', 'en', 'fr', 'de', 'it', 'es'].includes(options.targetLocale)) errors.push({ code: 'MESSAGE_TARGET_LOCALE_INVALID' })
  else if (options.targetLocale !== undefined && options.targetLocale !== 'zh-CN' && findHan(translated).length) errors.push({ code: 'MESSAGE_UNTRANSLATED_HAN', side: 'translation' })
  return freeze({ valid: errors.length === 0 && reviews.length === 0, errors, reviewRequired: reviews.length > 0, reviews })
}

/** Inventory controls for one string cell. Structured PromptSeed/plural cells
 * remain governed by their existing contracts; this helper does not infer them.
 * Unknown syntax/roles require review, and cannot produce an automatic pass.
 */
/** The selector's registered example is deliberately JSON-like: index is a
 * human description, not a literal value. Its actual parser in
 * action-choice-continuation.ts fixes zero-based order, the four dispositions
 * and a 160-character reason. Only those two descriptions may be translated. @param {string} template @param {string} prefix */
function possibilityCheckExampleTemplate(template, prefix) {
  if (!/\bpossibilityChecks\b/.test(prefix)) return undefined
  const body = template.replace(/^\{+|\}+$/g, '').trim()
  const match = body.match(/^index\s*:\s*([^:{}"\r\n]+?),\s*disposition\s*:\s*"(available\|blocked\|resolved\|not-useful)",\s*reason\s*:\s*"((?:[^"\\]|\\.)*)"$/u)
  if (!match || !/\p{Letter}/u.test(match[1]) || !/\p{Letter}/u.test(match[3])
    || JSON.stringify(match[1].match(/\d+/g)) !== '["0"]'
    || JSON.stringify(match[3].match(/\d+/g)) !== '["160"]') return undefined
  return JSON.stringify({type: 'storyforge-possibility-check-example-v1', index: 'zero-based-position-description:0',
    disposition: match[2], reason: 'display-description:160'})
}

/** @param {unknown} source @param {JsonValueRoles} [reviewedJsonRoles] @returns {MessageInspection} */
function inspectMessage(source, reviewedJsonRoles) {
  /** @type {MessageControls} */
  const controls = { slots: [], escapedBraces: [], templates: [], json: [], code: {}, printf: [], bare: [], indexedFields: [], links: [], headingAnchors: [] }
  /** @type {ControlIssue[]} */
  const errors = []
  /** @type {ControlIssue[]} */
  const reviews = []
  if (typeof source !== 'string' || !source.trim()) {
    errors.push({ code: typeof source === 'string' ? 'MESSAGE_EMPTY' : 'MESSAGE_UNSUPPORTED_SOURCE_TYPE' })
    return freeze({ controls, errors, reviewRequired: true, reviews })
  }
  const indexes = indexedFieldPaths(source), links = sourceLinks(source), anchors = headingAnchors(source)
  controls.indexedFields = bag(indexes.map(index => index.text)); controls.links = bag(links.map(link => link.text)); controls.headingAnchors = bag(anchors.map(anchor => anchor.text))
  const examples = jsonExamples(source, reviews, indexes), jsonBraces = new Set(examples.flatMap(item => item.braces))
  controls.json = examples.map((item, index) => jsonShape(item.node, errors, reviews, '', '', false, null, reviewedJsonRoles, index))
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
    const reviewedExample = possibilityCheckExampleTemplate(match[0], source.slice(Math.max(0, match.index - 512), match.index))
    if (reviewedExample) { controls.templates.push(reviewedExample); continue }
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

/** @param {unknown} source @returns {MessageInspection} */
export function inspectSourceMessage(source) {
  if (typeof source === 'string' && reviewedSourceFrameMode(source)) {
    const frame = reviewedSourceFrame(source)
    if (frame) {
      const inspected = inspectMessage('Reviewed source frame')
      return freeze({ ...inspected, controls: { ...inspected.controls, reviewedFrame: createHash('sha256').update(source).digest('hex') } })
    }
  }
  const notation = proseNotationMode(source)
  if (notation) return inspectReviewedProseNotation(source, notation)
  if (isReviewedIllustrativeObject(source)) return inspectReviewedIllustrativeObject(source)
  if (isReviewedIndexedDisplay(source)) return inspectIndexedDisplay(source)
  if (isReviewedMermaid(source)) return inspectReviewedMermaid(source)
  return inspectMessage(source, jsonValueRolesForSource(source))
}

// Only project translation results reach this check. Exempt exact, source-bound
// machine occurrences, never all matching source characters or all JSON text.
/** @param {string} source @param {string} translated @param {MessageInspection} expected @param {MessageInspection} actual
 * @param {ControlIssue[]} errors @param {ControlIssue[]} reviews @param {TextRange[]} [reviewedIdentityRanges] */
function inspectTargetHan(source, translated, expected, actual, errors, reviews, reviewedIdentityRanges = []) {
  const sourceExamples = jsonExamples(source, []), targetExamples = jsonExamples(translated, [])
  const reviewedJsonRoles = jsonValueRolesForSource(source)
  const allowed = [...reviewedIdentityRanges]
  /** @type {TextRange[]} */
  const ambiguous = []
  /** @param {JsonExample} example @param {JsonNode} node */
  const permit = (example, node) => allowed.push([example.positions?.[node.start].start ?? node.start,
    example.positions?.[node.end - 1].end ?? node.end])
  for (const [index, example] of targetExamples.entries()) {
    if (!sourceExamples[index] || !same(expected.controls.json[index], actual.controls.json[index])) continue
    /** @param {JsonNode} before @param {JsonNode} after @param {string} [field]
     * @param {false | string} [fixed] @param {JsonObject | null} [parent] */
    function visit(before, after, field = '', fixed = false, parent = null, path = '') {
      if (before.kind === 'object' && after.kind === 'object') {
        for (const property of after.properties) {
          const original = before.properties.find(item => item.key === property.key)
          if (!original) continue
          permit(example, property.keyNode)
          visit(original.value, property.value, property.key, jsonFixedScope(fixed, property.key), before, path + '/' + pointer(property.key))
        }
      } else if (before.kind === 'array' && after.kind === 'array') before.elements.forEach((item, i) => visit(item, after.elements[i], field, fixed, parent, path + '/' + i))
      else if (before.kind === 'string' && after.kind === 'string' && before.value === after.value && jsonStringRole(field, fixed, parent, reviewedJsonRoles?.[index + ':' + path]) === 'machine') permit(example, after)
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

/** @param {unknown} source @param {unknown} translated @param {string} role */
function reviewedExampleViews(source, translated, role) {
  if (typeof source !== 'string' || typeof translated !== 'string') return null
  /** @param {string} value */
  const spans = value => [...value.matchAll(/(?<!`)(`{1,2})([^`\r\n]+)\1(?!`)/g)]
  /** @param {string} value @param {RegExpExecArray} span */
  const normalize = (value, span) => value.slice(0, span.index) + span[1] + 'REVIEWED_EXAMPLE' + span[1] + value.slice(span.index + span[0].length)
  if (role === 'example-project-directory') {
    /** @param {string} value */
    const parse = value => value.match(/^([A-Za-z]:)(\\{1,2})StoryForge\2([^\\/\r\n`]+)\2$/u)
    const before = spans(source).filter(span => parse(span[2])), after = spans(translated).filter(span => parse(span[2]))
    if (before.length !== 1 || after.length !== 1) return null
    const a = parse(before[0][2]), b = parse(after[0][2])
    if (!a || !b || a[1] !== b[1] || a[2] !== b[2] || before[0][1] !== after[0][1]
      || !/\p{Script=Han}/u.test(a[3]) || /\p{Script=Han}/u.test(b[3])
      || !/^[\p{Letter}\p{Number}][\p{Letter}\p{Mark}\p{Number} _'’-]*[\p{Letter}\p{Number}]$/u.test(b[3])) return null
    return { source: normalize(source, before[0]), translated: normalize(translated, after[0]) }
  }
  if (role === 'engineering-baseline-command-example') {
    /** @param {string} value */
    const parse = value => {
      const match = value.match(/^npm run check:engineering -- --capture-baseline (\/[\p{Letter}\p{Mark}\p{Number}_./-]+\.json) --report (\/[\p{Letter}\p{Mark}\p{Number}_./-]+\.json)$/u)
      return match && match.slice(1).every(/** @param {string} path */ path => path.split('/').slice(1).every(/** @param {string} part */ part => part && part !== '.' && part !== '..')) ? match : null
    }
    const before = spans(source).filter(span => parse(span[2])), after = spans(translated).filter(span => parse(span[2]))
    if (before.length !== 1 || after.length !== 1 || before[0][1] !== after[0][1]
      || !/\p{Script=Han}/u.test(before[0][2]) || /\p{Script=Han}/u.test(after[0][2])) return null
    return { source: normalize(source, before[0]), translated: normalize(translated, after[0]) }
  }
  if (role === 'preview-document-description') {
    /** @param {string} value */
    const parse = value => value.match(/^([\p{Letter}\p{Mark}\p{Number} _'’-]+)\.([A-Za-z0-9]{1,12}) · (\d[\d,. \u00a0\u202f]*) ([\p{Letter}\p{Mark} ]+)$/u)
    const a = parse(source), b = parse(translated)
    /** @param {string} value */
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
/** @param {unknown} source @param {unknown} translated @param {string | undefined} targetLocale */
function reviewedTypedReferenceExampleViews(source, translated, targetLocale) {
  if (typeof source !== 'string' || typeof translated !== 'string') return null
  /** @param {string} value */
  const parse = value => {
    const uid = [...value.matchAll(/\{\{characterId:null,sourceUid:"([^"\\{}\r\n]{1,100})"\}\}/g)]
    const reference = [...value.matchAll(/\{\{kind,source:([\p{Letter}\p{Mark} '\u2019-]{1,100}),subKey:"root"\}\}/gu)]
    return uid.length === 1 && reference.length === 1 ? { uid: uid[0], reference: reference[0] } : null
  }
  const before = parse(source), after = parse(translated)
  if (!before || !after || before.uid[1] !== '所选角色UID' || before.reference[1] !== '分类型引用'
    || !after.uid[1].trim() || !after.reference[1].trim()
    || targetLocale !== 'zh-CN' && /\p{Script=Han}/u.test(after.uid[1] + after.reference[1])) return null
  /** @param {string} value @param {NonNullable<ReturnType<typeof parse>>} spans */
  const normalize = (value, spans) => value.replace(spans.uid[0], '{{REFERENCE_UID_EXAMPLE}}')
    .replace(spans.reference[0], '{{TYPED_REFERENCE_EXAMPLE}}')
  return { source: normalize(source, before), translated: normalize(translated, after) }
}

/** @param {unknown} source @param {unknown} translated */
function reviewedServiceIdentityRanges(source, translated) {
  if (typeof source !== 'string' || typeof translated !== 'string') return null
  const pairs = [['“', '”'], ['"', '"'], ['«', '»'], ['„', '“'], ['‘', '’'], ["'", "'"]]
  /** @param {string} value @param {string} token */
  const quoted = (value, token) => {
    /** @type {Map<number, TextRange>} */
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
 * @param {string} source @param {unknown} translated @param {TranslationOptions | null} options @returns {TranslationCheck} */
function validateReviewedSourceFrame(source, translated, options) {
  /** @param {string} code */
  const fail = code => freeze({ valid: false, errors: [{ code }], reviewRequired: false, reviews: [] })
  const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
  if (!options || typeof options !== 'object' || Array.isArray(options) || Object.keys(options).some(key => key !== 'targetLocale')) return fail('MESSAGE_TRANSLATION_OPTIONS_INVALID')
  if (options.targetLocale !== undefined && !locales.includes(options.targetLocale)) return fail('MESSAGE_TARGET_LOCALE_INVALID')
  const frame = reviewedSourceFrame(source, translated)
  if (!frame) return fail('MESSAGE_REVIEWED_SOURCE_FRAME_CHANGED')
  for (const leaf of frame.leaves) {
    if (leaf.role === 'locale') {
      if (!locales.includes(leaf.translation) || options.targetLocale && leaf.translation !== options.targetLocale) return fail('MESSAGE_REVIEWED_EXAMPLE_LOCALE_CHANGED')
      continue
    }
    if (!leaf.translation.trim()) return fail('MESSAGE_REVIEWED_SOURCE_LABEL_EMPTY')
    // Quoted program literals and markup cannot gain executable delimiters.
    if (leaf.role === 'single-quoted' && /['\\]/.test(leaf.translation)
      || leaf.role === 'double-quoted' && /["\\$`]/.test(leaf.translation)
      || leaf.role === 'attribute' && /["<>]/.test(leaf.translation)
      || frame.mode === 'markup' && /[<>]/.test(leaf.translation)) return fail('MESSAGE_REVIEWED_SOURCE_FRAME_CHANGED')
    const before = inspectMessage(leaf.source), after = inspectMessage(leaf.translation)
    // Slash-separated natural labels in these exact reviewed text slots are
    // prose. All parsed field identities, slots, links and values still match.
    if (before.errors.length || after.errors.length || [...before.reviews, ...after.reviews].some(r => r.code !== 'BARE_CHOICE_REQUIRES_REVIEW')
      || !same(bag(leaf.source.match(/\d+(?:[.,]\d+)*/g) ?? []), bag(leaf.translation.match(/\d+(?:[.,]\d+)*/g) ?? []))
      || !['slots', 'escapedBraces', 'templates', 'json', 'printf', 'bare', 'links', 'code'].every(field => same(before.controls[field], after.controls[field]))) return fail('MESSAGE_REVIEWED_SOURCE_LABEL_CONTROLS_CHANGED')
    for (const identity of ['adopt()', 'formal', 'CONTEXT_SOURCES', 'FIELD_REGISTRY', 'PROJECT_TABLES', 'AdoptionSchema', 'CreativeArtifact', 'SourcePlan', 'ProductRelease', 'S1/S2/S3']) {
      const token = new RegExp('(?<![A-Za-z0-9_$])' + illustrativeEscape(identity) + '(?![A-Za-z0-9_$])', 'g')
      const count = [...leaf.source.matchAll(token)].length
      // formal is a category in the reviewed registry line, and an ordinary
      // adjective in prose about authoritative receipts elsewhere.
      if (identity === 'formal' && count === 0) continue
      if (count !== [...leaf.translation.matchAll(token)].length) return fail('MESSAGE_REVIEWED_SOURCE_LABEL_CONTROLS_CHANGED')
    }
    if (options.targetLocale && options.targetLocale !== 'zh-CN' && findHan(leaf.translation).length) return fail('MESSAGE_UNTRANSLATED_HAN')
  }
  return freeze({ valid: true, errors: [], reviewRequired: false, reviews: [] })
}

/** @param {unknown} source @param {unknown} translated @param {TranslationOptions | null} [options]
 * @returns {TranslationCheck} */
export function validateSourceTranslation(source, translated, options = {}) {
  if (typeof source === 'string' && reviewedSourceFrameMode(source)) return validateReviewedSourceFrame(source, translated, options)
  const notation = proseNotationMode(source)
  if (notation) return validateReviewedProseNotation(source, translated, options, notation)
  if (isReviewedIllustrativeObject(source)) return validateReviewedIllustrativeObject(source, translated, options)
  if (isReviewedIndexedDisplay(source)) return validateIndexedDisplay(source, translated, options)
  if (isReviewedMermaid(source)) return validateReviewedMermaid(source, translated, options)
  if (options?.sourceRole === 'typed-reference-instruction-example') {
    const views = reviewedTypedReferenceExampleViews(source, translated, options.targetLocale)
    if (!views) return freeze({ valid: false, errors: [{ code: 'MESSAGE_REVIEWED_REFERENCE_EXAMPLE_CHANGED' }], reviewRequired: false, reviews: [] })
    return validateSourceTranslation(views.source, views.translated, { ...options, sourceRole: undefined })
  }
  const reviewedJsonRoles = jsonValueRolesForSource(source)
  const expected = inspectMessage(source, reviewedJsonRoles), actual = inspectMessage(translated, reviewedJsonRoles)
  const actualReviews = actual.reviews.filter(issue => issue.code !== 'PROJECT_LANGUAGE_ASSUMPTION_REQUIRES_REVIEW')
  /** @type {ControlIssue[]} */
  const errors = [...expected.errors.map(issue => ({ ...issue, side: 'source' })), ...actual.errors.map(issue => ({ ...issue, side: 'translation' }))]
  const reviews = [...expected.reviews.map(issue => ({ ...issue, side: 'source' })), ...actualReviews.map(issue => ({ ...issue, side: 'translation' }))]
  // Fields' compact display data carries a literal widget type in its last
  // cell. Translate the label/value, preserving this executable control.
  if (typeof source === 'string' && typeof translated === 'string') {
    const before = source.split('|'), after = translated.split('|')
    if (before.length === 3 && ['area', 'select', 'text'].includes(before[2])
      && (after.length !== 3 || after[2] !== before[2])) errors.push({ code: 'MESSAGE_COMPACT_FIELD_CONTROLS_CHANGED' })
  }
  let filename = false, exampleViews
  /** @type {TextRange[]} */
  let reviewedIdentityRanges = []
  if (options?.sourceRole !== undefined) {
    if (options.sourceRole === 'documented-service-identities') {
      const ranges = reviewedServiceIdentityRanges(source, translated)
      if (ranges) reviewedIdentityRanges = ranges
      else errors.push({ code: 'MESSAGE_REVIEWED_SERVICE_IDENTITIES_CHANGED' })
    } else if (['example-project-directory', 'engineering-baseline-command-example', 'preview-document-description'].includes(options.sourceRole)) {
      exampleViews = reviewedExampleViews(source, translated, options.sourceRole)
      if (!exampleViews) errors.push({ code: 'MESSAGE_REVIEWED_EXAMPLE_CHANGED' })
    } else if (['download-filename', 'preview-filename', 'import-filename'].includes(options.sourceRole)) {
      /** @param {unknown} value */
      const flat = value => typeof value === 'string' && !/[\p{Cc}<>:"/\\|?*]/u.test(value)
        && /[\p{Letter}\p{Number}]/u.test(value.replace(/\.[A-Za-z0-9]{1,12}$/, ''))
        && value.match(/\.([A-Za-z0-9]{1,12})$/)?.[1]
      const extension = flat(source)
      filename = Boolean(extension && flat(translated) === extension)
      if (!filename) errors.push({ code: 'MESSAGE_DOWNLOAD_FILENAME_CHANGED' })
    } else errors.push({ code: 'MESSAGE_TRANSLATION_SOURCE_ROLE_INVALID' })
  }
  const comparedSource = exampleViews ? inspectMessage(exampleViews.source, reviewedJsonRoles) : expected
  const comparedTarget = exampleViews ? inspectMessage(exampleViews.translated, reviewedJsonRoles) : actual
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
