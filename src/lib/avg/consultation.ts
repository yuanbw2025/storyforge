import { productProductionText, parseProductInstructionLocaleV1 } from '../../i18n/product-production'
import {consultAuthoringV1, type AuthoringConsultationInput} from '../product-production/authoring-consultation'
import {readAvgDraftV1,saveAvgConversationV1} from './draft-service'
import {parseAvgAuthoringSettingsV1} from './authoring-contract'
export const consultAvgV1=(input:AuthoringConsultationInput)=>{const locale=parseProductInstructionLocaleV1(input.locale === undefined ? 'zh-CN' : input.locale);return consultAuthoringV1({...input,locale},{productId:'upper.avg',skillId:'avg.consult.v1',step:'avg:consult',verifier:'avg-consult-v1',category:'authoring.avg-consult',read:readAvgDraftV1,save:saveAvgConversationV1,parse:parseAvgAuthoringSettingsV1,prompt:productProductionText(locale,'direction59')})}
