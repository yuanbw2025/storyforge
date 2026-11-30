import type { evaluateWorkshopQuality } from '../../../src/lib/outline/workshop'

/** Synthetic Chinese author text stays raw; only producer-owned framing is translated. */
export function workshopQualityFixture(): Parameters<typeof evaluateWorkshopQuality>[0] {
  const generatedDraft = '林舟再次获得青铜钥匙。魔法源自太阳。他直接说出密门密码。'
  return {
    generatedDraft,
    raw: JSON.stringify({
      advisories: [{ quote: '他直接说出密门密码', reason: '作者保留的原因', suggestion: '作者保留的建议' }],
      cognitionReferences: [{ characterId: 1, knowledgeKey: 'door-code', quote: '他直接说出密门密码' }],
      canonClaims: [{ factId: 9, proposedValue: '太阳', quote: '魔法源自太阳' }],
    }),
    knownCharacterNames: ['林舟'],
    heldItems: [{ itemName: '青铜钥匙', quantity: 1, heldByName: '林舟', characterId: 1, evidence: [{
      id: 1, projectId: 1, chapterId: 1, chapterTitle: '作者章节', action: 'gain', itemName: '青铜钥匙', quantity: 1, heldByName: '林舟', characterId: 1, note: '', createdAt: 1,
    }] }],
    cognition: { catalog: [{ characterId: 1, characterName: '林舟', knowledgeKey: 'door-code', statement: '密门密码' }], projected: [] },
    canonFacts: [{ id: 9, projectId: 1, subjectName: '世界', predicate: 'magicSource', factKind: 'state', value: '月潮',
      sourceType: 'setting', status: 'confirmed', locked: false, confidence: 1, sourceFingerprint: 'fp', createdAt: 1, updatedAt: 1 }],
  }
}
