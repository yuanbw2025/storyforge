import {comicPageSummaryDraftKeyV1,comicPanelDraftKeyV1,readComicAuthorDraft,saveComicAuthorDraft} from '../../lib/comic/authoring';
import {queueCandidateDraftV1,flushCandidateDraftsV1} from '../../lib/agent/candidate-draft-coordinator';
import {registerPendingDraftFlusherV1} from '../../lib/authoring/pending-edit-coordinator';
import ComicReleaseHistory from './ComicReleaseHistory';
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { nanoid } from "nanoid";
import {
  ChevronLeft,
  ChevronRight,
  Check,
  Eye,
  Images,
  Layers3,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Unlock,
} from "lucide-react";
import type {
  AdaptationProject,
  AdaptationSourceUnit,
  ComicMediaAsset,
  ComicPage,
  ComicPanel,
  ComicVisualSubject,
  MediaRightsV1,
  Work,
  WorkspaceScope,
} from "../../lib/types";
import type { AdaptationFreshnessReport } from "../../lib/adaptation/source-manifest";
import { db } from "../../lib/db/schema";
import {
  inspectAdaptationFreshness,
  listActiveSourceUnits,
  resyncAdaptationSource,
} from "../../lib/adaptation/source-manifest";
import { reopenAdaptationProductionV1 } from "../../lib/adaptation/completion";
import {
  applyComicPageTemplateV1,
  createManualComicPageV1,
  deleteComicPage,
  listComicPages,
  listComicVisualSubjects,
  reorderComicPages,
  reorderComicPanels,
  saveComicVisualSubject,
  updateComicPage,
  updateComicPanel,
} from "../../lib/comic/service";
import {
  commitUploadedComicAssetV1,
  generateComicPanelCandidatesV1,
  generateComicSubjectCandidatesV1,
  listComicMediaAssets,
  readComicAssetDataUrlV1,
  removeComicMediaAssetV1,
  selectComicMediaAssetV1,
} from "../../lib/comic/media-service";
import {
  inspectComicQualityV1,
  type ComicQualityReportV1,
} from "../../lib/comic/qa";
import {
  renderComicArchiveV1,
  renderComicPageSvgV1,
  renderComicPrintHtmlV1,
} from "../../lib/comic/renderers";
import {
  getAIConfigRequiredMessage,
  isAIConfigReady,
} from "../../lib/ai/config-readiness";
import { useAIConfigStore } from "../../stores/ai-config";
import { useDialog } from "../shared/Dialog";
import ComicPanelInspector from "./ComicPanelInspector";
import ComicQaPanel from "./ComicQaPanel";
import ComicVisualPanel from "./ComicVisualPanel";
import ComicPipelinePanel from "./ComicPipelinePanel";
import ComicShowcase from "./ComicShowcase";
import {
  EMPTY_COMIC_SUBJECT_DESIGN,
  type ComicPageGroup,
  type ComicSubjectDraft,
} from "./studio-model";
import "./comic-studio.css";
import ComicSourcePanel from './ComicSourcePanel';
import ComicPlanning, {type ComicPlanningStage} from './ComicPlanning';
import ComicReader from './ComicReader';
import type {ComicProfessionalStageV1} from '../../lib/comic/durable-production';
import {flushPendingEditsV1} from '../../lib/authoring/pending-edit-coordinator';

interface Props {
  scope: WorkspaceScope;
  page?: string;
}

function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadText(
  filename: string,
  content: string,
  type = "text/plain;charset=utf-8",
): void {
  downloadBlob(filename, new Blob([content], { type }));
}

function safeName(value: string): string {
  return value.replace(/[\\/:*?"<>|]+/g, "-").trim() || "comic";
}

export default function ComicStudio({ scope, page }: Props) {
  const [adaptation, setAdaptation] = useState<AdaptationProject | null>(null);
  const [work, setWork] = useState<Work | null>(null);
  const [units, setUnits] = useState<AdaptationSourceUnit[]>([]);
  const [groups, setGroups] = useState<ComicPageGroup[]>([]);
  const [subjects, setSubjects] = useState<ComicVisualSubject[]>([]);
  const [characterOptions, setCharacterOptions] = useState<
    Array<{ id: number; name: string }>
  >([]);
  const [locationOptions, setLocationOptions] = useState<
    Array<{ id: string; name: string }>
  >([]);
  const [assets, setAssets] = useState<ComicMediaAsset[]>([]);
  const [freshness, setFreshness] = useState<AdaptationFreshnessReport | null>(
    null,
  );
  const [quality, setQuality] = useState<ComicQualityReportV1 | null>(null);
  const [selectedPageId, setSelectedPageId] = useState<number | null>(null);
  const [selectedPanelId, setSelectedPanelId] = useState<number | null>(null);
  const [editingPanel, setEditingPanel] = useState<ComicPanel | null>(null);
  const [pageSummaryDraft, setPageSummaryDraft] = useState<{ key: string; text: string } | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(
    null,
  );
  const [subjectDraft, setSubjectDraft] = useState<ComicSubjectDraft>({
    stableKey: "",
    kind: "prop",
    characterId: null,
    locationRefKey: null,
    label: "",
    design: structuredClone(EMPTY_COMIC_SUBJECT_DESIGN),
    sourceUnitIds: [],
    status: "draft",
  });
  const [tab, setTab] = useState<"storyboard" | "visual" | "qa">("storyboard");
  const [canvasZoom, setCanvasZoom] = useState(85);
  const [newPanelCount, setNewPanelCount] = useState(4);
  const [assetUrls, setAssetUrls] = useState<Record<string, string>>({});
  const [rightsDeclaration, setRightsDeclaration] = useState(
    "作者确认拥有该图片的使用权，或已核对生成服务条款。",
  );
  const [commercialUse, setCommercialUse] =
    useState<MediaRightsV1["commercialUse"]>("unknown");
  const [redistribution, setRedistribution] =
    useState<MediaRightsV1["redistribution"]>("unknown");
  const [allowLimitedConsistency, setAllowLimitedConsistency] = useState(false);
  const [imageModel, setImageModel] = useState("gpt-image-1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [dragPageId, setDragPageId] = useState<number | null>(null);
  const [dragPanelId, setDragPanelId] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const aiConfig = useAIConfigStore((state) => state.config);
  const dialog = useDialog();

  const reload = useCallback(async () => {
    const [root, targetWork] = await Promise.all([
      db.adaptationProjects.where("workId").equals(scope.workId).first(),
      db.works.get(scope.workId),
    ]);
    if (!root?.id || root.medium !== "comic" || !targetWork)
      throw new Error("当前作品不是有效漫画改编。");
    const [
      sourceUnits,
      pageGroups,
      visualSubjects,
      mediaAssets,
      fresh,
      bindings,
      characters,
      geographies,
    ] = await Promise.all([
      listActiveSourceUnits(root.id),
      listComicPages(scope),
      listComicVisualSubjects(scope),
      listComicMediaAssets(scope),
      inspectAdaptationFreshness(root.id),
      db.workCharacterBindings.where("workId").equals(scope.workId).toArray(),
      db.characters.where("projectId").equals(scope.projectId).toArray(),
      db.geographies.where("projectId").equals(scope.projectId).toArray(),
    ]);
    const boundIds = new Set(bindings.map((binding) => binding.characterId));
    const locations = geographies.flatMap((row) => {
      try {
        const parsed = JSON.parse(row.locations) as Array<{
          id?: unknown;
          name?: unknown;
        }>;
        return Array.isArray(parsed)
          ? parsed.filter(
              (item): item is { id: string; name: string } =>
                typeof item?.id === "string" && typeof item.name === "string",
            )
          : [];
      } catch {
        return [];
      }
    });
    setAdaptation(root);
    setWork(targetWork);
    setUnits(sourceUnits);
    setGroups(pageGroups);
    setSubjects(visualSubjects);
    setAssets(mediaAssets);
    setFreshness(fresh);
    setCharacterOptions(
      characters
        .filter(
          (character) => character.id != null && boundIds.has(character.id),
        )
        .map((character) => ({ id: character.id!, name: character.name })),
    );
    setLocationOptions([
      ...new Map(locations.map((location) => [location.id, location])).values(),
    ]);
    setSelectedPageId((current) =>
      current != null && pageGroups.some((group) => group.page.id === current)
        ? current
        : (pageGroups[0]?.page.id ?? null),
    );
    setSelectedSubjectId((current) =>
      current != null && visualSubjects.some((subject) => subject.id === current)
        ? current
        : (visualSubjects[0]?.id ?? null),
    );
  }, [scope]);

  useEffect(() => {
    void reload().catch((cause) =>
      setError(cause instanceof Error ? cause.message : "读取漫画失败"),
    );
  }, [reload]);
  useEffect(() => {
    if (!['review','versions'].includes(page ?? '') || !adaptation) return;
    let cancelled=false;
    void inspectComicQualityV1(scope).then(report=>{if(!cancelled)setQuality(report)}).catch(c=>{if(!cancelled)setError(String(c))});
    return ()=>{cancelled=true};
  }, [scope,page,adaptation,groups]);
  const currentGroup = useMemo(
    () => groups.find((group) => group.page.id === selectedPageId) ?? null,
    [groups, selectedPageId],
  );
  const pageDraftKey = currentGroup ? comicPageSummaryDraftKeyV1(currentGroup.page) : null;
  const pageSummary = pageDraftKey && pageSummaryDraft?.key === pageDraftKey ? pageSummaryDraft.text : (currentGroup?.page.summary ?? "");
  useEffect(() => {
    if (!pageDraftKey) return;
    let active = true;
    void readComicAuthorDraft(scope, pageDraftKey).then(text => {
      if (active && text !== null) setPageSummaryDraft(current => current?.key === pageDraftKey ? current : { key: pageDraftKey, text });
    }).catch(cause => { if (active) setError(String(cause)); });
    return () => { active = false; };
  }, [scope, pageDraftKey]);
  useEffect(() => {
    if (!currentGroup) {
      setSelectedPanelId(null);
      return;
    }
    setSelectedPanelId((current) =>
      current != null &&
      currentGroup.panels.some((panel) => panel.id === current)
        ? current
        : (currentGroup.panels[0]?.id ?? null),
    );
  }, [currentGroup]);
  useEffect(() => {
    const panel =
      currentGroup?.panels.find((row) => row.id === selectedPanelId) ?? null;
    let cancelled=false;
    setEditingPanel(panel ? structuredClone(panel) : null);
    if(panel)void readComicAuthorDraft(scope,comicPanelDraftKeyV1(panel)).then(text=>{if(!cancelled&&text)setEditingPanel(JSON.parse(text))}).catch(c=>setError(String(c)));
    return ()=>{cancelled=true};
  }, [currentGroup, selectedPanelId,scope]);
  const draftPrefix=`comic:${scope.workId}:`;
  useEffect(()=>registerPendingDraftFlusherV1(()=>flushCandidateDraftsV1(draftPrefix)),[draftPrefix]);
  const editPageSummary = (text: string) => {
    if (!pageDraftKey) return;
    setPageSummaryDraft({ key: pageDraftKey, text });
    queueCandidateDraftV1({ key: draftPrefix + pageDraftKey, draft: text, debounceMs: 250,
      persist: value => saveComicAuthorDraft(scope, pageDraftKey, value), onError: cause => setError(cause.message) });
  };
  const updatePanelDraft: typeof setEditingPanel = nextValue => {
    const next=typeof nextValue==='function'?nextValue(editingPanel):nextValue;
    setEditingPanel(next);
    if(next) { const key=comicPanelDraftKeyV1(next);queueCandidateDraftV1({key:draftPrefix+key,draft:JSON.stringify(next),debounceMs:200,persist:text=>saveComicAuthorDraft(scope,key,text),onError:c=>setError(c.message)}); }
  };
  useEffect(() => {
    const subject = subjects.find((row) => row.id === selectedSubjectId);
    let cancelled=false;
    if(subject)void readComicAuthorDraft(scope,`subject:${subject.id}:r${subject.revision}`).then(text=>{if(text&&!cancelled)setSubjectDraft(JSON.parse(text))}).catch(c=>setError(String(c)));
    if (subject)
      setSubjectDraft({
        stableKey: subject.stableKey,
        kind: subject.kind,
        characterId: subject.characterId,
        locationRefKey: subject.locationRefKey,
        label: subject.label,
        design: structuredClone(subject.design),
        sourceUnitIds: [...subject.sourceUnitIds],
        status: subject.status,
      });
    return ()=>{cancelled=true};
  }, [selectedSubjectId, subjects,scope]);
  const updateSubjectDraft: typeof setSubjectDraft = nextValue => {
    const next=typeof nextValue==='function'?nextValue(subjectDraft):nextValue;setSubjectDraft(next);
    const subject=subjects.find(s=>s.id===selectedSubjectId);
    if(subject){const key=`subject:${subject.id}:r${subject.revision}`;queueCandidateDraftV1({key:draftPrefix+key,draft:JSON.stringify(next),debounceMs:200,persist:text=>saveComicAuthorDraft(scope,key,text),onError:c=>setError(c.message)});}
  };


  const visibleAssets = useMemo(
    () => {
      const selectedPanelAssets = new Set(groups.flatMap(group => group.panels.flatMap(panel => panel.selectedMediaAssetKey ? [panel.selectedMediaAssetKey] : [])))
      const subjectKey = subjects.find((subject) => subject.id === selectedSubjectId)?.stableKey
      return assets.filter(asset => asset.panelId === selectedPanelId || asset.subjectKey === subjectKey || selectedPanelAssets.has(asset.stableKey))
    },
    [assets, groups, selectedPanelId, selectedSubjectId, subjects],
  );
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const next: Record<string, string> = {};
      for (const asset of visibleAssets)
        try {
          next[asset.stableKey] = (
            await readComicAssetDataUrlV1({ scope, assetKey: asset.stableKey })
          ).dataUrl;
        } catch {
          /* QA exposes damaged media. */
        }
      if (!cancelled) setAssetUrls((current) => ({ ...current, ...next }));
    })();
    return () => {
      cancelled = true;
    };
  }, [scope, visibleAssets]);

  const act = async (action: () => Promise<unknown>, success?: string) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      await reload();
      if (success) setMessage(success);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "操作失败");
    } finally {
      setBusy(false);
    }
  };
  const rights = (source: MediaRightsV1["source"]): MediaRightsV1 => ({
    version: 1,
    source,
    commercialUse,
    redistribution,
    attribution: "",
    declaration: rightsDeclaration.trim(),
    declaredAt: Date.now(),
  });

  if (!adaptation || !work)
    return (
      <div className="comic-loading">{error || "正在打开漫画工作台…"}</div>
    );
  if (adaptation.medium !== "comic")
    return <div className="comic-loading">当前改编媒介不是漫画。</div>;
  const productionReady = ["producing", "review", "complete"].includes(
    adaptation.status,
  );
  if (!productionReady && !page)
    return (
      <div className="comic-studio">
        <header className="comic-top">
          <div className="comic-title-block">
            <span>STORYFORGE · COMIC DEVELOPMENT</span>
            <h2>{work.title}</h2>
            <p>先冻结 Brief、章页计划与视觉圣经，再进入页格生产。</p>
          </div>
        </header>
        <ComicPipelinePanel
          scope={scope}
          adaptation={adaptation}
          sourceUnits={units}
          pages={groups.map((group) => group.page)}
          panels={groups.flatMap((group) => group.panels)}
          subjectCount={subjects.length}
          onChanged={reload}
        />
        {error && <p className="comic-error">{error}</p>}
      </div>
    );

  const sourceStatus = <section className="cp-source-status"><div><strong>{adaptation.status==='complete'?'当前作品已发布':freshness?.status==='changed'?'原作已变化':freshness?.status==='missing'?'原作已删除，已有内容保留':'原作来源已固定'}</strong><span>来源版本 {adaptation.activeSourceManifestVersion} · {units.length} 个单元</span></div>{freshness?.changes.length? <details><summary>查看来源差异</summary>{freshness.changes.map((c,i)=><p key={i}>{c.label} · {c.kind}</p>)}</details>:null}{adaptation.status==='complete'?<button onClick={()=>void act(()=>reopenAdaptationProductionV1({scope,expectedRevision:adaptation.revision}))}>重新打开审校</button>:freshness?.status==='changed'?<button onClick={()=>void(async()=>{await flushPendingEditsV1();if(await dialog.confirm({title:'确认同步原作？',message:'同步会追加来源版本，需要重新确认分析、方案与受影响的制作内容。旧来源版本与发布记录保留。',confirmText:'确认同步'}))await act(()=>resyncAdaptationSource({adaptationProjectId:adaptation.id!,expectedRevision:adaptation.revision}))})()}>确认同步</button>:null}</section>;
  const stageMap:Record<string,ComicProfessionalStageV1[]>={facts:['source-analysis'],causal:['causal-graph'],brief:['adaptation-brief'],decisions:['decision-pass'],script:['script-adaptation'],rhythm:['page-rhythm'],layout:['panel-plan'],lettering:['page-review'],visual:['visual-bible'],references:[],media:['image-request','targeted-repair'],review:['visual-continuity-review','page-review','targeted-repair'],versions:[],preview:[],source:[]};
  const pipeline=<ComicPipelinePanel scope={scope} adaptation={adaptation} sourceUnits={units} pages={groups.map(g=>g.page)} panels={groups.flatMap(g=>g.panels)} subjectCount={subjects.length} onChanged={reload} stages={page?stageMap[page]:undefined}/>;
  if(page==='source')return <div className="comic-studio">{sourceStatus}<ComicSourcePanel scope={scope} root={adaptation} units={units} onChanged={reload}/>{error&&<p role="alert">{error}</p>}</div>;
  if(page&&['facts','causal','brief','decisions','script','rhythm','visual'].includes(page))return <div className="comic-studio">{sourceStatus}<ComicPlanning scope={scope} root={adaptation} units={units} stage={page as ComicPlanningStage} onChanged={reload}/>{pipeline}{error&&<p role="alert">{error}</p>}</div>;
  if(page==='preview')return <div className="comic-studio">{sourceStatus}<ComicReader groups={groups} spec={adaptation.targetSpec} assetUrls={assetUrls}/></div>;
  const viewTab=page?(page==='references'?'visual':['review','versions'].includes(page)?'qa':'storyboard'):tab;
  const sourceLabel =
    freshness?.status === "unchanged"
      ? "来源未变化"
      : freshness?.status === "changed"
        ? "来源已变化"
        : freshness?.status === "missing"
          ? "来源已删除，既有成品仍可编辑导出"
          : "已脱离来源";
  const isComplete = adaptation.status === "complete";
  const panelAssets = assets
    .filter(
      (asset) =>
        asset.panelId === selectedPanelId && asset.disposition === "available",
    )
    .sort((left, right) => left.candidateIndex - right.candidateIndex);
  const selectedSubject =
    subjects.find((subject) => subject.id === selectedSubjectId) ?? null;
  const subjectAssets = selectedSubject
    ? assets
        .filter(
          (asset) =>
            asset.subjectKey === selectedSubject.stableKey &&
            asset.disposition === "available",
        )
        .sort((left, right) => left.candidateIndex - right.candidateIndex)
    : [];
  const renderPagePreview = (group: ComicPageGroup): string => {
    try {
      return renderComicPageSvgV1({
        page: group.page,
        panels: group.panels,
        targetSpec: adaptation.targetSpec,
        assetDataUrls: assetUrls,
        mode: "storyboard",
      });
    } catch {
      return "";
    }
  };
  const previewSvg = currentGroup ? renderPagePreview(currentGroup) : "";
  const currentPageIndex = currentGroup ? groups.findIndex(group => group.page.id === currentGroup.page.id) : -1;
  const selectedMediaCount = groups.reduce((total, group) => total + group.panels.filter(panel => !!panel.selectedMediaAssetKey).length, 0);

  const createPage = () => {
    const unit =
      units.find((item) => item.sourceKind === "chapter") ?? units[0];
    if (!unit?.id) {
      setError("缺少可用来源单元。");
      return;
    }
    void act(
      () =>
        createManualComicPageV1(scope, {
          chapterNumber: Math.min(
            adaptation.targetSpec.chapterCount,
            currentGroup?.page.chapterNumber ?? 1,
          ),
          summary: "新页面：建立节奏、动作与翻页点。",
          panelCount: newPanelCount,
          sourceUnitId: unit.id!,
        }),
      "已创建页面",
    );
  };
  const savePanel = () =>
    editingPanel?.id &&
    void act(
      async () => {
        await flushPendingEditsV1();
        return updateComicPanel({
          scope,
          panelId: editingPanel.id!,
          expectedRevision: editingPanel.revision,
          patch: {
            frame: editingPanel.frame,
            sourceUnitIds: editingPanel.sourceUnitIds,
            shot: editingPanel.shot,
            nextPanelKey: editingPanel.nextPanelKey,
            narrativeFunction: editingPanel.narrativeFunction,
            moment: editingPanel.moment,
            action: editingPanel.action,
            visualPrompt: editingPanel.visualPrompt,
            negativePrompt: editingPanel.negativePrompt,
            continuityRefs: editingPanel.continuityRefs,
            subjectStates: editingPanel.subjectStates,
            protectedAreas: editingPanel.protectedAreas,
            lettering: editingPanel.lettering,
            imageTransform: editingPanel.imageTransform,
            status: editingPanel.status,
          },
        }); },
      "格已保存",
    );
  const generateMedia = async (regenerate: boolean, subject = false) => {
    if (busy) return;
    if (!isAIConfigReady(aiConfig)) {
      setError(getAIConfigRequiredMessage(aiConfig));
      return;
    }
    if(regenerate && !await dialog.confirm({title:"确认重新生成图片？",message:"这会发起新的图片请求，可能产生新的费用。请先确认上一请求的结果。",confirmText:"明确再生成"}))return;
    await flushPendingEditsV1();
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      let capabilityWarnings: string[] = [];
      if (subject) {
        if (!selectedSubject?.id) throw new Error("请先选择视觉条目");
        const result = await generateComicSubjectCandidatesV1({
          scope,
          subjectId: selectedSubject.id,
          expectedSubjectRevision: selectedSubject.revision,
          aiConfig,
          imageModel,
          count: adaptation.targetSpec.renderCandidatesPerPanel,
          rights: rights("provider-generated"),
          allowLimitedConsistency,
          regenerateNonce: regenerate ? nanoid(12) : undefined,
          signal: controller.signal,
        });
        capabilityWarnings = result.capabilityWarnings;
      } else {
        if (!editingPanel?.id) throw new Error("请先选择漫画格");
        const result = await generateComicPanelCandidatesV1({
          scope,
          panelId: editingPanel.id,
          expectedPanelRevision: editingPanel.revision,
          aiConfig,
          imageModel,
          count: adaptation.targetSpec.renderCandidatesPerPanel,
          rights: rights("provider-generated"),
          allowLimitedConsistency,
          regenerateNonce: regenerate ? nanoid(12) : undefined,
          signal: controller.signal,
        });
        capabilityWarnings = result.capabilityWarnings;
      }
      await reload();
      setMessage(capabilityWarnings.length
        ? `图片候选已提交，尚未自动选片。能力提示：${capabilityWarnings.join("；")}`
        : "图片候选已验证并提交；尚未自动选片。");
    } catch (cause) {
      setError(
        controller.signal.aborted
          ? "图片生成已取消，未提交候选。"
          : cause instanceof Error
            ? cause.message
            : "图片生成失败",
      );
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  };
  const upload = async (file: File, subject = false) => {
    const buffer = await file.arrayBuffer();
    await act(
      () =>
        commitUploadedComicAssetV1({
          scope,
          data: buffer,
          panelId: subject ? undefined : editingPanel?.id,
          subjectId: subject ? selectedSubject?.id : undefined,
          rights: rights("author-upload"),
        }),
      "图片已校验并作为候选导入",
    );
  };
  const selectAsset = (asset: ComicMediaAsset, subject = false) =>
    void act(
      () =>
        selectComicMediaAssetV1({
          scope,
          assetKey: asset.stableKey,
          panelId: subject ? undefined : editingPanel?.id,
          subjectId: subject ? selectedSubject?.id : undefined,
          expectedRevision: subject
            ? selectedSubject!.revision
            : editingPanel!.revision,
        }),
      "已选择图片",
    );
  const removeAsset = async (asset: ComicMediaAsset) => {
    if (
      !(await dialog.confirm({
        title: "删除图片候选？",
        message: "系统会先清理稳定引用，再用两阶段回收删除无引用二进制。",
        confirmText: "删除候选",
        tone: "danger",
      }))
    )
      return;
    await act(
      () =>
        removeComicMediaAssetV1({
          scope,
          assetKey: asset.stableKey,
          clearReferences: true,
        }),
      "候选已删除并完成引用复查",
    );
  };
  const runQuality = async () => {
    setBusy(true);
    setError("");
    try {
      const report = await inspectComicQualityV1(scope);
      setQuality(report);
      setTab("qa");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "QA 失败");
    } finally {
      setBusy(false);
    }
  };
  const book = async () => {
    const report = await inspectComicQualityV1(scope);
    setQuality(report);
    if (!report.canFormalExport)
      throw new Error(
        `正式导出被 QA 阻止：${report.issues
          .filter((issue) => issue.level === "error")
          .map((issue) => issue.message)
          .join("；")}`,
      );
    const urls = new Map<string, string>();
    for (const group of groups)
      for (const panel of group.panels)
        if (
          panel.selectedMediaAssetKey &&
          !urls.has(panel.selectedMediaAssetKey)
        )
          urls.set(
            panel.selectedMediaAssetKey,
            (
              await readComicAssetDataUrlV1({
                scope,
                assetKey: panel.selectedMediaAssetKey,
              })
            ).dataUrl,
          );
    return {
      title: work.title,
      targetSpec: adaptation.targetSpec,
      pages: groups.map((group) => ({ ...group, assetDataUrls: urls })),
    };
  };
  const exportArchive = async (format: "png-zip" | "webp-zip" | "cbz") => {
    setBusy(true);
    setError("");
    try {
      const blob = await renderComicArchiveV1({ ...(await book()), format });
      downloadBlob(
        `${safeName(work.title)}.${format === "cbz" ? "cbz" : "zip"}`,
        blob,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "导出失败");
    } finally {
      setBusy(false);
    }
  };
  const exportPdf = async () => {
    const popup = window.open("", "_blank");
    if (!popup) {
      setError("浏览器阻止了打印窗口。");
      return;
    }
    setBusy(true);
    setError("");
    try {
      popup.document.write(await renderComicPrintHtmlV1(await book()));
      popup.document.close();
      popup.focus();
      setTimeout(() => popup.print(), 250);
    } catch (cause) {
      popup.close();
      setError(cause instanceof Error ? cause.message : "PDF 打印导出失败");
    } finally {
      setBusy(false);
    }
  };
  const saveSubject = () => {
    const sourceIds = subjectDraft.sourceUnitIds.length
      ? subjectDraft.sourceUnitIds
      : units.flatMap((unit) => (unit.id ? [unit.id] : [])).slice(0, 1);
    void act(
      () =>
        saveComicVisualSubject({
          scope,
          subjectId: selectedSubject?.id,
          expectedRevision: selectedSubject?.revision,
          draft: {
            ...subjectDraft,
            stableKey: selectedSubject?.stableKey || subjectDraft.stableKey || `subject_${nanoid(8)}`,
            sourceUnitIds: sourceIds,
          },
        }),
      "视觉条目已保存",
    );
  };

  return (
    <div className={`comic-studio ${page ? "comic-routed comic-page-"+page : ""}`}>
      <header className="comic-top">
        <div className="comic-title-block">
          <span>STORYFORGE · COMIC PRODUCTION</span>
          <h2>{work.title}</h2>
          <p>
            固定页漫画 · {adaptation.targetSpec.readingDirection.toUpperCase()} 阅读 ·{" "}
            {adaptation.targetSpec.colorMode} · {adaptation.targetSpec.pageSize.width}×{adaptation.targetSpec.pageSize.height}{adaptation.targetSpec.pageSize.unit}
          </p>
          <div className="comic-production-stats" aria-label="漫画制作概况">
            <span><strong>{groups.length}</strong> 页</span>
            <span><strong>{groups.reduce((sum, group) => sum + group.panels.length, 0)}</strong> 格</span>
            <span><strong>{selectedMediaCount}</strong> 格已选片</span>
            <span><strong>{subjects.length}</strong> 视觉锚点</span>
          </div>
        </div>
        <div className={`comic-source ${freshness?.status ?? ""}`}>
          <span className="comic-status-kicker">{isComplete ? 'RELEASE LOCKED' : 'SOURCE STATUS'}</span>
          <strong>{isComplete ? "正式完稿 · 当前只读" : sourceLabel}</strong>
          <small>来源快照 manifest v{adaptation.activeSourceManifestVersion}</small>
          {isComplete ? (
            <button
              onClick={() =>
                void act(
                  () =>
                    reopenAdaptationProductionV1({
                      scope,
                      expectedRevision: adaptation.revision,
                    }),
                  "已重新打开审校",
                )
              }
            >
              <Unlock />
              重新打开审校
            </button>
          ) : (
            freshness?.status === "changed" && (
              <button
                onClick={() =>
                  void act(() =>
                    resyncAdaptationSource({
                      adaptationProjectId: adaptation.id!,
                      expectedRevision: adaptation.revision,
                    }),
                  )
                }
              >
                <RefreshCw />
                确认同步
              </button>
            )
          )}
        </div>
      </header>
      {page&&sourceStatus}
      <nav className="comic-toolbar">
        <div className="comic-mode-tabs" role="group" aria-label="漫画工作区">
        <button
          className={tab === "storyboard" ? "active" : ""}
          onClick={() => setTab("storyboard")}
        >
          <Layers3 />
          <span><strong>漫画页面</strong><small>分镜 · 成图 · 排字</small></span>
        </button>
        <button
          className={tab === "visual" ? "active" : ""}
          onClick={() => setTab("visual")}
        >
          <Sparkles />
          <span><strong>视觉圣经</strong><small>角色 · 场景 · 道具</small></span>
        </button>
        <button
          className={tab === "qa" ? "active" : ""}
          onClick={() => void runQuality()}
        >
          <Check />
          <span><strong>审校与发布</strong><small>QA · 导出 · Release</small></span>
        </button>
        </div>
        <div className="comic-provider-settings">
        <label>
          <span>图片模型</span>
          <input
            aria-label="图片模型"
            value={imageModel}
            onChange={(event) => setImageModel(event.target.value)}
          />
        </label>
        <label className="comic-check">
          <input
            type="checkbox"
            checked={allowLimitedConsistency}
            onChange={(event) =>
              setAllowLimitedConsistency(event.target.checked)
            }
          />
          <span title="当前 OpenAI 兼容接口只发送文字描述；勾选表示接受参考图、seed 或局部重绘能力不足，并会在候选元数据中保留警告。">允许有限一致性</span>
        </label>
        </div>
      </nav>
      {viewTab === "storyboard" && (
        <div className="comic-layout">
          <aside className="comic-pages">
            <header>
              <div><span>PAGE BOARD</span><strong>页面导航</strong></div>
              <small>
                {groups.length} 页 /{" "}
                {groups.reduce((sum, group) => sum + group.panels.length, 0)} 格
              </small>
            </header>
            <div className="comic-create-page">
              <select
                value={newPanelCount}
                onChange={(event) =>
                  setNewPanelCount(Number(event.target.value))
                }
              >
                {Array.from({ length: 9 }, (_, index) => (
                  <option key={index + 1} value={index + 1}>
                    {index + 1} 格模板
                  </option>
                ))}
              </select>
              <button
                onClick={createPage}
                disabled={busy || freshness?.status !== "unchanged"}
              >
                <Plus />
                新页
              </button>
            </div>
            {groups.map((group, index) => (
              <button
                key={group.page.id}
                draggable
                onDragStart={() => setDragPageId(group.page.id!)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => {
                  if (!dragPageId || dragPageId === group.page.id) return;
                  const ids = groups.map((item) => item.page.id!);
                  ids.splice(
                    ids.indexOf(group.page.id!),
                    0,
                    ids.splice(ids.indexOf(dragPageId), 1)[0],
                  );
                  void act(() =>
                    reorderComicPages({ scope, orderedPageIds: ids }),
                  );
                  setDragPageId(null);
                }}
                className={`comic-page-row ${group.page.id === selectedPageId ? "active" : ""}`}
                onClick={() => setSelectedPageId(group.page.id!)}
              >
                <div className="comic-page-thumbnail" style={{ aspectRatio: `${adaptation.targetSpec.pageSize.width} / ${adaptation.targetSpec.pageSize.height}` }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: renderPagePreview(group) }} />
                <div className="comic-page-copy">
                  <span>PAGE {String(index + 1).padStart(2, '0')}</span>
                  <strong>
                    第 {group.page.chapterNumber} 章 · {group.panels.length} 格
                  </strong>
                  <small>{(group.page.id === currentGroup?.page.id ? pageSummary : group.page.summary) || "未写页面摘要"}</small>
                  <em>{group.panels.filter(panel => !!panel.selectedMediaAssetKey).length}/{group.panels.length} 已选片</em>
                </div>
                {group.page.status === "locked" && <Lock />}
              </button>
            ))}
          </aside>
          <main className="comic-canvas-area">
            {currentGroup ? (
              <>
                <header className="comic-canvas-heading">
                  <div>
                    <span>CHAPTER {currentGroup.page.chapterNumber} · PAGE {currentPageIndex + 1}</span>
                    <strong>{currentGroup.page.summary || '未命名页面'}</strong>
                    <small>直接点击画布中的格进行编辑；文字始终由本地排字层保持可编辑。</small>
                  </div>
                  <div className="comic-canvas-navigation">
                    <button aria-label="上一页" disabled={currentPageIndex <= 0} onClick={() => setSelectedPageId(groups[currentPageIndex - 1]?.page.id ?? null)}><ChevronLeft /></button>
                    <span>{currentPageIndex + 1} / {groups.length}</span>
                    <button aria-label="下一页" disabled={currentPageIndex < 0 || currentPageIndex >= groups.length - 1} onClick={() => setSelectedPageId(groups[currentPageIndex + 1]?.page.id ?? null)}><ChevronRight /></button>
                  </div>
                </header>
                <div className="comic-page-controls">
                  <input
                    aria-label="页面摘要"
                    value={pageSummary}
                    onChange={(event) => editPageSummary(event.target.value)}
                  />
                  <select
                    value={currentGroup.page.status}
                    onChange={(event) =>
                      void act(() =>
                        updateComicPage({
                          scope,
                          pageId: currentGroup.page.id!,
                          expectedRevision: currentGroup.page.revision,
                          patch: {
                            status: event.target.value as ComicPage["status"],
                          },
                        }),
                      )
                    }
                  >
                    <option value="storyboarded">分镜中</option>
                    <option value="reviewed">已审定</option>
                    <option value="locked">锁定</option>
                  </select>
                  <button
                    onClick={() =>
                      void act(async () => {
                        await flushPendingEditsV1();
                        return updateComicPage({
                          scope,
                          pageId: currentGroup.page.id!,
                          expectedRevision: currentGroup.page.revision,
                          patch: { summary: pageSummary },
                        });
                      })
                    }
                  >
                    <Save />
                    保存页
                  </button>
                  <button
                    onClick={() =>
                      void act(() =>
                        applyComicPageTemplateV1({
                          scope,
                          pageId: currentGroup.page.id!,
                          expectedPageRevision: currentGroup.page.revision,
                        }),
                      )
                    }
                  >
                    套用模板
                  </button>
                  <button
                    className="danger"
                    onClick={() =>
                      void (async () => {
                        if (
                          await dialog.confirm({
                            title: "删除漫画页？",
                            message:
                              "页内格和图片候选会同时删除；无引用 Blob 将经过两阶段回收。",
                            confirmText: "删除页面",
                            tone: "danger",
                          })
                        )
                          await act(() =>
                            deleteComicPage({
                              scope,
                              pageId: currentGroup.page.id!,
                            }),
                          );
                      })()
                    }
                  >
                    <Trash2 />
                  </button>
                  <label className="comic-zoom-control">
                    <Eye />
                    <input aria-label="画布缩放" type="range" min="55" max="120" step="5" value={canvasZoom} onChange={event => setCanvasZoom(Number(event.target.value))} />
                    <span>{canvasZoom}%</span>
                  </label>
                </div>
                <div className="comic-page-desk">
                  {previewSvg && (
                    <div className="comic-page-board" style={{ width: `${canvasZoom}%`, aspectRatio: `${adaptation.targetSpec.pageSize.width} / ${adaptation.targetSpec.pageSize.height}` }}>
                      <div className="comic-page-preview" dangerouslySetInnerHTML={{ __html: previewSvg }} />
                      <div className="comic-page-hitboxes" aria-label="页面格选择层">
                        {currentGroup.panels.map((panel, index) => (
                          <button
                            key={panel.id}
                            type="button"
                            aria-label={`选择第 ${index + 1} 格：${panel.moment ?? panel.action}`}
                            className={panel.id === selectedPanelId ? 'active' : ''}
                            style={{ left: `${panel.frame.x * 100}%`, top: `${panel.frame.y * 100}%`, width: `${panel.frame.width * 100}%`, height: `${panel.frame.height * 100}%` }}
                            onClick={() => setSelectedPanelId(panel.id!)}
                          ><span>{index + 1}</span></button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div className="comic-panel-strip">
                  <span>阅读顺序</span>
                  {currentGroup.panels.map((panel, index) => (
                    <button
                      key={panel.id}
                      draggable
                      onDragStart={() => setDragPanelId(panel.id!)}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={() => {
                        if (!dragPanelId || dragPanelId === panel.id) return;
                        const ids = currentGroup.panels.map((row) => row.id!);
                        ids.splice(
                          ids.indexOf(panel.id!),
                          0,
                          ids.splice(ids.indexOf(dragPanelId), 1)[0],
                        );
                        void act(() =>
                          reorderComicPanels({
                            scope,
                            pageId: currentGroup.page.id!,
                            orderedPanelIds: ids,
                          }),
                        );
                        setDragPanelId(null);
                      }}
                      className={panel.id === selectedPanelId ? "active" : ""}
                      onClick={() => setSelectedPanelId(panel.id!)}
                    >
                      <span>{index + 1}</span>
                      <small>{panel.shot.size} · {panel.status === 'locked' ? '锁定' : panel.status === 'reviewed' ? '已审' : '草稿'}</small>
                      {panel.selectedMediaAssetKey ? <Check /> : <Images />}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="comic-empty">
                新建页面或让 AI 生成可编辑分镜。
              </div>
            )}
          </main>
          <ComicPanelInspector
            readOnly={isComplete}
            scope={scope}
            groups={groups}
            currentGroup={currentGroup}
            editingPanel={editingPanel}
            setEditingPanel={updatePanelDraft}
            units={units}
            subjects={subjects}
            busy={busy}
            savePanel={savePanel}
            rights={{
              declaration: rightsDeclaration,
              setDeclaration: setRightsDeclaration,
              commercialUse,
              setCommercialUse,
              redistribution,
              setRedistribution,
            }}
            generateMedia={generateMedia}
            abortRef={abortRef}
            upload={upload}
            panelAssets={panelAssets}
            assetUrls={assetUrls}
            selectAsset={selectAsset}
            removeAsset={removeAsset}
            act={act}
          />
        </div>
      )}
      {viewTab === "visual" && (
        <ComicVisualPanel
          readOnly={isComplete}
          rights={{declaration:rightsDeclaration,setDeclaration:setRightsDeclaration,commercialUse,setCommercialUse,redistribution,setRedistribution}}
          scope={scope}
          units={units}
          subjects={subjects}
          selectedSubjectId={selectedSubjectId}
          setSelectedSubjectId={setSelectedSubjectId}
          subjectDraft={subjectDraft}
          setSubjectDraft={updateSubjectDraft}
          characterOptions={characterOptions}
          locationOptions={locationOptions}
          selectedSubject={selectedSubject}
          subjectAssets={subjectAssets}
          assetUrls={assetUrls}
          busy={busy}
          saveSubject={saveSubject}
          generateMedia={generateMedia}
          upload={upload}
          selectAsset={selectAsset}
          removeAsset={removeAsset}
          act={act}
        />
      )}
      {page === "versions" && <ComicReleaseHistory scope={scope} revision={adaptation.revision}/> }
      {viewTab === "qa" && (
        <ComicQaPanel
          scope={scope}
          work={work}
          adaptation={adaptation}
          groups={groups}
          subjects={subjects}
          assets={assets}
          quality={quality}
          busy={busy}
          runQuality={runQuality}
          exportArchive={exportArchive}
          exportPdf={exportPdf}
          downloadText={downloadText}
          safeName={safeName}
          act={act}
        />
      )}
      {pipeline}
      {(error || message) && (
        <div
          className={error ? "comic-error" : "comic-message"}
          role={error ? "alert" : "status"}
        >
          {error || message}
        </div>
      )}
      {!page&&<ComicShowcase />}
    </div>
  );
}
