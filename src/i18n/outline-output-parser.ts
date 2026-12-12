import type { LangCode } from './catalog'
import { readPreparedProjectCopy } from './project-copy-value'

const cache = new Map<LangCode, OutlineOutputLexiconV1>()
export interface OutlineOutputLexiconV1 {
  volume: readonly string[]
  chapter: readonly string[]
  summary: readonly string[]
  preamble: readonly string[]
  closing: readonly string[]
  metadata: readonly string[]
  characters: readonly string[]
  volumeTitle: (number: string, title: string) => string
  chapterTitle: (number: string, title: string) => string
}

/** Fixed parsing vocabulary from the master table. This does not infer an
 * input language or transform author text. Legacy parsing passes no locale. */
export function outlineOutputLexiconV1(locale: LangCode): OutlineOutputLexiconV1 {
  const cached = cache.get(locale)
  if (cached) return cached
  const copy = readPreparedProjectCopy(locale)
  const lexicon = {
    volume: [...new Set([copy.text("/source_eb14af94a71d5341116e918e")])],
    chapter: [...new Set([copy.text("/source_64dd42587944cac86bca7055")])],
    summary: [...new Set([copy.text("/source_88af4dd219008c3766e119f3"), copy.text("/source_8aff0b7fa3e9302eb83e8d80"), copy.text("/source_be838a7279e04c92e00203cb"), copy.text("/source_94273ab16b35567fc3a28e54"), copy.text("/source_b9bcbffb3efe645a043d9e07"), copy.text("/source_ca156853a830202f5989d735"), copy.text("/source_9a377ae82211e65af4c270ed"), copy.text("/source_188a5aab40ff7a09a0ed994a"), copy.text("/source_3df03095947f57b017c59512"), copy.text("/source_c15f8681365481e1dd48273c"), copy.text("/source_1487ee4ba0507618939979b5"), copy.text("/source_9bda191088db0f6ac83c60d7")])],
    preamble: [...new Set([copy.text("/source_536edaf7cdd1aebb542d0245"), copy.text("/source_88d02a2bca50693dec3c5bf5"), copy.text("/source_33e38e7ca58b886a780eba23"), copy.text("/source_cff4a6c6d954408337bfaa21"), copy.text("/source_79d602a2b75dedeedb3f0fdb"), copy.text("/source_bc3ca0fa10888e824cda194d"), copy.text("/source_88a99fb91dd4452dca37abbf"), copy.text("/source_b5a63c2ed70a83d65b978550"), copy.text("/source_5d44f760c164646ea141ccbf"), copy.text("/source_7f3fafefda82fedfd313c0cf"), copy.text("/source_584e37836bdc03c049cf49b5"), copy.text("/source_bb3ed9a423ec824cddd79642")])],
    closing: [...new Set([copy.text("/source_4c5316fd9391ca0c28c8a461"), copy.text("/source_c89e7d3a6da4da673d763820"), copy.text("/source_9d002c11692e30d916f2cb95"), copy.text("/source_90515c80cc9e42f54b5dbb78"), copy.text("/source_de3ee0e038bc7bb9ad8d93af"), copy.text("/source_6bed48e2308502985fca28a8"), copy.text("/source_f820f70732b58c4eaff1f528"), copy.text("/source_d200d5a019a3b6e39cf1b28e"), copy.text("/source_3c9f2112c2ef4415168695d7")])],
    metadata: [...new Set([copy.text("/source_a5fdf807e8f880596252ddcc"), copy.text("/source_e7400a889297fe4644206439"), copy.text("/source_8655f2f1ea6537c16c71a65b"), copy.text("/source_7c52d400dc337de7eed09533"), copy.text("/source_82467e276c74aef6aeb55cf1"), copy.text("/source_dec226690b7eca647c224461"), copy.text("/source_534c0c41a4c66d678723701f"), copy.text("/source_9e4276667fe088786d26c7c1"), copy.text("/source_9a4cf893935802e75d4e96c3"), copy.text("/source_bbfd4d94524835171354433a"), copy.text("/source_c22336077606e2156fe116e5"), copy.text("/source_635696ba330a32e459b3dded"), copy.text("/source_25860a0b6de5164ee502cc2e"), copy.text("/source_d6a46897afa83acc4a2219e3"), copy.text("/source_4615a3c101c1a023ac085ea9"), copy.text("/source_d5124a577ff1903df456d0aa"), copy.text("/source_25262642e9c521c3a7d3ae9e"), copy.text("/source_e5e26cdac5e5af55c6e6ff25"), copy.text("/source_a3fc45151fca4b4b588d0932"), copy.text("/source_92aee31aa541422588299948"), copy.text("/source_bba7bf63771296ebc598cc6e"), copy.text("/source_789d170336e648ad999fb4a7"), copy.text("/source_c2bdc78bd9a225caeca17701"), copy.text("/source_c7e272b04a4595b4f2fdd0d2"), copy.text("/source_3448b7f3aa33dd7011d20e02"), copy.text("/source_6177871e3a7cf3f5cac46e12"), copy.text("/source_76753dd485a267cae5f5f51f"), copy.text("/source_77bdff54757adbbff8b2639e"), copy.text("/source_7d053f4bf3af5496181d7770"), copy.text("/source_2eb7cc2180b280e46b6da9b8")])],
    characters: [...new Set([copy.text("/source_b2dc127c7c39b123756c0332"), copy.text("/source_1a3612d5fefaff9783f3ae29"), copy.text("/source_1e7c69f250f5174f850cbca4"), copy.text("/source_da08dba80c3d91d434f60583"), copy.text("/source_6aed4a5e916803cd7afa7b51"), copy.text("/source_3ba7875b99d81990d36ce7a4"), copy.text("/source_9e03c4b5d39881e819935816")])],
    volumeTitle: (number: string, title: string) => title ? copy.text("/source_c888653ad7dde9658fee7f99", {p0: number, p1: title}) : copy.text("/source_51f7e122448968556b5ccaa4", {p0: number}),
    chapterTitle: (number: string, title: string) => title ? copy.text("/source_89711e9961e8bdf4ecf48134", {p0: number, p1: title}) : copy.text("/source_8cc27bd2d9692135470e00b2", {p0: number}),
  }
  // Both established localized volume forms (e.g. Volume/Tome and Tomo) are
  // accepted, while the original heading is retained as the candidate title.
  lexicon.volume.push(lexicon.volumeTitle('__SF_NUMBER__', '').replace('__SF_NUMBER__', '').trim(), lexicon.volumeTitle('__SF_NUMBER__', '__SF_TITLE__').split('__SF_NUMBER__')[0].trim())
  lexicon.chapter.push(lexicon.chapterTitle('__SF_NUMBER__', '').replace('__SF_NUMBER__', '').trim(), lexicon.chapterTitle('__SF_NUMBER__', '__SF_TITLE__').split('__SF_NUMBER__')[0].trim())
  cache.set(locale, lexicon)
  return lexicon
}
