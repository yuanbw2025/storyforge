import type { projectCopyTranslator } from '../../i18n/project-copy'

type Copy = ReturnType<typeof projectCopyTranslator>

/** Keep the hashed objective intact. Only recognize complete, typed run
 * identifiers from the corresponding contract. Unrecognized titles stay verbatim. */
export function homeRunTitle(copy: Copy, summary: { title: string; contract: unknown }): string {
  const { contract, title } = summary
  if (!contract || typeof contract !== 'object' || !('workflowKind' in contract)
    || !('version' in contract) || typeof contract.version !== 'number' || ![1, 2, 3].includes(contract.version)
    || !('objective' in contract) || contract.objective !== title) return title
  let match: RegExpExecArray | null
  if (contract.workflowKind === 'long-running-resumable') {
    match = /^整理章节 #([1-9][0-9]*) 的状态、事实、物品、年表、关系、伏笔与故事线候选$/u.exec(title)
    if (match) return copy.text('/source_8c82de46b2aa8c9f10e0b191', { p0: match[1] })
    match = /^完成章节 #([1-9][0-9]*) 正文保存后的检索、状态候选与章节记忆派生处理$/u.exec(title)
    if (match) return copy.text('/source_fcc528f226f819df51024661', { p0: match[1] })
    match = /^证明人工修正 ([A-Za-z0-9_.:-]+)$/u.exec(title)
    if (match) return copy.text('/source_e62b6f14236fe456eb747aa4', { p0: match[1] })
    match = /^定向修订章节 #([1-9][0-9]*)，报告 ([0-9a-f]{64})，一次修订与一次复核后等待作者$/u.exec(title)
    if (match) return copy.text('/source_0355ac06b87d662e5e55880d', { p0: match[1], p1: match[2] })
    match = /^负责 ProductBuild ([1-9][0-9]*) 的有界 DAG 所有权、预算与 terminal join$/u.exec(title)
    if (match) return copy.text('/source_52daa30ff1ea62470da5beee', { p0: match[1] })
    match = /^执行 ProductBuild ([1-9][0-9]*) 的任务 ([A-Za-z0-9_.:-]+)$/u.exec(title)
    if (match) return copy.text('/source_45cc4444d870e97dbbb5a5b1', { p0: match[1], p1: match[2] })
  }
  if (contract.workflowKind === 'long-running-resumable' || contract.workflowKind === 'generate-verify-revise') {
    match = /^(定向修订|续写|生成)章节 #([1-9][0-9]*) 正文候选，并等待作者确认后写回$/u.exec(title)
    if (match) {
      const operation = match[1] === '续写' ? copy.text('/source_1ce7ce9e4fc7f4cb0aaf896a')
        : match[1] === '定向修订' ? copy.text('/source_a632565e0b5f75729993bff0') : copy.text('/source_1ad1463fe16fc2a6464a3a80')
      return copy.text('/source_3ec1e5dd52b691bd98bcb595', { p0: operation, p1: match[2] })
    }
  }
  if (contract.workflowKind === 'multi-domain-sequential') {
    match = /^完成章节 #([1-9][0-9]*) 正文采纳后的七域交接、章节记忆、检索与确定性一致性守卫$/u.exec(title)
    if (match) return copy.text('/source_8274fc899a65703aef9a5e32', { p0: match[1] })
  }
  if (contract.workflowKind === 'plan-execute') {
    if (title === '从当前角色、关系、大纲和已写正文提取角色关系候选') return copy.text('/source_ff1e15bd0c6b52b480ca4193')
    match = /^根据章节 #([1-9][0-9]*) 的影响图，提出一次作者确认式后续大纲摘要修订$/u.exec(title)
    if (match) return copy.text('/source_b46a8dfa280592368cf8d7aa', { p0: match[1] })
    match = /^重规划人工修正后的影响 ([1-9][0-9]*)$/u.exec(title)
    if (match) return copy.text('/source_57e9294f920bfc67ba777775', { p0: match[1] })
    match = /^按影响处理计划 ([0-9a-f]{64}) 重建章节派生检索与摘要缓存$/u.exec(title)
    if (match) return copy.text('/source_aa74e659001f6296aad0ed04', { p0: match[1] })
    match = /^作者复核影响项 ([A-Za-z0-9_.:-]+)（计划 ([0-9a-f]{64})，决定 ([A-Za-z0-9_.:-]+)）$/u.exec(title)
    if (match) return copy.text('/source_bc8914fc63493db831d3a245', { p0: match[1], p1: match[2], p2: match[3] })
    if (title === '炉娘一句话写完百万字长篇') return copy.text('/source_803fb219f900661451a81b4d')
    match = /^炉娘写作第 ([1-9][0-9]*) 卷$/u.exec(title)
    if (match) return copy.text('/source_f1e0ae02bbec853fc1ead6d9', { p0: match[1] })
    if (title === '炉娘一键写长篇初稿') return copy.text('/source_e84a100298abbf1037a70e01')
    match = /^生成并由作者确认短篇 ([A-Za-z0-9_.:-]+) 候选$/u.exec(title)
    if (match) return copy.text('/source_93e6ff97c58c247ad6199931', { p0: match[1] })
  }
  if (contract.workflowKind === 'read-only-audit') {
    match = /^章节 #([1-9][0-9]*) (fast|deep) 一致性审计（正文 ([0-9a-f]{64})）$/u.exec(title)
    if (match) return copy.text('/source_155206e7d55033a7ad1a9e4c', { p0: match[1], p1: match[2], p2: match[3] })
    match = /^全文阅读评审 ([A-Za-z0-9_.:-]+) #([1-9][0-9]*)$/u.exec(title)
    if (match) return copy.text('/source_fd46cfb27530748511772a05', { p0: match[1], p1: match[2] })
    if (title === '明确从已保存原答验证封面图片；零模型、本机候选，须另经作者采用') return copy.text('/source_0242e1487b36f50f3019f63e')
  }
  if (contract.workflowKind === 'direct-generation') {
    match = /^共同事实原请求 ([0-9a-f]{64}) ([A-Za-z0-9_.:-]+)$/u.exec(title)
    if (match) return copy.text('/source_8cf6b851a4ce40203a2af65e', { p0: match[1], p1: match[2] })
    match = /^共同局势原请求 ([0-9a-f]{64}) ([A-Za-z0-9_.:-]+)$/u.exec(title)
    if (match) return copy.text('/source_ce215721492baf66564eac8f', { p0: match[1], p1: match[2] })
  }
  return title
}
