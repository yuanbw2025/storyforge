import {getLang} from './index'
import type {LangCode} from './catalog'
import {getProjectCopy} from './project-copy-browser'
import {FIELD_BY_TARGET} from '../lib/registry/field-registry'
import {MORAL_AXIS_LABELS,ORDER_AXIS_LABELS,ROLE_WEIGHT_LABELS} from '../lib/character/character-axes'
import {characterMoralLabel,characterOrderLabel,characterRoleLabel} from './character-ui'

/** Fixed source-review captions only; source values, pointers and decisions stay verbatim. */
export function chatSourceReviewPresentation(locale:LangCode=getLang()){
const copy=getProjectCopy(locale)
const PURPOSES={identity:copy.text("/source_bb8e33ceca8669f6722b3c78"),
motivation:copy.text("/source_44c6403bd5098f1b7a6de1e5"),
voice:copy.text("/source_21f13f1f13095a238d1fe701"),
knowledge:copy.text("/source_3aac4eaba45be50e47d8c2c9")} as const
const VISIBILITY={unclassified:copy.text("/source_1b2fefdacff8de7aaff7d42f"),
public:copy.text("/source_0bc464a2a96280417f4179c2"),
participants:copy.text("/source_25700b8edc0ee5a702bf7342"),
'author-only':copy.text("/source_5d71c457b657d182f4e04a39"),
discoverable:copy.text("/source_ca29e2bfb9fb4055adcc7ff6")} as const
const CHARACTER_FIELDS:Record<string,string>={"name":copy.text("/source_3292fa81d190dd156b337b86"),
"roleWeight":copy.text("/source_f5074ad9cc76c4ca9d1a41d3"),
"moralAxis":copy.text("/source_c4fdc6d95b4d150c8bf89411"),
"orderAxis":copy.text("/source_f0cc7a7765a894d3ad720f9e"),
"shortDescription":copy.text("/source_188a5aab40ff7a09a0ed994a"),
"appearance":copy.text("/source_b5dc5087577b341126c8c9c8"),
"personality":copy.text("/source_60aa84bb4ccb405283e099ce"),
"background":copy.text("/source_cc2849f44d00925110bb25bc"),
"motivation":copy.text("/source_72cc836becb7f86d33f99f7d"),
"abilities":copy.text("/source_291ff48eaea649eff0805d3d"),
"relationships":copy.text("/source_e29c6b2a2801e659afab62a6"),
"arc":copy.text("/source_54249eba551b2cd14ba1101f"),
"identity":copy.text("/source_51126a9c196e1ced015f3f9f"),
"profile":copy.text("/source_bd2113c24198a2531c1780ca"),
"values":copy.text("/source_081800f0adaad9b4380868ea"),
"strengths":copy.text("/source_b55a2a86ef67e801436e6905"),
"weaknesses":copy.text("/source_488d29e65ded7fd520a5ee4f"),
"fears":copy.text("/source_be13f663bcd861c157ee2102"),
"goals":copy.text("/source_5ff3eb2b714fce20590d97d4"),
"innerConflict":copy.text("/source_c8a5f1a39a51f9e35b3e34fa"),
"keyEvents":copy.text("/source_35c10d20222b25aa19c8a1fa"),
"powerLevel":copy.text("/source_ae788e559e33244e9770543b"),
"speechStyle":copy.text("/source_b13a9aad365bc021edd9135f"),
"habits":copy.text("/source_e282ebcdf740840e8451c33a"),
"signatureItem":copy.text("/source_f18e111aaa6332a0213e1093"),
"location":copy.text("/source_fc1919a07b3ebcfec55e204c"),
"firstAppearance":copy.text("/source_715d1ce303c6854c06849506"),
"storyRole":copy.text("/source_091dd4814274c985a17c18d7"),
"ending":copy.text("/source_6027805e45610d31237e5689"),
"homeWorldGroupId":copy.text("/source_d7f51d31113c046fcf61aa99"),
"raceEntryId":copy.text("/source_117b93453bbe6276be4a0375"),
"cultivationSystemId":copy.text("/source_9ed4b793836e447ae84011ba"),
"powerSystemId":copy.text("/source_9ea0eecb6f14c86e1a31aafe"),
"cultivationStageId":copy.text("/source_09c8553505718c105727f015"),
"importantLocationId":copy.text("/source_7b8d999a06664d617f7bd3b4")}
const FIELD_LABELS:Record<string,string>={canonicalLabel:copy.text("/source_3292fa81d190dd156b337b86"),
aliases:copy.text("/source_55c4cb3d74643b57713eed7d"),
entityType:copy.text("/source_0b22ee4388e3df0fa78c819d"),
modality:copy.text("/source_79192e46d5c6d767c1d9618c"),
authority:copy.text("/source_3e324f02b6147ed247d74b19"),
evidence:copy.text("/source_3536b8d17f4836cab1088e79"),
closure:copy.text("/source_000d25f98972bdde7a9ecab9"),
supportingAtoms:copy.text("/source_59b3884adfaf5b367bf1b34a"),
voice:copy.text("/source_9dd3e4312cd2e90c51200416"),
...Object.fromEntries((FIELD_BY_TARGET.get("characters")??[]).filter(field=>field.labels?.length).map(field=>{const label=CHARACTER_FIELDS[field.field];if(label===undefined)throw Error("I18N_CHAT_SOURCE_FIELD_MISSING");return[field.field,label]}))}
const BACKGROUND_FIELDS:Record<string,string>={...FIELD_LABELS,canonicalLabel:copy.text("/source_f28f5f1437ab025bf0720afa"),
name:copy.text("/source_f28f5f1437ab025bf0720afa"),
title:copy.text("/source_2d1fa0952a814b79353f4e49"),
description:copy.text("/source_867aeb088228d20eacd5c3af"),
summary:copy.text("/source_9a377ae82211e65af4c270ed"),
content:copy.text("/source_b10ea2d00c320b52682d49c5"),
label:copy.text("/source_ee958a5059e0cc0327b61fb5"),
relationType:copy.text("/source_d35c54a1b74602d24f08d55a"),
isBidirectional:copy.text("/source_e3fda290c854aebe0b74a61d"),
stages:copy.text("/source_b0cfcb31f593c61ec9227560"),
globalNote:copy.text("/source_a8c87d1ae39b287327eb4c1d"),
entries:copy.text("/source_6c07429739934158ef0d0321"),
customNodes:copy.text("/source_51c22886b57358bde2f20b05"),
mainPlot:copy.text("/source_d5413554a17f3c9629d6eb4e"),
subPlots:copy.text("/source_1045f8c026ee7739f7a82c48"),
logline:copy.text("/source_ea343db322e598beafed6abd"),
theme:copy.text("/source_6bb667553a5d44d757534567"),
centralConflict:copy.text("/source_c8a5f1a39a51f9e35b3e34fa"),
plotPattern:copy.text("/source_ffdb011e665cf531ea5a4f0e")}
const NESTED_FIELDS:Record<string,string>={name:copy.text("/source_f28f5f1437ab025bf0720afa"),
title:copy.text("/source_2d1fa0952a814b79353f4e49"),
description:copy.text("/source_867aeb088228d20eacd5c3af"),
content:copy.text("/source_b10ea2d00c320b52682d49c5"),
label:copy.text("/source_f28f5f1437ab025bf0720afa"),
hints:copy.text("/source_f56c6c82203b33f632fb357d"),
historicalAnchors:copy.text("/source_97d55c57ed0ed5fda939e949"),
fictionalAdaptations:copy.text("/source_d7e93378e89e2341b30b6744"),
priority:copy.text("/source_938b9420e4ad22534403635d")}
const enums:Record<string,Record<string,string>>={moralAxis:Object.fromEntries(Object.keys(MORAL_AXIS_LABELS).map(key=>[key,characterMoralLabel(locale,key)])),orderAxis:Object.fromEntries(Object.keys(ORDER_AXIS_LABELS).map(key=>[key,characterOrderLabel(locale,key)])),roleWeight:Object.fromEntries(Object.keys(ROLE_WEIGHT_LABELS).map(key=>[key,characterRoleLabel(locale,key)])),modality:{established:copy.text("/source_99e6284cbf6c1cd90b8c1591"),
belief:copy.text("/source_0e748523eef33b31e75b4786"),
intent:copy.text("/source_406d5b9e340ff03d1f888744"),
hypothesis:copy.text("/source_d998bcf5b9f816d883d5bede")},entityType:{character:copy.text("/source_6f91bb13f450f9ef99dbdc02"),
location:copy.text("/source_55b8aaed71d132f626a13a11"),
'codex-entry':copy.text("/source_2ba1d039dfd63c5ae2d510e9"),
'world-group':copy.text("/source_5558b33b1d0f006313f90730")}}
return{purposes:PURPOSES,visibility:VISIBILITY,fields:FIELD_LABELS,backgroundFields:BACKGROUND_FIELDS,nestedFields:NESTED_FIELDS,enums,player:copy.text("/source_991e63fe292063b64ae00e6a"),notInChat:copy.text("/source_be7df956ec76c450c865d05d"),listSeparator:copy.text("/source_f8c3993b033662abfbd7dd6e"),fragmentLabel:(label:string,index:number,total:number)=>copy.text("/source_a6ec27a1d3ca1843cfe1d798",{p0:label,p1:`${index}`,p2:`${total}`})}
}
export type ChatSourceReviewPresentation=ReturnType<typeof chatSourceReviewPresentation>
