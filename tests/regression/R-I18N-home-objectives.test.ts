import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { homeRunTitle } from '../../src/components/home/run-title'

it.each(SUPPORTED_LOCALES)('renders only recognized run identifiers and preserves the contract in %s', async locale => {
  await prepareProjectCopyLocale(locale)
  const copy = projectCopyTranslator(locale)
  function check(workflowKind: string, title: string, expected: string) {
    const contract = Object.freeze({ version: 1, objective: title, workflowKind })
    expect(homeRunTitle(copy, { title, contract })).toBe(expected)
    expect(homeRunTitle(copy, { title, contract: { ...contract, workflowKind: 'author' } })).toBe(title)
    const custom = title + ' {author} 😀'
    expect(homeRunTitle(copy, { title: custom, contract: { ...contract, objective: custom } })).toBe(custom)
    expect(contract.objective).toBe(title)
  }
  check('long-running-resumable', "整理章节 #12 的状态、事实、物品、年表、关系、伏笔与故事线候选", copy.text('/source_8c82de46b2aa8c9f10e0b191', { p0: "12" }))
  check('long-running-resumable', "完成章节 #12 正文保存后的检索、状态候选与章节记忆派生处理", copy.text('/source_fcc528f226f819df51024661', { p0: "12" }))
  check('long-running-resumable', "证明人工修正 sample-id", copy.text('/source_e62b6f14236fe456eb747aa4', { p0: "sample-id" }))
  check('long-running-resumable', "续写章节 #12 正文候选，并等待作者确认后写回", copy.text('/source_3ec1e5dd52b691bd98bcb595', { p0: copy.text('/source_1ce7ce9e4fc7f4cb0aaf896a'), p1: "12" }))
  check('long-running-resumable', "负责 ProductBuild 12 的有界 DAG 所有权、预算与 terminal join", copy.text('/source_52daa30ff1ea62470da5beee', { p0: "12" }))
  check('long-running-resumable', "执行 ProductBuild 12 的任务 sample-id", copy.text('/source_45cc4444d870e97dbbb5a5b1', { p0: "12", p1: "sample-id" }))
  check('multi-domain-sequential', "完成章节 #12 正文采纳后的七域交接、章节记忆、检索与确定性一致性守卫", copy.text('/source_8274fc899a65703aef9a5e32', { p0: "12" }))
  check('plan-execute', "从当前角色、关系、大纲和已写正文提取角色关系候选", copy.text('/source_ff1e15bd0c6b52b480ca4193'))
  check('plan-execute', "根据章节 #12 的影响图，提出一次作者确认式后续大纲摘要修订", copy.text('/source_b46a8dfa280592368cf8d7aa', { p0: "12" }))
  check('plan-execute', "重规划人工修正后的影响 12", copy.text('/source_57e9294f920bfc67ba777775', { p0: "12" }))
  check('plan-execute', "按影响处理计划 aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa 重建章节派生检索与摘要缓存", copy.text('/source_aa74e659001f6296aad0ed04', { p0: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" }))
  check('plan-execute', "作者复核影响项 sample-id（计划 aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa，决定 sample-id）", copy.text('/source_bc8914fc63493db831d3a245', { p0: "sample-id", p1: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", p2: "sample-id" }))
  check('plan-execute', "炉娘一句话写完百万字长篇", copy.text('/source_803fb219f900661451a81b4d'))
  check('plan-execute', "炉娘写作第 12 卷", copy.text('/source_f1e0ae02bbec853fc1ead6d9', { p0: "12" }))
  check('plan-execute', "炉娘一键写长篇初稿", copy.text('/source_e84a100298abbf1037a70e01'))
  for (const title of ['炉娘一句话写完百万字长篇', '炉娘写作第 12 卷', '炉娘一键写长篇初稿']) {
    const contract = { version: 1, workflowKind: 'plan-execute', objective: title }
    expect(homeRunTitle(copy, { title, contract })).toContain(locale === 'zh-CN' ? '炉娘' : 'Luniang')
  }
  check('plan-execute', "生成并由作者确认短篇 sample-id 候选", copy.text('/source_93e6ff97c58c247ad6199931', { p0: "sample-id" }))
  check('read-only-audit', "章节 #12 deep 一致性审计（正文 aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa）", copy.text('/source_155206e7d55033a7ad1a9e4c', { p0: "12", p1: "deep", p2: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" }))
  check('read-only-audit', "全文阅读评审 sample-id #12", copy.text('/source_fd46cfb27530748511772a05', { p0: "sample-id", p1: "12" }))
  check('read-only-audit', "明确从已保存原答验证封面图片；零模型、本机候选，须另经作者采用", copy.text('/source_0242e1487b36f50f3019f63e'))
  check('direct-generation', "共同事实原请求 aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa sample-id", copy.text('/source_8cf6b851a4ce40203a2af65e', { p0: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", p1: "sample-id" }))
  check('direct-generation', "共同局势原请求 aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa sample-id", copy.text('/source_ce215721492baf66564eac8f', { p0: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", p1: "sample-id" }))
  check('long-running-resumable', "定向修订章节 #12，报告 aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa，一次修订与一次复核后等待作者", copy.text('/source_0355ac06b87d662e5e55880d', { p0: "12", p1: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" }))
  expect(homeRunTitle(copy, { title: 'Author title', contract: null })).toBe('Author title')
})
