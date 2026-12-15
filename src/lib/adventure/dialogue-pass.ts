import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { ProductProductionBriefV3 } from '../types'
import type { TextAdventureCastBibleArtifactV1 } from './production-artifacts-v2'
import type { TextAdventureSceneScriptBundleArtifactV1 } from './scene-script'

const STABLE_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_a70dad96122554df23a49bf4", `[text-adventure-dialogue-pass] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exactKeys(value: Record<string, unknown>, expected: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const normalized = [...expected].sort()
  if (actual.length !== normalized.length || normalized.some((key, index) => key !== actual[index])) {
    fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_2a52cd0a556e5a8ec27b22e8",`${sfDetailP02} 字段不精确:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
  }
}

function array(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): unknown[] {
  if (!Array.isArray(value) || value.length < minimum || value.length > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_8e3231629b05b4c3482cf1b0",`${sfDetailP03} 数量无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 20_000): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP04} 无效`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return value.trim().normalize('NFC')
}

function key(value: unknown, label: string | SfProjectCopyFragment): string {
  const parsed = text(value, label, 200)
  if (!STABLE_KEY.test(parsed)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_0efe6b06abd8fcb0c703451f",`${sfDetailP05} 不是稳定 key`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return parsed
}

function enumValue<T extends string>(value: unknown, allowed: readonly T[], label: string | SfProjectCopyFragment): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_4cf67ba1216c2dd752c87a4f",`${sfDetailP06} 枚举无效`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value as T
}

export const TEXT_ADVENTURE_DIALOGUE_ISSUES_V1 = [
  'none', 'voice-collapse', 'knowledge-breach', 'exposition', 'no-subtext',
  'emotion-label', 'unnatural', 'mixed-language', 'continuity', 'player-intent',
] as const
export type TextAdventureDialogueIssueV1 = typeof TEXT_ADVENTURE_DIALOGUE_ISSUES_V1[number]

export interface TextAdventureDialoguePassArtifactV1 {
  schema: 'storyforge.text-adventure-dialogue-pass-artifact'
  version: 1
  actKey: string
  characterAssessments: Array<{
    characterKey: string
    voiceDistinctness: 'strong' | 'adequate'
    knowledgeBoundary: 'passed'
    notes: string
  }>
  beatReviews: Array<{
    beatKey: string
    speakerKey: string
    verdict: 'keep' | 'revise'
    issueTags: TextAdventureDialogueIssueV1[]
    rationale: string
    revisedText: string
  }>
  choiceReviews: Array<{
    choiceKey: string
    verdict: 'keep' | 'revise'
    issueTags: TextAdventureDialogueIssueV1[]
    rationale: string
    revisedText: string
    revisedDescription: string
  }>
  summary: string
}

interface DialogueBeatInputV1 {
  beatKey: string
  speakerKey: string
  text: string
}

interface ChoiceInputV1 {
  choiceKey: string
  text: string
  description: string
}

function collectDialogueInputs(bundles: readonly TextAdventureSceneScriptBundleArtifactV1[]): {
  beats: DialogueBeatInputV1[]
  choices: ChoiceInputV1[]
} {
  const beats = bundles.flatMap(bundle => [
    ...bundle.scenes.flatMap(scene => scene.beats),
    ...bundle.endings.flatMap(ending => ending.beats),
  ]).filter(beat => beat.kind === 'dialogue').map(beat => ({
    beatKey: beat.beatKey,
    speakerKey: beat.speakerKey!,
    text: beat.text,
  }))
  const choices = bundles.flatMap(bundle => bundle.choices).map(choice => ({
    choiceKey: choice.choiceKey,
    text: choice.text,
    description: choice.description,
  }))
  if (new Set(beats.map(beat => beat.beatKey)).size !== beats.length) fail(new SfProjectCopyText("/source_2821af9c22432ab691769c3b",'输入对白 beatKey 重复'))
  if (new Set(choices.map(choice => choice.choiceKey)).size !== choices.length) fail(new SfProjectCopyText("/source_0c4c1a380da29bcc8992a3f6",'输入 choiceKey 重复'))
  return { beats, choices }
}

function issueTags(value: unknown, label: string | SfProjectCopyFragment): TextAdventureDialogueIssueV1[] {
  const parsed = array(value, label, 1, TEXT_ADVENTURE_DIALOGUE_ISSUES_V1.length).map((item, index) => (
    enumValue(item, TEXT_ADVENTURE_DIALOGUE_ISSUES_V1, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
  ))
  if (new Set(parsed).size !== parsed.length) fail(((sfDetailP07)=>new SfProjectCopyText("/source_6415046bc7bd352d121bb35d",`${sfDetailP07} 不允许重复`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return parsed
}

function canonicalReviewRationale(
  locale: LangCode | undefined,
  rationale: string,
  suppliedIssueTags: TextAdventureDialogueIssueV1[],
  verdict: 'keep' | 'revise',
): string {
  if (verdict === 'revise' || suppliedIssueTags.every(tag => tag === 'none')) return rationale
  const unresolved = suppliedIssueTags.filter(tag => tag !== 'none')
  const tags = unresolved.join(!locale || locale === 'zh-CN' ? '、' : ', ')
  const suffix = formatProjectCopyText(locale, '/source_e0a018990c9983a6f1d66f45',
    `（输入标记 ${tags}，但未产生有效改写；规则保留冻结原文并交由独立质量门复验。）`, { p0: tags })
  return `${rationale.slice(0, Math.max(0, 2_000 - suffix.length))}${suffix}`
}

function normalizedDialogueCopyText(value: string): string {
  return value.normalize('NFC').replace(/[\p{P}\p{S}\s]/gu, '').toLocaleLowerCase()
}

function dialogueTextContainsCopy(left: string, right: string): boolean {
  const normalizedLeft = normalizedDialogueCopyText(left)
  const normalizedRight = normalizedDialogueCopyText(right)
  const shorter = normalizedLeft.length <= normalizedRight.length ? normalizedLeft : normalizedRight
  const longer = shorter === normalizedLeft ? normalizedRight : normalizedLeft
  return Array.from(shorter).length >= 14 && longer.includes(shorter)
}

export function parseTextAdventureDialoguePassArtifactV1(input: {
  value: unknown
  brief: ProductProductionBriefV3
  cast: TextAdventureCastBibleArtifactV1
  bundles: readonly TextAdventureSceneScriptBundleArtifactV1[]
}): TextAdventureDialoguePassArtifactV1 {
  if (input.brief.intent.productType !== 'text-adventure' || !input.brief.textAdventure) {
    fail(new SfProjectCopyText("/source_bfa150d9150211c4ae14bd1f",'对白审校只允许文字冒险产品'))
  }
  const locale = input.brief.instructionLocale
  const row = record(input.value, 'dialoguePass')
  const ordinalCompact = row.reviewedBeatCount !== undefined
    || row.reviewedChoiceCount !== undefined
    || row.reviewedCharacterCount !== undefined
  const keyCompact = row.keptBeatKeys !== undefined || row.keptChoiceKeys !== undefined
  if (ordinalCompact && keyCompact) fail(new SfProjectCopyText("/source_da07a8501561bd21c365ba40",'不得混用序号差量与 key 差量协议'))
  const compact = ordinalCompact || keyCompact
  exactKeys(row, ordinalCompact ? [
    'schema', 'version', 'actKey', 'reviewedCharacterCount', 'reviewedBeatCount',
    'reviewedChoiceCount', 'beatReviews', 'choiceReviews',
  ] : [
    'schema', 'version', 'actKey', 'characterAssessments', 'beatReviews', 'choiceReviews', 'summary',
    ...(keyCompact ? ['keptBeatKeys', 'keptChoiceKeys'] : []),
  ], 'dialoguePass')
  if (row.schema !== 'storyforge.text-adventure-dialogue-pass-artifact' || row.version !== 1) {
    fail(new SfProjectCopyText("/source_00920381aafef827334f70de",'dialoguePass schema/version 无效'))
  }
  const source = collectDialogueInputs(input.bundles)
  if (input.bundles.length !== 1) fail(new SfProjectCopyText("/source_4e7664670f72ef8a2bfd5114",'单次对白审校必须精确绑定一个幕'))
  const actKey = key(row.actKey, 'actKey')
  if (actKey !== input.bundles[0].actKey) fail(((sfDetailP08)=>new SfProjectCopyText("/source_5c62b9adfa24f38ee0f72444",`actKey 必须为 ${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(input.bundles[0].actKey)))
  const castByKey = new Map(input.cast.characters.map(character => [character.key, character]))
  const usedSpeakerKeys = [...new Set(source.beats.map(beat => beat.speakerKey))].sort()
  if (usedSpeakerKeys.some(characterKey => !castByKey.has(characterKey))) fail(new SfProjectCopyText("/source_8d41818b04e4c03a4bd3fa4f",'输入对白引用未知角色'))
  if (ordinalCompact) {
    if (row.reviewedCharacterCount !== usedSpeakerKeys.length) {
      fail(((sfDetailP09)=>new SfProjectCopyText("/source_933d8b93882b680e0b1292e7",`reviewedCharacterCount 必须为 ${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(usedSpeakerKeys.length)))
    }
    if (row.reviewedBeatCount !== source.beats.length) {
      fail(((sfDetailP010)=>new SfProjectCopyText("/source_bdc840f6d18e907c75916614",`reviewedBeatCount 必须为 ${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(source.beats.length)))
    }
    if (row.reviewedChoiceCount !== source.choices.length) {
      fail(((sfDetailP011)=>new SfProjectCopyText("/source_7d4d837f49af35a85e0ef049",`reviewedChoiceCount 必须为 ${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(source.choices.length)))
    }
  }

  const characterAssessments: TextAdventureDialoguePassArtifactV1['characterAssessments'] = ordinalCompact
    ? usedSpeakerKeys.map(characterKey => ({
        characterKey,
        voiceDistinctness: 'adequate',
        knowledgeBoundary: 'passed',
        notes: formatProjectCopyText(locale, '/source_329b350e7345cdf599854c01', '已纳入本幕全量逐项审校；最终声音差异由独立叙事质量门复验。'),
      }))
    : (() => {
        const parsed = array(
          row.characterAssessments,
          'characterAssessments',
          usedSpeakerKeys.length,
          usedSpeakerKeys.length,
        ).map((value, index) => {
          const item = record(value, `characterAssessments[${index}]`)
          exactKeys(item, [
            'characterKey', 'voiceDistinctness', 'knowledgeBoundary', 'notes',
          ], `characterAssessments[${index}]`)
          const characterKey = key(item.characterKey, `characterAssessments[${index}].characterKey`)
          if (!usedSpeakerKeys.includes(characterKey)) fail(((sfDetailP012)=>new SfProjectCopyText("/source_8e3cd947c05000f510d1bf2a",`characterAssessments[${sfDetailP012}] 引用未使用角色`,{p0:sfDetailP012}))(sfCopyParameter(index)))
          return {
            characterKey,
            voiceDistinctness: enumValue(
              item.voiceDistinctness,
              ['strong', 'adequate'] as const,
              `characterAssessments[${index}].voiceDistinctness`,
            ),
            knowledgeBoundary: enumValue(
              item.knowledgeBoundary,
              ['passed'] as const,
              `characterAssessments[${index}].knowledgeBoundary`,
            ),
            notes: text(item.notes, `characterAssessments[${index}].notes`, 2_000),
          }
        })
        if (new Set(parsed.map(item => item.characterKey)).size !== usedSpeakerKeys.length) {
          fail(new SfProjectCopyText("/source_af4bf9884a672fb3b0b6e41a",'characterAssessments 缺少或重复角色'))
        }
        const assessmentByKey = new Map(parsed.map(item => [item.characterKey, item]))
        return usedSpeakerKeys.map(characterKey => assessmentByKey.get(characterKey)!)
      })()

  const sourceBeatByKey = new Map(source.beats.map(beat => [beat.beatKey, beat]))
  const expectedBeatKeys = source.beats.map(beat => beat.beatKey).sort()
  const parsedBeatReviews = array(
    row.beatReviews, 'beatReviews', compact ? 0 : expectedBeatKeys.length, expectedBeatKeys.length,
  )
    .map((value, index) => {
      const item = record(value, `beatReviews[${index}]`)
      exactKeys(item, [
        ...(ordinalCompact ? ['beatOrdinal'] : ['beatKey', 'speakerKey', 'verdict']),
        'issueTags', 'rationale',
        ...(item.revisedText === undefined ? [] : ['revisedText']),
      ], `beatReviews[${index}]`)
      const sourceBeat = ordinalCompact
        ? source.beats[(typeof item.beatOrdinal === 'number' && Number.isInteger(item.beatOrdinal)
          ? item.beatOrdinal : 0) - 1]
        : sourceBeatByKey.get(key(item.beatKey, `beatReviews[${index}].beatKey`))
      if (!sourceBeat) fail(((sfDetailP013)=>new SfProjectCopyText("/source_f036c01e74b3f0bde801d1a5",`beatReviews[${sfDetailP013}] 引用未知对白序号或 key`,{p0:sfDetailP013}))(sfCopyParameter(index)))
      const beatKey = sourceBeat.beatKey
      const speakerKey = ordinalCompact
        ? sourceBeat.speakerKey
        : key(item.speakerKey, `beatReviews[${index}].speakerKey`)
      if (speakerKey !== sourceBeat.speakerKey) fail(((sfDetailP014)=>new SfProjectCopyText("/source_2260e5718dc83b14186d0721",`${sfDetailP014} speakerKey 不得改写`,{p0:sfDetailP014}))(sfCopyParameter(beatKey)))
      const requestedVerdict = ordinalCompact ? 'revise' as const : enumValue(
        item.verdict, ['keep', 'revise'] as const, `beatReviews[${index}].verdict`,
      )
      if (compact && requestedVerdict !== 'revise') fail(((sfDetailP015)=>new SfProjectCopyText("/source_9450f1595ad0c63e6281d3fa",`beatReviews[${sfDetailP015}] 差量协议只接受 revise`,{p0:sfDetailP015}))(sfCopyParameter(index)))
      // `keep` is the authoritative decision; project the frozen source text
      // even when a provider leaves the redundant revisedText empty or copies
      // a slightly altered duplicate. An incomplete revision is downgraded to
      // a flagged keep so the independent quality gate can block it honestly.
      const revisedText = requestedVerdict === 'keep'
        ? sourceBeat.text
        : (typeof item.revisedText === 'string' && item.revisedText.trim()
            ? text(item.revisedText, `beatReviews[${index}].revisedText`)
            : sourceBeat.text)
      const noOpRevision = requestedVerdict === 'revise' && revisedText === sourceBeat.text
      const verdict = noOpRevision ? 'keep' as const : requestedVerdict
      const suppliedIssueTags = issueTags(item.issueTags, `beatReviews[${index}].issueTags`)
      if (requestedVerdict === 'revise' && suppliedIssueTags.includes('none')) {
        fail(((sfDetailP016)=>new SfProjectCopyText("/source_a2cd2656bd936855a24ead2d",`beatReviews[${sfDetailP016}].issueTags revise 不得使用 none`,{p0:sfDetailP016}))(sfCopyParameter(index)))
      }
      const rationale = text(item.rationale, `beatReviews[${index}].rationale`, 2_000)
      return {
        beatKey,
        speakerKey,
        verdict,
        // Canonical artifacts must be parse-idempotent: a keep can only carry
        // `none`. Preserve unresolved provider evidence in rationale instead
        // of emitting the former invalid keep + issueTags combination.
        issueTags: verdict === 'keep'
          ? ['none'] as TextAdventureDialogueIssueV1[] : suppliedIssueTags,
        rationale: canonicalReviewRationale(locale, rationale, suppliedIssueTags, verdict),
        revisedText,
      }
    })
  if (new Set(parsedBeatReviews.map(item => item.beatKey)).size !== parsedBeatReviews.length) {
    fail(new SfProjectCopyText("/source_cca353b85f2bb81eaa82ca10",'beatReviews 重复对白'))
  }
  const keptBeatKeys = keyCompact
    ? array(row.keptBeatKeys, 'keptBeatKeys', 0, expectedBeatKeys.length)
      .map((value, index) => key(value, `keptBeatKeys[${index}]`))
    : []
  if (new Set(keptBeatKeys).size !== keptBeatKeys.length
    || keptBeatKeys.some(beatKey => !sourceBeatByKey.has(beatKey))) fail(new SfProjectCopyText("/source_4d50c6c65be01a26649461ac",'keptBeatKeys 含重复或未知对白'))
  if (!ordinalCompact) {
    const coveredBeatKeys = [...keptBeatKeys, ...parsedBeatReviews.map(item => item.beatKey)].sort()
    if (coveredBeatKeys.length !== expectedBeatKeys.length
      || coveredBeatKeys.some((beatKey, index) => beatKey !== expectedBeatKeys[index])) {
      fail(keyCompact ? new SfForwardedCopy("/source_fb81338b66195b2906b626d5",'keptBeatKeys + beatReviews 未严格覆盖全部对白') : new SfForwardedCopy("/source_9ccbbe252009bd6d946bc702",'beatReviews 缺少或重复对白'))
    }
  }
  const beatReviewByKey = new Map(parsedBeatReviews.map(item => [item.beatKey, item]))
  let beatReviews = expectedBeatKeys.map(beatKey => beatReviewByKey.get(beatKey) ?? {
    beatKey,
    speakerKey: sourceBeatByKey.get(beatKey)!.speakerKey,
    verdict: 'keep' as const,
    issueTags: ['none'] as TextAdventureDialogueIssueV1[],
    rationale: formatProjectCopyText(locale, '/source_aa70a472f674981d6325e44b', '已逐条审校并保留冻结原文。'),
    revisedText: sourceBeatByKey.get(beatKey)!.text,
  })
  // Dialogue Editor owns wording, never dialogue identity. A frequent model
  // failure is to copy an entire line from another character while the
  // deterministic source speakerKey remains unchanged. Preserve the valid
  // frozen source for every offending revision instead of making an optional
  // wording pass deadlock the whole Build. Pre-existing scene defects remain
  // visible to the independent quality gate and are repaired by Scene Writer.
  const rejectedCopyBeatKeys = new Set<string>()
  for (let leftIndex = 0; leftIndex < beatReviews.length; leftIndex += 1) {
    const left = beatReviews[leftIndex]
    const leftSource = sourceBeatByKey.get(left.beatKey)!
    for (let rightIndex = leftIndex + 1; rightIndex < beatReviews.length; rightIndex += 1) {
      const right = beatReviews[rightIndex]
      if (left.speakerKey === right.speakerKey) continue
      const rightSource = sourceBeatByKey.get(right.beatKey)!
      const sourceAlreadyCopied = dialogueTextContainsCopy(leftSource.text, rightSource.text)
      const revisedCopied = dialogueTextContainsCopy(left.revisedText, right.revisedText)
      if (revisedCopied && !sourceAlreadyCopied) {
        if (left.revisedText !== leftSource.text) rejectedCopyBeatKeys.add(left.beatKey)
        if (right.revisedText !== rightSource.text) rejectedCopyBeatKeys.add(right.beatKey)
      }
    }
  }
  if (rejectedCopyBeatKeys.size > 0) {
    beatReviews = beatReviews.map(review => {
      if (!rejectedCopyBeatKeys.has(review.beatKey)) return review
      const sourceBeat = sourceBeatByKey.get(review.beatKey)!
      const suffix = formatProjectCopyText(locale, '/source_df85f6ad9e9d374002cfd380', '（该改写与另一说话人的对白发生整句复制；规则已拒绝改写并保留冻结原文。）')
      return {
        ...review,
        verdict: 'keep' as const,
        issueTags: ['none'] as TextAdventureDialogueIssueV1[],
        rationale: `${review.rationale.slice(0, Math.max(0, 2_000 - suffix.length))}${suffix}`,
        revisedText: sourceBeat.text,
      }
    })
  }
  // A canonicalized artifact must never retain a newly introduced
  // cross-speaker copy, even if future changes alter the rejection projection.
  for (let leftIndex = 0; leftIndex < beatReviews.length; leftIndex += 1) {
    const left = beatReviews[leftIndex]
    const leftSource = sourceBeatByKey.get(left.beatKey)!
    for (let rightIndex = leftIndex + 1; rightIndex < beatReviews.length; rightIndex += 1) {
      const right = beatReviews[rightIndex]
      if (left.speakerKey === right.speakerKey) continue
      const rightSource = sourceBeatByKey.get(right.beatKey)!
      if (dialogueTextContainsCopy(left.revisedText, right.revisedText)
        && !dialogueTextContainsCopy(leftSource.text, rightSource.text)) {
        fail(((sfDetailP017,sfDetailP12)=>new SfProjectCopyText("/source_30b1becd1b90cdaf8dff5dcb",`${sfDetailP017} 与 ${sfDetailP12} 不得在不同 speakerKey 之间复制对白`,{p0:sfDetailP017,p1:sfDetailP12}))(sfCopyParameter(left.beatKey),sfCopyParameter(right.beatKey)))
      }
    }
  }

  const sourceChoiceByKey = new Map(source.choices.map(choice => [choice.choiceKey, choice]))
  const expectedChoiceKeys = source.choices.map(choice => choice.choiceKey).sort()
  const parsedChoiceReviews = array(
    row.choiceReviews, 'choiceReviews', compact ? 0 : expectedChoiceKeys.length, expectedChoiceKeys.length,
  )
    .map((value, index) => {
      const item = record(value, `choiceReviews[${index}]`)
      exactKeys(item, [
        ...(ordinalCompact ? ['choiceOrdinal'] : ['choiceKey', 'verdict']),
        'issueTags', 'rationale',
        ...(item.revisedText === undefined ? [] : ['revisedText']),
        ...(item.revisedDescription === undefined ? [] : ['revisedDescription']),
      ], `choiceReviews[${index}]`)
      const sourceChoice = ordinalCompact
        ? source.choices[(typeof item.choiceOrdinal === 'number' && Number.isInteger(item.choiceOrdinal)
          ? item.choiceOrdinal : 0) - 1]
        : sourceChoiceByKey.get(key(item.choiceKey, `choiceReviews[${index}].choiceKey`))
      if (!sourceChoice) fail(((sfDetailP018)=>new SfProjectCopyText("/source_fb1204457a60618d5320854e",`choiceReviews[${sfDetailP018}] 引用未知选择序号或 key`,{p0:sfDetailP018}))(sfCopyParameter(index)))
      const choiceKey = sourceChoice.choiceKey
      const requestedVerdict = ordinalCompact ? 'revise' as const : enumValue(
        item.verdict, ['keep', 'revise'] as const, `choiceReviews[${index}].verdict`,
      )
      if (compact && requestedVerdict !== 'revise') fail(((sfDetailP019)=>new SfProjectCopyText("/source_af940f3bd6365a0096fa3197",`choiceReviews[${sfDetailP019}] 差量协议只接受 revise`,{p0:sfDetailP019}))(sfCopyParameter(index)))
      const revisedText = requestedVerdict === 'keep'
        ? sourceChoice.text
        : (typeof item.revisedText === 'string' && item.revisedText.trim()
            ? text(item.revisedText, `choiceReviews[${index}].revisedText`, 240)
            : sourceChoice.text)
      const revisedDescription = requestedVerdict === 'keep'
        ? sourceChoice.description
        : (typeof item.revisedDescription === 'string' && item.revisedDescription.trim()
            ? text(item.revisedDescription, `choiceReviews[${index}].revisedDescription`, 1_000)
            : sourceChoice.description)
      const unchanged = revisedText === sourceChoice.text && revisedDescription === sourceChoice.description
      const verdict = requestedVerdict === 'revise' && unchanged ? 'keep' as const : requestedVerdict
      const suppliedIssueTags = issueTags(item.issueTags, `choiceReviews[${index}].issueTags`)
      if (requestedVerdict === 'revise' && suppliedIssueTags.includes('none')) {
        fail(((sfDetailP020)=>new SfProjectCopyText("/source_9cacbc307838db6aed318210",`choiceReviews[${sfDetailP020}].issueTags revise 不得使用 none`,{p0:sfDetailP020}))(sfCopyParameter(index)))
      }
      const rationale = text(item.rationale, `choiceReviews[${index}].rationale`, 2_000)
      return {
        choiceKey,
        verdict,
        issueTags: verdict === 'keep'
          ? ['none'] as TextAdventureDialogueIssueV1[] : suppliedIssueTags,
        rationale: canonicalReviewRationale(locale, rationale, suppliedIssueTags, verdict),
        revisedText,
        revisedDescription,
      }
    })
  if (new Set(parsedChoiceReviews.map(item => item.choiceKey)).size !== parsedChoiceReviews.length) {
    fail(new SfProjectCopyText("/source_801414ac2ab30f8b669e6d1d",'choiceReviews 重复选择'))
  }
  const keptChoiceKeys = keyCompact
    ? array(row.keptChoiceKeys, 'keptChoiceKeys', 0, expectedChoiceKeys.length)
      .map((value, index) => key(value, `keptChoiceKeys[${index}]`))
    : []
  if (new Set(keptChoiceKeys).size !== keptChoiceKeys.length
    || keptChoiceKeys.some(choiceKey => !sourceChoiceByKey.has(choiceKey))) {
    fail(new SfProjectCopyText("/source_fae100063206cd8ede114568",'keptChoiceKeys 含重复或未知选择'))
  }
  if (!ordinalCompact) {
    const coveredChoiceKeys = [...keptChoiceKeys, ...parsedChoiceReviews.map(item => item.choiceKey)].sort()
    if (coveredChoiceKeys.length !== expectedChoiceKeys.length
      || coveredChoiceKeys.some((choiceKey, index) => choiceKey !== expectedChoiceKeys[index])) {
      fail(keyCompact ? new SfForwardedCopy("/source_7329d47af993d7ade8e02a0a",'keptChoiceKeys + choiceReviews 未严格覆盖全部选择') : new SfForwardedCopy("/source_b764b007a23dd172b33fa0f3",'choiceReviews 缺少或重复选择'))
    }
  }
  const choiceReviewByKey = new Map(parsedChoiceReviews.map(item => [item.choiceKey, item]))
  const choiceReviews = expectedChoiceKeys.map(choiceKey => choiceReviewByKey.get(choiceKey) ?? {
    choiceKey,
    verdict: 'keep' as const,
    issueTags: ['none'] as TextAdventureDialogueIssueV1[],
    rationale: formatProjectCopyText(locale, '/source_aa70a472f674981d6325e44b', '已逐条审校并保留冻结原文。'),
    revisedText: sourceChoiceByKey.get(choiceKey)!.text,
    revisedDescription: sourceChoiceByKey.get(choiceKey)!.description,
  })

  const revisedBeats = beatReviews.filter(review => review.verdict === 'revise').length
  const revisedChoices = parsedChoiceReviews.filter(review => review.verdict === 'revise').length
  return {
    schema: 'storyforge.text-adventure-dialogue-pass-artifact',
    version: 1,
    actKey,
    characterAssessments,
    beatReviews,
    choiceReviews,
    summary: ordinalCompact
      ? formatProjectCopyText(locale, '/source_47189e52f887ff14d72c6177',
          `已逐项审校 ${source.beats.length} 条对白与 ${source.choices.length} 个玩家选择；实际修订 ${revisedBeats} 条对白、${revisedChoices} 个选择，未完成的修订建议保留问题标签供独立质量门复验。`,
          { p0: source.beats.length, p1: source.choices.length, p2: revisedBeats, p3: revisedChoices })
      : text(row.summary, 'summary', 4_000),
  }
}

export function applyTextAdventureDialoguePassV1(input: {
  bundles: readonly TextAdventureSceneScriptBundleArtifactV1[]
  dialoguePass: TextAdventureDialoguePassArtifactV1
}): TextAdventureSceneScriptBundleArtifactV1[] {
  const beatByKey = new Map(input.dialoguePass.beatReviews.map(review => [review.beatKey, review]))
  const choiceByKey = new Map(input.dialoguePass.choiceReviews.map(review => [review.choiceKey, review]))
  return input.bundles.map(bundle => ({
    ...bundle,
    scenes: bundle.scenes.map(scene => ({
      ...scene,
      beats: scene.beats.map(beat => beat.kind === 'dialogue'
        ? { ...beat, text: beatByKey.get(beat.beatKey)!.revisedText }
        : { ...beat }),
    })),
    choices: bundle.choices.map(choice => ({
      ...choice,
      text: choiceByKey.get(choice.choiceKey)!.revisedText,
      description: choiceByKey.get(choice.choiceKey)!.revisedDescription,
    })),
    endings: bundle.endings.map(ending => ({
      ...ending,
      beats: ending.beats.map(beat => beat.kind === 'dialogue'
        ? { ...beat, text: beatByKey.get(beat.beatKey)!.revisedText }
        : { ...beat }),
    })),
  }))
}
