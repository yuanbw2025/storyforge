import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { projectCopyParts, ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfMainConcatError } from "../../i18n/project-copy-value"
import type { LangCode } from "../../i18n/catalog"
import { formatProjectCopyText as sfMainText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { parseCharacterCandidateDraft } from '../agent/character-copilot'
import { MAX_OUTLINE_COPILOT_ITEMS_V1, parseOutlineCandidateDraft } from '../agent/outline-copilot'
import { parseStoryArcCandidateDraft } from '../agent/story-arc-copilot'
import { parseStructuredOutputV2 } from '../agent/structured-output-pipeline'
import { parseWorldviewFieldCandidateDraftV2 } from '../agent/worldview-field-copilot'
import { parseChapterMemoryOutput } from '../ai/adapters/chapter-memory-adapter'
import { formatHandoff } from '../ai/chapter-memory/handoff-format'
import { hashChapterText, normalizeChapterText } from '../ai/chapter-memory/text-normalization'
import { parseDetailedSceneTaskFieldsV1, SCENE_PACES, type ScenePace } from '../types/detailed-outline'
import { countWords, htmlToPlainText, plainTextToHtml } from '../utils/html'
import { BOOK_CHARACTER_FIELDS, BOOK_HISTORY_FIELDS, BOOK_STORY_FIELDS, BOOK_WORLD_FIELDS } from './book-draft-fields'

export const DEFAULT_BOOK_WORDS = 1_000_000
export const DEFAULT_BOOK_CHAPTER_WORDS = 3_000
export const BOOK_CHAPTERS_PER_VOLUME = 16
export const BOOK_PROSE_EXPANSIONS = 2

export function planBookSize(targetWords: number, chapterWords: number) {
  if (!Number.isSafeInteger(targetWords) || !Number.isSafeInteger(chapterWords) || targetWords <= 0 || chapterWords <= 0) {
    throw new SfProjectCopyError("/source_d951c0597b7e303bc9c8e3a0", '请输入有效的全书目标字数和每章字数。')
  }
  const chapterCount = Math.ceil(targetWords / chapterWords)
  const volumeCount = Math.ceil(chapterCount / BOOK_CHAPTERS_PER_VOLUME)
  if (volumeCount > MAX_OUTLINE_COPILOT_ITEMS_V1) throw new SfProjectCopyError("/source_2ffabf00f28d2f63117963b2", '当前篇幅需要过多分卷，请提高每章字数。')
  const base = Math.floor(targetWords / chapterCount)
  const remainder = targetWords % chapterCount
  const chapters = Array.from({ length: chapterCount }, (_, index) => ({ number: index + 1, minWords: base + Number(index < remainder) }))
  // Keep volumes roughly even so the last volume can carry its share of the ending.
  const volumes = Array.from({ length: volumeCount }, (_, index) =>
    chapters.slice(Math.floor(index * chapterCount / volumeCount), Math.floor((index + 1) * chapterCount / volumeCount)))
  return { chapterCount, volumes, expectedCalls: 2 + volumeCount + 2 * chapterCount }
}

function object(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw ((sfMainDiagP0)=>new SfMainConcatError("/source_0d85470a09df3b24681890a1", `${sfMainDiagP0}必须是对象。`, {p0:sfMainDiagP0}))(sfCopyParameter(label))
  return value as Record<string, unknown>
}

function text(value: unknown, label: string | SfProjectCopyFragment) {
  if (typeof value !== 'string' || !value.trim()) throw ((sfMainDiagP0)=>new SfMainConcatError("/source_593263c91cc6edb398ad660f", `${sfMainDiagP0}必须有正文。`, {p0:sfMainDiagP0}))(sfCopyParameter(label))
  return value.trim()
}

function narrativeText(value: unknown): string | undefined {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    const lines = value.map(narrativeText)
    return lines.every(line => line !== undefined) ? lines.join('\n') : undefined
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).map(([label, item]) => ({ label, line: narrativeText(item) }))
    return entries.every(({ line }) => line !== undefined)
      ? entries.map(({ label, line }) => label + '：' + line).join('\n')
      : undefined
  }
  return undefined
}

function requireFields(row: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment) {
  const missing = keys.filter(key => row[key] == null)
  if (missing.length) throw ((sfMainDiagP0,sfMainDiagP1)=>new SfMainConcatError("/source_301f3fdc38e01820d4ea364e", `${sfMainDiagP0}缺少必填字段 ${sfMainDiagP1}。`, {p0:sfMainDiagP0,p1:sfMainDiagP1}))(sfCopyParameter(label),`${(missing.join('、'))}`)
}

function textFields<K extends string>(value: unknown, keys: readonly K[], label: string | SfProjectCopyFragment) {
  const row = object(value, label)
  requireFields(row, keys, label)
  return Object.fromEntries(keys.map(key => [key, text(narrativeText(row[key]), projectCopyParts([label, ' ', key]))])) as Record<K, string>
}

function bookOutput<T>(raw: string, schemaId: string, root: 'object' | 'array', parse: (value: unknown) => T) {
  return parseStructuredOutputV2({
    raw, contract: { version: 2, sizePolicy: 'task-content-unbounded', schemaId, target: 'longform-book', root },
    parse,
  })
}

const FOUNDATION_FIELDS = ['title', 'worldview', 'history', 'storyCore', 'characters', 'storyArcs'] as const

export function bookFoundationPrompt(targetWords: number, volumeCount: number, locale?: LangCode) {
  return [
    ((sfMainP0,sfMainP1)=>sfMainText(locale,"/source_2da5dee88c893428b2e5c37d",`根据作者提供的一句话或对话，设计一部完整的${sfMainP0}字长篇，预计${sfMainP1}卷。已确认的作品和世界资料须沿用。`,{p0:sfMainP0,p1:sfMainP1}))(`${(targetWords)}`,`${(volumeCount)}`),
    ((sfMainP0)=>sfMainText(locale,"/source_e2708b5abe33d58b9f89b75c",`输出一个 JSON 对象，只有这些顶层字段 ${sfMainP0}。title 是书名。禁止注释和写作说明。`,{p0:sfMainP0}))(`${(FOUNDATION_FIELDS.join('、'))}`),
    ((sfMainP0)=>sfMainText(locale,"/source_7a08798d1186e22fbfc8d075",`worldview 的字段是 ${sfMainP0}。普通字段各写一段具体设定。`,{p0:sfMainP0}))(`${(BOOK_WORLD_FIELDS.join('、'))}`),
    sfMainText(locale,"/source_1dfb14ccb395458a6605e288",'divineDesign 是 {hasDivinity:boolean,divineRank:string,divineNames:string,divineRules:string}，写实作品可明确无超自然神力。'),
    sfMainText(locale,"/source_da8e451628a3dbc0cd6dcaf9",'naturalResources 是 {rareCreatures:string,herbs:string,minerals:string,others:string}。'),
    sfMainText(locale,"/source_97d098ee575e5946427ac0e4",'history 是 {overview:string,eraSystem:string}，交代关键历史事件和故事年代。'),
    ((sfMainP0)=>sfMainText(locale,"/source_47e4c86a7ea2bf542e3df607",`storyCore 必须逐项填写 ${sfMainP0} 的七个字段。用 mainPlot 写起因、高潮和结局，用 subPlots 写支线与伏笔回收。`,{p0:sfMainP0}))(`${(JSON.stringify(Object.fromEntries(BOOK_STORY_FIELDS.map(key => [key, sfMainText(locale,"/source_9c098dd9d395812f8f8a9809",'非空内容')]))))}`),
    ((sfMainP0)=>sfMainText(locale,"/source_fc0e2ffe03875188b17be2ea",`characters 是角色对象数组，含核心、对手与推动支线的角色。字段是 ${sfMainP0}。`,{p0:sfMainP0}))(`${(BOOK_CHARACTER_FIELDS.join('、'))}`),
    sfMainText(locale,"/source_3ecd0700259f27f8414c2223",'roleWeight 取 main/secondary/npc/extra；moralAxis 取 good/neutral/evil；orderAxis 取 lawful/neutral/chaotic。其余角色字段都是字符串，尤其是 characters 中的 keyEvents、goals 和 relationships。shortDescription 必填。写清主要角色的动机、关系与变化。'),
    sfMainText(locale,"/source_18c560ea4461263ccdd9701e",'每个字段集中写必须沿用的事实，避免多栏重复，优先完整输出可解析 JSON。'),
    sfMainText(locale,"/source_ada122491ef31a5f52725435",'storyArcs 是 {name,type,description,stages} 数组，必须各有至少一条 main 主线和一条 sub 支线，单卷故事也需要支线。用多个阶段描绘主线的起因、发展和结局，支线按实际篇幅写一个或多个阶段 {title,description,keyEvents:string[],turningPoint?}。keyEvents 至少一条具体事件。具体阶段如何分卷交给下一步，先省略卷号。'),
  ].join('\n')
}

export function parseBookFoundation(raw: string, volumeCount: number) {
  return bookOutput(raw, 'longform-book-foundation.v1', 'object', value => {
    const row = object(value, new SfProjectCopyText("/source_0a8eda918e28357f4d7d5336",'全书设定'))
    requireFields(row, FOUNDATION_FIELDS, new SfProjectCopyText("/source_0a8eda918e28357f4d7d5336",'全书设定'))
    const world = object(row.worldview, new SfForwardedCopy("/source_6c4144d9addce6c7447b9682",'世界观'))
    requireFields(world, BOOK_WORLD_FIELDS, new SfForwardedCopy("/source_6c4144d9addce6c7447b9682",'世界观'))
    const worldview = Object.fromEntries(BOOK_WORLD_FIELDS.map(field => {
      const value = field === 'divineDesign' || field === 'naturalResources' ? world[field] : narrativeText(world[field])
      return [field, parseWorldviewFieldCandidateDraftV2(JSON.stringify({ field, value })).value]
    }))
    if (!Array.isArray(row.characters)) throw new SfProjectCopyError("/source_0c138cf63d578c599c5fc8d4", '人物必须是数组。')
    const characters = row.characters.map(item => {
      const row = object(item, new SfProjectCopyText("/source_d6402169b453f0fc82c27938",'全书角色'))
      const character = Object.fromEntries(BOOK_CHARACTER_FIELDS.map(field => {
        const value = row[field]
        return [field, ['name', 'roleWeight', 'moralAxis', 'orderAxis', 'shortDescription'].includes(field) ? value : narrativeText(value) ?? value]
      }))
      return parseCharacterCandidateDraft(JSON.stringify(character))
    })
    if (!characters.some(character => character.roleWeight === 'main')
      || new Set(characters.map(character => character.name)).size !== characters.length) throw new SfProjectCopyError("/source_845aca6929aa9b51839b4b0b", '人物需要主角，且角色名称必须唯一。')
    if (!Array.isArray(row.storyArcs)) throw new SfProjectCopyError("/source_10921446117d96ced2e2ddda", '故事线必须是数组。')
    const storyArcs = parseStoryArcCandidateDraft(JSON.stringify(row.storyArcs), 'whole-book').map(arc => ({
      ...arc,
      stages: arc.stages.map(({ startVolume, endVolume, ...stage }) => ({
        ...stage,
        ...(startVolume != null && endVolume != null && endVolume <= volumeCount ? { startVolume, endVolume } : {}),
      })),
    }))
    if (!storyArcs.some(arc => arc.type === 'main') || !storyArcs.some(arc => arc.type === 'sub')) {
      throw new SfProjectCopyError("/source_f8903112ed809a8351b74d9f", '故事线需要至少一条 type 为 main 的主线和一条 type 为 sub 的支线。')
    }
    return {
      title: text(row.title, new SfProjectCopyText("/source_f409505430bd54decc76c6ce",'书名')), worldview, characters, storyArcs,
      history: textFields(row.history, BOOK_HISTORY_FIELDS, new SfProjectCopyText('/source_ed765ef62edc158375a13c2d', '历史')),
      storyCore: textFields(row.storyCore, BOOK_STORY_FIELDS, new SfProjectCopyText('/source_d6a46897afa83acc4a2219e3', '故事核心')),
    }
  })
}
export type BookFoundation = ReturnType<typeof parseBookFoundation>

export function parseBookVolumes(raw: string, count: number) {
  const volumes = parseOutlineCandidateDraft(raw)
  if (volumes.length !== count) throw ((sfMainDiagP0)=>new SfMainConcatError("/source_cfb92392e1726fb65add11dd", `全书卷纲需要恰好 ${sfMainDiagP0} 卷。`, {p0:sfMainDiagP0}))(`${(count)}`)
  return volumes
}

export function bookChapterPlanFormat(locale?: LangCode) {
return [
  sfMainText(locale,"/source_7e543905b29d0ad8dd405045",'输出以本卷章序排列的 JSON 数组。每章包含 {title,summary,scenes}。summary 说明行动、关键决策、结果及如何交给下一章。'),
  sfMainText(locale,"/source_673c5666b377c405035eac9b",'每章写 2–4 个具体场景 {title,summary,location,conflict,pace,characters,goal?,outcome?}。'),
  sfMainText(locale,"/source_19942c21ab9b51780bb3144c",'pace 取 slow/medium/fast/climax。characters 是角色名数组，须与全书人物表匹配，无已登记人物时可为空。先按卷纲分配伏笔和回收，再确定入场与出场状态。'),
].join('\n')
}
export const BOOK_CHAPTER_PLAN_FORMAT = bookChapterPlanFormat()

export function parseBookChapters(raw: string, count: number, characterNames: ReadonlySet<string>) {
  return bookOutput(raw, 'longform-book-chapter-plan.v1', 'array', value => {
    const rows = (value as unknown[]).map(row => object(row, new SfProjectCopyText("/source_ee27a7600016a9a626904117",'章计划')))
    if (rows.length !== count) throw ((sfMainDiagP0)=>new SfMainConcatError("/source_8b1f217c78a692c5b9247ce4", `本卷章纲需要恰好 ${sfMainDiagP0} 章。`, {p0:sfMainDiagP0}))(`${(count)}`)
    const outlines = parseOutlineCandidateDraft(JSON.stringify(rows.map(({ title, summary }) => ({ title, summary }))))
    return rows.map((row, index) => {
      if (Object.keys(row).length !== 3 || !Array.isArray(row.scenes) || !row.scenes.length) throw new SfProjectCopyError("/source_1813429b7a8a3f4fbb8dbef5", '请为每章提供独立的场景细纲。')
      const scenes = row.scenes.map(value => {
        const scene = object(value, new SfForwardedCopy("/source_f7031b9aa0db417bd1e4073d",'场景'))
        const { characters, pace } = scene
        if (!Array.isArray(characters) || characters.some(name => typeof name !== 'string' || !characterNames.has(name))) {
          throw new SfProjectCopyError("/source_3bbd5e6cd8f9fc9a6aec22ef", '场景有未登记在全书人物表中的角色。')
        }
        if (!SCENE_PACES.includes(pace as ScenePace)) throw new SfProjectCopyError("/source_43e033a34d4ad86be7e97292", '场景节奏无效。')
        return {
          title: text(scene.title, new SfProjectCopyText("/source_a4e63ffb1c5a90fb4491f1f7",'场景标题')), summary: text(scene.summary, new SfProjectCopyText("/source_a75aa53593da7106b9829c8a",'场景概要')),
          location: text(scene.location, new SfProjectCopyText("/source_82505baccf09f382c53a785c",'场景地点')), conflict: text(scene.conflict, new SfProjectCopyText("/source_3db7fcbe045894b3ac07fc64",'场景冲突')),
          pace: pace as ScenePace, characters: [...new Set(characters as string[])], ...parseDetailedSceneTaskFieldsV1(scene),
        }
      })
      return { ...outlines[index], scenes }
    })
  })
}
export type BookChapterPlan = ReturnType<typeof parseBookChapters>[number]

export function bookProseInsertionPoint(draft: string) {
  const paragraphBreaks = [...draft.matchAll(/\r?\n\s*\r?\n/g)]
  const sentenceBreaks = [...draft.matchAll(/[。！？.!?]+[”’"')）]*/g)]
    .filter(match => match.index != null && Boolean(draft.slice(match.index + match[0].length).trim()))
  const lastParagraph = paragraphBreaks[paragraphBreaks.length - 1]
  const lastSentence = sentenceBreaks[sentenceBreaks.length - 1]
  const boundary = lastParagraph?.index ?? (lastSentence?.index == null ? null : lastSentence.index + lastSentence[0].length)
  if (boundary == null) return null
  return { before: draft.slice(0, boundary).trimEnd(), after: draft.slice(boundary).trimStart() }
}

export function bookProseWords(text: string) {
  return countWords(htmlToPlainText(plainTextToHtml(text)))
}

export async function parseBookMemory(raw: string, chapterHtml: string, chapterId: number, generatedAt: number) {
  const memory = parseChapterMemoryOutput({
    raw, chapterId, normalizedText: normalizeChapterText(chapterHtml), sourceTextHash: await hashChapterText(chapterHtml), generatedAt,
  })
  if (!memory?.handoff.finalScene.lastAction || !memory.handoff.evidenceQuotes.length) {
    throw new SfProjectCopyError("/source_51e6beaeca308e1fe815d73b", '章节交接记忆需要最后动作和可在正文定位的逐字引文。')
  }
  return memory
}

export type BookContinuity = Pick<Awaited<ReturnType<typeof parseBookMemory>>, 'summary' | 'handoff'>
type PriorChapter = { number: number; text: string; memory: BookContinuity }

export function bookContinuityContext(prior: readonly PriorChapter[], names: readonly string[], locale?: LangCode) {
  const previous = prior[prior.length - 1]
  if (!previous) return ''
  const recent = prior.slice(-3)
  // Select the most recent evidence for the characters in this scene, even across volumes.
  const outstanding = new Set(names)
  const relevant: PriorChapter[] = []
  for (let index = prior.length - 1; index >= 0 && outstanding.size; index--) {
    const chapter = prior[index]
    const handoff = chapter.memory.handoff
    const facts = [...handoff.finalScene.activeCharacters, ...handoff.stateChanges, ...handoff.knowledgeChanges, ...handoff.commitments]
    const matched = [...outstanding].filter(name => facts.some(fact => fact.includes(name)))
    if (matched.length) relevant.push(chapter)
    for (const name of matched) outstanding.delete(name)
  }
  const selected = [...new Set([...recent, ...relevant])].sort((a, b) => a.number - b.number)
  return [
    sfMainText(locale,"/source_67523409e269b6dad9a7ab8e",'【已写章节的交接与长程记忆】'),
    ...selected.map(row => ((sfMainP0,sfMainP1)=>sfMainText(locale,"/source_02e9c5a5d5d40944e35f4a65",`第 ${sfMainP0} 章 ${sfMainP1}`,{p0:sfMainP0,p1:sfMainP1}))(`${(row.number)}`,`${([row.memory.summary, ...formatHandoff(row.memory.handoff)].join('\n'))}`)),
    sfMainText(locale,"/source_d002ace076e380524374956e",'【上一章实际结尾】'), Array.from(previous.text).slice(-1600).join(''),
  ].join('\n\n')
}
