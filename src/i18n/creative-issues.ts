import type { LangCode } from './catalog'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { ProjectCopyFragment, ProjectCopyText, joinProjectCopyMessages, readPreparedProjectCopy } from './project-copy-value'

type CreativeIssue = { code: string; message: string }
type Render = (locale: LangCode) => string

// Only project-authored diagnostics under the exact code and source signature
// are eligible. No model response, assumption, title or draft is a lookup key.
const diagnosticKey = (code: string, signature: string) => code + ':' + signature
const fixed = new Map<string, Render>([
  [diagnosticKey('ttrpg-open-intent-cancelled', '6ad4335fa731ef1e82d11d17a957cb31800d5f4c361ae521f9839d901560ad05'),
    locale => readPreparedProjectCopy(locale).text('/source_772304d753c809779c3ce25f')],
  [diagnosticKey('ttrpg-public-situation-generation-gate', 'adfb1c832b810e897277d5e53fad13ebabdd9d0b390d4df33bd1814d93a269d6'),
    locale => readPreparedProjectCopy(locale).text('/source_d3834f4e3841046e73d630a5')],
  [diagnosticKey('ttrpg-situation-generation-gate', '6ce76d38397539ecb336594935d8faf6a41118e1e146663fab2ed73a285098f1'),
    locale => readPreparedProjectCopy(locale).text('/source_55df29d045f3f47e3240807b')],
  [diagnosticKey('ttrpg-common-oracle-protocol', '965a4e9da937278e3108613d742d1429e46cc1d5b5b183981b2671353f864738'),
    locale => readPreparedProjectCopy(locale).text('/source_c986466c0925048b4c9134ec')],
  [diagnosticKey('ttrpg-entity-protocol', 'f412a4457b722aed3b4c4e493b32d77ccabf192a4df10654a1cb2c024d59111d'),
    locale => readPreparedProjectCopy(locale).text('/source_92bf92228230723b1092edab')],
  [diagnosticKey('ttrpg-public-situation-protocol', '6a696367169472dcb9986f1d720b92d6b29363dec92f0a5436bc30b40ab8ab3c'),
    locale => readPreparedProjectCopy(locale).text('/source_0bdd65957fab8d2b2f69f978')],
  [diagnosticKey('ttrpg-open-brief-protocol', '1dde0437dc5bc43115c12ece387903b2663f1dfd07f793f5539bafc7819c064e'),
    locale => readPreparedProjectCopy(locale).text('/source_a2cd45f2481f53be8d8d27e3')],
  [diagnosticKey('ttrpg-open-intent-protocol', '0f066e9e954711d991e33866aeb86f7b914c8fcc42870e677e862310b1681579'),
    locale => readPreparedProjectCopy(locale).text('/source_91b450aec4b65d653f706792')],
  [diagnosticKey('ttrpg-open-intent-stale', 'c94e032dce03493421a1c180a0c9506da11dc7a4ea4f88d8dff71d9fa9ef7709'),
    locale => readPreparedProjectCopy(locale).text('/source_60a848dc456eefc4b76da541')],
  [diagnosticKey('ttrpg-open-intent-cost-unknown', '4b5c1f84750acab249b4764d5cfdc609dd383776254e3bbc0f75783dd9d7eadf'),
    locale => readPreparedProjectCopy(locale).text('/source_1be63402d465818a92e0e871')],
  [diagnosticKey('ttrpg-local-voice-output-invalid', '91c19849b127efabd999e362eeabbdb011d3d9fc6031f32b6e30d5a51223dfef'),
    locale => readPreparedProjectCopy(locale).text('/source_5c2ccc41bb430b2f75c3a227')],
  [diagnosticKey('ttrpg-local-voice-first-delivery-stop', '5919c33da43e528fe029bc4e96b628eb4fbadf4c9d400d299bf225bb85c889e6'),
    locale => readPreparedProjectCopy(locale).text('/source_dbf6d10a92c6816d4778749b')],
  [diagnosticKey('creative-repair-pre-dispatch-rejected', 'ec1dac48db6b8dcd18a9800217ff51e60c8e0af7764c07fac05b8fc196f6240e'),
    locale => readPreparedProjectCopy(locale).text('/source_8a3ffad600f7bf7e401dd8e4')],
  [diagnosticKey('creative-repair-provider-failed', 'ef063c942473e11222c9e409f30f84fa51dbff0c5e562d13c7ddec0a90314700'),
    locale => readPreparedProjectCopy(locale).text('/source_ce725949808c334d06b6f386')],
  [diagnosticKey('outline-invalid-structure', '4ccec244289c8b6f6be1c7985da0cb8a3a7a9436b9c49b361363d4351a0266a8'),
    locale => readPreparedProjectCopy(locale).text('/source_eb8f0a635540a7b05579f332')],
  [diagnosticKey('outline-response-invalid', '374f54037e2f3ac4ff6d352901dc92a7e6edf13abea7dc48cd1e277c560f14f0'),
    locale => readPreparedProjectCopy(locale).text('/source_0c1a5b2b91d99e449071a684')],
  [diagnosticKey('outline-author-draft-invalid', 'a74ee68ee246f73046a2d87bddc8af82a10e5992189ef7126f2b536603cab77e'),
    locale => readPreparedProjectCopy(locale).text('/source_f6624637d0e5377b788042ae')],
  [diagnosticKey('prose-invalid', '858ccfeaee5ae024578bd7bbc00bd545cb574f630f15d781ec54a91ab10193d2'),
    locale => readPreparedProjectCopy(locale).text('/source_718bd452cbc024783334da75')],
  [diagnosticKey('prose-response-invalid', '85e462fc979afeb2353dbda3791fc8b1648bcb2df6eb2afbabbbab7a08665b38'),
    locale => readPreparedProjectCopy(locale).text('/source_c76a2ccd3cd28f6b24034a70')],
  [diagnosticKey('prose-author-draft-invalid', '41b74b3a76b3d3fc474be8d23a4da37ad92a75c79ac4f911c46ce7b3888c18dd'),
    locale => readPreparedProjectCopy(locale).text('/source_bbbce3ed33c74f31ebfd78a5')],
  [diagnosticKey('story-arc-stage-event-contract', '38051bebbff6dcd4e3a8b9056dd4b962e830f08cbea4f6eaed216be379746653'),
    locale => readPreparedProjectCopy(locale).text('/source_da280c117ae83c39f3dc9020')],
  [diagnosticKey('story-arc-invalid-structure', 'b10a1c611dffbde61639dc3e0334cfcf439913a5430cc3a432727c4e7e8b2c75'),
    locale => readPreparedProjectCopy(locale).text('/source_c5b941fda4d498c00abdf832')],
  [diagnosticKey('story-arc-create-stage-id', '540433d818faf61a4c5c27397de7826f6d8492321cfb9a574eb81ab2167b62d3'),
    locale => readPreparedProjectCopy(locale).text('/source_0e03c288e012f644d0e0b602')],
  [diagnosticKey('story-arc-target-missing', 'f13a60b845eba2f3b7436b8440a54f2c1bca55a1ba7bdb7423fcae597f0bf5de'),
    locale => readPreparedProjectCopy(locale).text('/source_c0b6c31a47571314f7572e0b')],
  [diagnosticKey('story-arc-transform-count', '9bab8e2a163949f58d2ad66af32b95f251390c348c69bbc08e1dcffe46c4093d'),
    locale => readPreparedProjectCopy(locale).text('/source_435fd3401c1b6cbff129fa95')],
  [diagnosticKey('story-arc-target-identity', 'ce917f6020ab7c74c526b48ed1517a6c64f86dd2c3f4f4e58a4cc08558105cd3'),
    locale => readPreparedProjectCopy(locale).text('/source_0995f6dbc6d76c853d0ea425')],
  [diagnosticKey('story-arc-stage-id-duplicate', '310c52f7363cdb091c3f6b0b7c0bb23608a5430905ee8768cf761e4f746c18c6'),
    locale => readPreparedProjectCopy(locale).text('/source_3f18470f674fe663c847c2af')],
  [diagnosticKey('story-arc-kind-mismatch', 'e22341bb0f2f55e208a35d2a22f32dcdd1f999d068c9196ef792c647fc808787'),
    locale => readPreparedProjectCopy(locale).text('/source_8e87150f8f76cbe490d3dc10')],
  [diagnosticKey('story-arc-kind-mismatch', 'da9787f35720c92f0d982b7d614cac78411c66620ef6395f4ec1d42e09b6dda8'),
    locale => readPreparedProjectCopy(locale).text('/source_919c779d5b433cdf28e89531')],
  [diagnosticKey('story-arc-kind-mismatch', '9d6edf5ae87a483383ded571e3a5c68ad808525a80496a19cc7935f7800c9b2b'),
    locale => readPreparedProjectCopy(locale).text('/source_424521a650bd81e4b569717c')],
  [diagnosticKey('story-arc-turning-point-normalized', '151c0d6c0450100e907f32eb98b30d48f2e7f5bce40f13770f20fb891f91ca7a'),
    locale => readPreparedProjectCopy(locale).text('/source_6b7e6329b14fe8487fcfae56')],
  [diagnosticKey('story-arc-turning-point-normalized', '5aa452bb8ae61478ad6b17196dceb1272f1909561b332e8882da7d3bfdf0a603'),
    locale => readPreparedProjectCopy(locale).text('/source_1d6d82f82aa17ac782a4bba2')],
  [diagnosticKey('story-arc-volume-range-normalized', '906aa2ddb2942ec37ae6977de38609e8ad1be81dc22a3193f5331057d41cab74'),
    locale => readPreparedProjectCopy(locale).text('/source_7159d4fa6dec5c686fdcd6be')],
  [diagnosticKey('story-arc-assumptions-invalid', 'e34750cefa99ecddc54788b19ab524cfd172c1c221e3c847d40619a01784bfbb'),
    locale => readPreparedProjectCopy(locale).text('/source_ffd1a6985e9105df82b5c1da')],
  [diagnosticKey('story-arc-empty-response', 'a00bf9a846d908d866c286837de6f45527a200287183a16a9648b28abaa3867f'),
    locale => readPreparedProjectCopy(locale).text('/source_2490654778b08c5de130b8d6')],
  [diagnosticKey('story-arc-stage-event-contract', 'bf254ff625556fad4baf54d5c592a313b05d213421e999f96d4e894fb730e16b'),
    locale => readPreparedProjectCopy(locale).text('/source_5b3cae462c7fe6e00520789c')],
  [diagnosticKey('story-arc-root-fields-invalid', '9e95957c9b294e0a0057b19fbd55c7bade5e45fc0184d6f77a60b8e96426bc2f'),
    locale => readPreparedProjectCopy(locale).text('/source_928e65148acf92d509ef6ae6')],
  [diagnosticKey('story-arc-list-invalid', '50b79c7154e67f08cc1fcc6c9ed78a87351ede417573ffaf30d14c1ad20a6457'),
    locale => readPreparedProjectCopy(locale).text('/source_ef7b6c229757f41377b88a3e')],
  [diagnosticKey('story-arc-item-invalid', '8530e108bed084e6053f4e28123e0f01f5e1b27820f33ede3218aed77c27f74f'),
    locale => readPreparedProjectCopy(locale).text('/source_1bd664d9e9e0eea022a2bf36')],
  [diagnosticKey('story-arc-author-draft-invalid', '33c79c3471203d0e51615edef2ea1e876bb3533832f0cdb00d80407a357651cc'),
    locale => readPreparedProjectCopy(locale).text('/source_6cb37abdcaaa9aed2de49124')],
  [diagnosticKey('story-arc-repair-provider-failed', 'ef063c942473e11222c9e409f30f84fa51dbff0c5e562d13c7ddec0a90314700'),
    locale => readPreparedProjectCopy(locale).text('/source_ce725949808c334d06b6f386')],
])

class IssueCopy extends ProjectCopyFragment {
  constructor(original: string, private readonly render: Render) { super(original) }
  formatNative(locale: LangCode): string { return this.render(locale) }
}

function issueCopy({code, message}: CreativeIssue): ProjectCopyFragment | string {
  // Parse only the fixed envelope emitted under this diagnostic code. The
  // entire parameter passes through verbatim, including quotes and braces.
  switch (code) {
    case 'creative-repair-pre-dispatch-cancelled':
    case 'creative-repair-pre-dispatch-rejected': {
      const detail = /^未发送定向修复；已保留首次产物。(.+)$/su.exec(message)?.[1]
      if (detail) return new IssueCopy(message, locale => readPreparedProjectCopy(locale).text('/source_7c63be18868fdbfd2f3bb565', { p0: detail }))
      code = 'creative-repair-pre-dispatch-rejected'
      break
    }
    case 'ttrpg-situation-protocol': {
      const detail = /^局势私域验证未通过：(.*)；原始回答已保存。$/su.exec(message)?.[1]
      if (detail === undefined) return message
      return new IssueCopy(message, locale => {
        const reason = messageCatalogSourceHash(detail) === '0d12c01250d092105f44f14e738b5fcd67a89a2a0d029e7d7a3769c29babccb8'
          ? readPreparedProjectCopy(locale).text('/source_f9c8f720207dfd31aa27782d') : detail
        return readPreparedProjectCopy(locale).text('/source_b8d1c093f04516d697f3f813', { p0: reason })
      })
    }
    case 'outline-count-exceeded': {
      const match = /^本轮只允许 (\d+) 项，候选包含 (\d+) 项。请删除多余项后再采纳。$/u.exec(message)
      if (match) return new IssueCopy(message, locale => readPreparedProjectCopy(locale).text('/source_3cd51074f5d18fe4b729e554', { p0: match[1], p1: match[2] }))
      return message
    }
    case 'outline-duplicate-title': {
      const title = /^当前层级已存在标题“(.+)”。$/su.exec(message)?.[1]
      return title ? new IssueCopy(message, locale => readPreparedProjectCopy(locale).text('/source_88f897cc1ca9d82faa2061f1', { p0: title })) : message
    }
    case 'story-arc-duplicate-name': {
      const name = /^当前作品已存在故事线“(.+)”。$/su.exec(message)?.[1]
      return name ? new IssueCopy(message, locale => readPreparedProjectCopy(locale).text('/source_098baadcde53fe3e2701540c', { p0: name })) : message
    }
    case 'story-arc-stage-id-unknown': {
      const id = /^故事线变换引用了未知 stageId：(.+)。$/su.exec(message)?.[1]
      return id ? new IssueCopy(message, locale => readPreparedProjectCopy(locale).text('/source_7b9193f656cceeb12951d014', { p0: id })) : message
    }
    case 'story-arc-assumption-item-invalid': {
      const item = /^第 (\d+) 项临时假设无效，已忽略；合法故事线仍保留。$/u.exec(message)?.[1]
      return item ? new IssueCopy(message, locale => readPreparedProjectCopy(locale).text('/source_2899a92872f12786a360e940', { p0: item })) : message
    }
  }
  const render = fixed.get(diagnosticKey(code, messageCatalogSourceHash(message)))
  return render ? new IssueCopy(message, render) : message
}

export function creativeIssueText(locale: LangCode, issue: CreativeIssue): string {
  const copy = issueCopy(issue)
  return typeof copy === 'string' ? copy : copy.formatNative(locale)
}

export function creativeIssueSummary(issues: readonly CreativeIssue[]) {
  return joinProjectCopyMessages(issues.map(issueCopy), new ProjectCopyText('/source_a1ca30adcc8772803d4eeba8', '；'))
}
