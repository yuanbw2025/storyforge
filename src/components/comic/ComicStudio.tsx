import { useEditableDefault } from '../../i18n/project-copy-react'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { comicChoiceTextV1, comicSourceChangeTextV1 } from '../../i18n/comic-choice-labels'
import { comicConfigNoticeV1 } from '../../i18n/comic-ui'
import { comicOptionTextV1, type ComicUiNoticeV1 } from '../../i18n/comic-ui'
import { comicDialogNoticeV1 } from '../../i18n/comic-ui'
import { getLang, useTranslation } from '../../i18n'

import { comicUiTextV1, comicFailureTextV1, comicUiNoticeV1, ComicUiErrorV1 } from '../../i18n/comic-ui'
import {readComicAuthorDraft,saveComicAuthorDraft} from '../../lib/comic/authoring';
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
  comicPanelFramesV1,
  createComicPage,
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
import { isAIConfigReady } from "../../lib/ai/config-readiness"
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
  useTranslation()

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
  const [rightsDeclaration, setRightsDeclaration] = useEditableDefault(
    comicUiTextV1(getLang(), 'msg_4c97f133cc'),
  );
  const [commercialUse, setCommercialUse] =
    useState<MediaRightsV1["commercialUse"]>("unknown");
  const [redistribution, setRedistribution] =
    useState<MediaRightsV1["redistribution"]>("unknown");
  const [allowLimitedConsistency, setAllowLimitedConsistency] = useState(false);
  const [imageModel, setImageModel] = useState("gpt-image-1");
  const [busy, setBusy] = useState(false);
  const [failure, setError] = useState<unknown>('');
  const error = comicFailureTextV1(getLang(), failure)
  const [notification,setMessage]=useState<string | ComicUiNoticeV1>("");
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
      throw new ComicUiErrorV1('msg_7e3fd8c7e2');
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
      setError(cause),
    );
  }, [reload]);
  useEffect(() => {
    if (!['review','versions'].includes(page ?? '') || !adaptation) return;
    let cancelled=false;
    void inspectComicQualityV1(scope).then(report=>{if(!cancelled)setQuality(report)}).catch(c=>{if(!cancelled)setError(c)});
    return ()=>{cancelled=true};
  }, [scope,page,adaptation,groups]);
  const currentGroup = useMemo(
    () => groups.find((group) => group.page.id === selectedPageId) ?? null,
    [groups, selectedPageId],
  );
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
    if(panel)void readComicAuthorDraft(scope,`panel:${panel.id}:r${panel.revision}`,getLang()).then(text=>{if(!cancelled&&text)setEditingPanel(JSON.parse(text))}).catch(c=>setError(c));
    return ()=>{cancelled=true};
  }, [currentGroup, selectedPanelId,scope]);
  const draftPrefix=`comic:${scope.workId}:`;
  useEffect(()=>registerPendingDraftFlusherV1(()=>flushCandidateDraftsV1(draftPrefix)),[draftPrefix]);
  const updatePanelDraft: typeof setEditingPanel = nextValue => {
    const next=typeof nextValue==='function'?nextValue(editingPanel):nextValue;
    setEditingPanel(next);
    if(next) { const key=`panel:${next.id}:r${next.revision}`;queueCandidateDraftV1({key:draftPrefix+key,draft:JSON.stringify(next),debounceMs:200,persist:text=>saveComicAuthorDraft(scope,key,text,getLang()),onError:c=>setError(c)}); }
  };
  useEffect(() => {
    const subject = subjects.find((row) => row.id === selectedSubjectId);
    let cancelled=false;
    if(subject)void readComicAuthorDraft(scope,`subject:${subject.id}:r${subject.revision}`,getLang()).then(text=>{if(text&&!cancelled)setSubjectDraft(JSON.parse(text))}).catch(c=>setError(c));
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
    if(subject){const key=`subject:${subject.id}:r${subject.revision}`;queueCandidateDraftV1({key:draftPrefix+key,draft:JSON.stringify(next),debounceMs:200,persist:text=>saveComicAuthorDraft(scope,key,text,getLang()),onError:c=>setError(c)});}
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

  const message=comicOptionTextV1(getLang(),notification)
  const act = async (action: () => Promise<unknown>, success?: string | ComicUiNoticeV1) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      await reload();
      if (success) setMessage(success);
    } catch (cause) {
      setError(cause);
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
      <div className="comic-loading">{error || comicUiTextV1(getLang(), 'msg_22e64176d5')}</div>
    );
  if (adaptation.medium !== "comic")
    return <div className="comic-loading">{comicUiTextV1(getLang(), 'msg_bbee0f9f62')}</div>;
  const productionReady = ["producing", "review", "complete"].includes(
    adaptation.status,
  );
  if (!productionReady && !page)
    return (
      <div className="comic-studio">
        <header className="comic-top">
          <div className="comic-title-block">
            <span>{comicUiTextV1(getLang(), 'msg_08c3d8d1f9')}</span>
            <h2>{work.title}</h2>
            <p>{comicUiTextV1(getLang(), 'msg_1065eba514')}</p>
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

  const sourceStatus = <section className="cp-source-status"><div><strong>{adaptation.status==='complete'?comicUiTextV1(getLang(), 'msg_bbf77debdd'):freshness?.status==='changed'?comicUiTextV1(getLang(), 'msg_9bbd8fcfee'):freshness?.status==='missing'?comicUiTextV1(getLang(), 'msg_be5e21cb6b'):comicUiTextV1(getLang(), 'msg_c8e7f92663')}</strong><span>{comicUiTextV1(getLang(), 'msg_2fee58ba8e', { p0: String(adaptation.activeSourceManifestVersion), p1: String(units.length) })}</span></div>{freshness?.changes.length? <details><summary>{comicUiTextV1(getLang(), 'msg_ccb46074b3')}</summary>{freshness.changes.map((c,i)=><p key={i}>{comicSourceChangeTextV1(getLang(), c)}</p>)}</details>:null}{adaptation.status==='complete'?<button onClick={()=>void act(()=>reopenAdaptationProductionV1({scope,expectedRevision:adaptation.revision}))}>{comicUiTextV1(getLang(), 'msg_09b03e8aeb')}</button>:freshness?.status==='changed'?<button onClick={()=>void(async()=>{

await flushPendingEditsV1();if(await dialog.confirm({title:comicDialogNoticeV1('msg_a534edc426'),message:comicDialogNoticeV1('msg_83901e8d0b'),confirmText:comicDialogNoticeV1('msg_8e26a7b7a9')}))await act(()=>resyncAdaptationSource({adaptationProjectId:adaptation.id!,expectedRevision:adaptation.revision}))})()}>{comicUiTextV1(getLang(), 'msg_8e26a7b7a9')}</button>:null}</section>;
  const stageMap:Record<string,ComicProfessionalStageV1[]>={facts:['source-analysis'],causal:['causal-graph'],brief:['adaptation-brief'],decisions:['decision-pass'],script:['script-adaptation'],rhythm:['page-rhythm'],layout:['panel-plan'],lettering:['page-review'],visual:['visual-bible'],references:[],media:['image-request','targeted-repair'],review:['visual-continuity-review','page-review','targeted-repair'],versions:[],preview:[],source:[]};
  const pipeline=<ComicPipelinePanel scope={scope} adaptation={adaptation} sourceUnits={units} pages={groups.map(g=>g.page)} panels={groups.flatMap(g=>g.panels)} subjectCount={subjects.length} onChanged={reload} stages={page?stageMap[page]:undefined}/>;
  if(page==='source')return <div className="comic-studio">{sourceStatus}<ComicSourcePanel scope={scope} root={adaptation} units={units} onChanged={reload}/>{error&&<p role="alert">{error}</p>}</div>;
  if(page&&['facts','causal','brief','decisions','script','rhythm','visual'].includes(page))return <div className="comic-studio">{sourceStatus}<ComicPlanning scope={scope} root={adaptation} units={units} stage={page as ComicPlanningStage} onChanged={reload}/>{pipeline}{error&&<p role="alert">{error}</p>}</div>;
  if(page==='preview')return <div className="comic-studio">{sourceStatus}<ComicReader groups={groups} spec={adaptation.targetSpec} assetUrls={assetUrls}/></div>;
  const viewTab=page?(page==='references'?'visual':['review','versions'].includes(page)?'qa':'storyboard'):tab;
  const sourceLabel =
    freshness?.status === "unchanged"
      ? comicUiTextV1(getLang(), 'msg_23b19ec48b')
      : freshness?.status === "changed"
        ? comicUiTextV1(getLang(), 'msg_dfc5fae191')
        : freshness?.status === "missing"
          ? comicUiTextV1(getLang(), 'msg_9dfd904fb1')
          : comicUiTextV1(getLang(), 'msg_74f8ed3d02');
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
        locale: getLang(),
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
      setError(comicUiNoticeV1('msg_b2aa210d64'));
      return;
    }
    const frames = comicPanelFramesV1(newPanelCount);
    void act(
      () =>
        createComicPage(scope, {
          chapterNumber: Math.min(
            adaptation.targetSpec.chapterCount,
            currentGroup?.page.chapterNumber ?? 1,
          ),
          summary: comicUiTextV1(getLang(), 'msg_4556171ab2'),
          panels: frames.map((frame, index) => ({
            frame,
            shot: {
              size: index === 0 ? "wide" : "medium",
              angle: "eye-level",
              movement: "static",
              composition: "",
            },
            action: comicUiTextV1(getLang(), 'msg_0ebbc872ab', { p0: String(index + 1) }),
            visualPrompt: "",
            negativePrompt: getProjectCopy().text('/source_6c943fd4f176425deffb727e'),
            continuityRefs: [],
            lettering: [],
            sourceUnitIds: [unit.id!],
          })),
        }),
      comicUiNoticeV1('msg_bab959470a'),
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
      comicUiNoticeV1('msg_451b9244da'),
    );
  const generateMedia = async (regenerate: boolean, subject = false) => {
const ownedRequestLocale=getLang()

    if (busy) return;
    if (!isAIConfigReady(aiConfig)) {
      setError(comicConfigNoticeV1(aiConfig));
      return;
    }
    if(regenerate && !await dialog.confirm({title:comicDialogNoticeV1('msg_b1ac9f6689'),message:comicDialogNoticeV1('msg_b8a0223dff'),confirmText:comicDialogNoticeV1('msg_0c91667a86')}))return;
    await flushPendingEditsV1();
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      let capabilityWarnings: string[] = [];
      if (subject) {
        if (!selectedSubject?.id) throw new ComicUiErrorV1('msg_86a2ea8546');
        const result = await generateComicSubjectCandidatesV1({
          locale: ownedRequestLocale,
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
        if (!editingPanel?.id) throw new ComicUiErrorV1('msg_f05d8bfb49');
        const result = await generateComicPanelCandidatesV1({
          locale: ownedRequestLocale,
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
        ? comicUiNoticeV1('msg_5d7a853d12', undefined, { p0: capabilityWarnings })
        : comicUiNoticeV1('msg_66bd83a0a5'));
    } catch (cause) {
      setError(
        controller.signal.aborted
          ? comicUiNoticeV1('msg_db45d12702')
          : cause instanceof Error
            ? cause
            : comicUiNoticeV1('msg_086b435285'),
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
      comicUiNoticeV1('msg_796c835468'),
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
      comicUiNoticeV1('msg_2821696ef6'),
    );
  const removeAsset = async (asset: ComicMediaAsset) => {


    if (
      !(await dialog.confirm({
        title: comicDialogNoticeV1('msg_02c94f43f8'),
        message: comicDialogNoticeV1('msg_6d9cd8aa7a'),
        confirmText: comicDialogNoticeV1('msg_f87886059a'),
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
      comicUiNoticeV1('msg_c56cdcf8bc'),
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
      setError(cause);
    } finally {
      setBusy(false);
    }
  };
  const book = async () => {
    const report = await inspectComicQualityV1(scope);
    setQuality(report);
    if (!report.canFormalExport)
      throw new ComicUiErrorV1('msg_1fcfc0d458', undefined, { p0: report.issues.filter(issue => issue.level === 'error').map(issue => issue.message) });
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
    const locale = getLang()
    setBusy(true);
    setError("");
    try {
      const blob = await renderComicArchiveV1({ ...(await book()), locale, format });
      downloadBlob(
        `${safeName(work.title)}.${format === "cbz" ? "cbz" : "zip"}`,
        blob,
      );
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  };
  const exportPdf = async () => {
    const locale = getLang()
    const popup = window.open("", "_blank");
    if (!popup) {
      setError(comicUiNoticeV1('msg_f1dbc1f0b4'));
      return;
    }
    setBusy(true);
    setError("");
    try {
      popup.document.write(await renderComicPrintHtmlV1({ ...await book(), locale }));
      popup.document.close();
      popup.focus();
      setTimeout(() => popup.print(), 250);
    } catch (cause) {
      popup.close();
      setError(cause);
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
      comicUiNoticeV1('msg_9a86a62f25'),
    );
  };

  return (
    <div className={`comic-studio ${page ? "comic-routed comic-page-"+page : ""}`}>
      <header className="comic-top">
        <div className="comic-title-block">
          <span>{comicUiTextV1(getLang(), 'msg_3eb7613ea6')}</span>
          <h2>{work.title}</h2>
          <p>
            {comicUiTextV1(getLang(), 'msg_474b0af943', { p0: String(adaptation.targetSpec.readingDirection.toUpperCase()), p1: String(" "), p2: String(adaptation.targetSpec.colorMode), p3: String(adaptation.targetSpec.pageSize.width), p4: String(adaptation.targetSpec.pageSize.height), p5: String(adaptation.targetSpec.pageSize.unit) })}</p>
          <div className="comic-production-stats" aria-label={comicUiTextV1(getLang(), 'msg_9c8b74ded5')}>
            <span><strong>{groups.length}</strong> {comicUiTextV1(getLang(), 'msg_d24d3c9946')}</span>
            <span><strong>{groups.reduce((sum, group) => sum + group.panels.length, 0)}</strong> {comicUiTextV1(getLang(), 'msg_06f2f8e0a8')}</span>
            <span><strong>{selectedMediaCount}</strong> {comicUiTextV1(getLang(), 'msg_2e23207a94')}</span>
            <span><strong>{subjects.length}</strong> {comicUiTextV1(getLang(), 'msg_d826a41d92')}</span>
          </div>
        </div>
        <div className={`comic-source ${freshness?.status ?? ""}`}>
          <span className="comic-status-kicker">{isComplete ? <SfProjectMessage id="/source_56acb1c9819f92c4bb0719c0" /> : <SfProjectMessage id="/source_45141813dfc38577b04112f4" />}</span>
          <strong>{isComplete ? comicUiTextV1(getLang(), 'msg_477036e214') : sourceLabel}</strong>
          <small>{comicUiTextV1(getLang(), 'msg_334bc15572', { p0: String(adaptation.activeSourceManifestVersion) })}</small>
          {isComplete ? (
            <button
              onClick={() =>
                void act(
                  () =>
                    reopenAdaptationProductionV1({
                      scope,
                      expectedRevision: adaptation.revision,
                    }),
                  comicUiNoticeV1('msg_06e8d4f1e6'),
                )
              }
            >
              <Unlock />
              {comicUiTextV1(getLang(), 'msg_09b03e8aeb')}</button>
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
                {comicUiTextV1(getLang(), 'msg_8e26a7b7a9')}</button>
            )
          )}
        </div>
      </header>
      {page&&sourceStatus}
      <nav className="comic-toolbar">
        <div className="comic-mode-tabs" role="group" aria-label={comicUiTextV1(getLang(), 'msg_250a647830')}>
        <button
          className={tab === "storyboard" ? "active" : ""}
          onClick={() => setTab("storyboard")}
        >
          <Layers3 />
          <span><strong>{comicUiTextV1(getLang(), 'msg_8934787cf1')}</strong><small>{comicUiTextV1(getLang(), 'msg_544678a0f8')}</small></span>
        </button>
        <button
          className={tab === "visual" ? "active" : ""}
          onClick={() => setTab("visual")}
        >
          <Sparkles />
          <span><strong>{comicUiTextV1(getLang(), 'msg_cf0cd95a2c')}</strong><small>{comicUiTextV1(getLang(), 'msg_83defc4abe')}</small></span>
        </button>
        <button
          className={tab === "qa" ? "active" : ""}
          onClick={() => void runQuality()}
        >
          <Check />
          <span><strong>{comicUiTextV1(getLang(), 'msg_1d4cd562e9')}</strong><small>{comicUiTextV1(getLang(), 'msg_a550c32dea')}</small></span>
        </button>
        </div>
        <div className="comic-provider-settings">
        <label>
          <span>{comicUiTextV1(getLang(), 'msg_48156e412e')}</span>
          <input
            aria-label={comicUiTextV1(getLang(), 'msg_48156e412e')}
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
          <span title={comicUiTextV1(getLang(), 'msg_768261f2f7')}>{comicUiTextV1(getLang(), 'msg_8ec14d3831')}</span>
        </label>
        </div>
      </nav>
      {viewTab === "storyboard" && (
        <div className="comic-layout">
          <aside className="comic-pages">
            <header>
              <div><span>{comicUiTextV1(getLang(), 'msg_1d52f059af')}</span><strong>{comicUiTextV1(getLang(), 'msg_297b541908')}</strong></div>
              <small>
                {comicUiTextV1(getLang(), 'msg_b7ced40e6a', { p0: String(groups.length), p1: String(" "), p2: String(groups.reduce((sum, group) => sum + group.panels.length, 0)) })}</small>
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
                    {comicUiTextV1(getLang(), 'msg_ca8537b668', { p0: String(index + 1) })}</option>
                ))}
              </select>
              <button
                onClick={createPage}
                disabled={busy || freshness?.status !== "unchanged"}
              >
                <Plus />
                {comicUiTextV1(getLang(), 'msg_dc8e659632')}</button>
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
                  <span>{comicUiTextV1(getLang(), 'msg_c62ae84fb2')}{String(index + 1).padStart(2, '0')}</span>
                  <strong>
                    {comicUiTextV1(getLang(), 'msg_8aea2ab76d', { p0: String(group.page.chapterNumber), p1: String(group.panels.length) })}</strong>
                  <small>{group.page.summary || comicUiTextV1(getLang(), 'msg_2d3a0d22c4')}</small>
                  <em>{comicUiTextV1(getLang(), 'msg_a204a4fa6f', { p0: String(group.panels.filter(panel => !!panel.selectedMediaAssetKey).length), p1: String(group.panels.length) })}</em>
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
                    <span>{comicUiTextV1(getLang(), 'msg_1a82800bb2')}{currentGroup.page.chapterNumber} {comicUiTextV1(getLang(), 'msg_32442131bc')}{currentPageIndex + 1}</span>
                    <strong>{currentGroup.page.summary || comicUiTextV1(getLang(), 'msg_31c3baada7')}</strong>
                    <small>{comicUiTextV1(getLang(), 'msg_b83b7d4014')}</small>
                  </div>
                  <div className="comic-canvas-navigation">
                    <button aria-label={comicUiTextV1(getLang(), 'msg_c9b9ae7a61')} disabled={currentPageIndex <= 0} onClick={() => setSelectedPageId(groups[currentPageIndex - 1]?.page.id ?? null)}><ChevronLeft /></button>
                    <span>{currentPageIndex + 1} / {groups.length}</span>
                    <button aria-label={comicUiTextV1(getLang(), 'msg_8a8542f696')} disabled={currentPageIndex < 0 || currentPageIndex >= groups.length - 1} onClick={() => setSelectedPageId(groups[currentPageIndex + 1]?.page.id ?? null)}><ChevronRight /></button>
                  </div>
                </header>
                <div className="comic-page-controls">
                  <input
                    aria-label={comicUiTextV1(getLang(), 'msg_5896880fc8')}
                    value={currentGroup.page.summary}
                    onChange={(event) =>
                      setGroups((rows) =>
                        rows.map((group) =>
                          group.page.id === currentGroup.page.id
                            ? {
                                ...group,
                                page: {
                                  ...group.page,
                                  summary: event.target.value,
                                },
                              }
                            : group,
                        ),
                      )
                    }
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
                    <option value="storyboarded">{comicUiTextV1(getLang(), 'msg_3539c32c44')}</option>
                    <option value="reviewed">{comicUiTextV1(getLang(), 'msg_28b7978380')}</option>
                    <option value="locked">{comicUiTextV1(getLang(), 'msg_ff9872a023')}</option>
                  </select>
                  <button
                    onClick={() =>
                      void act(() =>
                        updateComicPage({
                          scope,
                          pageId: currentGroup.page.id!,
                          expectedRevision: currentGroup.page.revision,
                          patch: { summary: currentGroup.page.summary },
                        }),
                      )
                    }
                  >
                    <Save />
                    {comicUiTextV1(getLang(), 'msg_e87fa84877')}</button>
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
                    {comicUiTextV1(getLang(), 'msg_765be150d6')}</button>
                  <button
                    className="danger"
                    onClick={() =>
                      void (async () => {


                        if (
                          await dialog.confirm({
                            title: comicDialogNoticeV1('msg_ab04eb22ae'),
                            message:
                              comicDialogNoticeV1('msg_83295c76f7'),
                            confirmText: comicDialogNoticeV1('msg_24a6ab1e7a'),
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
                    <input aria-label={comicUiTextV1(getLang(), 'msg_c4508b687c')} type="range" min="55" max="120" step="5" value={canvasZoom} onChange={event => setCanvasZoom(Number(event.target.value))} />
                    <span>{canvasZoom}%</span>
                  </label>
                </div>
                <div className="comic-page-desk">
                  {previewSvg && (
                    <div className="comic-page-board" style={{ width: `${canvasZoom}%`, aspectRatio: `${adaptation.targetSpec.pageSize.width} / ${adaptation.targetSpec.pageSize.height}` }}>
                      <div className="comic-page-preview" dangerouslySetInnerHTML={{ __html: previewSvg }} />
                      <div className="comic-page-hitboxes" aria-label={comicUiTextV1(getLang(), 'msg_081460a41a')}>
                        {currentGroup.panels.map((panel, index) => (
                          <button
                            key={panel.id}
                            type="button"
                            aria-label={comicUiTextV1(getLang(), 'msg_e034591cc3', { p0: String(index + 1), p1: String(panel.moment ?? panel.action) })}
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
                  <span>{comicUiTextV1(getLang(), 'msg_593f0f466b')}</span>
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
                      <small>{comicChoiceTextV1(getLang(), panel.shot.size)} · {panel.status === 'locked' ? comicUiTextV1(getLang(), 'msg_ff9872a023') : panel.status === 'reviewed' ? comicUiTextV1(getLang(), 'msg_392b88a4a6') : comicUiTextV1(getLang(), 'msg_2a2fd29bd2')}</small>
                      {panel.selectedMediaAssetKey ? <Check /> : <Images />}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="comic-empty">
                {comicUiTextV1(getLang(), 'msg_2eacea9e1c')}</div>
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
