import { MotionMessageErrorV1, motionDiagnosticTextV1 } from '../../i18n/motion-diagnostics'
import { db } from '../db/schema'
import { readVerifiedMediaBlobV1 } from '../media/blob-store'
import type { MotionDramaPromptPackMaturityV1, MotionDramaProviderTargetV1, WorkspaceScope } from '../types'
import { verifyMotionDramaPromptPackV1, inspectMotionDramaPackMaturityV1 } from './prompt-pack'
import { requireMotionDramaRootsV1 } from './service'

export interface MotionDramaQualityReportV1 {
  episodeNumber: number
  ready: boolean
  achievableTier: MotionDramaPromptPackMaturityV1
  blockers: string[]
  warnings: string[]
  metrics: { sceneCount: number; shotCount: number; totalSeconds: number; promptCoverage: number; openCritical: number; openMajor: number; providerPackCount: number; directUseReadyProviderCount: number }
}

export async function inspectMotionDramaQualityV1(input: { scope: WorkspaceScope; episodeNumber: number; providers?: MotionDramaProviderTargetV1[] }): Promise<MotionDramaQualityReportV1> {
  const roots = await requireMotionDramaRootsV1(input.scope)
  const target = roots.adaptation.targetSpec as import('../types').MotionDramaTargetSpecV1
  const providers = input.providers?.length ? [...new Set(input.providers)] : target.providerTargets
  const [bible, episode, scenes, subjects, versions, shots, references, issues, packs] = await Promise.all([
    roots.production.activeSeriesBibleVersion == null ? null : db.motionDramaSeriesBibles.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.version === roots.production.activeSeriesBibleVersion).first(),
    db.motionDramaEpisodes.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.episodeNumber === input.episodeNumber).first(),
    db.motionDramaScriptScenes.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.episodeNumber === input.episodeNumber).sortBy('order'),
    db.motionDramaAssetSubjects.where('adaptationProjectId').equals(roots.adaptation.id).toArray(),
    db.motionDramaAssetVersions.where('adaptationProjectId').equals(roots.adaptation.id).toArray(),
    db.motionDramaShots.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.episodeNumber === input.episodeNumber).sortBy('order'),
    db.motionDramaShotReferences.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.selected).toArray(),
    db.motionDramaReviewIssues.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.episodeNumber === input.episodeNumber && row.status === 'open').toArray(),
    db.motionDramaPromptPacks.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.episodeNumber === input.episodeNumber).toArray(),
  ])
  const blockers: string[] = []; const warnings: string[] = []
  const freshness = await (await import('../adaptation/source-manifest')).inspectAdaptationFreshness(roots.adaptation.id)
  if (freshness.status !== 'unchanged') blockers.push(motionDiagnosticTextV1('zh-CN', 'msg_6812282f07'))
  if (roots.adaptation.sourceCoverage !== 'full-text') blockers.push(motionDiagnosticTextV1('zh-CN', 'msg_01c46bc2c6'))
  if (!bible) blockers.push(motionDiagnosticTextV1('zh-CN', 'msg_aab0752437'))
  if (!subjects.length) blockers.push(motionDiagnosticTextV1('zh-CN', 'msg_23e19da4bb'))
  if (!episode) blockers.push(motionDiagnosticTextV1('zh-CN', 'msg_8d31cbf7af', { p0: String(input.episodeNumber) }))
  if (!scenes.length) blockers.push(motionDiagnosticTextV1('zh-CN', 'msg_4d1ebfd4b3', { p0: String(input.episodeNumber) }))
  if (!shots.length) blockers.push(motionDiagnosticTextV1('zh-CN', 'msg_3ebb4eb145', { p0: String(input.episodeNumber) }))
  const totalSeconds = shots.reduce((sum, shot) => sum + shot.targetSeconds, 0)
  if (shots.length && (totalSeconds < target.targetSecondsPerEpisode * 0.75 || totalSeconds > target.targetSecondsPerEpisode * 1.25)) blockers.push(motionDiagnosticTextV1('zh-CN', 'msg_35515adee5', { p0: String(totalSeconds), p1: String(target.targetSecondsPerEpisode) }))
  const prompted = shots.filter(shot => shot.imagePrompt.trim() && shot.firstFramePrompt.trim() && shot.lastFramePrompt.trim() && shot.videoPrompt.trim()).length
  if (shots.length && prompted !== shots.length) blockers.push(motionDiagnosticTextV1('zh-CN', 'msg_32989be24c', { p0: String(shots.length - prompted) }))
  const sceneKeys = new Set(scenes.map(scene => scene.stableKey)); const subjectKeys = new Set(subjects.map(subject => subject.stableKey))
  if (shots.some(shot => !sceneKeys.has(shot.sceneKey))) blockers.push(motionDiagnosticTextV1('zh-CN', 'msg_189039936a'))
  const missingSubjects = [...new Set(shots.flatMap(shot => shot.subjectKeys).filter(key => !subjectKeys.has(key)))]
  if (missingSubjects.length) blockers.push(motionDiagnosticTextV1('zh-CN', 'msg_8fb384a4a4', { p0: String(missingSubjects.join('、')) }))
  const openCritical = issues.filter(issue => issue.severity === 'critical').length; const openMajor = issues.filter(issue => issue.severity === 'major').length
  if (openCritical) blockers.push(motionDiagnosticTextV1('zh-CN', 'msg_bfb63fa4a9', { p0: String(openCritical) }))
  if (openMajor) warnings.push(motionDiagnosticTextV1('zh-CN', 'msg_b75281033c', { p0: String(openMajor) }))
  let directUseReadyProviderCount = 0
  for (const provider of providers) {
    const latest = packs.filter(pack => pack.provider === provider).sort((a, b) => b.version - a.version)[0]
    if (!latest) blockers.push(motionDiagnosticTextV1('zh-CN', 'msg_ee1fd14f9f', { p0: String(provider) }))
    else {
      try {
        const manifest = await verifyMotionDramaPromptPackV1(latest)
        if (manifest.version !== 2) blockers.push(motionDiagnosticTextV1('zh-CN', 'msg_30adc8e181', { p0: String(provider) }))
        else if (manifest.directUseReady) directUseReadyProviderCount += 1
        else if (provider === 'seedance') warnings.push(motionDiagnosticTextV1('zh-CN', 'msg_8e33451bb2'))
      } catch { blockers.push(motionDiagnosticTextV1('zh-CN', 'msg_4f15d71e18', { p0: String(provider) })) }
    }
  }
  const maturity = inspectMotionDramaPackMaturityV1({ subjects, versions, shots, references })
  warnings.push(...maturity.missing)
  const visualSubjectKeys = new Set(shots.flatMap(shot => [
    ...shot.subjectKeys, ...shot.soundPlan.flatMap(cue => cue.subjectKey ? [cue.subjectKey] : []),
  ]))
  const shotByKey = new Map(shots.map(shot => [shot.stableKey, shot]))
  const imageRefs = [
    ...subjects.flatMap(subject => {
      if (!visualSubjectKeys.has(subject.stableKey) || subject.kind === 'voice' || subject.kind === 'sound') return []
      const version = versions.find(row => row.stableKey === subject.selectedVersionKey && row.origin !== 'prompt-only')
      return version?.blobObjectId != null
        ? [{ id: version.blobObjectId, label: motionDiagnosticTextV1('zh-CN', 'msg_32e01db90c', { p0: String(subject.label) }), expectedHash: version.contentHash }]
        : []
    }),
    ...references.flatMap(reference => {
      const shot = shotByKey.get(reference.shotKey)
      return shot && reference.blobObjectId != null
        ? [{ id: reference.blobObjectId, label: motionDiagnosticTextV1('zh-CN', 'msg_43610884d4', { p0: String(shot.shotNumber), p1: String(reference.role) }), expectedHash: null }]
        : []
    }),
  ]
  const verified = new Map<number, string | Error>()
  let imagesReady = true
  for (const ref of imageRefs) {
    let hash = verified.get(ref.id)
    if (hash == null) {
      hash = await readVerifiedMediaBlobV1({ scope: roots.scope, blobObjectId: ref.id })
        .then(row => row.contentHash)
        .catch(cause => cause instanceof Error ? cause : new MotionMessageErrorV1('msg_9821d718e1'))
      verified.set(ref.id, hash)
    }
    if (hash instanceof Error || (ref.expectedHash != null && ref.expectedHash !== hash)) {
      imagesReady = false
      warnings.push(motionDiagnosticTextV1('zh-CN', 'msg_4afdbf5ddb', { p0: String(ref.label), p1: String(hash instanceof Error ? hash.message : motionDiagnosticTextV1('zh-CN', 'msg_1232d90388')) }))
    }
  }
  if (!imagesReady) directUseReadyProviderCount = 0
  return { episodeNumber: input.episodeNumber, ready: blockers.length === 0, achievableTier: imagesReady ? maturity.maturity : 'prompt-only', blockers, warnings, metrics: { sceneCount: scenes.length, shotCount: shots.length, totalSeconds, promptCoverage: shots.length ? prompted / shots.length : 0, openCritical, openMajor, providerPackCount: packs.length, directUseReadyProviderCount } }
}
