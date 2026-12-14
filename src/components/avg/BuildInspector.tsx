import { MediaFailureList } from '../../i18n/product-media-failure'
import { getProjectCopy as getSfPanelCopy } from "../../i18n/project-copy-browser"
import {ProjectCopyText as SfFeedbackText} from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage5 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from "react";
import type {
  WorkspaceScope,
  ProductRuntimePackageV1,
  AvgPresentationCue,
  ProductMediaKind,
  ProductMediaResolverV1,
} from "../../lib/types";
import { AVG_CUE_TYPES } from "../../lib/types/avg";
import { readProductProductionDetailsV1 } from "../../lib/product-production/service";
import { verifyProductBuildPreviewManifestV1 } from "../../lib/product-production/preview-manifest";
import { createBuildProductMediaResolver } from "../../lib/product-production/media-resolver";
import { ensureAvgProductionDraftV1 } from "../../lib/avg/draft-service";
import {
  saveAvgEditorV1,
  importAvgMediaV1,
  readAvgDraftMediaV1,
  validateAvgEditorV1,
} from "../../lib/avg/editor-service";
import { prepareAvgRevisionV1 } from "../../lib/avg/revision-production";


function JsonField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  const [text, setText] = useState(JSON.stringify(value, null, 2)),
    [error, setError] = useSfProjectMessageState('');
  useEffect(() => setText(JSON.stringify(value, null, 2)), [value]);
  return (
    <label>
      {label}
      <textarea
        aria-label={label}
        className="avg-editor-json"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          try {
            onChange(JSON.parse(text));
            setError("");
          } catch {
            setError(new SfProjectCopyText("/source_f1c2bed21ca6cd07937ad0b8", "格式有误，尚未保存此字段"));
          }
        }}
      />
      {error && <span role="alert">{error}</span>}
    </label>
  );
}
export default function BuildInspector({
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
  const sfProjectCopy2 = useSfProjectCopy2()

 const sfDisplayCopy2=useSfDisplayCopy2()
const KINDS: Record<string, string> = {
  background: getSfPanelCopy().text("/source_bc0bc9f340ae92372220f467"),
  "character-pose": sfDisplayCopy2.text("/source_82d38587d720c0a1bb0e8823"),
  "character-expression": sfDisplayCopy2.text("/source_fd348c0376af87cb8e0e7d05"),
  cg: "CG",
  ui: sfDisplayCopy2.text("/source_88b01e4966743628f4f8ddd4"),
  bgm: sfDisplayCopy2.text("/source_3c3638bb300c2032fec39135"),
  ambience: sfDisplayCopy2.text("/source_52e81210f24c0a3533b1754a"),
  sfx: sfDisplayCopy2.text("/source_5e9d80d0e3c3953a8a5bc76a"),
  voice: sfDisplayCopy2.text("/source_41318cd30bbc3cc22ed43940"),
}

 const sfDisplayCopy=useSfDisplayCopy()
const CUES: Record<string, string> = {
  "set-background": sfDisplayCopy.text("/source_1856da5fd17ae709302b850b"),
  "clear-background": sfDisplayCopy.text("/source_5bd62a6de43bb0fbaddd068e"),
  "set-overlay": sfDisplayCopy.text("/source_7c6420a5e9dad711db72df25"),
  "clear-overlay": sfDisplayCopy.text("/source_49f36c546791ac8c0f03f730"),
  "show-actor": sfDisplayCopy.text("/source_e65d4461235bd2ccd7a2cde1"),
  "hide-actor": sfDisplayCopy.text("/source_e1377755128b5f999e9a182f"),
  "show-cg": sfDisplayCopy.text("/source_e14a4cf3c9d909c603600c5a"),
  "clear-cg": sfDisplayCopy.text("/source_75baf76ebb41b0e75fcb840d"),
  "move-actor": sfDisplayCopy.text("/source_b3a364c2eba9ae023b1b5431"),
  "set-tone": sfDisplayCopy.text("/source_5bddf6a1c0f552c1a386eb48"),
  "play-audio": sfDisplayCopy.text("/source_3cc14feed62596729dfb8e13"),
  "stop-audio": sfDisplayCopy.text("/source_ad05ba0ec66858337fd83f65"),
  transition: sfDisplayCopy.text("/source_053b6d3e6323ac8719687966"),
  wait: sfDisplayCopy.text("/source_cdcc102d1aab0f3ad61d7b16"),
  camera: sfDisplayCopy.text("/source_48b9fe7f8f52488e267d45e1"),
  shake: sfDisplayCopy.text("/source_44349279c2024e33e590f5dd"),
  flash: sfDisplayCopy.text("/source_c687c64eecc48c5d658368b1"),
  mask: sfDisplayCopy.text("/source_4f709d0cdfd89be40c06ce1e"),
  "restore-snapshot": sfDisplayCopy.text("/source_1053e92ce289edb858c4d635"),
}

  const sfProjectCopy = useSfProjectCopy()

  const [pkg, setPkg] = useState<ProductRuntimePackageV1 | null>(null),
    [baseHash, setBaseHash] = useState(""),
    [error, setError] = useSfProjectMessageState(''),
    [notice, setNotice] = useSfProjectMessageState(''),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(false),
    [selected, setSelected] = useState(""),
    [urls, setUrls] = useState<Record<string, string>>({});
  const draftUrls=useRef<string[]>([])
  useEffect(()=>()=>draftUrls.current.forEach(url=>URL.revokeObjectURL(url)),[])
  const saveFailure=useRef("")
  const revision = useRef(0),
    queue = useRef(Promise.resolve()),
    [saving, setSaving] = useState(false);
  const [uploadKind, setUploadKind] = useState<ProductMediaKind>("background"),
    [license, setLicense] = useState(""),
    [character, setCharacter] = useState("");
  useEffect(() => {
    let active = true;
    let resolver: ProductMediaResolverV1 | undefined;
    setPkg(null);
    setError("");
    if (!scope || !productionId) return;
    setLoading(true);
    void (async () => {
      const d = await readProductProductionDetailsV1(scope, productionId, [
        "avg",
      ]);
      if (!d.build?.previewManifestJson) {
        setNotice(new SfProjectCopyText("/source_b044fa901222636bfe349687", "尚未生成可编辑版本；请先完成制作。"));
        return;
      }
      const preview = await verifyProductBuildPreviewManifestV1(
        d.build.previewManifestJson,
      );
      const draft=await ensureAvgProductionDraftV1(scope,productionId);
      if (!active) return;
      revision.current = draft?.revision ?? 0;
      setBaseHash(preview.previewHash);
      const restored =
        draft?.editorPreviewHash === preview.previewHash && draft.editorJson
          ? (JSON.parse(draft.editorJson) as ProductRuntimePackageV1)
          : preview.runtimePackage;
      setPkg(restored);
      setSelected(restored.narrative.nodes[0]?.key ?? "");
      setNotice(
        draft?.editorJson && draft.editorPreviewHash !== preview.previewHash
          ? new SfFeedbackText("/source_4960a1c233e164310672dc28", "旧编辑草稿属于先前版本；当前显示新版本，旧草稿仍保留在备份中。")
          : new SfFeedbackText("/source_2297c988cc00ea2dd98928a3", "编辑会保存草稿；提交修订后，需再次明确开始制作与验收。"),
      );
      resolver = await createBuildProductMediaResolver({
        scope,
        productBuildId: d.build.id!,
        preview,
      });
      if(!active){resolver.dispose();return}
      const media = await resolver.preload({
        assetKeys: (preview.runtimePackage.presentation?.assets ?? []).map(
          (a) => a.assetKey,
        ),
        maximumBytes: 128 * 1024 * 1024,
      });
      if (active) {
        const extra:Record<string,string>={}
        for(const asset of restored.presentation?.assets??[]){if(media.urls[asset.assetKey])continue;try{const bytes=await readAvgDraftMediaV1(scope,asset);const url=URL.createObjectURL(new Blob([bytes],{type:asset.mimeType}));draftUrls.current.push(url);extra[asset.assetKey]=url}catch{/* The following missing-resource notice keeps this visible. */}}
        setUrls({...media.urls,...extra});
        if (media.failures.length)
          setError(new MediaFailureList(media.failures));
      }
    })()
      .catch((e) => active && setError(preserveSfProjectMessage(e, String(e), "string")))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
      void resolver?.dispose();
    };
  }, [scope?.projectId, scope?.workId, productionId, setError, setNotice]); // eslint-disable-line react-hooks/exhaustive-deps
  const change = (edit: (next: ProductRuntimePackageV1) => void) => {
    if (!pkg || !scope) return;
    const next = structuredClone(pkg);
    edit(next);
    setPkg(next);
    setSaving(true);
    queue.current = queue.current
      .then(async () => {
        const row = await saveAvgEditorV1(
          scope,
          revision.current,
          baseHash,
          next,
        );
        revision.current = row.revision;
        setNotice(new SfProjectCopyText("/source_af454c20932979ef18f5622e", "编辑草稿已保存"));
      })
      .catch((e) => {saveFailure.current=String(e);setError(preserveSfProjectMessage(e, String(e), "string"))})
      .finally(() => setSaving(false));
  };
  const submit = async () => {
    if (!pkg || !scope || !productionId) return;
    setBusy(true);
    setError("");
    try {
      await queue.current;
      if(saveFailure.current)throw new SfProjectCopyError("/source_8f2e9de0e96232c2f510a68e", "编辑尚未成功保存，请刷新解决冲突后提交。")
      validateAvgEditorV1(pkg);
      await prepareAvgRevisionV1({
        scope,
        productionId,
        expectedPreviewHash: baseHash,
        runtimePackage: pkg,
      });
      onProduction();
    } catch (e) {
      setError(preserveSfProjectMessage(e, String(e), "string"));
    } finally {
      setBusy(false);
    }
  };
  const upload = async (file: File) => {
    if (!scope || !pkg) return;
    setBusy(true);
    setError("");
    try {
      const asset = await importAvgMediaV1({
        scope,
        data: await file.arrayBuffer(),
        mimeType: file.type,
        name: file.name,
        kind: uploadKind,
        license,
        altText: file.name,
        characterTag: character,
      });
      change((next) => {
        next.presentation ??= { version: 1, cues: [], assets: [] };
        next.presentation.assets.push(asset);
      });
      const url = URL.createObjectURL(file);
      draftUrls.current.push(url);
      setUrls((v) => ({ ...v, [asset.assetKey]: url }));
      setNotice(new SfProjectCopyText("/source_7387dcf1cec861fc6d110e38", "素材已保存；在演出中绑定到对应对白后提交修订。"));
    } catch (e) {
      setError(preserveSfProjectMessage(e, String(e), "string"));
    } finally {
      setBusy(false);
    }
  };
  const node = pkg?.narrative.nodes.find((n) => n.key === selected);
  const beats =
    pkg?.narrative.beats.filter((b) => b.nodeKey === selected) ?? [];
  const field = (
    label: string,
    value: string,
    edit: (next: ProductRuntimePackageV1, value: string) => void,
    area = false,
  ) => (
    <label>
      {label}
      {area ? (
        <textarea
          aria-label={label}
          value={value}
          onChange={(e) => change((n) => edit(n, e.target.value))}
        />
      ) : (
        <input
          aria-label={label}
          value={value}
          onChange={(e) => change((n) => edit(n, e.target.value))}
        />
      )}
    </label>
  );
  const patchCue = (key: string, patch: Partial<AvgPresentationCue>) =>
    change((n) => {
      const cue = n.presentation?.cues.find((c) => c.cueKey === key);
      if (cue) Object.assign(cue, patch);
    });
  return (
    <section className="lf-paper">
      <h3>
        {page === "narrative"
          ? <SfProjectMessage2 id="/source_35febc8faaac36b0bc3f61c2" />
          : page === "variables"
            ? <SfProjectMessage2 id="/source_48a7123d1ee88cbac9ade46d" />
            : page === "audio"
              ? <SfProjectMessage2 id="/source_eb29f635a6222afd1454f2a9" />
              : <SfProjectMessage3 id="/source_6927529b955c421d6cbf016f" />}
      </h3>
      {error && (
        <p className="avg-alert" role="alert">
          {error}
        </p>
      )}
      <p role="status">
        {loading ? <SfProjectMessage2 id="/source_9f5b5089560f078951e17668" /> : saving ? <SfProjectMessage2 id="/source_384d98e905e680f4889f8d2b" /> : notice}
      </p>
      {!pkg ? (
        <>
          <p>
            <SfProjectMessage id="/source_83ae52b12c54553aad2b0950" /></p>
          <button className="lf-action" onClick={onProduction}>
            <SfProjectMessage id="/source_6fbd70faabe0aa366f426c38" /></button>
        </>
      ) : (
        <>
          <div className="avg-actions">
            <button
              className="lf-action lf-action-primary"
              disabled={busy || saving}
              onClick={() => void submit()}
            >
              <SfProjectMessage id="/source_1910c754ccd64dc577367759" /></button>
            <button
              className="lf-action"
              disabled={busy || saving}
              onClick={() => {
                try {
                  validateAvgEditorV1(pkg);
                  setNotice(new SfProjectCopyText("/source_2f964d7668a174839a96c7ee", "结构与引用检查通过；请继续提交修订并试玩验收。"));
                } catch (e) {
                  setError(preserveSfProjectMessage(e, String(e), "string"));
                }
              }}
            >
              <SfProjectMessage id="/source_9e3a095d04cc6ca3fa59adea" /></button>
          </div>
          {page === "narrative" ? (
            <>
              <div className="avg-graph" aria-label={sfProjectCopy2.text("/source_808075404e7f6cf6883a37fd")}>
                {pkg.narrative.nodes.map((n) => (
                  <button
                    key={n.key}
                    aria-pressed={selected === n.key}
                    onClick={() => setSelected(n.key)}
                  >
                    {n.title}
                    <small className="block">
                      {n.kind === "ending"
                        ? <SfProjectMessage5 id="/source_6027805e45610d31237e5689" />
                        : n.kind === "entry"
                          ? <SfProjectMessage5 id="/source_fd0d4b7258c28a997a702878" />
                          : n.kind === "choice"
                            ? <SfProjectMessage3 id="/source_83d2dd4b164e661254c3c108" />
                            : <SfProjectMessage5 id="/source_f7031b9aa0db417bd1e4073d" />}{" "}
                      →{" "}
                      {n.successorKeys
                        .map(
                          (k) =>
                            pkg.narrative.nodes.find((v) => v.key === k)
                              ?.title ?? k,
                        )
                        .join("、") || <SfProjectMessage2 id="/source_c7b24e7997e96eaa17a73b05" />}
                    </small>
                  </button>
                ))}
              </div>
              <button
                className="lf-action"
                onClick={() => {
                  const key = `node.${crypto.randomUUID()}`;
                  change((p) =>
                    p.narrative.nodes.push({
                      key,
                      kind: "scene",
                      title: getSfPanelCopy().text("/source_23fa081d5d187254c8ed36bd"),
                      summary: "",
                      conditionJson: "{}",
                      effectsJson: "[]",
                      successorKeys: [],
                    }),
                  );
                  setSelected(key);
                }}
              >
                <SfProjectMessage3 id="/source_ac8666ecb1fbe03d5b4c4473" /></button>
              {node && (
                <article className="avg-editor-card">
                  <div className="avg-form">
                    {field(getSfPanelCopy().text("/source_dd65c3d243844ec346accd1d"), node.title, (n, v) => {
                      n.narrative.nodes.find((x) => x.key === selected)!.title =
                        v;
                    })}
                    {field(
                      getSfPanelCopy().text("/source_1dae57cc0be4110357212754"),
                      node.summary,
                      (n, v) => {
                        n.narrative.nodes.find(
                          (x) => x.key === selected,
                        )!.summary = v;
                      },
                      true,
                    )}
                    <label><SfProjectMessage id="/source_79e539c01f814192cbdffc00" params={{p0: (<select
                        value={node.kind}
                        onChange={(e) =>
                          change((n) => {
                            n.narrative.nodes.find(
                              (x) => x.key === selected,
                            )!.kind = e.target.value as typeof node.kind;
                          })
                        }
                      >
                        <option value="entry"><SfProjectMessage4 id="/source_fd0d4b7258c28a997a702878" /></option>
                        <option value="scene"><SfProjectMessage4 id="/source_f7031b9aa0db417bd1e4073d" /></option>
                        <option value="choice"><SfProjectMessage3 id="/source_83d2dd4b164e661254c3c108" /></option>
                        <option value="ending"><SfProjectMessage4 id="/source_6027805e45610d31237e5689" /></option>
                      </select>)}} /></label>
                  </div>
                  <h4><SfProjectMessage id="/source_7de2b05590da4f6f4ae3f472" /></h4>
                  {beats.map((b) => (
                    <div className="avg-editor-card" key={b.beatKey}>
                      <label><SfProjectMessage id="/source_c9271bfa6239ff82c8189776" params={{p0: (<select
                          value={b.kind}
                          onChange={(e) =>
                            change((n) => {
                              n.narrative.beats.find(
                                (x) => x.beatKey === b.beatKey,
                              )!.kind = e.target.value as typeof b.kind;
                            })
                          }
                        >
                          {[
                            ["narration", sfDisplayCopy.text("/source_d7ccc83c58b44901a7d25417")],
                            ["dialogue", sfDisplayCopy.text("/source_0997958e9b89e4d258c19c3b")],
                            ["action", sfDisplayCopy.text("/source_a49a9c5f38692f1d881fa86b")],
                            ["system", sfDisplayCopy.text("/source_f56c6c82203b33f632fb357d")],
                          ].map(([id, label]) => (
                            <option key={id} value={id}>
                              {label}
                            </option>
                          ))}
                        </select>)}} /></label>
                      {field(getSfPanelCopy().text("/source_83ccb2a9c2cd0677f902ffdd"), b.speakerKey ?? "", (n, v) => {
                        n.narrative.beats.find(
                          (x) => x.beatKey === b.beatKey,
                        )!.speakerKey = v || null;
                      })}
                      {field(
                        getSfPanelCopy().text("/source_cf6517e8dfd9805afe38ee99"),
                        b.text,
                        (n, v) => {
                          n.narrative.beats.find(
                            (x) => x.beatKey === b.beatKey,
                          )!.text = v;
                        },
                        true,
                      )}
                      <div className="avg-actions">
                        <button
                          className="lf-action"
                          onClick={() =>
                            change((n) => {
                              const list = n.narrative.beats
                                .filter((x) => x.nodeKey === selected)
                                .sort((a, b) => a.order - b.order);
                              const index = list.findIndex(
                                (x) => x.beatKey === b.beatKey,
                              );
                              if (index > 0)
                                [list[index - 1], list[index]] = [
                                  list[index],
                                  list[index - 1],
                                ];
                              list.forEach((x, i) => (x.order = i));
                            })
                          }
                        >
                          <SfProjectMessage3 id="/source_745bd6895cdf24e0d5d4cf03" /></button>
                        <button
                          className="lf-action"
                          onClick={() =>
                            change((n) => {
                              n.narrative.beats = n.narrative.beats.filter(
                                (x) => x.beatKey !== b.beatKey,
                              );
                              if (n.presentation)
                                n.presentation.cues =
                                  n.presentation.cues.filter(
                                    (c) => c.beatKey !== b.beatKey,
                                  );
                            })
                          }
                        >
                          <SfProjectMessage id="/source_e8d0a5960937203d1603cf32" /></button>
                      </div>
                    </div>
                  ))}
                  <button
                    className="lf-action"
                    onClick={() =>
                      change((n) =>
                        n.narrative.beats.push({
                          beatKey: `beat.${crypto.randomUUID()}`,
                          nodeKey: selected,
                          kind: "narration",
                          speakerKey: null,
                          text: getSfPanelCopy().text("/source_fcb6854858a5c42fc3c42f3c"),
                          order: beats.length,
                        }),
                      )
                    }
                  >
                    <SfProjectMessage id="/source_903ff2222d63f949d372847b" /></button>
                  <h4><SfProjectMessage id="/source_0d089dcbeeedd97e756c5b2e" /></h4>
                  {pkg.narrative.choices
                    .filter((c) => c.sourceNodeKey === selected)
                    .map((c) => (
                      <div className="avg-editor-card" key={c.choiceKey}>
                        {field(getSfPanelCopy().text("/source_409a5ada264d3d3bf647fa9d"), c.text, (n, v) => {
                          n.narrative.choices.find(
                            (x) => x.choiceKey === c.choiceKey,
                          )!.text = v;
                        })}
                        <label><SfProjectMessage id="/source_53cc6973e957521f70278fc9" params={{p0: (<select
                            value={c.targetNodeKey}
                            onChange={(e) =>
                              change((n) => {
                                const choice = n.narrative.choices.find(
                                  (x) => x.choiceKey === c.choiceKey,
                                )!;
                                choice.targetNodeKey = e.target.value;
                                const target = n.narrative.nodes.find(
                                  (x) => x.key === selected,
                                )!;
                                target.successorKeys = [
                                  ...new Set(
                                    n.narrative.choices
                                      .filter(
                                        (x) => x.sourceNodeKey === selected,
                                      )
                                      .map((x) => x.targetNodeKey),
                                  ),
                                ];
                              })
                            }
                          >
                            {pkg.narrative.nodes.map((n) => (
                              <option key={n.key} value={n.key}>
                                {n.title}
                              </option>
                            ))}
                          </select>)}} /></label>
                        <details>
                          <summary><SfProjectMessage id="/source_95ed028f53d8b55298341805" /></summary>
                          {(
                            [
                              "displayConditionJson",
                              "availableConditionJson",
                              "effectsJson",
                            ] as const
                          ).map((key) => (
                            <JsonField
                              key={key}
                              label={
                                key === "effectsJson"
                                  ? getSfPanelCopy().text("/source_b0ea0a73996b176349115fee")
                                  : key === "displayConditionJson"
                                    ? getSfPanelCopy().text("/source_d9aa650f3fcd4dce275e5926")
                                    : getSfPanelCopy().text("/source_8e62706be45c991e7913bf07")
                              }
                              value={JSON.parse(c[key])}
                              onChange={(v) =>
                                change((n) => {
                                  n.narrative.choices.find(
                                    (x) => x.choiceKey === c.choiceKey,
                                  )![key] = JSON.stringify(v);
                                })
                              }
                            />
                          ))}
                        </details>
                        <button
                          className="lf-action"
                          onClick={() =>
                            change((n) => {
                              n.narrative.choices = n.narrative.choices.filter(
                                (x) => x.choiceKey !== c.choiceKey,
                              );
                              n.narrative.nodes.find(
                                (x) => x.key === selected,
                              )!.successorKeys = [
                                ...new Set(
                                  n.narrative.choices
                                    .filter((x) => x.sourceNodeKey === selected)
                                    .map((x) => x.targetNodeKey),
                                ),
                              ];
                            })
                          }
                        >
                          <SfProjectMessage id="/source_b827e9bb8a6819d4870ebbb2" /></button>
                      </div>
                    ))}
                  <button
                    className="lf-action"
                    onClick={() =>
                      change((n) => {
                        const target =
                          n.narrative.nodes.find((x) => x.key !== selected)
                            ?.key ?? selected;
                        n.narrative.choices.push({
                          choiceKey: `choice.${crypto.randomUUID()}`,
                          sourceNodeKey: selected,
                          text: getSfPanelCopy().text("/source_2af69e27252525a6747941f2"),
                          description: "",
                          unavailableReason: "",
                          targetNodeKey: target,
                          displayConditionJson: "{}",
                          availableConditionJson: "{}",
                          effectsJson: "[]",
                          tags: [],
                          order: n.narrative.choices.length,
                        });
                        n.narrative.nodes.find(
                          (x) => x.key === selected,
                        )!.successorKeys = [
                          ...new Set([...node.successorKeys, target]),
                        ];
                      })
                    }
                  >
                    <SfProjectMessage id="/source_520c4de43589cd6f9ccacb61" /></button>
                  <details>
                    <summary><SfProjectMessage id="/source_4f4db8c9daa75090a8cf107a" /></summary>
                    <JsonField
                      label={sfProjectCopy2.text("/source_7fd9d1d65fa8772cd61049c1")}
                      value={JSON.parse(node.conditionJson)}
                      onChange={(v) =>
                        change((n) => {
                          n.narrative.nodes.find(
                            (x) => x.key === selected,
                          )!.conditionJson = JSON.stringify(v);
                        })
                      }
                    />
                    <JsonField
                      label={sfProjectCopy.text("/source_08812ae92a5a17ebf7240e90")}
                      value={JSON.parse(node.effectsJson)}
                      onChange={(v) =>
                        change((n) => {
                          n.narrative.nodes.find(
                            (x) => x.key === selected,
                          )!.effectsJson = JSON.stringify(v);
                        })
                      }
                    />
                  </details>
                </article>
              )}
            </>
          ) : page === "variables" ? (
            <>
              <h4><SfProjectMessage id="/source_e755ae170b3ae52c6e4e4c49" /></h4>
              <p>
                <SfProjectMessage id="/source_85e0a04d2ef67d816c549a06" /></p>
              <JsonField
                label={sfProjectCopy.text("/source_599abc8c577a9f3835930cdd")}
                value={pkg.definition.initialVariables}
                onChange={(v) =>
                  change((n) => {
                    n.definition.initialVariables = v as Record<
                      string,
                      unknown
                    >;
                  })
                }
              />
              <h4><SfProjectMessage id="/source_49ef79922bc85bdbb3fef9c1" /></h4>
              {pkg.narrative.nodes
                .filter((n) => n.kind === "ending")
                .map((n) => (
                  <article className="avg-editor-card" key={n.key}>
                    <h4>{n.title}</h4>
                    <p>{n.summary}</p>
                    <JsonField
                      label={sfProjectCopy.text("/source_3b05b02230aa739ce8a33e69")}
                      value={JSON.parse(n.conditionJson)}
                      onChange={(v) =>
                        change((p) => {
                          p.narrative.nodes.find(
                            (x) => x.key === n.key,
                          )!.conditionJson = JSON.stringify(v);
                        })
                      }
                    />
                  </article>
                ))}
            </>
          ) : page === "audio" ? (
            <>
              <p>
                <SfProjectMessage id="/source_6f216da978cb7dc2784ca4e1" /></p>
              {(pkg.presentation?.cues ?? []).map((c) => (
                <article className="avg-editor-card" key={c.cueKey}>
                  <div className="avg-form">
                    <label><SfProjectMessage id="/source_a5321d727a162f35f52039ee" params={{p0: (<select
                        value={c.beatKey}
                        onChange={(e) =>
                          patchCue(c.cueKey, { beatKey: e.target.value })
                        }
                      >
                        {pkg.narrative.beats.map((b) => (
                          <option key={b.beatKey} value={b.beatKey}>
                            {b.text.slice(0, 45)}
                          </option>
                        ))}
                      </select>)}} /></label>
                    <label><SfProjectMessage id="/source_a84f8d38e4f5e9ee06ab3747" params={{p0: (<select
                        value={c.type}
                        onChange={(e) =>
                          patchCue(c.cueKey, {
                            type: e.target.value as AvgPresentationCue["type"],
                          })
                        }
                      >
                        {AVG_CUE_TYPES.map((k) => (
                          <option key={k} value={k}>
                            {CUES[k]}
                          </option>
                        ))}
                      </select>)}} /></label>
                    <label><SfProjectMessage id="/source_29e1983a952f213570f2247f" params={{p0: (<select
                        value={c.phase}
                        onChange={(e) =>
                          patchCue(c.cueKey, {
                            phase: e.target
                              .value as AvgPresentationCue["phase"],
                          })
                        }
                      >
                        <option value="before"><SfProjectMessage id="/source_c21d609ce775227f1833c338" /></option>
                        <option value="during"><SfProjectMessage id="/source_5479583c4936abdd218a12a6" /></option>
                        <option value="after"><SfProjectMessage id="/source_68389daf088e386fdc9e934f" /></option>
                      </select>)}} /></label>
                    <label><SfProjectMessage id="/source_076f2c266c4d695ad59a8512" params={{p0: (<select
                        value={c.assetKey ?? ""}
                        onChange={(e) =>
                          patchCue(c.cueKey, {
                            assetKey: e.target.value || null,
                          })
                        }
                      >
                        <option value=""><SfProjectMessage id="/source_98578f8fa312e097e2496963" /></option>
                        {pkg.presentation?.assets.map((a) => (
                          <option key={a.assetKey} value={a.assetKey}>
                            {a.name}
                          </option>
                        ))}
                      </select>)}} /></label>
                    {(
                      [
                        "durationMs",
                        "order",
                        "volume",
                        "x",
                        "y",
                        "scale",
                        "opacity",
                      ] as const
                    ).map((k) => (
                      <label key={k}>
                        {
                          {
                            durationMs: sfDisplayCopy.text("/source_3b3fb27b3e906217b055162c"),
                            order: sfDisplayCopy.text("/source_da9f12481a07718a31ec49b6"),
                            volume: sfDisplayCopy.text("/source_76010db93354af448aaafcdf"),
                            x: sfDisplayCopy.text("/source_5484805add5582525620268f"),
                            y: sfDisplayCopy.text("/source_985aade0a01364fde717c98e"),
                            scale: sfDisplayCopy.text("/source_1fd21313f7e163181d56bc85"),
                            opacity: sfDisplayCopy.text("/source_05f1293993aea38ab788d0bd"),
                          }[k]
                        }
                        <input
                          type="number"
                          step="any"
                          value={c[k] ?? ""}
                          onChange={(e) =>
                            patchCue(c.cueKey, {
                              [k]:
                                e.target.value === ""
                                  ? null
                                  : Number(e.target.value),
                            })
                          }
                        />
                      </label>
                    ))}
                    {(["actorKey", "slot", "tone", "snapshotKey"] as const).map(
                      (k) => (
                        <label key={k}>
                          {
                            {
                              actorKey: sfDisplayCopy.text("/source_1bb6ba42be2d6b43d9ca5e9d"),
                              slot: sfDisplayCopy.text("/source_d435d94cc62b3175dffb4bf0"),
                              tone: sfDisplayCopy.text("/source_46828786b47fd7f5c0d33897"),
                              snapshotKey: sfDisplayCopy.text("/source_951e6af4ee3697a15b19e750"),
                            }[k]
                          }
                          <input
                            value={c[k] ?? ""}
                            onChange={(e) =>
                              patchCue(c.cueKey, {
                                [k]: e.target.value || null,
                              })
                            }
                          />
                        </label>
                      ),
                    )}
                    <label><SfProjectMessage id="/source_7a84dd347c7b85f2a0289ad4" params={{p0: (<input
                        type="checkbox"
                        checked={c.loop ?? false}
                        onChange={(e) =>
                          patchCue(c.cueKey, { loop: e.target.checked })
                        }
                      />)}} /></label>
                  </div>
                  <button
                    className="lf-action"
                    onClick={() =>
                      change((n) => {
                        if (n.presentation)
                          n.presentation.cues = n.presentation.cues.filter(
                            (x) => x.cueKey !== c.cueKey,
                          );
                      })
                    }
                  >
                    <SfProjectMessage id="/source_49b35a488e151886b72dd0d3" /></button>
                </article>
              ))}
              <button
                className="lf-action"
                disabled={!pkg.narrative.beats.length}
                onClick={() =>
                  change((n) => {
                    n.presentation ??= { version: 1, cues: [], assets: [] };
                    n.presentation.cues.push({
                      cueKey: `cue.${crypto.randomUUID()}`,
                      beatKey: n.narrative.beats[0].beatKey,
                      phase: "before",
                      type: "wait",
                      durationMs: 500,
                      easing: "linear",
                      order: n.presentation.cues.length,
                    });
                  })
                }
              >
                <SfProjectMessage id="/source_ea140c646516c683017fb977" /></button>
            </>
          ) : (
            <>
              <div className="avg-media-grid">
                {(pkg.presentation?.assets ?? [])
                  .filter(
                    (a) => page !== "visual" || a.mimeType.startsWith("image/"),
                  )
                  .map((a) => (
                    <article className="avg-editor-card" key={a.assetKey}>
                      {urls[a.assetKey] ? (
                        a.mimeType.startsWith("image/") ? (
                          <img src={urls[a.assetKey]} alt={a.altText} />
                        ) : (
                          <audio src={urls[a.assetKey]} controls />
                        )
                      ) : (
                        <p><SfProjectMessage id="/source_680b87cfdba87c90721dd924" /></p>
                      )}
                      <h4>{a.name}</h4>
                      <p>
                        {KINDS[a.kind]} · {Math.round(a.byteSize / 1024)} KB
                      </p>
                      <p><SfProjectMessage id="/source_277c7c21633dbf4989a99f10" params={{p0: (a.license)}} /></p>
                      {field(getSfPanelCopy().text("/source_44f78ce625aea89b106b3847"), a.altText, (n, v) => {
                        n.presentation!.assets.find(
                          (x) => x.assetKey === a.assetKey,
                        )!.altText = v;
                      })}
                      {field(getSfPanelCopy().text("/source_e0ef71699723f1c1c24f9aca"), a.characterTag, (n, v) => {
                        n.presentation!.assets.find(
                          (x) => x.assetKey === a.assetKey,
                        )!.characterTag = v;
                      })}
                    </article>
                  ))}
              </div>
              <article className="avg-editor-card">
                <h4><SfProjectMessage id="/source_99edab1b8d9a311c5b57ceb6" /></h4>
                <div className="avg-form">
                  <label><SfProjectMessage id="/source_50a4aaacf8c7ef9939a7453b" params={{p0: (<select
                      value={uploadKind}
                      onChange={(e) =>
                        setUploadKind(e.target.value as ProductMediaKind)
                      }
                    >
                      {Object.entries(KINDS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>)}} /></label>
                  <label><SfProjectMessage id="/source_6df3a3461df7875e7ca7105f" params={{p0: (<input
                      value={license}
                      onChange={(e) => setLicense(e.target.value)}
                    />)}} /></label>
                  <label><SfProjectMessage id="/source_5f09e472578b677f8c62b3d2" params={{p0: (<input
                      value={character}
                      onChange={(e) => setCharacter(e.target.value)}
                    />)}} /></label>
                  <label><SfProjectMessage id="/source_1e754382ba59e787304e355e" params={{p0: (<input
                      type="file"
                      disabled={busy || !license.trim()}
                      accept="image/png,image/jpeg,image/webp,audio/mpeg,audio/wav,audio/ogg,audio/mp4"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void upload(f);
                        e.target.value = "";
                      }}
                    />)}} /></label>
                </div>
                <p>
                  <SfProjectMessage id="/source_130552501e771079e5a08731" /></p>
              </article>
            </>
          )}
        </>
      )}
    </section>
  );
}
