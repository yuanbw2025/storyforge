import { productionCommandError } from '../../i18n/production-command'
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { assertCurrentProductEntryV1, evaluateCurrentProductEntryV1 } from '../../lib/product/product-catalog'
import { useEffect, useRef, useState } from "react";
import type {
  WorkspaceScope,
  TtrpgCampaignDesignV2,
  TtrpgCampaignProposalSectionV2,
  ProductProductionBriefV3,
} from "../../lib/types";
import { readProductProductionDetailsV1 } from "../../lib/product-production/service";
import { parseProductProductionBriefV3 } from "../../lib/product-production/contracts";
import { executeProductProductionCommand } from "../../lib/product-production/commands";
import { generateTtrpgCampaignProposalCandidateV2 } from "../../lib/ttrpg/campaign-proposal-harness";
import { useAIConfigStore } from "../../stores/ai-config";
import { resolveRequestConfig } from "../../lib/ai/client";
import { isAIConfigReady } from "../../lib/ai/config-readiness";
import TtrpgCampaignProposalSelector from "./TtrpgCampaignProposalSelector";
import { registerPendingDraftFlusherV1 } from "../../lib/authoring/pending-edit-coordinator";
import TtrpgOpenBriefReview from './TtrpgOpenBriefReview';
export default function AuthorProposal({
  scope,
  productionId,
  onProduction,
}: {
  scope: WorkspaceScope;
  productionId: number;
  onProduction?: () => void;
}) {
  const canAuthor = evaluateCurrentProductEntryV1('upper.ttrpg').enterable
  const [details, setDetails] = useState<Awaited<
      ReturnType<typeof readProductProductionDetailsV1>
    > | null>(null),
    [design, setDesign] = useState<TtrpgCampaignDesignV2 | null>(null),
    [openBrief, setOpenBrief] = useState<ProductProductionBriefV3 | null>(null),
    [error, setError] = useSfProjectMessageState(''),
    [notice, setNotice] = useSfProjectMessageState(''),
    [busy, setBusy] = useState(false),
    [dirty, setDirty] = useState(false);
  const config = useAIConfigStore((s) => s.config);
  useEffect(() => {
    let active = true;
    setDetails(null); setOpenBrief(null); setDesign(null); setError('');
    void readProductProductionDetailsV1(scope, productionId, ["ttrpg"])
      .then((d) => {
        if (active) {
          const brief = d.brief ? parseProductProductionBriefV3(d.brief.briefJson) : null;
          setDetails(d);
          setOpenBrief(brief?.ttrpgOpen ? brief : null);
          setDesign(
            brief?.ttrpg?.campaignDesign ?? null,
          );
          setDirty(false);
        }
      })
      .catch((e) => {
        if (active) setError(preserveSfProjectMessage(e, String(e), "string"));
      });
    return () => {
      active = false;
    };
  }, [scope, productionId, setError]);
  const save = async (next: TtrpgCampaignDesignV2) => {
    assertCurrentProductEntryV1('upper.ttrpg')
    if (!details?.brief || details.build)
      throw new SfProjectCopyError("/source_341e476c6e3e2646104b371d", "已进入制作的版本不可在这里改写，请从方案页生成新一版");
    const brief = parseProductProductionBriefV3(details.brief.briefJson);
    if (!brief.ttrpg) throw new SfProjectCopyError("/source_a4404349a9f2c9799786e709", "缺少跑团方案");
    const receipt = await executeProductProductionCommand({
      scope,
      productionId,
      command: {
        type: "save-brief-revision",
        commandId: crypto.randomUUID(),
        expectedStateRevision: details.production.stateRevision,
        parentRevision: details.production.currentBriefRevision,
        brief: {
          ...brief,
          ttrpg: { ...brief.ttrpg, campaignDesign: next },
          unresolvedDecisionKeys: next.selection.confirmed
            ? brief.unresolvedDecisionKeys.filter(
                (k) => k !== "ttrpg-campaign-proposal-selection",
              )
            : [
                ...new Set([
                  ...brief.unresolvedDecisionKeys,
                  "ttrpg-campaign-proposal-selection",
                ]),
              ],
        },
      },
    });
    if (!receipt.ok) {
      if (receipt.result.message == null) throw new SfProjectCopyError('/source_3928b470038cdc9222620553', "方案已变化")
      throw productionCommandError(receipt)
    }
    setDetails(
      await readProductProductionDetailsV1(scope, productionId, ["ttrpg"]),
    );
    setDesign(next);
    setDirty(false);
    setNotice(new SfProjectCopyText("/source_355006c2f220191cb133431e", "提案已保存，开始制作仍需明确授权。"));
  };
  const flushRef = useRef<() => Promise<void>>(async () => {});
  flushRef.current = async () => {
    if (busy) throw new SfProjectCopyError("/source_839bc2df65e2611b13965ab8", "提案正在处理，请完成后再切换");
    if (dirty && design) await save(design);
  };
  useEffect(() => registerPendingDraftFlusherV1(() => flushRef.current()), []);
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (dirty || busy) { event.preventDefault(); event.returnValue = ""; }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty, busy]);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (e) {
      setError(preserveSfProjectMessage(e, String(e), "string"));
    } finally {
      setBusy(false);
    }
  };
  const generate = (sections?: TtrpgCampaignProposalSectionV2[]) =>
    void run(async () => {
      if (!details?.brief || !design) throw new SfProjectCopyError("/source_0b7620af216f44813c6281f5", "请先准备方案");
      const brief = parseProductProductionBriefV3(details.brief.briefJson);
      const t = brief.ttrpg!;
      const result = await generateTtrpgCampaignProposalCandidateV2({
        scope,
        worldReleaseId: brief.source.worldReleaseId,
        sourcePurpose: brief.source.sourcePurpose,
        objective: t.naturalLanguageInstruction,
        seed: {
          title: t.campaign.title,
          background: t.campaign.background,
          coreConflict: t.campaign.coreConflict,
          opening: t.story.openingScene,
          structure: t.story.structure,
        },
        priorDesign: design,
        regenerateSections: sections,
        aiConfig: config,
      });
      await save(result.design);
    });
  if (openBrief?.ttrpgOpen) return <>
    {error && <p role="alert">{error}</p>}
    <TtrpgOpenBriefReview brief={openBrief} started={Boolean(details?.build)} onProduction={onProduction} />
  </>;
  return (
    <section className="lf-paper">
      {!canAuthor && <p role="status"><SfProjectMessage id="/source_79b2111293365390b4fa5d66" /></p>}
      <h3><SfProjectMessage id="/source_3f33efeae8f988388195a043" /></h3>
      <p>
        <SfProjectMessage id="/source_3d9405c9951a54376493389c" /></p>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {details?.build ? (
        <p>
          <SfProjectMessage id="/source_a06b2bc8edb7f114a9d60f4d" /></p>
      ) : null}
      {design ? (
        <fieldset disabled={busy || !canAuthor || Boolean(details?.build)}>
          <TtrpgCampaignProposalSelector
            value={design}
            onChange={(v) => {
              setDesign(v);
              setDirty(true);
            }}
            onGenerateAi={generate}
            aiGenerating={busy}
            aiReady={isAIConfigReady(resolveRequestConfig(config, { category: "authoring.ttrpg-campaign", projectId: scope.projectId }).config)}
          />
          <button
            className="lf-action lf-action-primary"
            disabled={!dirty}
            onClick={() => void run(() => save(design))}
          >
            <SfProjectMessage id="/source_c2f308b56d08abe03770d922" /></button>
          {dirty && <p><SfProjectMessage id="/source_09727ad7b28e5f357bc58e50" /></p>}
        </fieldset>
      ) : (
        <p><SfProjectMessage id="/source_0c637c2ea4e65eeb7c4b717e" /></p>
      )}
    </section>
  );
}
