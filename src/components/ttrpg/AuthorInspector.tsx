import { getProjectCopy as getSfFixedCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyText as SfFixedText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFixedMessage } from "../../i18n/project-message-state"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useState } from "react";
import type { WorkspaceScope } from "../../lib/types";
import type { ProductRuntimePackageWithTtrpgV2 } from '../../lib/ttrpg/content-version';
import {
  readProductProductionDetailsV1,
  beginProductProductionEvolutionV1,
} from "../../lib/product-production/service";
import { verifyProductBuildPreviewManifestV1 } from "../../lib/product-production/preview-manifest";
import { createBuildProductMediaResolver } from "../../lib/product-production/media-resolver";
import TtrpgOpenAuthorDiagnostics from './TtrpgOpenAuthorDiagnostics';
export default function AuthorInspector({
  scope,
  productionId,
  page,
  onProduction,
}: {
  scope: WorkspaceScope | null;
  productionId: number | null;
  page: string;
  onProduction: () => void;
}) {
 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy = useSfProjectCopy()

  const [pkg, setPkg] = useState<ProductRuntimePackageWithTtrpgV2 | null>(null),
    [details, setDetails] = useState<Awaited<
      ReturnType<typeof readProductProductionDetailsV1>
    > | null>(null),
    [error, setError] = useSfProjectMessageState(''),
    [request, setRequest] = useState(""),
    [busy, setBusy] = useState(false),
    [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    let active = true;
    const created: string[] = [];
    setPkg(null);
    setDetails(null);
    setError("");
    setUrls({});
    if (scope && productionId)
      void (async () => {
        const d = await readProductProductionDetailsV1(scope, productionId, [
          "ttrpg",
        ]);
        if (!active) return;
        setDetails(d);
        if (!d.build?.previewManifestJson) return;
        const p = await verifyProductBuildPreviewManifestV1(
          d.build.previewManifestJson,
          { ttrpgProtocol: 2 },
        );
        if (!active) return;
        setPkg(p.runtimePackage);
        const resolver = await createBuildProductMediaResolver({
          scope,
          productBuildId: d.build.id!,
          preview: p,
        });
        const result: Record<string, string> = {};
        try {
        for (const asset of p.runtimePackage.presentation?.assets ?? []) {
          const blob = await resolver.read(asset.assetKey);
          if (blob) {
            const url = URL.createObjectURL(blob);
            created.push(url);
            result[asset.assetKey] = url;
          }
        }
        if (active) setUrls(result);
        else created.forEach((u) => URL.revokeObjectURL(u));
        } finally { resolver.dispose(); }
      })().catch((e) => {
        if (active) setError(preserveSfProjectMessage(e, String(e), "string"));
      });
    return () => {
      active = false;
      created.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [scope, productionId, page, setError]);
  useEffect(() => { setRequest(''); }, [scope?.projectId, scope?.worldId, scope?.workId, productionId]);
  const campaign = pkg?.ttrpg?.campaign;
  const collections = campaign
    ? page === "characters"
      ? [[new SfFixedText("/source_b2fc88ef97b305bd65f39e9f", "角色卡"), campaign.characterTemplates]]
      : page === "scenes"
        ? campaign.version === 2 ? [
            [new SfFixedText("/source_0e087f8fac5621ccba9bd4ef", "局势"), campaign.situationTemplates], [new SfFixedText("/source_b956012418c34d2e5016910b", "压力时钟"), campaign.clocks], [new SfFixedText("/source_7ad811d16a3220e1381cf6cd", "威胁"), campaign.fronts],
            [new SfFixedText("/source_a1786a97c78e9c5a0fcfa868", "冻结事实（作者可见）"), campaign.frozenWorldPredicateIndex.entries],
            [new SfFixedText("/source_59f9bd2f14f75fdb435221c3", "秘密（作者可见）"), campaign.secrets], [new SfFixedText("/source_078ec2ba5e19cfd33eebc6fa", "阶段闭合"), [campaign.stageClosurePolicy]],
          ] : [
            [new SfFixedText("/source_228c42b133302ab145042c9e", "场景"), campaign.scenes],
            [new SfFixedText("/source_bfc935ea3355dd6fd3fd0d88", "线索"), campaign.clues],
            [new SfFixedText("/source_d818fc5bb4a507c45e8ed9ab", "压力与威胁"), campaign.fronts],
            [new SfFixedText("/source_59f9bd2f14f75fdb435221c3", "秘密（作者可见）"), campaign.secrets],
            [new SfFixedText("/source_ab140aee5f99d40fc960e0aa", "结局"), campaign.endings],
          ]
        : [
            [new SfFixedText("/source_41ab2e0ecbec6674679cf06c", "地图"), campaign.tabletop?.maps ?? []],
            [new SfFixedText("/source_8f928020f53bf0866a2751b1", "玩家手册"), campaign.handouts],
          ]
    : [];
  return (
    <>
      <section className="lf-paper">
        <h3>
          {page === "characters"
            ? <SfProjectMessage2 id="/source_b2fc88ef97b305bd65f39e9f" />
            : page === "scenes"
              ? <SfProjectMessage2 id="/source_b4ab89b8f92895d4054a3ce0" />
              : page === "media"
                ? <SfProjectMessage2 id="/source_4a8ae50866f1a4bc7dcb4d0e" />
                : <SfProjectMessage2 id="/source_9eedd5faf6ec5ab0a79b6966" />}
        </h3>
        <p>
          <SfProjectMessage id="/source_ee6da6a09f3fda3b1c97b393" /></p>
        {error && <p role="alert">{error}</p>}
        {!campaign ? (
          <>
            <p>
              <SfProjectMessage id="/source_bd8ec88987dc55c2ec230b14" /></p>
            <button className="lf-action" onClick={onProduction}>
              <SfProjectMessage id="/source_6fbd70faabe0aa366f426c38" /></button>
          </>
        ) : (
          <>
            {collections.map(([label, list]) => (
              <section key={String(label)}>
                <h4>{renderSfFixedMessage(label as SfFixedText)()}</h4>
                {(list as unknown as Record<string, unknown>[]).map(
                  (item, i) => (
                    <details key={i} className="ttrpg-object">
                      <summary>
                        {String(item.title ?? item.name ?? getSfFixedCopy().text("/source_5e5ba8cfebd8e24ef4080e27", {p0: i + 1}))}
                      </summary>
                      {Object.entries(item)
                        .filter(
                          ([k]) => !k.endsWith("Key") && !k.endsWith("Keys"),
                        )
                        .map(([k, v]) => (
                          <div key={k}>
                            <strong>
                              {(
                                {
                                  description: sfDisplayCopy.text("/source_dc2ba467fc7ac96247845dff"),
                                  truth: sfDisplayCopy.text("/source_588da2e5bb71fe3778787075"),
                                  pitch: sfDisplayCopy.text("/source_2836f4a875bafef522a9843c"),
                                  epilogue: sfDisplayCopy.text("/source_48a88d877a9fbebf84125711"),
                                  body: sfDisplayCopy.text("/source_cf6517e8dfd9805afe38ee99"),
                                  goal: getSfFixedCopy().text("/source_5ff3eb2b714fce20590d97d4"),
                                  visibility: sfDisplayCopy.text("/source_9a5ac310e42f2354091b05e9"),
                                  controller: sfDisplayCopy.text("/source_71ba7b1dd5a3d3b7b3df9b89"),
                                  attributes: sfDisplayCopy.text("/source_86de52d178203799951d818b"),
                                  resources: getSfFixedCopy().text("/source_daa6d02a55bc3de909f27179"),
                                  revealRule: sfDisplayCopy.text("/source_bf9b0000b2a2b087d79d77b2"),
                                  sourceRefs: sfDisplayCopy.text("/source_bdef2fb796f2e8cc7663f120"),
                                  role: getSfFixedCopy().text("/source_7bf7da0483e69212a3e9a6b8"),
                                } as Record<string, string>
                              )[k] ?? k}
                            </strong>
                            <p className="ttrpg-object-value">
                              {typeof v === "string"
                                ? v
                                : JSON.stringify(v, null, 2)}
                            </p>
                          </div>
                        ))}
                    </details>
                  ),
                )}
              </section>
            ))}
            {["media", "media-all"].includes(page) && (
              <div className="lf-library-grid">
                {(pkg.presentation?.assets ?? []).map((a) => (
                  <article key={a.assetKey}>
                    <h4>{a.name}</h4>
                    {urls[a.assetKey] && a.mimeType.startsWith("image/") ? (
                      <img src={urls[a.assetKey]} alt={a.name} />
                    ) : null}
                    <p>
                      {a.kind} · {a.source}
                    </p>
                    <p><SfProjectMessage id="/source_87f5be205537c262d5060e8c" params={{p0: (a.license)}} /></p>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </section>
      {page === 'scenes' && scope && productionId && details && <TtrpgOpenAuthorDiagnostics
        key={`${scope.projectId}:${scope.worldId}:${scope.workId}:${productionId}`}
        scope={scope} productionId={productionId} onRevisionDraft={text => {
          if (request.includes(text)) return true;
          const next = request.trim() ? `${request}\n\n${text}` : text;
          setRequest(next);
          return true;
        }} />}
      {details && (
        <section className="lf-paper">
          <h3><SfProjectMessage id="/source_64b078417a00244b6ef5fa7f" /></h3>
          <p>
            <SfProjectMessage id="/source_da9a7ea8f27e2ea0cd23151f" /></p>
          <textarea
            aria-label={sfProjectCopy.text("/source_5a236272c9db80633cb89b80")}
            value={request}
            onChange={(e) => setRequest(e.target.value)}
            maxLength={10000}
          />
          <button
            className="lf-action"
            disabled={busy || !request.trim()}
            onClick={() => {
              if (!scope || !productionId || !details) return;
              setBusy(true);
              void beginProductProductionEvolutionV1({
                scope,
                productionId,
                expectedStateRevision: details.production.stateRevision,
                userText: request,
                affectedLanes:
                  page === "media" || page === "media-all"
                    ? ["visual"]
                    : ["content", "product"],
              })
                .then(onProduction)
                .catch((e) => setError(preserveSfProjectMessage(e, String(e), "string")))
                .finally(() => setBusy(false));
            }}
          >
            <SfProjectMessage id="/source_2e71be1cab5ffcbf68c721b9" /></button>
          <p><SfProjectMessage id="/source_a6a6788bc6033d5c3ebee627" /></p>
        </section>
      )}
    </>
  );
}
