import { getProjectCopy as getSfNativeCaptionCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import type { TtrpgCampaignDesignV2, TtrpgCampaignProposalSectionV2 } from '../../lib/types'
import {
  parseTtrpgCampaignDesignV2,
  TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2,
} from '../../lib/ttrpg/campaign-proposal'

const SECTION_LABELS: Record<TtrpgCampaignProposalSectionV2, string> = {
  get background() { return getSfNativeCaptionCopy().text("/source_074b2c973b4657eff53ad27d") }, get coreConflict() { return getSfNativeCaptionCopy().text("/source_9b9dc0eeb3044f517839ce18") }, get opening() { return getSfNativeCaptionCopy().text("/source_fd0d4b7258c28a997a702878") }, get fronts() { return getSfNativeCaptionCopy().text("/source_9d408d683cd427fbc0680a19") },
  get secrets() { return getSfNativeCaptionCopy().text("/source_062a2931da683a9897c5a0b5") }, get endings() { return getSfNativeCaptionCopy().text("/source_ffc7d6caba7255bab51188fa") },
}

export default function TtrpgCampaignProposalSelector(props: {
  value: TtrpgCampaignDesignV2
  onChange: (value: TtrpgCampaignDesignV2) => void
  onGenerateAi?: (sections?: TtrpgCampaignProposalSectionV2[]) => void
  aiGenerating?: boolean
  aiReady?: boolean
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const update = (mutate: (draft: TtrpgCampaignDesignV2) => void) => {
    const next = structuredClone(props.value)
    mutate(next)
    props.onChange(parseTtrpgCampaignDesignV2(next))
  }
  return <section className="mt-4 rounded border border-accent/30 bg-accent/5 p-4" data-testid="ttrpg-campaign-proposal-selector">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div><strong className="text-xs text-text-primary"><SfProjectMessage id="/source_59f88ebbd03d03e5d6f81f67" /></strong><p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_f6f748e3019205ecb5138d70" /></p></div>
      <div className="flex items-center gap-2"><span className="rounded border border-border px-2 py-1 text-[9px] text-text-muted">{props.value.origin === 'ai-candidate' ? <SfProjectMessage2 id="/source_d260931dda8130d662a45fdd" params={{p0: (`${(props.value.candidateEvidence?.runId)}`)}} /> : <SfProjectMessage2 id="/source_127fbf1ede9cf502f5559d1e" />}</span>{props.onGenerateAi && <button type="button" disabled={props.aiGenerating || !props.aiReady} onClick={() => props.onGenerateAi?.()} className="rounded bg-purple-600 px-3 py-2 text-[10px] text-white disabled:opacity-40">{props.aiGenerating ? <SfProjectMessage3 id="/source_af40633a3e415f3494abef31" /> : props.value.origin === 'ai-candidate' ? <SfProjectMessage2 id="/source_0e693dbd39722454b3aeb946" /> : <SfProjectMessage2 id="/source_30f2c106a234aab0b45bee9e" />}</button>}</div>
    </div>
    <div className="mt-3 grid gap-2 lg:grid-cols-3">
      {props.value.proposals.map((proposal) => <article key={proposal.proposalKey} className={`rounded border p-3 ${props.value.selection.baseProposalKey === proposal.proposalKey ? 'border-accent bg-bg-elevated' : 'border-border bg-bg-base'}`}>
        <div className="flex items-start justify-between gap-2"><strong className="text-xs text-text-primary">{proposal.title}</strong><button type="button" onClick={() => update(next => {
          next.selection.baseProposalKey = proposal.proposalKey
          for (const section of TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2) {
            if (!next.selection.lockedSections.includes(section)) next.selection.sectionSources[section] = proposal.proposalKey
          }
          next.selection.confirmed = false
        })} className="rounded border border-accent/40 px-2 py-1 text-[9px] text-accent"><SfProjectMessage id="/source_643babac6e68deaba32372b1" /></button></div>
        <p className="mt-2 text-[10px] leading-5 text-text-muted">{proposal.pitch}</p>
        <dl className="mt-2 grid gap-1 text-[9px] text-text-secondary"><div><dt className="inline text-text-muted"><SfProjectMessage id="/source_402d9dea1d5291cc707c5d54" /></dt><dd className="inline">{proposal.coreConflict}</dd></div><div><dt className="inline text-text-muted"><SfProjectMessage id="/source_ab17be5d596bb7aae7026825" /></dt><dd className="inline">{proposal.opening}</dd></div><div><dt className="inline text-text-muted"><SfProjectMessage id="/source_49dc7def015490290dbb33ed" /></dt><dd className="inline">{proposal.structure}</dd></div></dl>
        <p className="mt-2 break-all text-[8px] leading-4 text-text-muted"><SfProjectMessage3 id="/source_4adccd598c048015c0275a23" params={{p0: (proposal.sourceRefs.join(' · '))}} /></p>
      </article>)}
    </div>
    <div className="mt-3 grid gap-2 md:grid-cols-2 lg:grid-cols-3">
      {TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2.map((section) => <div key={section} data-proposal-section={section} className="grid gap-1 rounded border border-border bg-bg-base p-2 text-[10px] text-text-muted">
        <span className="flex items-center justify-between gap-2"><strong className="text-text-primary">{SECTION_LABELS[section]}</strong><label className="flex items-center gap-1"><SfProjectMessage id="/source_7dd27303798598c52901a04a" params={{p0: (<input type="checkbox" checked={props.value.selection.lockedSections.includes(section)} onChange={(event) => update(next => {
          next.selection.lockedSections = event.target.checked
            ? [...new Set([...next.selection.lockedSections, section])]
            : next.selection.lockedSections.filter(item => item !== section)
          next.selection.confirmed = false
        })} />)}} /></label></span>
        <select aria-label={sfProjectCopy2.text("/source_5daa81304a1f8134ba91a038", {p0: (`${(SECTION_LABELS[section])}`)})} disabled={props.value.selection.lockedSections.includes(section)} value={props.value.selection.sectionSources[section]} onChange={(event) => update(next => { next.selection.sectionSources[section] = event.target.value; next.selection.confirmed = false })} className="rounded border border-border bg-bg-elevated p-2 text-[10px] text-text-primary disabled:opacity-60">
          {props.value.proposals.map(proposal => <option key={proposal.proposalKey} value={proposal.proposalKey}>{proposal.title}</option>)}
        </select>
        {props.onGenerateAi && <button type="button" disabled={props.aiGenerating || !props.aiReady || props.value.selection.lockedSections.includes(section)} onClick={() => props.onGenerateAi?.([section])} className="rounded border border-purple-500/40 px-2 py-1 text-[9px] text-purple-600 disabled:opacity-40"><SfProjectMessage id="/source_458a7d81e4d57f68fa100ba3" params={{p0: (SECTION_LABELS[section])}} /></button>}
      </div>)}
    </div>
    <label className="mt-3 grid gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_1953bc5f2add879a320f088b" params={{p0: (<textarea rows={2} maxLength={4000} value={props.value.selection.authorNotes} onChange={(event) => update(next => { next.selection.authorNotes = event.target.value; next.selection.confirmed = false })} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" placeholder={sfProjectCopy.text("/source_f3060a99d17503f43b617e41")} />)}} /></label>
    <label className="mt-3 flex items-start gap-2 rounded border border-accent/30 bg-bg-base p-3 text-[10px] text-text-muted"><input type="checkbox" className="mt-0.5" checked={props.value.selection.confirmed} onChange={(event) => update(next => { next.selection.confirmed = event.target.checked })} /><span><SfProjectMessage id="/source_a4571906755835271806d439" params={{p0: (<strong className="block text-text-primary"><SfProjectMessage id="/source_2a333bf16c3c0fe17af3458b" /></strong>)}} /></span></label>
  </section>
}
