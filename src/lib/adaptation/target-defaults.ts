import type { ComicTargetSpecV1, MotionDramaTargetSpecV1, ScreenplayTargetSpecV1 } from '../types'

export function defaultScreenplayTargetSpec(): ScreenplayTargetSpecV1 {
  return {
    format: 'film', language: 'zh-CN', episodeCount: null, targetMinutesPerEpisode: 100,
    rating: 'PG-13', dialogueDensity: 'balanced', productionScale: 'standard', preserveVoiceOver: false,
    titlePage: { creditLine: '小说改编', authorDisplayName: '作者', contactText: '', copyrightNotice: '', draftLabel: '第一稿' },
    exportDefaults: ['fountain', 'fdx', 'pdf'],
  }
}

export function defaultComicTargetSpec(): ComicTargetSpecV1 {
  return {
    format: 'page-comic', audience: '青少年及以上', readingDirection: 'ltr', chapterCount: 1, targetPagesPerChapter: 8,
    pageSize: { width: 1200, height: 1700, unit: 'px', bleed: 0 }, colorMode: 'color',
    artStyleBrief: '清晰叙事、稳定人物设计，克制的色彩与光影', renderCandidatesPerPanel: 3,
    imageCapabilityRequirement: {
      referenceImage: true, deterministicSeed: false, inpainting: false, commercialUseRequired: true, minimumWidth: 512, minimumHeight: 512,
    },
  }
}

export function defaultMotionTargetSpec(): MotionDramaTargetSpecV1 {
  return {
    format: 'motion-drama', language: 'zh-CN', episodeCount: 12, targetSecondsPerEpisode: 60, aspectRatio: '9:16',
    narrativeMode: 'animated-comic', audience: '类型故事观众', rating: 'PG-13', dialogueDensity: 'balanced',
    artDirection: '稳定人物、清晰线条与克制的电影化光影', providerTargets: ['seedance'],
  }
}
