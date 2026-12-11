import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { legalizeProductionModelProtocolDefaultsV1 } from '../../src/lib/product-production/production-executor'

const author = 'Auteur 作者原文 {p0} 😀'

it('uses six table columns for fixed protocol defaults and preserves supplied content, IDs and bookkeeping', async () => {
  const quality = {issues:[{severity:'warning',artifactKey:'content.narrative',detail:author}]}
  const supplied = {routeCases:[{kind:'golden-route',objective:author,steps:[author],expectedAssertions:[author]}],
    humanSessions:[{sessionKey:'human.own',participantRole:'independent-player',routeKind:'golden-route',timingRequired:true,prompts:[author],passCriteria:[author]}]}
  const before = JSON.stringify([quality,supplied])
  const legacy = legalizeProductionModelProtocolDefaultsV1('qa.playtest-strategy',{routeCases:[]})
  for (const locale of SUPPORTED_LOCALES) {
    await prepareProjectCopyLocale(locale)
    const options = {instructionLocale:locale}, t = projectCopyTranslator(locale)
    const review = legalizeProductionModelProtocolDefaultsV1('content.adventure-quality-review.act-1',quality,options)
    expect((review.payload.issues as Record<string,unknown>[])[0]).toEqual({...quality.issues[0],recommendation:t.text('/source_257692de9afef0bac6c61ce5')})
    const result = legalizeProductionModelProtocolDefaultsV1('qa.playtest-strategy',{routeCases:[]},options)
    const routes = result.payload.routeCases as {kind:string;objective:string;steps:string[];expectedAssertions:string[]}[]
    expect(result.defaultedFields).toEqual(legacy.defaultedFields)
    expect(result.discardedNullEntries).toEqual(legacy.discardedNullEntries)
    for (const route of routes) {
      expect(route.objective).toBe(t.text('/source_787af5c8a984a56642eceea6',{p0:route.kind}))
      expect(route.steps).toEqual([t.text('/source_c6054187098e266eec6bcb42')])
      expect(route.expectedAssertions).toEqual([t.text('/source_fc666c4d0840e0876631f00b')])
    }
    if (locale !== 'zh-CN') expect(JSON.stringify(result.payload)).not.toMatch(/\p{Script=Han}/u)
    else expect(result).toEqual(legacy)
    const kept = legalizeProductionModelProtocolDefaultsV1('qa.playtest-strategy',supplied,options)
    expect((kept.payload.routeCases as unknown[])[0]).toMatchObject(supplied.routeCases[0])
    expect((kept.payload.humanSessions as unknown[])[0]).toMatchObject(supplied.humanSessions[0])
    const partial = legalizeProductionModelProtocolDefaultsV1('qa.playtest-strategy',{routeCases:[],humanSessions:[{participantRole:'author',routeKind:'alternate-route'}]},options)
    expect((partial.payload.humanSessions as Record<string,unknown>[])[0]).toMatchObject({prompts:[t.text('/source_4adc8ca1ee360b61761d0344')],passCriteria:[t.text('/source_f46b59034152cc1cbcca003d')]})
    const location = legalizeProductionModelProtocolDefaultsV1('content.adventure-side-quests',{entries:[{stages:[{locationOrdinal:1,objective:author}]}]}, {...options,questLocationTitles:['Lieu 地点 {p1}']})
    const entries = location.payload.entries as {stages:{objective:string}[]}[]
    expect(entries[0].stages[0].objective).toBe(t.text('/source_db9f67988878cedba46a466c',{p0:'Lieu 地点 {p1}',p1:author}))
  }
  expect(JSON.stringify([quality,supplied])).toBe(before)
},20000)
