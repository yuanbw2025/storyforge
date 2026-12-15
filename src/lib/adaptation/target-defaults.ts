import type { LangCode } from '../../i18n/catalog'
import { comicUiTextV1 } from '../../i18n/comic-ui-text'
import { screenplayUiTextV1 } from '../../i18n/screenplay-ui'
import { motionUiTextV1 } from '../../i18n/motion-ui'
import type { ComicTargetSpecV1, MotionDramaTargetSpecV1, ScreenplayTargetSpecV1 } from '../types'

export function defaultScreenplayTargetSpec(sourceLocale: LangCode = 'zh-CN'):ScreenplayTargetSpecV1{return {format:'film',language:sourceLocale,episodeCount:null,targetMinutesPerEpisode:100,rating:'PG-13',dialogueDensity:'balanced',productionScale:'standard',preserveVoiceOver:false,titlePage:{creditLine:screenplayUiTextV1(sourceLocale, 'msg_206567ba86'),authorDisplayName:screenplayUiTextV1(sourceLocale, 'msg_7d4146ca08'),contactText:'',copyrightNotice:'',draftLabel:screenplayUiTextV1(sourceLocale, 'msg_0beb181d05')},exportDefaults:['fountain','fdx','pdf']}}


export function defaultComicTargetSpec(sourceLocale:LangCode='zh-CN'):ComicTargetSpecV1 {
 return {format:'page-comic',audience:comicUiTextV1(sourceLocale,'msg_fd30ecb2c2'),readingDirection:'ltr',chapterCount:1,targetPagesPerChapter:8,pageSize:{width:1200,height:1700,unit:'px',bleed:0},colorMode:'color',artStyleBrief:comicUiTextV1(sourceLocale,'msg_c26fb4820f'),renderCandidatesPerPanel:3,imageCapabilityRequirement:{referenceImage:true,deterministicSeed:false,inpainting:false,commercialUseRequired:true,minimumWidth:512,minimumHeight:512}}
}


export function defaultMotionTargetSpec(locale:LangCode='zh-CN'): MotionDramaTargetSpecV1 { return {format:'motion-drama',language:locale,episodeCount:12,targetSecondsPerEpisode:60,aspectRatio:'9:16',narrativeMode:'animated-comic',audience:motionUiTextV1(locale, 'msg_89e65f6a87'),rating:'PG-13',dialogueDensity:'balanced',artDirection:motionUiTextV1(locale, 'msg_12c80f2840'),providerTargets:['seedance']} }
