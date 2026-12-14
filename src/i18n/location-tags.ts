import type { LangCode } from './catalog'
import { CODEX_FIELD_CATALOGS } from './codex-fields'
import { projectCopyTranslator } from './project-copy'
import type { LocationTag } from '../lib/types/location'

// Tags are stable storage values. Resolve only their presentation and prompt labels.
const labelKeys = {
  大陆: '/source_3010a09a9c634b7733edb4e4',
  半岛: '/source_83e8d2d820de12fc013a41c5',
  岛屿: '/source_8c23e4334d264763ba01a598',
  群岛: '/source_4611bdb6bd65d530bc6ceacb',
  高原: 'field_natTerrain_type_option_2',
  平原: 'field_natTerrain_type_option_3',
  盆地: 'field_natTerrain_type_option_4',
  丘陵: '/source_8da3057f0fc75662231fe9e2',
  峡谷: '/source_b77019b43236bb5237e4e341',
  山脉: 'field_natTerrain_type_option_1',
  山峰: '/source_66766d5f30df3fa06a181a0e',
  火山: '/source_dc749837f4e08a5ade43354a',
  戈壁: '/source_d3def1223a38e5dc5835d397',
  沙漠: 'field_natTerrain_type_option_7',
  冰原: '/source_3539a861784ca559e2b716e8',
  草原: '/source_1621d3c7d730ff521b3c7205',
  森林: '/source_ebeb69e5919758d02205f8eb',
  雨林: '/source_6a3962b716a1e5966a963bf3',
  沼泽: '/source_5a04af801ae62c4bee80733c',
  绿洲: '/source_754be6e24f80ed3b5b0b2606',
  洞穴: '/source_f9f55d81bbeb4410f396eddc',
  海洋: '/source_eb2374358ee99f6d8bac0e0f',
  海峡: '/source_d47c7fda059fef7f782bac89',
  海湾: '/source_4917518de62aed6fdec39713',
  湖泊: 'field_natWater_type_option_3',
  河流: '/source_e28da30a4b861361688fae9c',
  瀑布: '/source_7d1e59c12f46878b0361c529',
  温泉: '/source_bf259856d4c3ba9e7f493c78',
  冰川: '/source_b7c9a4940d9bfa8c20c6400f',
  浮空岛: '/source_c4864ffc747e9d2655467731',
  虚空: '/source_3a03ee9252eaf1f8bf35cf13',
  异界裂隙: '/source_2dde61cfac510e40415e1e17',
  村庄: '/source_71580f54ce84a286d05e0958',
  城镇: '/source_f8e6a6ef09fbb523502c1cde',
  城市: '/source_ed84a1665f79b6ca43e821a4',
  都城: '/source_77c6758563ffebf6399e35c8',
  部落: '/source_df4aa8785a4b51d51354f63d',
  营地: '/source_ce11603d20760237a230a21f',
  关隘: '/source_8996a8ea1d107a221e670959',
  要塞: '/source_5ec7f9ec424e2146c142ace6',
  军营: '/source_2758e87273eab7e1dec4e0dc',
  战场: '/source_0d99042570b3f3ac41fe685d',
  神殿: '/source_ed39dc64e2ae1d978729cbd8',
  寺庙: '/source_0f0902fae0c14a3f0551abcb',
  学院: '/source_33a172fee29a530195f64e66',
  集市: '/source_ff85708f222badeb5c1f44b5',
  酒楼: '/source_87baa820cbc9013058d396e3',
  拍卖行: '/source_b3d4983c017a2a2efebb33c2',
  黑市: '/source_d2549b4fe1430cff57e48340',
  矿场: '/source_104752b0ddee4ed68c577943',
  港口: '/source_5cc1444ad44d1ec2f36ce3fb',
  驿站: '/source_6c4dcfd48844ad23542bbad9',
  废墟: '/source_dccb6844df3963597badedc2',
  遗迹: '/source_2b12c4022b2dc316bdfa025d',
  古墓: '/source_5ee8099bf9b8a69182e6e71d',
  迷宫: '/source_f42f970d4a40098eecf5cc90',
  禁地: '/source_13f7ca6b58bab5783dbf6e5a',
  秘境: '/source_61cc0e09dfda1a19d382dab0',
  宗门: '/source_74f6ce8c05c605f92de76fbb',
  洞府: '/source_939d9fcac3c92805ca57f842',
  灵脉: '/source_d3f8ab3aac7b9c7719bb75d4',
} as const satisfies Record<LocationTag, `/source_${string}` | keyof typeof CODEX_FIELD_CATALOGS['zh-CN']>

export function locationTagLabel(locale: LangCode, tag: LocationTag): string {
  const key = labelKeys[tag]
  return key.startsWith('/source_')
    ? projectCopyTranslator(locale).text(key as `/source_${string}`)
    : CODEX_FIELD_CATALOGS[locale][key as keyof typeof CODEX_FIELD_CATALOGS['zh-CN']]
}
