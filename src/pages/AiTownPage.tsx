import { getLang, useTranslation } from '../i18n'
import { aiTownDefaultText, productProductionUiDisplay } from '../i18n/product-production'
import { getProjectCopy as getRemainingCopy } from "../i18n/project-copy-browser"
import { getUpperProductNavigation } from '../i18n/upper-product-navigation'
import { ProjectCopyMessage as SfProjectMessage4 } from "../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3, useProjectCopy as useSfProjectCopy2 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../i18n/project-copy-react"
import { useMountedProjectSection } from "../lib/workspace/mounted-project-section";
import { assertCurrentProductEntryV1, evaluateCurrentProductEntryV1 } from '../lib/product/product-catalog'
import BrandIcon from '../components/shared/BrandIcon'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { liveQuery } from "dexie";
import { BookOpen } from "lucide-react";
import { db } from "../lib/db/schema";
import type {
  Project,
  Work,
  WorkspaceScope,
  ProductProductionSourceSelectionV1,
} from "../lib/types";
import {
  defaultAiTownSettings,
  settingsFromAiTownDraft,
  type AiTownAuthoringDraftV1,
  type AiTownAuthoringSettingsV1,
} from "../lib/ai-town/authoring-contract";
import {
  createAiTownDraft,
  saveAiTownDraft,
  selectAiTownWorld,
  readAiTownDraft,
  prepareAiTownBrief,
  saveAiTownSourceSelection,
} from "../lib/ai-town/authoring-service";
import { consultProductProductionStartV1, productStartingPointContentV1 } from "../lib/product-production/service";
import { listLocalWorldReferenceChoicesV1 } from "../lib/world-engine/reference-cache";
import { updateWorkspace } from "../lib/workspace/works";
import { useBeforeUnload } from "../hooks/useBeforeUnload";
import { scopeTransactionTables } from "../lib/workspace/scope";
import { exportProjectJSON, downloadJSON } from "../lib/export/json-export";
import { saveFile } from "../lib/platform/save-file";
import { useProductNavigation } from "../components/navigation/product-navigation";
import {
  TOWN_PAGES,
  TOWN_SETUP_PAGES,
  TOWN_BUILD_PAGES,
  TOWN_PLAY_PAGES,
  townPrimary,
} from "../components/ai-town/author-navigation";
import AuthorSettings from "../components/ai-town/AuthorSettings";
import { parseProductProductionHandoffV1 } from "../lib/product-production/handoff";
import "../components/longform/longform.css";
import "../components/avg/avg.css";
import "../components/ai-town/author.css";
const Studio = lazy(
  () => import("../components/product/ProductProductionStudio"),
);
const Player = lazy(() => import("../components/ai-town/AuthorPlayer"));
const Community = lazy(() => import("../components/community/CommunityPrototypeGallery"));
const Proposal = lazy(() => import("../components/ai-town/Consultation"));
const Inspector = lazy(() => import("../components/ai-town/AuthorInspector"));
const Outlet = lazy(
  () => import("../components/world-engine/WorldResourceBrowser"),
);
import { flushPendingEditsV1 } from "../lib/authoring/pending-edit-coordinator";
const PRODUCTS = ["ai-town"] as const;
type Row = {
  project: Project;
  work: Work;
  draft?: AiTownAuthoringDraftV1;
  productionId?: number;
};
type EditingBasis = {
  scope: WorkspaceScope;
  draftId: number;
  revision: number;
  workTitle: string;
};
type EditingFrame = {
  key: string;
  basis: EditingBasis | null;
  target: Row | null;
  title: string;
  settings: AiTownAuthoringSettingsV1;
  dirty: boolean;
  sourceDirty: boolean;
  selection: ProductProductionSourceSelectionV1 | null;
  suggestionKey: string;
};
type LoadedEditingFrame = EditingFrame & {
  basis: EditingBasis;
  target: Row & { draft: AiTownAuthoringDraftV1 };
};
const scopeKey = (scope: WorkspaceScope) =>
  `${scope.projectId}:${scope.worldId}:${scope.workId}`;
const editingKey = (scope: WorkspaceScope, draftId: number) =>
  `${scopeKey(scope)}:${draftId}`;
function emptyFrame(key: string): EditingFrame {
  return { key, basis: null, target: null, title: "", settings: defaultAiTownSettings(),
    dirty: false, sourceDirty: false, selection: null, suggestionKey: "" };
}
async function readEditingFrame(input: WorkspaceScope): Promise<LoadedEditingFrame> {
  const scope = { ...input };
  return db.transaction("r", scopeTransactionTables(db.aiTownAuthoringDrafts), async () => {
    const draft = await readAiTownDraft(scope);
    const [project, work] = await Promise.all([
      db.projects.get(scope.projectId), db.works.get(scope.workId),
    ]);
    if (!project || !work || draft.id == null) throw new SfProjectCopyError("/source_369722b90a6a3e706a80dc9d", "小镇方案已不存在，请重新选择作品");
    return {
      key: editingKey(scope, draft.id),
      basis: { scope, draftId: draft.id, revision: draft.revision, workTitle: work.title },
      target: { project, work, draft }, title: work.title,
      settings: settingsFromAiTownDraft(draft), dirty: false, sourceDirty: false,
      selection: draft.selectionJson ? JSON.parse(draft.selectionJson) : null,
      suggestionKey: draft.suggestionKey ?? "",
    };
  });
}
function comparisonCopy(local: EditingFrame, committed: EditingFrame | null) {
  const copy = (frame: EditingFrame) => ({ basis: frame.basis, title: frame.title,
    settings: frame.settings, selection: frame.selection, suggestionKey: frame.suggestionKey });
  return { version: 1, kind: "ai-town-edit-comparison", local: copy(local),
    committed: committed ? copy(committed) : null };
}
export default function AiTownPage() {
 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()
  const nativeNavigation = getUpperProductNavigation("ai-town")

  const { navigation: productNavigation, t: navigationText } = useProductNavigation()
  const catalogEntry = evaluateCurrentProductEntryV1('upper.ai-town')
  const canAuthor = catalogEntry.enterable
  const { pageId = "library" } = useParams(),
    [params] = useSearchParams(),
    navigate = useNavigate();
  const page = TOWN_PAGES.find((p) => p[0] === pageId) ?? TOWN_PAGES[0],
    primary = townPrimary(page[0]);
  const projectId = Number(params.get("project")) || null,
    workId = Number(params.get("work")) || null;
  const [rows, setRows] = useState<Row[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useSfProjectMessageState(''),
    [notice, setNotice] = useSfProjectMessageState(''),
    [busy, setBusy] = useState(false),
    [menu, setMenu] = useState(false),
    [innerMenu, setInnerMenu] = useState(false);
  const { lang } = useTranslation()
  const [formSettings, setSettings] = useState(defaultAiTownSettings),
    [title, setTitle] = useState(""),
    [dirty, setDirtyState] = useState(false),
    [search, setSearch] = useState("");
  const [worlds, setWorlds] = useState<
    Awaited<ReturnType<typeof listLocalWorldReferenceChoicesV1>>
  >([]);
  const [sources, setSources] = useState<Awaited<
      ReturnType<typeof consultProductProductionStartV1>
    > | null>(null),
    [selection, setSelection] =
      useState<ProductProductionSourceSelectionV1 | null>(null),
    [suggestionKey, setSuggestionKey] = useState("");
  const [sourceDirty,setSourceDirtyState]=useState(false);
  const [sourceReload, setSourceReload] = useState(0);
  const [basis, setBasis] = useState<EditingBasis | null>(null);
  const [editingTarget, setEditingTarget] = useState<Row | null>(null);
  const [formKey, setFormKey] = useState("new");
  // Only a blank form has defaults. Loaded and retained settings already belong to the author.
  const [newTownInputs, setNewTownInputs] = useState<Partial<ReturnType<typeof aiTownDefaultText>>>({})
  const settings = useMemo(() => formKey === "new" && !editingTarget
    ? { ...formSettings, town: { ...formSettings.town, ...aiTownDefaultText(lang), ...newTownInputs } }
    : formSettings, [formKey, editingTarget, formSettings, lang, newTownInputs])
  const [committed, setCommitted] = useState<EditingFrame | null>(null);
  const retained = useRef(new Map<string, EditingFrame>());
  const [, refreshRetained] = useState(0);
  const copySequence = useRef(0);
  const editVersion = useRef(0), sourceVersion = useRef(0);
  const mounted = useRef(false), readGeneration = useRef(0), actionGeneration = useRef(0);
  const busyOperation = useRef<number | null>(null);
  const setDirty = (value: boolean) => {
    if (value) editVersion.current++;
    setDirtyState(value);
  };
  const setSourceDirty = (value: boolean) => {
    if (value) sourceVersion.current++;
    setSourceDirtyState(value);
  };
  const row = rows.find(
    (r) => r.project.id === projectId && (!workId || r.work.id === workId),
  );
  const rowProjectId = row?.project.id, rowWorldId = row?.work.worldId, rowWorkId = row?.work.id;
  const hasDraft = Boolean(row?.draft);
  const scope = useMemo<WorkspaceScope | null>(() =>
    rowProjectId != null && rowWorldId != null && rowWorkId != null
      ? { projectId: rowProjectId, worldId: rowWorldId, workId: rowWorkId }
      : null,
    [rowProjectId, rowWorldId, rowWorkId],
  );
  useMountedProjectSection(scope, page[0] === "library" ? null : page[0]);
  const viewKey = scope && row?.draft?.id != null
    ? editingKey(scope, row.draft.id)
    : projectId ? `unavailable:${projectId}:${workId ?? ""}` : "new";
  const viewKeyRef = useRef(viewKey);
  if (viewKeyRef.current !== viewKey) {
    viewKeyRef.current = viewKey;
    actionGeneration.current++;
  }
  const frameRef = useRef<EditingFrame>(emptyFrame("new"));
  frameRef.current = { key: formKey, basis, target: editingTarget, title, settings, dirty,
    sourceDirty, selection, suggestionKey };
  const applyFrame = useCallback((value: EditingFrame, preserveSource = false) => {
    const frame = preserveSource ? { ...value,
      sourceDirty: frameRef.current.sourceDirty, selection: frameRef.current.selection,
      suggestionKey: frameRef.current.suggestionKey } : value;
    frameRef.current = frame;
    setFormKey(frame.key); setBasis(frame.basis); setEditingTarget(frame.target);
    setTitle(frame.title); setSettings(frame.settings); setDirtyState(frame.dirty);
    if (frame.key === "new") {
      const { playerName, homeConcept, sharedProjectConcept } = frame.settings.town
      setNewTownInputs(frame.dirty ? { playerName, homeConcept, sharedProjectConcept } : {})
    }
    // Source loading can have queued a newer selection in this React batch.
    // Preserving it means leaving those state queues untouched, not writing
    // the previous render's frameRef values back over the queued result.
    if (!preserveSource) {
      setSourceDirtyState(frame.sourceDirty); setSelection(frame.selection);
      setSuggestionKey(frame.suggestionKey);
    }
  }, []);
  const formReady = formKey === viewKey && (viewKey === "new" || basis != null);
  const hasRetainedEdits = [...retained.current.values()].some(frame => frame.dirty || frame.sourceDirty);
  const conflict = (dirty || sourceDirty) && basis && committed?.key === formKey && committed.basis
    && (committed.basis.revision > basis.revision || committed.basis.workTitle !== basis.workTitle);
  const productionId =
    Number(params.get("production")) ||
    row?.draft?.productionId ||
    row?.productionId ||
    null;
  const onProductionSelected = useCallback((id: number | null) => {
    if (id == null || id === productionId) return;
    const next = new URLSearchParams(params);
    next.set("production", String(id));
    navigate(`/town/${pageId}?${next}`, { replace: true });
  }, [navigate, params, pageId, productionId]);
  const sessionId = Number(params.get("session")) || null;
  const content = useRef<HTMLElement>(null);
  useEffect(() => {
    const readCounter = readGeneration, actionCounter = actionGeneration;
    mounted.current = true;
    return () => { mounted.current = false; readCounter.current++; actionCounter.current++; };
  }, []);
  useEffect(() => {
    content.current?.scrollTo(0, 0);
  }, [pageId]);
  useEffect(() => {
    const sub = liveQuery(async () => {
      const [projects, works, drafts, productions] = await Promise.all([
        db.projects.toArray(),
        db.works.toArray(),
        db.aiTownAuthoringDrafts.toArray(),
        db.productProductions.toArray(),
      ]);
      return works
        .flatMap((work) => {
          const project = projects.find((p) => p.id === work.projectId),
            production = productions
              .filter((p) => p.workId === work.id && p.productType === "ai-town")
              .sort((a, b) => b.updatedAt - a.updatedAt)[0];
          return project && (work.kind === "ai-town" || production)
            ? [
                {
                  project,
                  work,
                  draft: drafts.find((d) => d.workId === work.id),
                  productionId: production?.id,
                },
              ]
            : [];
        })
        .sort((a, b) => b.work.updatedAt - a.work.updatedAt);
    }).subscribe({
      next: (v) => {
        setRows(v);
        setLoading(false);
      },
      error: (e) => {
        setError(preserveSfProjectMessage(e, String(e), "string"));
        setLoading(false);
      },
    });
    return () => sub.unsubscribe();
  }, [setError]);
  useEffect(() => {
    let active = true;
    const generation = ++readGeneration.current;
    if (frameRef.current.key !== viewKey) {
      const prior = frameRef.current;
      if (prior.dirty || prior.sourceDirty) retained.current.set(prior.key, structuredClone(prior));
      applyFrame(retained.current.get(viewKey) ?? emptyFrame(viewKey));
      setCommitted(null); setBusy(false); setError(""); setNotice("");
    }
    if (scope && hasDraft) {
      void readEditingFrame(scope).then(next => {
        if (!active || !mounted.current || viewKeyRef.current !== viewKey
          || readGeneration.current !== generation) return;
        const current = frameRef.current;
        if (current.key === viewKey && current.basis
          && current.basis.revision > next.basis.revision) return;
        setCommitted(next);
        if (current.key !== viewKey || current.dirty || current.sourceDirty) return;
        applyFrame(next, true);
      }).catch(cause => {
        if (active && mounted.current && viewKeyRef.current === viewKey
          && readGeneration.current === generation) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)));
      });
    }
    return () => { active = false; };
  }, [viewKey, scope, hasDraft, row?.draft?.revision, row?.draft?.id, row?.work.title, applyFrame, setError, setNotice]);
  useEffect(() => {
    let active = true;
    void listLocalWorldReferenceChoicesV1({ purpose: 'ai-town' })
      .then(value => { if (active && viewKeyRef.current === viewKey) setWorlds(value); })
      .catch(e => { if (active && viewKeyRef.current === viewKey) setError(preserveSfProjectMessage(e, String(e), "string")); });
    return () => { active = false; };
  }, [pageId, viewKey, setError]);
  useEffect(() => {
    let active = true;
    setSources(null);
    if (!frameRef.current.sourceDirty) setSelection(null);
    if (scope && row?.draft?.worldReleaseId)
      void consultProductProductionStartV1({
        scope,
        locale: getLang(),
        worldReleaseId: row.draft.worldReleaseId,
      })
        .then((v) => {
          if (!active || viewKeyRef.current !== viewKey) return;
          setSources(v);
          if (frameRef.current.sourceDirty) return;
          const key =
            row.draft?.suggestionKey ??
            v.suggestions.find((s) =>
              s.recommendedProductTypes.includes("ai-town"),
            )?.suggestionKey ??
            v.suggestions[0]?.suggestionKey ??
            "";
          setSuggestionKey(key);
          setSelection(
            row.draft?.selectionJson
              ? JSON.parse(row.draft.selectionJson)
              : (v.selectionDefaults[key] ?? null),
          );
        })
        .catch((e) => {
          if (active && viewKeyRef.current === viewKey) setError(preserveSfProjectMessage(e, String(e), "string"));
        });
    return () => {
      active = false;
    };
  }, [scope, row?.draft?.worldReleaseId, row?.draft?.selectionJson, row?.draft?.suggestionKey, viewKey, sourceReload, setError]);
  useBeforeUnload(dirty || sourceDirty || hasRetainedEdits);
  const path = (id: string, target = row, extra = "") =>
    `/town/${id}${target ? `?project=${target.project.id}&work=${target.work.id}${target.project.id === row?.project.id && target.work.id === row?.work.id && productionId && !extra.includes("production=") ? `&production=${productionId}` : ""}${extra}` : ""}`;
  const run = async (action: () => Promise<void>) => {
    if (busyOperation.current === actionGeneration.current) return;
    const origin = viewKeyRef.current, generation = ++actionGeneration.current;
    busyOperation.current = generation;
    const ownsUi = () => mounted.current && viewKeyRef.current === origin
      && actionGeneration.current === generation;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (e) {
      if (ownsUi()) setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : String(e)));
    } finally {
      if (ownsUi()) { busyOperation.current = null; setBusy(false); }
    }
  };
  const captureEditingFrame = (targetScope?: WorkspaceScope) => {
    const frame = frameRef.current;
    if (frame.key !== viewKeyRef.current || (!frame.basis && frame.key !== "new"))
      throw new SfProjectCopyError("/source_adfcafc2c1ac104c9971ba33", "作品编辑基准尚未载入，请等待当前作品读取完成");
    if (targetScope && (!frame.basis || scopeKey(frame.basis.scope) !== scopeKey(targetScope)))
      throw new SfProjectCopyError("/source_7ca17fc2c6c80cc2b6901e1f", "编辑基准不属于当前作品；本地输入仍保留，请重新核对作品");
    return structuredClone(frame);
  };
  const currentAction = () => {
    const key = viewKeyRef.current, generation = actionGeneration.current;
    return () => mounted.current && viewKeyRef.current === key && actionGeneration.current === generation;
  };
  const rememberCommitted = async (scope: WorkspaceScope, isCurrent: () => boolean) => {
    try {
      const latest = await readEditingFrame(scope);
      if (isCurrent()) setCommitted({ ...latest, key: frameRef.current.key });
    } catch { /* Keep the original save failure and the complete local buffer. */ }
  };
  const acknowledgeRevision = (next: AiTownAuthoringDraftV1, captured: EditingFrame,
    isCurrent: () => boolean, savedEdits?: number, savedSource?: number, workTitle = captured.basis?.workTitle) => {
    if (!isCurrent()) throw new SfProjectCopyError("/source_b3d3b936d5a69404decbef49", "操作已在原作品完成；当前页面已切换，请在原作品核对结果");
    const current = frameRef.current;
    if (!captured.basis || current.key !== captured.key || next.id !== captured.basis.draftId)
      throw new SfProjectCopyError("/source_8e208bd34e908d3058a317bf", "保存结果与本次编辑基准不一致，本地输入仍保留");
    const nextTitle = workTitle ?? captured.basis.workTitle;
    const updated = { ...current,
      basis: { ...captured.basis, revision: next.revision, workTitle: nextTitle },
      target: current.target ? { ...current.target, draft: next,
        work: { ...current.target.work, title: nextTitle } } : null,
      settings: savedEdits !== undefined && editVersion.current === savedEdits
        ? settingsFromAiTownDraft(next) : current.settings,
      title: savedEdits !== undefined && editVersion.current === savedEdits ? nextTitle : current.title,
      selection: savedSource !== undefined && sourceVersion.current === savedSource
        ? next.selectionJson ? JSON.parse(next.selectionJson) : null : current.selection,
      suggestionKey: savedSource !== undefined && sourceVersion.current === savedSource
        ? next.suggestionKey ?? "" : current.suggestionKey,
      dirty: savedEdits !== undefined && editVersion.current === savedEdits ? false : current.dirty,
      sourceDirty: savedSource !== undefined && sourceVersion.current === savedSource ? false : current.sourceDirty };
    // A source read or edit can be queued in this same React batch. Only an
    // acknowledgement of that exact source version owns the selection.
    applyFrame(updated, savedSource === undefined || sourceVersion.current !== savedSource);
    setCommitted({ ...updated, settings: settingsFromAiTownDraft(next), title: nextTitle,
      dirty: false, sourceDirty: false,
      selection: next.selectionJson ? JSON.parse(next.selectionJson) : null,
      suggestionKey: next.suggestionKey ?? "" });
    if (!updated.dirty && !updated.sourceDirty) retained.current.delete(updated.key);
  };
  const save = async () => {
    assertCurrentProductEntryV1('upper.ai-town')

    if (loading || (projectId && !row)) throw new SfProjectCopyError("/source_f158dee0b2906558cb396dd7", "作品正在加载或已不存在，请从作品库重新选择");
    const captured = captureEditingFrame(), isCurrent = currentAction();
    const savedEdits = editVersion.current;
    if (captured.basis && captured.target) {
      const writtenTitle = captured.title || getRemainingCopy().text("/source_e10e59d5d56c136e88b4fd94");
      try {
        const next = await saveAiTownDraft(captured.basis.scope, captured.basis.revision,
          captured.settings, writtenTitle, { expectedWorkTitle: captured.basis.workTitle });
        acknowledgeRevision(next, captured, isCurrent, savedEdits, undefined, writtenTitle.trim());
        return frameRef.current.target!;
      } catch (cause) {
        await rememberCommitted(captured.basis.scope, isCurrent);
        throw cause;
      }
    }
    if (row)
      throw new SfProjectCopyError("/source_6a8644e0b8fe3ed62f7decba", "此作品已有旧制作记录，请在制作流程中继续；新配置请从作品库新建");
    const made = await createAiTownDraft(captured.title || getRemainingCopy().text("/source_e10e59d5d56c136e88b4fd94"), captured.settings);
    const fresh = await readEditingFrame(made.scope);
    if (!isCurrent()) throw new SfProjectCopyError("/source_87eab9e5ef7f7d3f79834cf4", "新作品已保存；当前页面已切换，请从作品库打开原作品");
    const target = { project: made.project, work: made.work, draft: fresh.target.draft };
    const initialBasis = { scope: { ...made.scope }, draftId: fresh.basis.draftId,
      revision: 0, workTitle: made.work.title };
    const changed = fresh.basis.revision !== 0 || fresh.title !== made.work.title;
    applyFrame({ ...frameRef.current, basis: initialBasis, target,
      dirty: changed || editVersion.current !== savedEdits });
    setCommitted({ ...fresh, key: captured.key });
    if (changed) throw new SfProjectCopyError("/source_bc8b100affd82196acfb8704", "新作品已在其他页面修改；本地输入仍保留，请先下载比较再决定");
    return target;
  };
  const saveSource = async () => {
    if (!frameRef.current.sourceDirty) return;
    assertCurrentProductEntryV1('upper.ai-town')
    const captured = captureEditingFrame(scope ?? undefined), isCurrent = currentAction();
    if (!captured.basis || !captured.selection) throw new SfProjectCopyError("/source_f92278563d301f577d8c0663", "请先选择世界版本");
    const savedSource = sourceVersion.current;
    const next = await saveAiTownSourceSelection(captured.basis.scope, captured.basis.revision,
      captured.suggestionKey, captured.selection);
    acknowledgeRevision(next, captured, isCurrent, undefined, savedSource);
  };
  const downloadComparison = (input = frameRef.current) => void run(async () => {
    const local = structuredClone(input), isCurrent = currentAction();
    let latest: EditingFrame | null = null, unavailable = "";
    if (local.basis) {
      try { latest = await readEditingFrame(local.basis.scope); }
      catch (cause) { unavailable = cause instanceof Error ? cause.message : String(cause); }
    }
    if (!isCurrent()) return;
    await saveFile(new Blob([JSON.stringify({ ...comparisonCopy(local, latest),
      committedReadError: unavailable || null }, null, 2)], { type: "application/json;charset=utf-8" }),
      getRemainingCopy().text("/source_1101a0aa1807d0d0a5883412", {p0: `${(local.title || getRemainingCopy().text("/source_cbe6f4eaa2718bf8295525b9"))}`}));
  });
  const loadCommitted = () => void run(async () => {
    const local = captureEditingFrame(), isCurrent = currentAction();
    if (!local.basis) throw new SfProjectCopyError("/source_eb4cc980e342021b2832b5cc", "此方案尚无已提交版本，本地输入仍保留");
    const latest = await readEditingFrame(local.basis.scope);
    if (!isCurrent()) return;
    retained.current.delete(local.key);
    retained.current.set(`copy:${++copySequence.current}`, local);
    const loaded = { ...latest, key: local.key };
    applyFrame(loaded); setCommitted(loaded);
    setSourceReload(value => value + 1);
    setNotice(new SfProjectCopyText("/source_4deba3de0c60f67dbe46ba83", "已载入已提交版本；原本地输入仍保留为内存副本，可下载后自行对照修改。尚未写入任何新方案。"));
  });
  const leave = (url: string) => void run(async () => {
    const isCurrent = currentAction();
    await flushPendingEditsV1();
    if (!isCurrent()) return;
    await saveSource();
    if (!isCurrent()) return;
    if (frameRef.current.dirty) await save();
    if (!isCurrent()) return;
    if ([...retained.current.values()].some(frame => frame.dirty || frame.sourceDirty))
      throw new SfProjectCopyError("/source_9479c5654789a454143b5b53", "仍有保留的未保存输入。请先下载比较并明确移除内存副本，或返回原作品处理，再离开 AI 小镇。");
    navigate(url);
  });
  const go = (id: string, selectedTarget?: Row) =>
    void run(async () => {
      const isCurrent = currentAction();
      await flushPendingEditsV1();
      if (!isCurrent()) return;
      await saveSource();
      if (!isCurrent()) return;
      const target = frameRef.current.dirty ? await save() : row;
      if (!isCurrent()) return;
      setMenu(false);
      setInnerMenu(false);
      navigate(
        path(
          id,
          selectedTarget ?? target,
          sessionId && TOWN_PLAY_PAGES.some((p) => p[0] === id)
            ? `&session=${sessionId}`
            : "",
        ),
      );
    });
  const visibleRows = rows.filter((r) => r.work.title.includes(search));
  const step = TOWN_SETUP_PAGES.findIndex((p) => p[0] === page[0]);
  const needsSource = (
    <section className="lf-paper">
      <h3><SfProjectMessage3 id="/source_d16873e8db5278f7edc36f91" /></h3>
      <p><SfProjectMessage id="/source_5fc91488a335d5dbc2eac666" /></p>
      <button
        className="lf-action lf-action-primary"
        onClick={() => go("source")}
      >
        <SfProjectMessage3 id="/source_dc423ec488332d701a5f1ff5" /></button>
    </section>
  );
  const compile = () =>
    void run(async () => {
      const locale = getLang()
      const isCurrent = currentAction();
      await saveSource();
      if (!isCurrent()) return;
      const target = frameRef.current.dirty || !row ? await save() : row;
      const targetScope = {
        projectId: target.project.id!,
        worldId: target.work.worldId,
        workId: target.work.id!,
      };
      const captured = captureEditingFrame(targetScope);
      const latest = await readEditingFrame(targetScope);
      if (!isCurrent()) return;
      if (!captured.basis || latest.basis.revision !== captured.basis.revision
        || latest.basis.workTitle !== captured.basis.workTitle)
        throw new SfProjectCopyError("/source_c6cc9393526966a4fae7ff8c", "方案已在其他页面修改，本地输入仍保留，请先比较再生成审查方案");
      if (!latest.target.draft.worldReleaseId) {
        navigate(path("confirm", target));
        throw new SfProjectCopyError("/source_1e118ab4bbcd8c9b30c316fd", "需要一个世界引擎；配置已保存，请到世界引擎页选择版本");
      }
      const prepared = await prepareAiTownBrief(targetScope, captured.basis.revision, { includeSavedDraft: true, locale });
      if (!isCurrent()) return;
      acknowledgeRevision(prepared.draft, captured, isCurrent);
      navigate(path("production", target, `&production=${prepared.productionId}`));
      setNotice(new SfProjectCopyText("/source_7e88f2ffa65a6b3b78e01f00", "审查方案已保存，核对后明确授权才会开始制作。"));
    });
  let handoffId: number | null = null,
    handoffError = "";
  try {
    const raw = params.get("worldHandoff");
    if (raw) {
      const handoff = parseProductProductionHandoffV1(JSON.parse(raw));
      if (handoff.productType !== "ai-town") throw new SfProjectCopyError("/source_270cde992677f32d24e337b8", "交接产品不匹配");
      handoffId = handoff.worldReleaseId;
      if (
        worlds.some(
          (w) => w.id === handoffId && w.hash !== handoff.worldContentHash,
        )
      )
        throw new SfProjectCopyError("/source_58a20946a7c9e65480d8cde9", "交接版本不一致");
    }
  } catch (e) {
    handoffError = String(e);
  }
  return (
    <div
      className={`longform-app avg-app town-author-app ${menu ? "lf-navigation-open" : ""} ${innerMenu ? "lf-step-menu-open" : ""}`}
      data-testid="town-author-page"
    >
      <header className="lf-top">
        <Link className="lf-brand" to="/" onClick={(event) => { event.preventDefault(); leave("/"); }}>
          <BrandIcon/>
          <span>
            <strong>StoryForge</strong>
            <small>{navigationText('nav.brandTagline')}</small>
          </span>
        </Link>
        <nav aria-label={navigationText('nav.productNavigation')}>
          {productNavigation.map((p) => (
            <Link
              key={p.id}
              to={p.path}
              onClick={(event) => { event.preventDefault(); leave(p.path); }}
              aria-current={p.id === "town" ? "page" : undefined}
            >
              {p.label}
            </Link>
          ))}
        </nav>
      </header>
      <aside className="lf-sidebar">
        <small><SfProjectMessage id="/source_1cca1b4fb2d7bb1efdf82d2e" /></small>
        <h1><SfProjectMessage4 id="/source_4e29953d0fcc6c7b69d144ab" /></h1>
        <p><SfProjectMessage id="/source_1b1802b9867ecedd8482cb3f" /></p>
        <button className="lf-current" onClick={() => go("library")}>
          <BookOpen />
          {row?.work.title ?? <SfProjectMessage2 id="/source_ac4b053867a297fa4534074c" />}
        </button>
        <nav aria-label={sfProjectCopy.text("/source_4dff803ca7d5aabc00198020")}>
          {nativeNavigation.primary.map(([id, label, entry]) => (
            <button
              key={id}
              aria-current={primary === id ? "page" : undefined}
              onClick={() => go(entry)}
            >
              {label}
            </button>
          ))}
          <button
            onClick={() => leave("/home/settings")}
          >
            <SfProjectMessage3 id="/source_6f0841bfad97cb0b2b72b8ba" /></button>
        </nav>
      </aside>
      <section className="lf-main">
        <header className="lf-heading">
          <div className="town-heading-line">
            <h2>{nativeNavigation.pageLabel(page[0])}</h2>
            {row && <span className="town-current-title">{row.work.title}</span>}
          </div>
            {!["library", "player", "community"].includes(primary) && (
              <nav className="avg-phases" aria-label={sfProjectCopy.text("/source_5ca18c52162d8a714ecc5f8f")}>
                {[
                  ["source", sfDisplayCopy.text("/source_de6dea4a0cc59553d4b9a857")],
                  ["vision", sfDisplayCopy.text("/source_eb2abcf36e3e4fdf9d567536")],
                  ["production", sfDisplayCopy.text("/source_8d73294ecce98d31f02580f6")],
                ].map(([id, label]) => (
                  <button key={id} onClick={() => go(id)}>
                    {label}
                  </button>
                ))}
              </nav>
            )}
          <div className="lf-mobile-controls">
            <button
              onClick={() => {
                setMenu(!menu);
                setInnerMenu(false);
              }}
            >
              <SfProjectMessage id="/source_352c949cf6c2e7123ce2c51d" /></button>
            {["workbench", "player"].includes(primary) && (
              <button
                onClick={() => {
                  setInnerMenu(!innerMenu);
                  setMenu(false);
                }}
              >
                <SfProjectMessage3 id="/source_f426de04ad4ada23848a1e72" /></button>
            )}
          </div>
        </header>
        <div
          className={`lf-body ${["workbench", "player"].includes(primary) ? "lf-with-steps" : ""}`}
        >
          {["workbench", "player"].includes(primary) && (
            <aside className="lf-steps avg-content-sidebar">
              <nav aria-label={sfProjectCopy.text("/source_e85fc979e21f453ba86604ef")}>
                {(primary === "workbench"
                  ? [
                      {
                        pages: [...TOWN_SETUP_PAGES.slice(0, -1), ["agent"], TOWN_SETUP_PAGES[4]],
                      },
                      { pages: TOWN_BUILD_PAGES },
                    ]
                  : [{ pages: TOWN_PLAY_PAGES }]
                ).map((g) => (
                  <section key={g.pages[0][0]}>
                    <h3>{nativeNavigation.groupLabel(g.pages[0][0])}</h3>
                    {g.pages.map(([id]) => (
                      <button
                        key={id}
                        aria-current={page[0] === id ? "page" : undefined}
                        onClick={() => go(id)}
                      >
                        {nativeNavigation.pageLabel(id)}
                      </button>
                    ))}
                  </section>
                ))}
              </nav>
            </aside>
          )}
          <main className="lf-content" ref={content}>
      {!canAuthor && <p role="status" className="lf-paper"><SfProjectMessage3 id="/source_a4f24bb2b0dfea9026e780b2" /></p>}

            {error && (
              <p className="avg-alert" role="alert">
                {error}
              </p>
            )}
            {notice && <p role="status">{notice}</p>}
            {conflict && (
              <section className="lf-paper" data-testid="town-edit-conflict">
                <h3><SfProjectMessage id="/source_7d0d3c5e5bf69bbda94cc965" /></h3>
                <p><SfProjectMessage id="/source_9ec8bed8f4534e94c65bdab2" /></p>
                <details><summary><SfProjectMessage id="/source_50861c5241cdb8ecf3cb742e" /></summary>
                  <h4><SfProjectMessage id="/source_cfddd84bf2eb00676f95e1a6" /></h4>
                  <pre>{JSON.stringify(comparisonCopy(frameRef.current, committed).local, null, 2)}</pre>
                  <h4><SfProjectMessage id="/source_b52a3ec7f99cf20e0a38ae96" /></h4>
                  <pre>{JSON.stringify(comparisonCopy(frameRef.current, committed).committed, null, 2)}</pre>
                </details>
                <button className="lf-action" disabled={busy} onClick={() => downloadComparison()}>
                  <SfProjectMessage id="/source_ec327a45e590df4c7a248b9f" /></button>
                <button className="lf-action" disabled={busy} onClick={loadCommitted}>
                  <SfProjectMessage id="/source_d0a77505acfcfc7fd56b1587" /></button>
              </section>
            )}
            {retained.current.size > 0 && (
              <details className="lf-paper" data-testid="town-retained-edits">
                <summary><SfProjectMessage id="/source_1eaa794a2dfa07d17cafdbc0" params={{p0: (retained.current.size)}} /></summary>
                {[...retained.current.entries()].map(([key, frame]) => <article key={key}>
                  <h4>{frame.title || frame.basis?.workTitle || <SfProjectMessage2 id="/source_e10e59d5d56c136e88b4fd94" />}</h4>
                  <p><SfProjectMessage id="/source_c768177f1008aed6b2bc3d65" /></p>
                  <button className="lf-action" disabled={busy} onClick={() => downloadComparison(frame)}><SfProjectMessage id="/source_71f8ba8125a96ff8b075f5ce" /></button>
                  <button className="lf-action" disabled={busy} onClick={() => go("vision", frame.target ?? undefined)}><SfProjectMessage id="/source_77743b6d7337dc1b36206995" /></button>
                  <button className="lf-action" disabled={busy} onClick={() => {
                    retained.current.delete(key); refreshRetained(value => value + 1);
                  }}><SfProjectMessage id="/source_23500c366851133bc9e85303" /></button>
                </article>)}
              </details>
            )}
            {loading ? (
              <p><SfProjectMessage id="/source_5820b8d2a1c966d2f7e5f371" /></p>
            ) : (
              <Suspense fallback={<p><SfProjectMessage id="/source_a82c26d0664f9be846603efe" /></p>}>
                {page[0] === "library" ? (
                  <>
                    <section className="town-library-tools" aria-label={sfProjectCopy.text("/source_852c4607d08338482e85092c")}>
                      <div className="avg-actions">
                        <button disabled={!canAuthor}
                          className="lf-action lf-action-primary"
                          onClick={() => {
                            const prior = frameRef.current;
                            if (prior.dirty || prior.sourceDirty) retained.current.set(
                              prior.key === "new" ? `copy:${++copySequence.current}` : prior.key,
                              structuredClone(prior),
                            );
                            actionGeneration.current++; busyOperation.current = null;
                            applyFrame(emptyFrame("new")); setCommitted(null);
                            setBusy(false); setError(""); setNotice("");
                            navigate("/town/vision");
                          }}
                        >
                          <SfProjectMessage id="/source_744627fada7abfc17e5573fa" /></button>
                        <input
                          className="author-library-search"
                          aria-label={sfProjectCopy.text("/source_c7ce2c729da481b9d2112713")}
                          placeholder={sfProjectCopy.text("/source_352a01f80b26ede84018a293")}
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                        />
                      </div>
                      <p className="town-library-hint"><SfProjectMessage id="/source_e0422f3b2bc0762d003905ab" params={{p0: (rows.length)}} /></p>
                      {!rows.length ? (
                        <p className="town-library-empty" role="status"><SfProjectMessage id="/source_9782853a50f290149132f1ca" /></p>
                      ) : !visibleRows.length ? (
                        <p className="town-library-empty" role="status"><SfProjectMessage id="/source_5d6d085ce7241e3b3b14a11f" params={{p0: (<button className="lf-action" onClick={() => setSearch("")}><SfProjectMessage id="/source_ee32f25f70508f9c7f88ddd9" /></button>)}} /></p>
                      ) : null}
                    </section>
                    <div className="lf-library-grid town-library-grid">
                      {visibleRows.map((r) => (
                          <article className="lf-paper town-library-card" key={r.work.id}>
                            <small>
                              {r.draft ? <SfProjectMessage2 id="/source_1eb1ed268a849526b4eabc6f" /> : <SfProjectMessage2 id="/source_8088de2f7c57985e617e915f" />}
                            </small>
                            <h3>{r.work.title}</h3>
                            <p>
                              {r.draft?.worldReleaseId
                                ? <SfProjectMessage2 id="/source_ae11af7bc69725f685ca99bd" />
                                : <SfProjectMessage2 id="/source_d64c8df99f76d2818f965c06" />}
                            </p>
                            <div className="avg-actions">
                              <Link
                                className="lf-action"
                                to={path(r.draft ? "vision" : "production", r)}
                              >
                                <SfProjectMessage3 id="/source_14600eaa90837eb7a7c4a0b4" /></Link>
                              <Link className="lf-action" to={path("play", r)}>
                                <SfProjectMessage3 id="/source_93c3e4351848ad8eadbc63d1" /></Link>
                            </div>
                          </article>
                        ))}
                    </div>
                    <div className="town-community">
                      <Community productType="ai-town" onImported={release => navigate(`/town/play?project=${release.projectId}&work=${release.workId}`)} />
                    </div>
                  </>
                ) : step >= 0 ? (
                  <>
                    <section className="lf-paper">
                      <h3>{nativeNavigation.pageLabel(page[0])}</h3>
                      <p>
                        <SfProjectMessage id="/source_bb54c0fbda6254e65f5acb5f" /></p>
                      <fieldset
                        disabled={(busy || !formReady || Boolean(row && !row.draft)) || !canAuthor}
                        className="avg-form town-plan-form"
                      >
                        <label><SfProjectMessage id="/source_24940e61946546f4b2b8c836" params={{p0: (<input disabled={!canAuthor}
                            aria-label={sfProjectCopy2.text("/source_fc40ede13739f1f8f1cc5abe")}
                            value={title}
                            maxLength={200}
                            onChange={(e) => {
                              setTitle(e.target.value);
                              setDirty(true);
                            }}
                          />)}} /></label>
                        <AuthorSettings settings={settings} page={page[0]} onChange={(next, field) => {
                          if (field && formKey === "new") {
                            setNewTownInputs(previous => ({ ...previous, [field]: next.town[field] }))
                          }
                          setSettings(next)
                          setDirty(true)
                        }} />
                        <div className="avg-actions">
                          <button disabled={!canAuthor}
                            className="lf-action lf-action-primary"
                            onClick={() =>
                              void run(async () => {
                                const isCurrent = currentAction();
                                const target = await save();
                                if (!isCurrent()) return;
                                navigate(path(page[0], target), {
                                  replace: true,
                                });
                                setNotice(new SfProjectCopyText("/source_d7b4cfdd01787518b670e940", "制作配置已保存"));
                              })
                            }
                          >
                            <SfProjectMessage id="/source_2ec78312a8a20e894691a75e" /></button>
                          {step === 4 ? (
                            <button disabled={!canAuthor} className="lf-action" onClick={compile}>
                              <SfProjectMessage id="/source_0d3f4a99aaab6f90924cad02" /></button>
                          ) : null}
                        </div>
                      </fieldset>
                      {row && !row.draft && (
                        <button
                          className="lf-action"
                          onClick={() => go("production")}
                        >
                          <SfProjectMessage id="/source_eaebe3a81f5196b4575ed67d" /></button>
                      )}
                    </section>
                    {step === 4 && row?.draft && !row.draft.worldReleaseId
                      ? needsSource
                      : null}
                    {step === 4 && productionId && (
                      <section className="lf-paper">
                        <p>
                          <SfProjectMessage id="/source_8391d9b50fa3311bad9aed85" /></p>
                        <button
                          className="lf-action"
                          onClick={() => go("agent")}
                        >
                          <SfProjectMessage id="/source_31a9b7eda4cb722393fbf14e" /></button>
                        <button
                          className="lf-action"
                          onClick={() => go("production")}
                        >
                          <SfProjectMessage id="/source_4c3f53557b2c577d9deef829" /></button>
                      </section>
                    )}
                  </>
                ) : page[0] === "source" ? (
                  <>
                    <section className="lf-paper">
                      <h3><SfProjectMessage id="/source_bf77298f9d1878748b232094" /></h3>
                      <p><SfProjectMessage id="/source_606f6be4f302c1b6147fdda6" /></p>
                      <Link className="lf-action" to="/world/worlds">
                        <SfProjectMessage id="/source_0530a8d9cd4af9862d99fe89" /></Link>
                      {handoffError && <p role="alert">{handoffError}</p>}
                      {worlds.map((w) => (
                        <article className="avg-source" key={w.choiceKey ?? w.id}>
                          <div>
                            <h4>
                              {w.label}
                              {handoffId === w.id ? <SfProjectMessage2 id="/source_3d79145782a7994ecf672dc0" /> : ""}
                            </h4>
                            <p><SfProjectMessage id="/source_fe985ae40a56044f9712d862" params={{p0: (w.worldCode), p1: (w.version)}} /></p>{w.authorName && <p className="text-xs">{w.authorName} · {w.license}</p>}{w.attribution && <p className="text-xs">{w.attribution}</p>}{w.contentWarnings?.map((warning, index) => <p key={index} className="text-xs">{warning}</p>)}{w.purposeAllowed === false && <p className="text-xs"><SfProjectMessage3 id="/source_b1dba53d628e8f154225bbe1" /></p>}
                          </div>
                          <button
                            className="lf-action"
                            disabled={
                              (w.purposeAllowed === false || busy ||
                              Boolean(row && !row.draft) ||
                              Boolean(handoffError)) || !canAuthor
                            }
                            onClick={() =>
                              void run(async () => {
                                const isCurrent = currentAction();
                                const target =
                                  dirty || !row ? await save() : row;
                                if (!isCurrent()) return;
                                const sc = {
                                  projectId: target.project.id!,
                                  workId: target.work.id!,
                                  worldId: target.work.worldId,
                                };
                                const captured = captureEditingFrame(sc);
                                if (!captured.basis) throw new SfProjectCopyError("/source_05e7e19f223b8804efc1f520", "请先保存当前方案");
                                const savedSource = sourceVersion.current;
                                const next = await selectAiTownWorld(sc, captured.basis.revision, w.id, w.sourceDeclarationHash);
                                acknowledgeRevision(next, captured, isCurrent, undefined, savedSource);
                                // The live query may already have installed defaults before this
                                // acknowledgement cleared the previous world's saved selection.
                                if (sourceVersion.current === savedSource) setSourceReload(value => value + 1);
                                navigate(path("source", target));
                                setNotice(new SfProjectCopyText("/source_bdf94e74ca64946d726b64b3", "世界版本已选择"));
                              })
                            }
                          >
                            <SfProjectMessage3 id="/source_6444bfcd430a7320f098ed65" /></button>
                        </article>
                      ))}
                      {!worlds.length && (
                        <p><SfProjectMessage id="/source_aefdf2084909dfb071458e69" /></p>
                      )}
                    </section>
                    {scope && row?.draft?.worldReleaseId && (
                      <>
                        <Outlet
                          projectId={scope.projectId}
                          worldId={scope.worldId}
                          initialReleaseId={row.draft.worldReleaseId}
                          onVersions={() => navigate("/world/worlds")}
                        />
                        {sources && selection && (
                          <section className="lf-paper">
                            <h3><SfProjectMessage id="/source_aca22ac84d0fa64b3fc4ff56" /></h3>
                            <label><SfProjectMessage id="/source_7c9a0fa6b7de51d625017495" params={{p0: (<select disabled={!canAuthor}
                                value={suggestionKey}
                                onChange={(e) => {
                                  setSuggestionKey(e.target.value);setSourceDirty(true);
                                  setSelection(
                                    sources.selectionDefaults[e.target.value],
                                  );
                                }}
                              >
                                {sources.suggestions.map((s) => (
                                  <option
                                    key={s.suggestionKey}
                                    value={s.suggestionKey}
                                  >
                                    {productProductionUiDisplay(productStartingPointContentV1(s, 'title'), getLang())}
                                  </option>
                                ))}
                              </select>)}} /></label>
                            {(
                              [
                                ["storyResourceKeys", "storySources", getRemainingCopy().text("/source_2a031ca1f3c959c9daecb639")],
                                ["characterResourceKeys", "characters", getRemainingCopy().text("/source_6f91bb13f450f9ef99dbdc02")],
                                [
                                  "importantLocationResourceKeys",
                                  "importantLocations",
                                  getRemainingCopy().text("/source_55b8aaed71d132f626a13a11"),
                                ],
                                ["artifactResourceKeys", "artifacts", getRemainingCopy().text("/source_ab42f07de8c8c114c5faf0ea")],
                                [
                                  "codexEntryResourceKeys",
                                  "codexEntries",
                                  getRemainingCopy().text("/source_d9b0425b985b71f443eaef59"),
                                ],
                                ["storyArcResourceKeys", "storyArcs", getRemainingCopy().text("/source_e8968d4c3efe641c08dc456a")],
                              ] as const
                            ).map(([key, field, label]) => (
                              <fieldset disabled={!canAuthor} key={key}>
                                <legend>{label}</legend>
                                {sources.sourceOptions[field].map((o) => (
                                  <label
                                    className="town-check"
                                    key={o.resourceKey}
                                  >
                                    <input disabled={!canAuthor}
                                      type="checkbox"
                                      checked={selection[key].includes(
                                        o.resourceKey,
                                      )}
                                      onChange={(e) => {setSourceDirty(true);
                                        setSelection({
                                          ...selection,
                                          [key]: e.target.checked
                                            ? [...selection[key], o.resourceKey]
                                            : selection[key].filter(
                                                (v) => v !== o.resourceKey,
                                              ),
                                        });}
                                      }
                                    />
                                    {o.label}
                                  </label>
                                ))}
                              </fieldset>
                            ))}
                            <button disabled={!canAuthor}
                              className="lf-action"
                              onClick={() =>
                                void run(async () => {
                                  const isCurrent = currentAction();
                                  await saveSource();
                                  if (isCurrent()) setNotice(new SfProjectCopyText("/source_0b9a5c9c475e052795a71f1e", "出口范围已保存"));
                                })
                              }
                            >
                              <SfProjectMessage id="/source_b8ef207472308b58f78944b2" /></button>
                          </section>
                        )}
                      </>
                    )}
                  </>
                ) : page[0] === "agent" ? (
                  <><button className="lf-action" disabled={(busy || !formReady) || !canAuthor} onClick={()=>void run(async()=>{
                    const isCurrent = currentAction(), target = await save();
                    if (!isCurrent()) return;
                    navigate(path('agent',target));setNotice(new SfProjectCopyText("/source_3c2559b305609417f2e6ee8d", '制作方案已保存'));
                  })}><SfProjectMessage id="/source_2ec78312a8a20e894691a75e" /></button>
                  <Proposal key={row?.work.id ?? 'new'} scope={scope} draft={row?.draft} settings={settings} onSource={()=>go('source')} onConfirm={value=>void run(async()=>{
                    const captured = captureEditingFrame(scope ?? undefined), isCurrent = currentAction();
                    if (!captured.basis) throw new SfProjectCopyError("/source_62beb878d4f0239b70b5b399", '请先保存方案');
                    const savedEdits = editVersion.current, writtenTitle = captured.title || captured.basis.workTitle;
                    try {
                      const next = await saveAiTownDraft(captured.basis.scope, captured.basis.revision,
                        structuredClone(value), writtenTitle, { expectedWorkTitle: captured.basis.workTitle });
                      acknowledgeRevision(next, captured, isCurrent, savedEdits, undefined, writtenTitle.trim());
                      setNotice(new SfProjectCopyText("/source_3c2e94ecdc7e5b7513326710", '候选已回填，可在各配置页继续编辑'));
                    } catch (cause) {
                      await rememberCommitted(captured.basis.scope, isCurrent);
                      throw cause;
                    }
                  })}/></>
                ) : ["production", "review", "release"].includes(page[0]) ? (
                  <>
                    {scope && productionId ? (
                      <>
                        <section className="lf-paper">
                          <h3>{nativeNavigation.pageLabel(page[0])}</h3>
                          {row?.draft &&
                            row.draft.preparedRevision !==
                              row.draft.revision && (
                              <p>
                                <SfProjectMessage id="/source_7eab885b4ede002aa1d551ca" /></p>
                            )}
                          <button
                            className="lf-action"
                            onClick={() => go("confirm")}
                          >
                            <SfProjectMessage id="/source_5e8d008bf9c1e72cfb349ae7" /></button>
                          {!row?.project.productPlatformOptIns
                            ?.productProductionV3 && (
                            <button disabled={!canAuthor}
                              className="lf-action"
                              onClick={() =>
                                void run(async () => {
                                  const isCurrent = currentAction(), project = row!.project;
                                  await updateWorkspace(project.id!, {
                                    productPlatformOptIns: {
                                      ...project.productPlatformOptIns,
                                      productProductionV3: true,
                                    },
                                  });
                                  if (isCurrent()) setNotice(new SfProjectCopyText("/source_b037bc8e339b0c818f13ea84", "已启用自动制作，仍需单独授权开始"));
                                })
                              }
                            >
                              <SfProjectMessage3 id="/source_dc200c8390237767f02245dc" /></button>
                          )}
                        </section>
                        <div className="avg-production">
                          <Studio
                            scope={scope}
                            allowedProducts={PRODUCTS}
                            initialProduct="ai-town"
                            initialProductionId={productionId}
                            onProductionSelected={onProductionSelected}
                            managedCreation
                            view={
                              page[0] as "production" | "review" | "release"
                            }
                            authorOptIn={
                              row?.project.productPlatformOptIns
                                ?.productProductionV3 === true && (!row?.draft || row.draft.preparedRevision === row.draft.revision)
                            }
                            onPreviewStarted={(_, id) =>
                              navigate(path("play", row, `&session=${id}`))
                            }
                            onPublished={() => go("play")}
                          />
                        </div>
                      </>
                    ) : row?.draft && !row.draft.worldReleaseId ? (
                      needsSource
                    ) : (
                      <section className="lf-paper">
                        <h3>{nativeNavigation.pageLabel(page[0])}</h3>
                        <p><SfProjectMessage id="/source_4a918bd84d584e587b4a4a23" /></p>
                        <button
                          className="lf-action"
                          onClick={() => go("confirm")}
                        >
                          <SfProjectMessage3 id="/source_438e4478a1ab97c4b3a373df" /></button>
                      </section>
                    )}
                    {page[0] === "release" && scope && (
                      <section className="lf-paper">
                        <h3><SfProjectMessage3 id="/source_9f80c385143ef00591dc44c0" /></h3>
                        <button
                          className="lf-action"
                          onClick={() =>
                            void run(async () =>
                              await downloadJSON(
                                await exportProjectJSON(scope.projectId),
                                `${row?.work.title ?? getRemainingCopy().text("/source_4e29953d0fcc6c7b69d144ab")}.json`,
                              ),
                            )
                          }
                        >
                          <SfProjectMessage id="/source_1c9cd369efffdbcb52fb1c66" /></button>
                      </section>
                    )}
                  </>
                ) : primary === "player" ? (
                  <Player
                    scope={scope}
                    project={row?.project}
                    sessionId={sessionId}
                    page={page[0]}
                    onSession={(id) =>
                      navigate(path(page[0], row, `&session=${id}`))
                    }
                  />
                ) : page[0] === "community" ? (
                  <>
                    <section className="lf-paper">
                      <h3><SfProjectMessage id="/source_d80013f96c89e769e0ba0550" /></h3>
                      <p>
                        <SfProjectMessage id="/source_2c7334f7b08581c15760f1ed" /></p>
                      <button
                        className="lf-action"
                        onClick={() => go("release")}
                      >
                        <SfProjectMessage id="/source_4da473866af5f38cea04d717" /></button>
                    </section>
                    <div className="town-community">
                      <Community productType="ai-town" onImported={release => navigate(`/town/play?project=${release.projectId}&work=${release.workId}`)} />
                    </div>
                  </>
                ) : (
                  <Inspector
                    scope={scope}
                    productionId={productionId}
                    page={page[0]}
                    onProduction={() => go("production")}
                  />
                )}
              </Suspense>
            )}
          </main>
        </div>
      </section>
    </div>
  );
}
