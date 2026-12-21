import { projectCopyParts } from '../../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError2 } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfMainConcatError } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import Dexie from 'dexie'
import { contentRevisionTableSpecsV1 } from '../../authoring/content-revision'
import { flushPendingEditsV1 } from '../../authoring/pending-edit-coordinator'
import { db } from '../../db/schema'
import { BOOK_DESIGN_TARGETS } from '../../longform/book-draft-fields'
import { adoptionSkipReason, adoptionTypeFailure, adopt, adoptionTransactionTablesV1 } from '../../registry/adopt'
import type { AdoptInput } from '../../registry/types'
import { readStoryCoreIntentSnapshotV1, storyArcIntentProjectionMetadataV1 } from '../../storyline/intent-projection'
import type { Chapter, Character, OutlineNode, StoryArc } from '../../types'
import { stringifyStages } from '../../types/story-arc'
import { countWords, htmlToPlainText, plainTextToHtml } from '../../utils/html'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../../workspace/scope'
import { readVerifiedAgentRunInTransactionV1 } from './event-store'
import { hashCanonicalValue } from './hash'
import {
  acceptBookReceiptInTransactionV1, assertBookFreshV1, BOOK_REVIEW_STEP, bookRevisionV1, certifyBookContentV1, readBookContentV1, readBookRootV1,
  type BookCommitAuthority, type BookOperationProof,
} from './longform-book-durable'
import { appendLongformDraftEventInTransactionV1 } from './longform-draft-adoption'
import { isImportedDraft, longformDraftOperationFingerprintV1, withLongformDraftLockV1, type LongformDraftTarget } from './longform-draft-durable'

async function writeBookRow(target: LongformDraftTarget, input: Pick<AdoptInput, 'target' | 'mode' | 'data' | 'recordId' | 'compareAndSet'>) {
  const result = await Dexie.Promise.resolve(adopt({
    ...input, scope: target.scope, projectId: target.scope.projectId, worldGroupId: target.worldGroupId,
  }))
  const id = result.written[0]?.id
  if (id == null || result.written.length !== 1 || result.unknown.length || result.skipped.length || result.fkErrors.length || result.typeErrors.length) {
    const detail = adoptionSkipReason(result.skipped[0]) ?? adoptionTypeFailure(result.typeErrors[0]) ?? result.unknown.join('、')
    throw ((sfMainDiagP0,sfMainDiagP1)=>new SfMainConcatError("/source_a3115e364a9b77243c2a1694", `全书采纳未能保存 ${sfMainDiagP0}，已回滚。${sfMainDiagP1}`, {p0:sfMainDiagP0,p1:sfMainDiagP1}))(`${(input.target)}`,detail ? projectCopyParts([' ', detail]) : '')
  }
  return id
}

async function fillMissingFields(
  target: LongformDraftTarget, table: 'worldviews' | 'histories' | 'storyCores', candidate: Record<string, unknown>,
) {
  const isStory = table === 'storyCores'
  const rows = await readOwnedRows<Record<string, unknown>>(target.scope, table, { owner: isStory ? 'work' : 'world' })
  const existing = rows.find(row => isStory || (row.worldGroupId ?? null) === target.worldGroupId)
  const data = Object.fromEntries(Object.entries(candidate).filter(([field]) =>
    existing?.[field] == null || (typeof existing[field] === 'string' && !existing[field].trim())))
  if (!Object.keys(data).length) return existing
  const id = await writeBookRow(target, { target: table, mode: 'replace', data })
  const row = await db[table].get(id)
  if (!row || !await assertRecordInScope(target.scope, table, row, { owner: isStory ? 'work' : 'world' })
    || Object.entries(data).some(([field, value]) => JSON.stringify((row as unknown as Record<string, unknown>)[field]) !== JSON.stringify(value))) {
    throw new SfProjectCopyError("/source_a40c19e1e38b2630b5672366", '全书设定的正式写入未通过回读。')
  }
  return row
}

function uniqueVolumeTitle(title: string, used: Set<string>) {
  let available = title
  for (let suffix = 2; used.has(available); suffix++) available = title + ' ' + suffix
  used.add(available)
  return available
}

export async function adoptLongformBookV1(target: LongformDraftTarget, runId: number, visibleHash: string, authority?: BookCommitAuthority) {
  return withLongformDraftLockV1(target, async () => {
    await flushPendingEditsV1()
    const { scope } = target
    const { root, setup } = await readBookRootV1(target, runId)
    if (!setup?.local) throw new SfProjectCopyError("/source_36bf0dd20ff4a1b0bbb5e6b4", '该历史全书初稿没有本机采纳授权。')
    const content = await readBookContentV1(target, root, setup)
    const last = content.volumes[content.volumes.length - 1]?.snapshot
    const candidate = last?.projection.steps[BOOK_REVIEW_STEP]?.candidateHash
    if (!last || isImportedDraft(last) || !candidate || candidate !== visibleHash) throw new SfProjectCopyError("/source_5fddf3ad3449f0c9c0ead1a8", '请重新打开全书初稿并核对后采纳。')
    if (authority && await bookRevisionV1(root, last) !== authority.expectedRevision) throw new SfProjectCopyError2("/source_99ef30f88719e91b651a6cca", '全书初稿状态已改变，请刷新。')
    if (last.projection.state === 'completed') return
    if (last.projection.state !== 'awaiting_confirmation' || !content.design.foundation) throw new SfProjectCopyError("/source_fbfd3275347f952d4f0ffdd6", '全书初稿当前无法采纳。')
    const proof = await certifyBookContentV1(content, setup)
    if (candidate !== proof.hash) throw new SfProjectCopyError("/source_90670715c9f6fd976359eb86", '全书候选已变化，请重新核对。')
    const { authorization } = setup
    const { foundation } = content.design
    const intentHash = await hashCanonicalValue({ candidate, runId, targetWords: authorization.targetWords, scope })
    const fingerprint = authority && await longformDraftOperationFingerprintV1(authority.operationId)

    return db.transaction('rw', scopeTransactionTables(
      db.worldGroups, db.agentConversations, db.agentEvents, db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints,
      ...[...BOOK_DESIGN_TARGETS.map(row => row.table), 'chapters'].flatMap(table => adoptionTransactionTablesV1(table, undefined, { callerOwned: true })),
      ...contentRevisionTableSpecsV1().map(spec => spec.table),
    ), async transaction => {
      await authority?.assertAuthority(transaction)
      let current = await readVerifiedAgentRunInTransactionV1(scope, last.run.id)
      if (current.projection.lastSequence !== last.projection.lastSequence) throw new SfProjectCopyError("/source_99ef30f88719e91b651a6cca", '全书初稿状态已改变，请刷新。')
      await assertBookFreshV1(target, authorization)
      current = await appendLongformDraftEventInTransactionV1(target, current, 'confirmation.recorded',
        { stepId: BOOK_REVIEW_STEP, candidateHash: candidate, decision: 'adopt' })
      current = await appendLongformDraftEventInTransactionV1(target, current, 'adoption.started',
        { stepId: BOOK_REVIEW_STEP, candidateHash: candidate, intentHash })
      const work = await db.works.get(scope.workId)
      if (!work) throw new SfProjectCopyError("/source_753eba1d21d683d43f795ccc", '原作品已失效。')
      const workPatch = {
        ...(!work.title.trim() ? { title: foundation.title } : {}),
        ...(!work.description?.trim() ? { description: foundation.storyCore.logline } : {}),
        ...(work.targetWordCount < authorization.targetWords ? { targetWordCount: authorization.targetWords } : {}),
      }
      if (Object.keys(workPatch).length) await writeBookRow(target, { target: 'works', mode: 'replace', recordId: scope.workId, data: workPatch })
      const world = await fillMissingFields(target, 'worldviews', foundation.worldview)
      const history = await fillMissingFields(target, 'histories', foundation.history)
      const story = await fillMissingFields(target, 'storyCores', foundation.storyCore)

      const characters = await readOwnedRows<Character>(scope, 'characters', { owner: 'world' })
      const characterIds = new Map<string, number>()
      for (const character of foundation.characters) {
        const byName = characters.filter(row => row.name === character.name)
        const matched = byName.find(row => (row.homeWorldGroupId ?? null) === target.worldGroupId)
          ?? byName.find(row => row.isCrossWorld === true)
        const id = matched?.id ?? await writeBookRow(target, { target: 'characters', mode: 'add', data: character })
        characterIds.set(character.name, id)
      }
      const nodes = await readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' })
      const oldChapters = await readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' })
      const oldVolumes = nodes.filter(node => node.type === 'volume' && node.parentId == null)
      const volumeNames = new Set(oldVolumes.map(node => node.title))
      const volumeStart = oldVolumes.reduce((max, node) => Math.max(max, node.order), -1) + 1
      const chapterStart = oldChapters.reduce((max, chapter) => Math.max(max, chapter.order), -1) + 1
      const stories = await readOwnedRows<StoryArc>(scope, 'storyArcs', { owner: 'work' })
      const storyNames = new Set(stories.map(row => row.name))
      const intent = await readStoryCoreIntentSnapshotV1(scope)
      const arcIds = []
      for (const [index, arc] of foundation.storyArcs.entries()) {
        if (storyNames.has(arc.name)) continue
        const stages = arc.stages.map((stage, stageIndex) => {
          const { startVolume, endVolume } = stage
          return {
            title: stage.title, description: stage.description, keyEvents: stage.keyEvents,
            id: candidate + '-' + index + '-' + stageIndex,
            ...(stage.turningPoint ? { turningPoint: stage.turningPoint } : {}),
            ...(startVolume != null && endVolume != null ? { startVolume: startVolume + oldVolumes.length, endVolume: endVolume + oldVolumes.length } : {}),
          }
        })
        arcIds.push(await writeBookRow(target, { target: 'storyArcs', mode: 'add', data: {
          name: arc.name, type: arc.type, description: arc.description, stages: stringifyStages(stages),
          ...storyArcIntentProjectionMetadataV1({ intent, producerRunId: current.run.id, producerCandidateHash: candidate }),
        } }))
      }

      const volumes = []
      let wordCount = 0
      for (const [index, { content: volume }] of content.volumes.entries()) {
        const volumePlan = content.design.volumes[index]
        const volumeId = await writeBookRow(target, { target: 'outlineNodes', mode: 'add', data: {
          title: uniqueVolumeTitle(volumePlan.title, volumeNames), summary: volumePlan.summary, type: 'volume', parentId: null, order: volumeStart + index,
        } })
        const savedVolume = await db.outlineNodes.get(volumeId)
        if (!savedVolume || savedVolume.workId !== scope.workId || (savedVolume.worldGroupId ?? null) !== target.worldGroupId
          || savedVolume.summary !== volumePlan.summary || savedVolume.order !== volumeStart + index) throw new SfProjectCopyError("/source_0f122da18609799d08af5270", '新卷保存未通过回读。')
        const chapters = []
        for (const [order, draft] of volume.written.entries()) {
          const { title, summary } = draft.plan
          const outlineNodeId = await writeBookRow(target, { target: 'outlineNodes', mode: 'add', data: {
            title, summary, type: 'chapter', parentId: volumeId, order,
          } })
          const scenes = draft.plan.scenes.map(({ characters, ...scene }, i) => ({
            ...scene, characterIds: characters.map(name => characterIds.get(name)!),
            sceneId: candidate + '-' + draft.number + '-' + i, estimatedWords: Math.round(draft.minWords / draft.plan.scenes.length), notes: '',
          }))
          const detailedOutlineId = await writeBookRow(target, { target: 'detailedOutlines', mode: 'add', data: {
            outlineNodeId, scenes, appearingCharacterIds: [...new Set(scenes.flatMap(scene => scene.characterIds))], lastUsedSummary: summary,
          } })
          const html = plainTextToHtml(draft.prose.text)
          const chapterOrder = chapterStart + draft.number - 1
          const chapterId = await writeBookRow(target, { target: 'chapters', mode: 'add', data: {
            outlineNodeId, title, content: html, wordCount: draft.words, status: 'draft', order: chapterOrder,
          } })
          const handoff = { ...draft.memory.handoff, chapterId }
          await writeBookRow(target, { target: 'chapters', mode: 'replace', recordId: chapterId,
            compareAndSet: { kind: 'chapter-source-text-hash', expectedHash: handoff.sourceTextHash, textNormalizationVersion: handoff.textNormalizationVersion },
            data: { summary: draft.memory.summary, summarySourceTextHash: handoff.sourceTextHash,
              summaryTextNormalizationVersion: handoff.textNormalizationVersion, continuityHandoff: handoff },
          })
          const outline = await db.outlineNodes.get(outlineNodeId)
          const detail = await db.detailedOutlines.get(detailedOutlineId)
          const chapter = await db.chapters.get(chapterId)
          if (outline?.parentId !== volumeId || outline.summary !== summary || outline.order !== order || outline.title !== title
            || outline.workId !== scope.workId || (outline.worldGroupId ?? null) !== target.worldGroupId
            || detail?.outlineNodeId !== outlineNodeId || JSON.stringify(detail.scenes) !== JSON.stringify(scenes)
            || chapter?.outlineNodeId !== outlineNodeId || chapter.title !== title || chapter.content !== html
            || chapter.status !== 'draft' || chapter.order !== chapterOrder || chapter.wordCount !== draft.words
            || chapter.summary !== draft.memory.summary || chapter.continuityHandoff?.sourceTextHash !== handoff.sourceTextHash
            || countWords(htmlToPlainText(chapter.content)) !== draft.words
            || !await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' })) throw new SfProjectCopyError("/source_9c782d169c8a63c271fbe980", '正式卷章、细纲或正文未通过回读。')
          wordCount += chapter.wordCount
          chapters.push({ outline, detail, chapter })
        }
        volumes.push({ volume: savedVolume, chapters })
      }
      if (wordCount !== proof.wordCount) throw new SfProjectCopyError("/source_24a67b2eacf7d20a9185f273", '正式稿字数与全书候选不匹配。')
      const postStateHash = await Dexie.waitFor(hashCanonicalValue({
        wordCount, work: await db.works.get(scope.workId), world, history, story, characterIds: [...characterIds], arcIds, volumes,
      }))
      const adoptionHash = await Dexie.waitFor(hashCanonicalValue({ intentHash, postStateHash }))
      current = await appendLongformDraftEventInTransactionV1(target, current, 'adoption.committed', { stepId: BOOK_REVIEW_STEP, candidateHash: candidate, adoptionHash })
      current = await appendLongformDraftEventInTransactionV1(target, current, 'step.succeeded', { stepId: BOOK_REVIEW_STEP, attempt: 1, outputHash: adoptionHash })
      const bookOperation: BookOperationProof | undefined = fingerprint ? {
        kind: 'adopt', fingerprint, candidateHash: candidate, postStateHash, savedWords: wordCount,
        volumes: volumes.map(({ volume, chapters }) => ({ volumeId: volume.id!, chapters: chapters.map(({ chapter, outline, detail }) => ({
          chapterId: chapter.id!, outlineNodeId: outline.id!, detailedOutlineId: detail.id!,
        })) })),
      } : undefined
      await acceptBookReceiptInTransactionV1(target, current, proof.candidates, postStateHash,
        { rootRunId: runId, index: setup.size.volumes.length - 1, ...(bookOperation && { bookOperation }) }, { candidateHash: candidate, intentHash })
      await authority?.assertAuthority(transaction)
    })
  })
}
