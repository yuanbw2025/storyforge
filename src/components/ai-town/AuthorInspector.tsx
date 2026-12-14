import { useTranslation } from '../../i18n'
import { productMediaKindLabel } from '../../i18n/product-production'
import { getProjectCopy as getSfPanelCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyText as SfPanelText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfPanelMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useState } from "react";
import type { WorkspaceScope, ProductRuntimePackageV1 } from "../../lib/types";
import {
  readProductProductionDetailsV1,
  beginProductProductionEvolutionV1,
} from "../../lib/product-production/service";
import { verifyProductBuildPreviewManifestV1 } from "../../lib/product-production/preview-manifest";
import { createBuildProductMediaResolver } from "../../lib/product-production/media-resolver";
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
  const { lang } = useTranslation()
  const sfDisplayCopy = useSfDisplayCopy()


  const sfProjectCopy = useSfProjectCopy()

  const [pkg, setPkg] = useState<ProductRuntimePackageV1 | null>(null),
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
          "ai-town",
        ]);
        if (!active) return;
        setDetails(d);
        if (!d.build?.previewManifestJson) return;
        const p = await verifyProductBuildPreviewManifestV1(
          d.build.previewManifestJson,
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
  const campaign = pkg?.town;
  const collections: Array<[string | SfPanelText, unknown[]]> = campaign ? page==='characters' ? [[new SfPanelText("/source_22aed2fc142d29f07ccc9bf4", "居民"),campaign.residents],[new SfPanelText("/source_d2633435f1d72d3fb3975724", "初始关系"),campaign.relationships.map(edge=>({...edge,title:`${campaign.residents.find(r=>r.residentKey===edge.fromResidentKey)?.name??edge.fromResidentKey} → ${edge.toResidentKey==='player'?getSfPanelCopy().text("/source_991e63fe292063b64ae00e6a"):campaign.residents.find(r=>r.residentKey===edge.toResidentKey)?.name??edge.toResidentKey}`}))]] : page==='schedule' ? [[new SfPanelText("/source_b165461dc293f478f56529e9", "居民日程"),campaign.residents.map(r=>({name:r.name,schedule:r.schedule}))],[new SfPanelText("/source_161b6b665def0efaf4cd21ad", "生活事件"),campaign.eventSeeds],[new SfPanelText("/source_37d6147c13bd28619eddeace", "生活线"),campaign.lifeThreads]] : page==='media' ? [[new SfPanelText("/source_55b8aaed71d132f626a13a11", "地点"),campaign.map.locations],[new SfPanelText("/source_a44c7ba211320a43e426a379", "道路"),campaign.map.routes],[new SfPanelText("/source_401b2c6e82811a11363fdeaf", "共同项目"),[campaign.economy.sharedProject]]] : [] : [];
  return (
    <>
      <section className="lf-paper">
        <h3>
          {page === "characters"
            ? <SfProjectMessage2 id="/source_79d8fc556bade433788b9b54" />
            : page === "schedule"
              ? <SfProjectMessage2 id="/source_080fe11e63f0dd9b0688c986" />
              : page === "media"
                ? <SfProjectMessage2 id="/source_1086271cdb8de7c231330022" />
                : <SfProjectMessage2 id="/source_9eedd5faf6ec5ab0a79b6966" />}
        </h3>
        <p>
          <SfProjectMessage id="/source_0f275ffb552b42ca4486d5ab" /></p>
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
                <h4>{renderSfPanelMessage(label)()}</h4>
                {(list as unknown as Record<string, unknown>[]).map(
                  (item, i) => (
                    <details key={i} className="town-object">
                      <summary>
                        {String(item.title ?? item.name ?? getSfPanelCopy().text("/source_5e5ba8cfebd8e24ef4080e27", {p0: i + 1}))}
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
                                  description: sfDisplayCopy.text("/source_dc2ba467fc7ac96247845dff"), summary:getSfPanelCopy().text("/source_e13512ea9a505b7a69d6c4ec"), migrationReason:sfDisplayCopy.text("/source_34f6c1c61bd002936149cc82"),identityLocks:sfDisplayCopy.text("/source_39ad17d44a3f71c927746f7f"),voiceRules:sfDisplayCopy.text("/source_4fdc012a4d7534a0bd7ddcb0"),schedule:sfDisplayCopy.text("/source_a14f23af70166ec2402f8536"),startingKnowledge:sfDisplayCopy.text("/source_0e67745ccff79735f4d868e1"),goals:sfDisplayCopy.text("/source_fe96d1a518e0c19964c1e49a"),activity:sfDisplayCopy.text("/source_9e9bead81498b8980af6092c"),slot:sfDisplayCopy.text("/source_8614274f9cace9b6960e6955"),category:sfDisplayCopy.text("/source_b9a8cc6a3876d8cd2760339f"),cooldownDays:sfDisplayCopy.text("/source_0ea8913aba5e97a8921f4a07"),minimumDay:sfDisplayCopy.text("/source_29c5592cdbe902084f8afe6e"),eligibleSlots:sfDisplayCopy.text("/source_950513028c7a75b64683ed18"),intensity:sfDisplayCopy.text("/source_a2846644a638fb45f8f9bdd8"),openSlots:sfDisplayCopy.text("/source_cb7ee82c8c4edee5a6cb0e8f"),capacity:sfDisplayCopy.text("/source_833c218bcac75a94e70e6dc7"),tags:sfDisplayCopy.text("/source_1d0fd5f9336d9103b3ed62c6"),targetProgress:sfDisplayCopy.text("/source_64781f2e8805b3f3d38430d0"),title:sfDisplayCopy.text("/source_f28f5f1437ab025bf0720afa"), initialStage:sfDisplayCopy.text("/source_ffd60f90eb1bf56e1788014c"), travelSlots:sfDisplayCopy.text("/source_eafd11f41a426cc90a9dde9b"), bidirectional:sfDisplayCopy.text("/source_d4eb45207baa21be669312b9"),
                                  truth: sfDisplayCopy.text("/source_588da2e5bb71fe3778787075"),
                                  pitch: sfDisplayCopy.text("/source_2836f4a875bafef522a9843c"),
                                  epilogue: sfDisplayCopy.text("/source_48a88d877a9fbebf84125711"),
                                  body: sfDisplayCopy.text("/source_cf6517e8dfd9805afe38ee99"),
                                  goal: getSfPanelCopy().text("/source_5ff3eb2b714fce20590d97d4"),
                                  visibility: sfDisplayCopy.text("/source_9a5ac310e42f2354091b05e9"),
                                  controller: sfDisplayCopy.text("/source_71ba7b1dd5a3d3b7b3df9b89"),
                                  attributes: sfDisplayCopy.text("/source_86de52d178203799951d818b"),
                                  resources: getSfPanelCopy().text("/source_daa6d02a55bc3de909f27179"),
                                  revealRule: sfDisplayCopy.text("/source_bf9b0000b2a2b087d79d77b2"),
                                  sourceRefs: sfDisplayCopy.text("/source_bdef2fb796f2e8cc7663f120"),
                                  role: getSfPanelCopy().text("/source_7bf7da0483e69212a3e9a6b8"), name:sfDisplayCopy.text("/source_3292fa81d190dd156b337b86"), trust:sfDisplayCopy.text("/source_d1cd931be84cce03c36980c1"),intimacy:sfDisplayCopy.text("/source_2ba250fb322e5fee0f705464"),wariness:sfDisplayCopy.text("/source_db83b5c492f15310f58c6850"),reason:sfDisplayCopy.text("/source_8fabf2904c1ca0af74fc194e"),evidenceRefs:sfDisplayCopy.text("/source_2e9f011743981bcd1fda076f"),
                                } as Record<string, string>
                              )[k] ?? k}
                            </strong>
                            <div className="town-object-value">
                              {k==='schedule' && Array.isArray(v) ? <table><thead><tr><th><SfProjectMessage3 id="/source_8614274f9cace9b6960e6955" /></th><th><SfProjectMessage4 id="/source_55b8aaed71d132f626a13a11" /></th><th><SfProjectMessage id="/source_9e9bead81498b8980af6092c" /></th></tr></thead><tbody>{(v as import('../../lib/types').AiTownScheduleEntryV1[]).map((entry,index)=><tr key={index}><td>{{morning:sfDisplayCopy.text("/source_c6fe2eb2c986c38352fe8ca3"),'late-morning':sfDisplayCopy.text("/source_298336ec2c0e2e37cd12f98c"),noon:sfDisplayCopy.text("/source_5422a304a0bf193e48bdd6ab"),afternoon:sfDisplayCopy.text("/source_af81dcf37aa86091075e4394"),evening:sfDisplayCopy.text("/source_a9b1124b34615118f85ed09b"),midnight:sfDisplayCopy.text("/source_cabd0c664982e4983d84b298")}[entry.slot]}</td><td>{campaign.map.locations.find(l=>l.key===entry.locationKey)?.title??<SfProjectMessage2 id="/source_b23d999a8564a7e8eb12302b" />}</td><td>{entry.activity}</td></tr>)}</tbody></table>
                              : k==='startingKnowledge' && Array.isArray(v) ? <ul>{(v as Array<{statement:string;visibility:string}>).map((fact,index)=><li key={index}>{fact.statement} · {{public:sfDisplayCopy.text("/source_7a73baf0ce9abe54e3b5011d"),private:sfDisplayCopy.text("/source_412677b5b74ffd7678de66ab"),secret:sfDisplayCopy.text("/source_062a2931da683a9897c5a0b5")}[fact.visibility]??fact.visibility}</li>)}</ul>
                              : typeof v==='boolean' ? (v?<SfProjectMessage3 id="/source_d808f124af1f005a2bb4b9a8" />:<SfProjectMessage3 id="/source_9186c19174b82230df4ed7c8" />) : Array.isArray(v)&&v.every(item=>typeof item==='string') ? <ul>{v.map((text,index)=><li key={index}>{text}</li>)}</ul> : typeof v==='string' ? v : JSON.stringify(v,null,2)}
                            </div>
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
                    {urls[a.assetKey] && a.mimeType.startsWith('audio/') && <audio controls src={urls[a.assetKey]}/>}
                    {!urls[a.assetKey] && <p><SfProjectMessage id="/source_fae844233a96d2bbd83c0f79" /></p>}
                    <p>
                      {productMediaKindLabel(lang, a.kind)} · {a.source}
                    </p>
                    <p><SfProjectMessage id="/source_87f5be205537c262d5060e8c" params={{p0: (a.license)}} /></p>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </section>
      {campaign && (
        <section className="lf-paper">
          <h3><SfProjectMessage id="/source_64b078417a00244b6ef5fa7f" /></h3>
          <p>
            <SfProjectMessage id="/source_c5d04665dbccafba1d4c4d82" /></p>
          <textarea
            aria-label={sfProjectCopy.text("/source_320167d1510ab41eaea68cb9")}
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
                  page === "media-all" ? ["visual", "audio"] : ["content", "product", "visual"],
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
