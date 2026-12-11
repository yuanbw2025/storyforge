const worldFields = [
  'worldOrigin', 'powerHierarchy', 'worldStructure', 'worldDimensions', 'continentLayout', 'regionDimensions',
  'mountainsRivers', 'climateByRegion', 'naturalResourceOverview', 'races', 'factionLayout', 'politicsOverview',
  'economyOverview', 'cultureOverview', 'internalConflicts', 'itemDesign',
]
const storyFields = ['logline', 'concept', 'theme', 'centralConflict', 'plotPattern', 'mainPlot', 'subPlots']

export const BOOK_IDEA = '修钟师季禾在停摆的港口收到来自三天后的求救信。'
export const prologue = '午夜，港口所有的钟都停在第十三响。修钟师季禾打开值班室的门，一封信落在她脚边。信上写着她的名字，可邮戳的日期在三天以后。她掏出怀表，发现秒针倒着走。灯塔亮起三道短光。她决定赶在落潮前去码头。'
export const finale = '日光照到防波堤时，邮船顺着季禾留下的灯光穿过白雾。季禾把信递给船长，指向空白的落款。船长写下了自己的名字。等最后一滴墨水干透，镇上的时钟才重新向前走，远处传来一声久违的报时。'

const stages = [
  { title: '收到求助', description: '季禾发现旧钟拨动了港口的时间。', keyEvents: ['收到来信'], startVolume: 1, endVolume: 3 },
  { title: '改变潮讯', description: '季禾借灯光改变邮船的航线。', keyEvents: ['新的报时'] },
  { title: '交付回信', description: '季禾说服船长在落款处补上姓名。', keyEvents: ['邮路恢复'] },
]
export const bookFoundation = JSON.stringify({
  title: '第十三响',
  worldview: {
    ...Object.fromEntries(worldFields.map(key => [key, '旧港的钟楼与海事邮路是一套计时系统，春分涨潮会拨动航道。'])),
    divineDesign: { hasDivinity: false, divineRank: '', divineNames: '', divineRules: '灯塔只是潮讯，无神力。' },
    naturalResources: { rareCreatures: '铜壳蟹', herbs: '岛生薄荷', minerals: '钟楼所用铜矿', others: '海盐' },
  },
  history: { overview: '一百年前第一艘邮船失踪后，港口用钟声统一航线。', eraSystem: '港历按灯塔点亮那一年起算。' },
  storyCore: Object.fromEntries(storyFields.map(key => [key, '季禾弄清第十三响的真相，解救邮船并恢复港口的时间。'])),
  characters: [
    { name: '季禾', roleWeight: 'main', moralAxis: 'good', orderAxis: 'neutral', shortDescription: '背着旧工具包的修钟师。', relationships: { 船长: '信任老船长。' }, keyEvents: ['修理钟楼。', '辨认邮戳。'] },
    { name: '船长', roleWeight: 'secondary', moralAxis: 'neutral', orderAxis: 'lawful', shortDescription: '被困在白雾里的邮船船长。' },
  ],
  storyArcs: [
    { name: '归来的邮船', type: 'main', description: '季禾让时间与邮路复位。', stages },
    { name: '无名来信', type: 'sub', description: '船长终于签名，寄出欠下的回信。', stages: stages.slice(1, 2) },
  ],
})

export function bookVolumeOutline(count: number) {
  return JSON.stringify(Array.from({ length: count }, (_, index) => ({
    title: index === 0 ? '停摆的港口' : '返航 ' + (index + 1),
    summary: index === 0 ? '季禾追查来信的来源，并找到三道灯光的信号。' : '季禾用灯光引导邮船归航。',
  })))
}

export function bookChapterOutline(numbers: number[]) {
  return JSON.stringify(numbers.map(number => ({
    title: number === 1 ? '未来的信' : '港口的预兆 ' + number,
    summary: '季禾尝试救出邮船，看到下一次涨潮的预兆。',
    scenes: [{
      title: '防波堤的信号', summary: '季禾跟随灯光抵达防波堤。', location: '旧港防波堤',
      conflict: '闸门可能先于邮船抵达关上。', pace: 'medium', characters: ['季禾'],
    }],
  })))
}

export function bookMemory(chapter: string, number: number) {
  return JSON.stringify({
    summary: '第 ' + number + ' 章实际交接，季禾在灯塔找到了下次涨潮的时间。',
    handoff: {
      finalScene: { location: '旧港防波堤', activeCharacters: ['季禾'], lastAction: '确认时间。' },
      stateChanges: ['季禾从值班人手里得到了旧信。'],
      knowledgeChanges: ['季禾认出邮戳。'],
      commitments: ['季禾答应保全邮船。'],
      openLoops: ['还需辨认回信的落款。'],
      evidenceQuotes: [{ quote: chapter.split('。')[0] + '。' }],
    },
  })
}
