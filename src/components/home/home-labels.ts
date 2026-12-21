import { homeRunTitle } from './run-title'
import { useProjectCopy } from '../../i18n/project-copy-react'
import { workLabel as legacyWorkLabel, runSummary } from '../../lib/home/catalog'
import type { AgentRunRecord, Work } from '../../lib/types'

export function useHomeLabels(){
 const copy=useProjectCopy()
 const workKindLabels:Record<string,string>={
  "长篇":copy.text("/source_0108b5a3de078bdd104a98f9"),
  "短篇":copy.text("/source_16538a4e468ca31b54422139"),
  "剧本":copy.text("/source_bcae06aed64e106a3210d048"),
  "漫画":copy.text("/source_b32111c33ba6c0a2331b2021"),
  "漫剧素材":copy.text("/source_fb775683a6e1b50ed9fd05b8"),
  "AVG":copy.text("/source_c100d745af0e93dd28196f59"),
  "跑团":copy.text("/source_0f6269e3d60e6a02069ccd86"),
  "AI 小镇":copy.text("/source_4e29953d0fcc6c7b69d144ab"),
  "角色聊天":copy.text("/source_22b735e5c74bb1573b885323")
 }
 const runLabels:Record<string,string>={
  planned:copy.text("/source_5b715411b1f997429e8a1302"),
  running:copy.text("/source_dc9591e56d502b436c29bdd2"),
  awaiting_confirmation:copy.text("/source_0bf3a4f69b03769a8f0fd885"),
  verifying:copy.text("/source_784f9b54ae2ba27b3adbae15"),
  completed:copy.text("/source_33d8af75535e9295398dd96d"),
  paused:copy.text("/source_403697b177162c200116c36c"),
  recovering:copy.text("/source_7567989a7f2c92e9cc5645a2"),
  failed:copy.text("/source_f6d42bb982b81577676a7092"),
  cancelled:copy.text("/source_1f09917d209d3af7bbcd9e65"),
  recovery_required:copy.text("/source_c6c39053f9d26836fb049f2e")
 }
 return {workKindLabels,runLabels,workLabel:(work:Work)=>workKindLabels[legacyWorkLabel(work)],
  runTitle:(run:AgentRunRecord)=>homeRunTitle(copy, runSummary(run,{missingObjective:copy.text("/source_0aa9fe578e13e6469d13e725"),invalidRecord:copy.text("/source_d269670d10e1900c72c03462")}))}
}
