import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage } from './core'
import l0 from './domains/motion-metadata/zh-CN.json'
import l1 from './domains/motion-metadata/en.json'
import l2 from './domains/motion-metadata/fr.json'
import l3 from './domains/motion-metadata/de.json'
import l4 from './domains/motion-metadata/it.json'
import l5 from './domains/motion-metadata/es.json'
export const MOTION_METADATA_MESSAGES={ 'zh-CN':l0,en:l1,fr:l2,de:l3,it:l4,es:l5 }
export type MotionMetadataKeyV1=keyof typeof l0
export const motionMetadataTextV1=(locale:LangCode,key:MotionMetadataKeyV1,params?:MessageParams):string=>resolveCatalogMessage(MOTION_METADATA_MESSAGES,locale,key,params)
const keys={
  "series-bible": {
    "labelKey": "msg_44f6b9f458",
    "professionKey": "msg_6eeeda786f",
    "purposeKey": "msg_9f6b6df38b",
    "agentRoleKey": "msg_6c55773d2f"
  },
  "asset-bible": {
    "labelKey": "msg_1aa7889021",
    "professionKey": "msg_7d40316df0",
    "purposeKey": "msg_9c446774b9",
    "agentRoleKey": "msg_4657b53dd9"
  },
  "episode-outline": {
    "labelKey": "msg_d2d1358a7b",
    "professionKey": "msg_a602be1c25",
    "purposeKey": "msg_0a9e477531",
    "agentRoleKey": "msg_a602be1c25"
  },
  "episode-script": {
    "labelKey": "msg_2a6106bdc6",
    "professionKey": "msg_9461b07625",
    "purposeKey": "msg_7e1f962ab5",
    "agentRoleKey": "msg_a6dfe4f5e4"
  },
  "shot-design": {
    "labelKey": "msg_d06e9fa1a4",
    "professionKey": "msg_95c261f49b",
    "purposeKey": "msg_e2063a140e",
    "agentRoleKey": "msg_3f14677962"
  },
  "image-prompts": {
    "labelKey": "msg_34c0ecc64a",
    "professionKey": "msg_2d97240fc2",
    "purposeKey": "msg_7d470d54ba",
    "agentRoleKey": "msg_679a8dd81d"
  },
  "video-prompts": {
    "labelKey": "msg_2ddf6e0243",
    "professionKey": "msg_85ab7b3ee3",
    "purposeKey": "msg_c774546c71",
    "agentRoleKey": "msg_67b7714157"
  },
  "quality-review": {
    "labelKey": "msg_109ebb972d",
    "professionKey": "msg_4e7de5e24c",
    "purposeKey": "msg_ea047151c2",
    "agentRoleKey": "msg_3bd665e663"
  }
} as const
export function motionPromptMetadataV1(locale:LangCode,stage:keyof typeof keys){const fields=keys[stage];return{label:motionMetadataTextV1(locale,fields.labelKey),profession:motionMetadataTextV1(locale,fields.professionKey),purpose:motionMetadataTextV1(locale,fields.purposeKey),agentRole:motionMetadataTextV1(locale,fields.agentRoleKey)}}
