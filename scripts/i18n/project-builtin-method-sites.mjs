// Only reviewed literal sites may be instrumented. Offsets are UTF-16
// positions in the exact file. The compiler must also demonstrate a live
// read into each indicated field, with complete six-locale resources.
/** @type {Readonly<Record<string, {hash:string; system:number[]; user?:number[]; description?:number[]}>>} */
export const METHOD_SITES = {
  'src/lib/ai/prompt-seeds-content-methods.ts': {
    hash: '911a7574e68fcb6e162f88f74b47aa60985fab4ce3f9026d6ae56ad19d66ed5f',
    system: [1491, 1533, 3698],
    description: [1283], user: [1630, 3775],
  },
  'src/lib/creation/preparation-content-skill.ts': {
    hash: '1e21aefbde4a048e0f3aa117a57a589855ab147d3a4ab48f6b9e6d6be8550a98',
    system: [47, 647, 918, 1216, 1761, 1952, 2160, 2212, 2280, 2309],
  },
  'src/lib/creation/story-core-content-skill.ts': {
    hash: '5775f6ba9c75d32ba3bf518ef902f084707f2cf87a87bdf00d120e452f0d51f8',
    system: [121, 968, 1213, 1611, 1878, 2216, 2523, 2877, 3204, 3254, 3312, 3375, 3786],
  },
  'src/lib/creation/world-entry-content-skill.ts': {
    hash: '42b0e93b29a398551b4d8492b9766b7abdbdb69797dbd58f8bd6e96dca0d6cc3',
    system: [104, 722, 1198, 1710, 2213, 2263, 2320, 2373, 2431, 2490, 2553, 2624, 2691, 2746, 2797, 2849, 2906, 2959, 3019, 3082, 3139, 3198, 3260, 3654, 3721, 3770, 3865],
  },
  'src/lib/creation/worldview-content-skill.ts': {
    hash: 'd316b6c5c227731720206b404ee283560307e4382169cec924f9597090d634b9',
    system: [307, 432, 635, 750, 865, 1022, 1132, 1235, 1349, 1458, 1581, 1699, 1814, 1923, 2037, 2212, 2329, 2434, 2678, 2823, 2951, 3243, 3354, 3403],
  },
}

/** @param {string} file @param {number} start */
export function methodProperty(file, start) {
  const site = METHOD_SITES[file]
  if (site?.system.includes(start)) return '/systemPrompt'
  if (site?.user?.includes(start)) return '/userPromptTemplate'
  if (site?.description?.includes(start)) return '/description'
}

/** @param {string} file */
export function methodStarts(file) {
  const site = METHOD_SITES[file]
  return [...site.system, ...site.user ?? [], ...site.description ?? []].sort((a, b) => a - b)
}
