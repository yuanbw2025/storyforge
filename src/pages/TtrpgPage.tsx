import { productProductionUiDisplay } from '../i18n/product-production'
import { getLang } from "../i18n"
import { getUpperProductNavigation } from '../i18n/upper-product-navigation'
import { ProjectCopyText as SfFeedbackText2 } from "../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../i18n/project-message-state"
import {ProjectCopyText as SfFeedbackText} from "../i18n/project-copy-value"
import {getProjectCopy as getSfHelperCopy} from "../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage4 } from "../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../i18n/project-copy-react"
import { useMountedProjectSection } from "../lib/workspace/mounted-project-section";
import { assertCurrentProductEntryV1, evaluateCurrentProductEntryV1 } from '../lib/product/product-catalog'
import { saveTtrpgOpenPreviewEnabledV1, useTtrpgOpenPreviewEnabledV1 } from '../lib/ttrpg/open-preview-preferences'
import BrandIcon from '../components/shared/BrandIcon'
import { DeleteProductWorkButton } from '../components/product/ProductDeleteButton'
import { useDialog } from '../components/shared/Dialog';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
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
  defaultTtrpgSettings,
  settingsFromTtrpgDraft,
  type TtrpgAuthoringDraftV1,
} from "../lib/ttrpg/authoring-contract";
import { defaultTtrpgSettingsV2 } from '../lib/ttrpg/authoring-contract-v2';
import { ttrpgOpenDesignNeedsInitialFactsV1 } from '../lib/ttrpg/open-authoring-design-contract';
import {
  createTtrpgDraft,
  saveTtrpgDraft,
  selectTtrpgWorld,
  readTtrpgDraft,
  prepareTtrpgBrief,
  prepareTtrpgOpenProductionBriefV3,
  saveTtrpgSourceSelection,
} from "../lib/ttrpg/authoring-service";
import { consultProductProductionStartV1, productStartingPointContentV1 } from "../lib/product-production/service";
import { listLocalWorldReferenceChoicesV1 } from "../lib/world-engine/reference-cache";
import { updateWorkspace } from "../lib/workspace/works";
import { exportProjectJSON, downloadJSON } from "../lib/export/json-export";
import { downloadTextFile } from '../lib/export/text-export';
import { canonicalProductProductionJsonV2 } from '../lib/product-production/hash';
import { useProductNavigation } from "../components/navigation/product-navigation";
import {
  TTRPG_PAGES,
  TTRPG_SETUP_PAGES,
  TTRPG_BUILD_PAGES,
  TTRPG_PLAY_PAGES,
  ttrpgPrimary,
} from "../components/ttrpg/author-navigation";
import Wizard from "../components/ttrpg/TtrpgProductionWizard";
import { parseProductProductionHandoffV1 } from "../lib/product-production/handoff";
import { useBeforeUnload } from "../hooks/useBeforeUnload";
import "../components/longform/longform.css";
import "../components/avg/avg.css";
import "../components/ttrpg/author.css";
const Studio = lazy(
  () => import("../components/product/ProductProductionStudio"),
);
const Session = lazy(() => import("./TtrpgSessionPage").then(module => ({ default: module.TtrpgSessionView })));
const Player = lazy(() => import("../components/ttrpg/AuthorPlayer"));
const Community = lazy(() => import("./TtrpgCommunityPage"));
const Proposal = lazy(() => import("../components/ttrpg/AuthorProposal"));
const OpenAuthoringEditor = lazy(() => import('../components/ttrpg/TtrpgOpenAuthoringEditor'));
const OpenDesignAssistant = lazy(() => import('../components/ttrpg/TtrpgOpenDesignAssistant'));
const OpenSeatApprovalEditor = lazy(() => import('../components/ttrpg/TtrpgOpenSeatApprovalEditor'));
const Inspector = lazy(() => import("../components/ttrpg/AuthorInspector"));
const Outlet = lazy(
  () => import("../components/world-engine/WorldResourceBrowser"),
);
import { flushPendingEditsV1 } from "../lib/authoring/pending-edit-coordinator";
import { acknowledgeSeatApprovalSave, clearSeatApprovalDraft, markSeatApprovalApplied, readSeatApprovalDraft,
  reviewSeatApprovalDraft, setSeatApprovalHost, subscribeSeatApprovalDraft, type SeatApprovalDraft } from '../components/ttrpg/open-seat-approval-draft';
const PRODUCTS = ["ttrpg"] as const;
type Row = {
  project: Project;
  work: Work;
  draft?: TtrpgAuthoringDraftV1;
  productionId?: number;
};
const sameScope = (a: WorkspaceScope | null, b: WorkspaceScope | null) => Boolean(a && b &&
  a.projectId === b.projectId && a.worldId === b.worldId && a.workId === b.workId);
export default function TtrpgPage() {
 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy = useSfProjectCopy()
  const nativeNavigation = getUpperProductNavigation("ttrpg")

  const { navigation: productNavigation, t: navigationText } = useProductNavigation()
  const catalogEntry = evaluateCurrentProductEntryV1('upper.ttrpg')
  const canAuthor = catalogEntry.enterable
  const dialog = useDialog();
  const { pageId = "library" } = useParams(),
    [params] = useSearchParams(),
    navigate = useNavigate();
  const page = TTRPG_PAGES.find((p) => p[0] === pageId) ?? TTRPG_PAGES[0],
    primary = ttrpgPrimary(page[0]);
  const projectId = Number(params.get("project")) || null,
    workId = Number(params.get("work")) || null;
  const openPreview = useTtrpgOpenPreviewEnabledV1();
  const newOpen = openPreview && !projectId && !workId && params.get('format') === 'open';
  const [rows, setRows] = useState<Row[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useSfProjectMessageState(''),
    [notice, setNotice] = useSfProjectMessageState(''),
    [busy, setBusy] = useState(false),
    [menu, setMenu] = useState(false),
    [innerMenu, setInnerMenu] = useState(false);
  const [settings, setSettings] = useState(() => newOpen ? defaultTtrpgSettingsV2('open', getLang()) : defaultTtrpgSettings(getLang())),
    [title, setTitle] = useState(""),
    [dirty, setDirty] = useState(false),
    [search, setSearch] = useState("");
  // This is the version actually loaded into the form. A liveQuery update must
  // never lend its newer revision to older, unsaved settings.
  const [editBasis, setEditBasis] = useState<{ scope: WorkspaceScope; revision: number } | null>(null);
  // The domain save finishes before BrowserRouter's transition necessarily
  // reaches this component. Bridge only that known creation's navigation;
  // this is neither a selected scope nor permission to save/generate again.
  const createdRouteHandoff = useRef<Pick<Row, 'project' | 'work'> | null>(null);
  const readCreatedRouteHandoff = () => {
    const saved = createdRouteHandoff.current;
    if (!saved) return null;
    const address = new URL(window.location.href);
    return address.pathname.includes('/ttrpg/') &&
      Number(address.searchParams.get('project')) === saved.project.id &&
      Number(address.searchParams.get('work')) === saved.work.id ? saved : null;
  };
  const activeMutation = useRef(false);
  const seatApprovalDraft = useSyncExternalStore(subscribeSeatApprovalDraft, readSeatApprovalDraft);
  const visibleRows = rows.filter(r => r.work.title.includes(search));
  const [worlds, setWorlds] = useState<
    Awaited<ReturnType<typeof listLocalWorldReferenceChoicesV1>>
  >([]);
  const [sources, setSources] = useState<Awaited<
      ReturnType<typeof consultProductProductionStartV1>
    > | null>(null),
    [selection, setSelection] =
      useState<ProductProductionSourceSelectionV1 | null>(null),
    [suggestionKey, setSuggestionKey] = useState("");
  const row = rows.find(
    (r) => r.project.id === projectId && (!workId || r.work.id === workId),
  );
  const rowProjectId = row?.project.id, rowWorldId = row?.work.worldId, rowWorkId = row?.work.id;
  const scope = useMemo<WorkspaceScope | null>(() =>
    rowProjectId != null && rowWorldId != null && rowWorkId != null
      ? { projectId: rowProjectId, worldId: rowWorldId, workId: rowWorkId }
      : null,
    [rowProjectId, rowWorldId, rowWorkId],
  );
  useMountedProjectSection(scope, page[0] === "library" ? null : page[0]);
  const currentScope = useRef(scope); currentScope.current = scope;
  const currentDirty = useRef(dirty); currentDirty.current = dirty;
  const designPreparing = useRef(false);
  const draftConflict = Boolean(dirty && editBasis && (!sameScope(scope, editBasis.scope) ||
    !row?.draft || row.draft.revision !== editBasis.revision));
  useEffect(() => {
    if (scope && editBasis && sameScope(scope, editBasis.scope) && row?.draft?.revision === editBasis.revision && settings.runFormat === 'open')
      return setSeatApprovalHost(scope, editBasis.revision, settings);
  }, [scope, editBasis, row?.draft?.revision, settings]);
  useEffect(() => {
    if (!scope || !row?.draft) return;
    const savedSettings = settingsFromTtrpgDraft(row.draft);
    if (savedSettings.runFormat === 'open') acknowledgeSeatApprovalSave(scope, row.draft.revision, savedSettings);
  }, [scope, row?.draft, seatApprovalDraft]);
  const productionId =
    Number(params.get("production")) ||
    row?.draft?.productionId ||
    row?.productionId ||
    null;
  const onProductionSelected = useCallback((id: number | null) => {
    if (id == null || id === productionId) return;
    const next = new URLSearchParams(params);
    next.set("production", String(id));
    navigate(`/ttrpg/${pageId}?${next}`, { replace: true });
  }, [navigate, params, pageId, productionId]);
  const sessionId = Number(params.get("session")) || null;
  const content = useRef<HTMLElement>(null);
  useEffect(() => {
    content.current?.scrollTo(0, 0);
  }, [pageId]);
  useEffect(() => {
    const sub = liveQuery(async () => {
      const [projects, works, drafts, productions, releases] = await Promise.all([
        db.projects.toArray(),
        db.works.toArray(),
        db.ttrpgAuthoringDrafts.toArray(),
        db.productProductions.toArray(),
        db.productReleases.where("productType").equals("ttrpg").toArray(),
      ]);
      return works
        .flatMap((work) => {
          const project = projects.find((p) => p.id === work.projectId),
            production = productions
              .filter((p) => p.workId === work.id && p.productType === "ttrpg")
              .sort((a, b) => b.updatedAt - a.updatedAt)[0];
          return project && (work.kind === "ttrpg" || production || releases.some(release => release.workId === work.id && release.projectId === work.projectId))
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
    if (!dirty) {
      if (!row && readCreatedRouteHandoff()) return;
      setSettings(
        row?.draft ? settingsFromTtrpgDraft(row.draft) : newOpen ? defaultTtrpgSettingsV2('open', getLang()) : defaultTtrpgSettings(getLang()),
      );
      setTitle(row?.work.title ?? "");
      setEditBasis(scope && row?.draft ? { scope, revision: row.draft.revision } : null);
      if (row && createdRouteHandoff.current?.work.id === row.work.id) createdRouteHandoff.current = null;
    }
  }, [row?.work.id, row?.work.title, row?.draft?.revision, dirty, newOpen, scope]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    void listLocalWorldReferenceChoicesV1({ purpose: 'ttrpg' })
      .then(setWorlds)
      .catch((e) => setError(preserveSfProjectMessage(e, String(e), "string")));
  }, [pageId, setError]);
  useEffect(() => {
    let active = true;
    setSources(null);
    setSelection(null);
    if (scope && row?.draft?.worldReleaseId)
      void consultProductProductionStartV1({
        scope,
        locale: getLang(),
        worldReleaseId: row.draft.worldReleaseId,
      })
        .then((v) => {
          if (!active) return;
          setSources(v);
          const key =
            row.draft?.suggestionKey ??
            v.suggestions.find((s) =>
              s.recommendedProductTypes.includes("ttrpg"),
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
          if (active) setError(preserveSfProjectMessage(e, String(e), "string"));
        });
    return () => {
      active = false;
    };
  }, [scope, row?.draft?.worldReleaseId, row?.draft?.selectionJson, row?.draft?.suggestionKey, setError]);
  useBeforeUnload(dirty);
  const path = (id: string, target = row, extra = "") => {
    const production = productionId && !extra.includes('production=') ? `&production=${productionId}` : '';
    if (target) return `/ttrpg/${id}?project=${target.project.id}&work=${target.work.id}${target === row ? production : ''}${extra}`;
    const created = readCreatedRouteHandoff();
    if (created) {
      const actualProduction = Number(new URL(window.location.href).searchParams.get('production')) || null;
      return `/ttrpg/${id}?project=${created.project.id}&work=${created.work.id}${actualProduction && !extra.includes('production=') ? `&production=${actualProduction}` : ''}${extra}`;
    }
    // Requested locators survive a late list projection. They grant no record
    // access; the original loaded scope and domain guards still decide that.
    if (projectId) return `/ttrpg/${id}?project=${projectId}${workId ? `&work=${workId}` : ''}${production}${extra}`;
    return `/ttrpg/${id}${newOpen ? '?format=open' : ''}`;
  };
  const run = async (action: () => Promise<void>) => {
    if (busy || activeMutation.current) return;
    activeMutation.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (e) {
      setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : String(e)));
    } finally {
      activeMutation.current = false;
      setBusy(false);
    }
  };
  const save = async (flush = true) => {
    assertCurrentProductEntryV1('upper.ttrpg')

    if (flush) await flushPendingEditsV1();
    if (!row && readCreatedRouteHandoff()) throw new SfProjectCopyError("/source_9c585f3a5142c90bac0d7bee", '刚保存的作品正在载入，请稍后继续；已保留原作品');
    if (loading || (projectId && !row)) throw new SfProjectCopyError("/source_f158dee0b2906558cb396dd7", "作品正在加载或已不存在，请从作品库重新选择");
    if (editBasis && (!sameScope(scope, editBasis.scope) || !row?.draft))
      throw new SfProjectCopyError("/source_672d3af92c02aa2059beac34", '正在编辑的方案与当前作品不一致，本窗口修改已保留，请先下载修改副本再载入最新方案');
    if (row && scope && row.draft) {
      if (!editBasis) throw new SfProjectCopyError("/source_853cc209aed70c9ed2ae64b8", '方案尚未载入完成，请稍后再保存');
      const nextTitle = title || getSfHelperCopy().text("/source_d3e6c1fadf37d08a7a5da4de");
      const saved = await saveTtrpgDraft(
        scope,
        editBasis.revision,
        settings,
        nextTitle,
      );
      const savedSettings = settingsFromTtrpgDraft(saved);
      if (savedSettings.runFormat === 'open') acknowledgeSeatApprovalSave(scope, saved.revision, savedSettings);
      setSettings(savedSettings);
      setTitle(nextTitle.trim());
      setEditBasis({ scope, revision: saved.revision });
      // Publish our successful snapshot before clearing dirty. Otherwise the
      // still-old liveQuery row can briefly reload the previous form/basis.
      setRows(current => current.map(item => item.work.id === scope.workId &&
        (!item.draft || item.draft.revision <= saved.revision)
        ? { ...item, draft: saved, work: { ...item.work, title: nextTitle.trim() } } : item));
      setDirty(false);
      return row;
    }
    if (row)
      throw new SfProjectCopyError("/source_6a8644e0b8fe3ed62f7decba", "此作品已有旧制作记录，请在制作流程中继续；新配置请从作品库新建");
    const made = await createTtrpgDraft(title || getSfHelperCopy().text("/source_d3e6c1fadf37d08a7a5da4de"), settings);
    const target = { project: made.project, work: made.work };
    createdRouteHandoff.current = target;
    setDirty(false);
    return target;
  };
  const discardSeatApprovalCopy = (pending: SeatApprovalDraft) => void run(async () => {
    if (!await dialog.confirm({ title: renderSfFeedback(new SfFeedbackText2("/source_becd1218a8cf77ab19b4f4cf",'清除批准配置暂存副本？')), message: renderSfFeedback(new SfFeedbackText2("/source_1fe4c3e87c57e2767d3b73d0",'清除后无法恢复这份暂存副本。已应用到本窗口表单的修改仍保留；如需放弃表单修改，请先下载副本，再载入最新方案。')),
      confirmText: renderSfFeedback(new SfFeedbackText2("/source_9e78e1f7086d454379286e8a",'清除暂存副本')), cancelText: renderSfFeedback(new SfFeedbackText2("/source_0c304aceb96513c6d32bfbeb",'保留副本')) })) return;
    clearSeatApprovalDraft(pending);
  });
  const prepareOpenDesign = async (saveEdits: boolean) => {
    // Called by the assistant before any model request or canonical adoption.
    // Flush once; save(false) must not re-enter its own pending-edit barrier.
    if (designPreparing.current || busy || !scope || !row?.draft) throw new SfProjectCopyError("/source_f70667f5ab92a6743a34b8a7", '请先保存并载入当前作品');
    const captured = scope;
    designPreparing.current = true; setBusy(true);
    try {
      await flushPendingEditsV1();
      if (!sameScope(currentScope.current, captured)) throw new SfProjectCopyError("/source_8795295b02bad697d66f2cd3", '作品已切换，请在当前作品重新操作');
      if (dirty) {
        if (!saveEdits) throw new SfProjectCopyError("/source_ac8a82b87028bf8147aee903", '本窗口尚有人工修改，请先保存并重新检查原候选');
        await save(false);
      }
      const draft = await readTtrpgDraft(captured);
      if (!sameScope(currentScope.current, captured)) throw new SfProjectCopyError("/source_9f1f250246a81774cd9fb017", '作品已切换，未发起新请求');
      if (!draft.selectionJson || !draft.suggestionKey || !selection || suggestionKey !== draft.suggestionKey ||
        canonicalProductProductionJsonV2(selection) !== canonicalProductProductionJsonV2(JSON.parse(draft.selectionJson)))
        throw new SfProjectCopyError("/source_1f08a2333d39358ff61d96b7", '请先到世界出口页明确保存读取范围，再起草设计');
      return draft.revision;
    } finally { designPreparing.current = false; setBusy(false) }
  };
  const reloadAdoptedDesign = async () => {
    if (!scope) return;
    const captured = scope;
    const [draft, work] = await Promise.all([readTtrpgDraft(captured), db.works.get(captured.workId)]);
    // Never load a historical receipt post-state over later local edits.
    if (!sameScope(currentScope.current, captured) || currentDirty.current || !work) return;
    setSettings(settingsFromTtrpgDraft(draft)); setTitle(work.title);
    setEditBasis({ scope: captured, revision: draft.revision });
    setRows(current => current.map(item => item.work.id === captured.workId &&
      (!item.draft || item.draft.revision <= draft.revision) ? { ...item, work, draft } : item));
  };
  const leave = (url: string) => void run(async () => {
    await flushPendingEditsV1();
    if (dirty) await save();
    navigate(url);
  });
  const go = (id: string) =>
    void run(async () => {
      await flushPendingEditsV1();
      const target = dirty ? await save() : row;
      setMenu(false);
      setInnerMenu(false);
      navigate(
        path(
          id,
          target,
          sessionId && TTRPG_PLAY_PAGES.some((p) => p[0] === id)
            ? `&session=${sessionId}`
            : "",
        ),
      );
    });
  const step = TTRPG_SETUP_PAGES.findIndex((p) => p[0] === page[0]);
  const needsSource = (
    <section className="lf-paper">
      <h3><SfProjectMessage3 id="/source_d16873e8db5278f7edc36f91" /></h3>
      <p><SfProjectMessage id="/source_5fc91488a335d5dbc2eac666" /></p>
      <button
        className="lf-action lf-action-primary"
        disabled={busy}
        onClick={() => go("source")}
      >
        <SfProjectMessage3 id="/source_dc423ec488332d701a5f1ff5" /></button>
    </section>
  );
  const compileRevision = (revisionChoice?: 'revise-pending-stage-policy' | 'revise-pending-compatible-opening' | 'revise-pending-authoring') => {
    const locale = getLang();
    return void run(async () => {
      await flushPendingEditsV1();
      const target = dirty || !row ? await save() : row;
      const targetScope = {
        projectId: target.project.id!,
        worldId: target.work.worldId,
        workId: target.work.id!,
      };
      const latest = await readTtrpgDraft(targetScope);
      if (!latest.worldReleaseId) {
        navigate(path("confirm", target));
        throw new SfProjectCopyError("/source_1e118ab4bbcd8c9b30c316fd", "需要一个世界引擎；配置已保存，请到世界引擎页选择版本");
      }
      const id = revisionChoice
        ? await prepareTtrpgOpenProductionBriefV3({ scope: targetScope, revision: latest.revision, locale, ...(revisionChoice === 'revise-pending-stage-policy' ? { stagePolicyRevision: revisionChoice } : revisionChoice === 'revise-pending-authoring' ? { authoringRevision: revisionChoice } : { openingRevision: revisionChoice }) })
        : await prepareTtrpgBrief(targetScope, latest.revision, undefined, locale);
      navigate(path("agent", target, `&production=${id}`));
      setNotice(settings.runFormat === 'open' ? new SfFeedbackText("/source_6d43a6aa1113e88b0c189ec3", '开放审查方案已保存，请核对并到制作页明确开始。') : new SfFeedbackText("/source_a2b55757b364d8e16c0cc756", '审查方案已保存，请比较提案并确认。尚未开始制作。'));
    });
  };
  const compile = () => compileRevision();
  const compileStagePolicyRevision = () => compileRevision('revise-pending-stage-policy');
  const compileCompatibleOpeningRevision = () => compileRevision('revise-pending-compatible-opening');
  const compileAuthoringRevision = () => compileRevision('revise-pending-authoring');
  let handoffId: number | null = null,
    handoffError = "";
  try {
    const raw = params.get("worldHandoff");
    if (raw) {
      const handoff = parseProductProductionHandoffV1(JSON.parse(raw));
      if (handoff.productType !== "ttrpg") throw new SfProjectCopyError("/source_270cde992677f32d24e337b8", "交接产品不匹配");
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
      className={`longform-app avg-app ttrpg-author-app ${menu ? "lf-navigation-open" : ""} ${innerMenu ? "lf-step-menu-open" : ""}`}
      data-testid="ttrpg-author-page"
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
              aria-current={p.id === "ttrpg" ? "page" : undefined}
            >
              {p.label}
            </Link>
          ))}
        </nav>
      </header>
      <aside className="lf-sidebar">
        <h1><SfProjectMessage4 id="/source_0f6269e3d60e6a02069ccd86" /></h1>
        <button className="lf-current" disabled={busy} onClick={() => go("library")}>
          <BookOpen />
          {row?.work.title ?? <SfProjectMessage2 id="/source_00d28ef8459f8d5b941e28db" />}
        </button>
        <nav aria-label={sfProjectCopy.text("/source_ff4e3f8ad146f742189b19f2")}>
          {nativeNavigation.primary.map(([id, label, entry]) => (
            <button
              key={id}
              aria-current={primary === id ? "page" : undefined}
              disabled={busy}
              onClick={() => go(entry)}
            >
              {label}
            </button>
          ))}
          <button
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await flushPendingEditsV1();
                if (dirty) await save();
                navigate("/home/settings");
              })
            }
          >
            <SfProjectMessage3 id="/source_6f0841bfad97cb0b2b72b8ba" /></button>
        </nav>
      </aside>
      <section className="lf-main">
        <header className="lf-heading">
          <small><SfProjectMessage id="/source_d755bd56b97cd55397fcbb4a" params={{p0: (nativeNavigation.primary.find((p) => p[0] === primary)?.[1]), p1: (" "), p2: (nativeNavigation.pageLabel(page[0])), p3: (row ? ` · ${row.work.title}` : "")}} /></small>
          <h2>{nativeNavigation.pageLabel(page[0])}</h2>
            {!["library", "player", "community"].includes(primary) && (
              <nav className="avg-phases" aria-label={sfProjectCopy.text("/source_5ca18c52162d8a714ecc5f8f")}>
                {[
                  ["source", sfDisplayCopy.text("/source_de6dea4a0cc59553d4b9a857")],
                  ["vision", sfDisplayCopy.text("/source_eb2abcf36e3e4fdf9d567536")],
                  ["production", sfDisplayCopy.text("/source_8d73294ecce98d31f02580f6")],
                ].map(([id, label]) => (
                  <button key={id} disabled={busy} onClick={() => go(id)}>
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
              <SfProjectMessage id="/source_5eddfe51b3fb9985f58d25f2" /></button>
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
              <nav aria-label={sfProjectCopy.text("/source_46c7433e2abffbd4c44e32af")}>
                {(primary === "workbench"
                  ? [
                      {
                        label: getSfHelperCopy().text("/source_855b3d9e6dd8a86491f777b9"),
                        pages: [
                          ...TTRPG_SETUP_PAGES.slice(0, -1),
                          ["agent", getSfHelperCopy().text("/source_443cf6466103a01ce0a197c1")],
                          TTRPG_SETUP_PAGES[8],
                        ],
                      },
                      { label: getSfHelperCopy().text("/source_658781e6907a54731a250b06"), pages: TTRPG_BUILD_PAGES },
                    ]
                  : [{ label: getSfHelperCopy().text("/source_8e96f1b27d421b6af13d1b3c"), pages: TTRPG_PLAY_PAGES }]
                ).map((g) => (
                  <section key={g.pages[0][0]}>
                    <h3>{nativeNavigation.groupLabel(g.pages[0][0])}</h3>
                    {g.pages.map(([id]) => (
                      <button
                        key={id}
                        aria-current={page[0] === id ? "page" : undefined}
                        disabled={busy}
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
            {seatApprovalDraft && <section className="lf-paper" data-testid="ttrpg-seat-approval-recovery" aria-label={sfProjectCopy.text("/source_a884cf06dcd8db7f0bf9357e")}>
              <p><SfProjectMessage id="/source_f213a35829b5c213c193abfd" params={{p0: (rows.find(item => item.work.id === seatApprovalDraft.owner.workId && item.project.id === seatApprovalDraft.owner.projectId)?.work.title ?? getSfHelperCopy().text("/source_3af64d4f1d5fdcbb34a0f50c"))}} /></p>
              <div className="avg-actions">
                <button type="button" className="lf-action" disabled={busy} onClick={() => {
                  // Recovery preserves the existing pending buffer and grants no writes.
                  navigate(`/ttrpg/seats?project=${seatApprovalDraft.owner.projectId}&work=${seatApprovalDraft.owner.workId}`);
                }}><SfProjectMessage id="/source_eef79a5ddb132b98ef8746b3" /></button>
                <button type="button" className="lf-action" disabled={busy} onClick={() => void run(async () => {
                  await downloadTextFile(JSON.stringify({ purpose: 'unsaved-seat-approval-comparison', ...seatApprovalDraft }, null, 2), getSfHelperCopy().text("/source_0a1b656ed982f59a6ddb8e6d"), 'application/json');
                })}><SfProjectMessage id="/source_5f608596fea30b1bac0ba26e" /></button>
                <button type="button" className="lf-action" disabled={busy} onClick={() => discardSeatApprovalCopy(seatApprovalDraft)}><SfProjectMessage id="/source_6b57f23e25bd2797468480b0" /></button>
              </div>
            </section>}
            {draftConflict && <section className="lf-paper" data-testid="ttrpg-draft-conflict" aria-label={sfProjectCopy.text("/source_43e375990121e3de67bd9843")}>
              <h3><SfProjectMessage id="/source_b67394c2e6c01c9a71c60af1" /></h3>
              <p><SfProjectMessage id="/source_a785896cb46eaf3ec94af0f4" /></p>
              <div className="avg-actions">
                <button className="lf-action" disabled={busy} onClick={() => void run(async () => {
                  await flushPendingEditsV1();
                  await downloadTextFile(JSON.stringify({ productType: 'ttrpg', purpose: 'unsaved-authoring-comparison',
                    scope: editBasis?.scope, baseRevision: editBasis?.revision, title, settings }, null, 2), getSfHelperCopy().text("/source_9b76ab38dc311125ed781383"), 'application/json');
                })}><SfProjectMessage id="/source_6dc94856f0d154c7b177f0b1" /></button>
                <button className="lf-action" disabled={(busy || !scope || !row?.draft) || !canAuthor} onClick={() => void run(async () => {
                  await flushPendingEditsV1();
                  if (!await dialog.confirm({ title: renderSfFeedback(new SfFeedbackText2("/source_98dcb63eec66feda1990bb59",'载入最新方案？')),
                    message: renderSfFeedback(new SfFeedbackText2("/source_76e46ae7b89f426963102017",'这会替换本窗口未保存的修改。请先下载修改副本，再对照最新方案继续编辑。')),
                    confirmText: renderSfFeedback(new SfFeedbackText2("/source_eb6ffc408dd24268e9acf5c4",'载入最新方案')), cancelText: renderSfFeedback(new SfFeedbackText2("/source_ce91d01f07b01b85a6fe4ebc",'保留本窗口修改')) })) return;
                  if (!scope) throw new SfProjectCopyError("/source_6d07a78c0a628a2791e56ff9", '请先选择当前作品');
                  const latest = await readTtrpgDraft(scope), work = await db.works.get(scope.workId);
                  if (!sameScope(currentScope.current, scope)) throw new SfProjectCopyError("/source_bd36e1324fab99d7e34d0339", '当前作品已切换，本窗口内容未替换，请重新核对');
                  if (!work || work.projectId !== scope.projectId || work.worldId !== scope.worldId) throw new SfProjectCopyError("/source_20ab9e5805b1454628aa9db1", '作品已不存在或不属于当前范围');
                  setRows(current => current.map(item => item.work.id === scope.workId &&
                    (!item.draft || item.draft.revision <= latest.revision) ? { ...item, draft: latest, work } : item));
                  setSettings(settingsFromTtrpgDraft(latest)); setTitle(work.title); setEditBasis({ scope, revision: latest.revision }); setDirty(false);
                  setNotice(new SfProjectCopyText("/source_a591dd6a2cf63a73761428e7", '最新方案已载入；修改副本可用于人工比对，不是完整作品备份。'));
                })}><SfProjectMessage id="/source_eb6ffc408dd24268e9acf5c4" /></button>
              </div>
            </section>}
            {loading ? (
              <p><SfProjectMessage id="/source_cc9515e5a1f86fc9ba7e9bc9" /></p>
            ) : (
              <Suspense fallback={<p><SfProjectMessage id="/source_a82c26d0664f9be846603efe" /></p>}>
                {page[0] === "library" ? (
                  <>
                    <section className="ttrpg-library-tools" aria-label={sfProjectCopy.text("/source_f39ad9ccdba5294ceb31256f")}>
                      <div className="avg-actions">
                        <button
                          className="lf-action lf-action-primary"
                          disabled={(busy || draftConflict) || !canAuthor}
                          onClick={() => {
                            createdRouteHandoff.current = null;
                            setDirty(false);
                            setEditBasis(null);
                            setSettings(defaultTtrpgSettings(getLang()));
                            setTitle("");
                            navigate("/ttrpg/vision");
                          }}
                        >
                          <SfProjectMessage id="/source_094663409ebdaf71fb904fb3" /></button>
                        {openPreview && <button className="lf-action" disabled={(busy || draftConflict) || !canAuthor} onClick={() => {
                          createdRouteHandoff.current = null;
                          setDirty(false); setEditBasis(null); setSettings(defaultTtrpgSettingsV2('open', getLang())); setTitle(''); navigate('/ttrpg/vision?format=open');
                        }}><SfProjectMessage id="/source_d13b04dea392fd8b9fff6efb" /></button>}
                        <input
                          className="author-library-search"
                          aria-label={sfProjectCopy.text("/source_218e26b299aa0be619e0a3e4")}
                          placeholder={sfProjectCopy.text("/source_20215c1c6305b902ae21940f")}
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                        />
                      </div>
                      <div className="ttrpg-library-options">
                        {import.meta.env.VITE_ENABLE_TTRPG_OPEN_PREVIEW !== '1' && <label className="flex items-center gap-2 text-sm"><SfProjectMessage id="/source_a410b402fbecfc3aa86d7557" params={{p0: (<input type="checkbox" aria-label={sfProjectCopy.text("/source_b691c9979897446ee24012b9")} checked={openPreview} disabled={busy || draftConflict} onChange={event => {
                            if (!saveTtrpgOpenPreviewEnabledV1(event.target.checked)) setError(new SfProjectCopyText("/source_58889b0f4e404e4cec408384", '未能保存试用偏好，请检查浏览器存储。'));
                          }} />)}} /></label>}
                        <details><summary><SfProjectMessage id="/source_bdcef2b438d0d304d0f58257" /></summary><p><SfProjectMessage id="/source_9a42304e8f854bd2ace736e9" /></p></details>
                      </div>
                      {!rows.length ? <p className="ttrpg-library-empty"><SfProjectMessage id="/source_527a3f3ed8e89ec0b707885b" /></p>
                        : !visibleRows.length && <p className="ttrpg-library-empty" role="status"><SfProjectMessage id="/source_57b6874c0fc03a39ed1fbe27" /></p>}
                    </section>
                    <div className="lf-library-grid">
                      {visibleRows
                        .map((r) => (
                          <article className="lf-paper" key={r.work.id}>
                            <small>
                              {r.draft ? <SfProjectMessage2 id="/source_1eb1ed268a849526b4eabc6f" /> : <SfProjectMessage2 id="/source_5dfaa827c0f3fb7bc2df9d9e" />}
                            </small>
                            <h3>{r.work.title}</h3>
                            <p>
                              {r.draft?.worldReleaseId
                                ? <SfProjectMessage2 id="/source_ae11af7bc69725f685ca99bd" />
                                : <SfProjectMessage2 id="/source_5dd091b843d9ab8d9b7374da" />}
                            </p>
                            <div className="avg-actions">
                              <Link
                                className="lf-action"
                                to={path(r.draft ? "vision" : "production", r)}
                              >
                                <SfProjectMessage3 id="/source_14600eaa90837eb7a7c4a0b4" /></Link>
                              <Link className="lf-action" to={path("play", r)}>
                                <SfProjectMessage3 id="/source_93c3e4351848ad8eadbc63d1" /></Link>
                              <DeleteProductWorkButton work={r.work} disabled={busy} onDeleted={() => {
                                if (workId === r.work.id) { setDirty(false); navigate('/ttrpg/library'); }
                              }} />
                            </div>
                          </article>
                        ))}
                    </div>
                    <button className="lf-action" onClick={() => navigate(`/community/market${scope ? `?project=${scope.projectId}&work=${scope.workId}` : ""}`)}><SfProjectMessage id="/source_91dc94b95cbc661b92265a21" /></button>
                    <Community embedded />
                  </>
                ) : step >= 0 ? (
                  <>
                    <section className="lf-paper">
                      <p>
                        <SfProjectMessage id="/source_bb54c0fbda6254e65f5acb5f" /></p>
                      <fieldset
                        disabled={(busy || loading || Boolean(projectId && !row) || Boolean(readCreatedRouteHandoff() && !row) || Boolean(row && !row.draft)) || !canAuthor}
                        className="avg-form"
                      >
                        <label><SfProjectMessage id="/source_ec2d6bdf73fb3a9ce3645983" params={{p0: (<input disabled={!canAuthor}
                            aria-label={sfProjectCopy.text("/source_a8324d9b07621234a41b79da")}
                            value={title}
                            maxLength={200}
                            onChange={(e) => {
                              setTitle(e.target.value);
                              setDirty(true);
                            }}
                          />)}} /></label>
                        {[0, 1].includes(step) && (
                          <>
                            <label><SfProjectMessage id="/source_89b74d54de1f1a7d69482dc0" params={{p0: (<textarea disabled={!canAuthor}
                                value={settings.openingSituation}
                                onChange={(e) => {
                                  setSettings((s) => ({
                                    ...s,
                                    openingSituation: e.target.value,
                                  }));
                                  setDirty(true);
                                }}
                              />)}} /></label>
                            <label><SfProjectMessage id="/source_6e6e8aa018ff6a3066d146d8" params={{p0: (<input disabled={!canAuthor}
                                value={settings.playerRole}
                                onChange={(e) => {
                                  setSettings((s) => ({
                                    ...s,
                                    playerRole: e.target.value,
                                  }));
                                  setDirty(true);
                                }}
                              />)}} /></label>
                          </>
                        )}
                        <div className="ttrpg-wizard">
                          <Wizard
                            scope={scope}
                            runFormat={settings.runFormat}
                            value={settings.wizard}
                            sourceOptions={sources?.sourceOptions ?? null}
                            sourceSelection={selection}
                            activeStep={step}
                            onStepChange={(i) => go(TTRPG_SETUP_PAGES[i][0])}
                            onChange={(wizard) => {
                              setSettings((s) => ({ ...s, wizard }));
                              setDirty(true);
                            }}
                          />
                        </div>
                        {openPreview && settings.runFormat === 'open' && step === 1 && <OpenAuthoringEditor
                          key={scope ? `${scope.projectId}:${scope.worldId}:${scope.workId}` : 'new-open'} value={settings.openAuthoring}
                          releaseBase={scope && productionId ? { scope, productionId } : undefined}
                          onChange={openAuthoring => { setSettings(current => current.runFormat === 'open' ? { ...current, openAuthoring } : current); setDirty(true) }}/>}
                        {openPreview && settings.runFormat === 'open' && step === 1 && scope && row?.draft && <OpenDesignAssistant
                          key={`design:${scope.projectId}:${scope.worldId}:${scope.workId}`} scope={scope} revision={row.draft.revision}
                          needsInitialFacts={ttrpgOpenDesignNeedsInitialFactsV1(settings.openAuthoring)}
                          hasUnsavedEdits={dirty} beforeGenerate={() => prepareOpenDesign(true)}
                          beforeAdopt={async () => { await prepareOpenDesign(false) }} onAdopted={reloadAdoptedDesign}/>}
                        {openPreview && settings.runFormat === 'open' && step === 3 && (scope && editBasis && row?.draft && sameScope(scope, editBasis.scope) && !draftConflict ? <OpenSeatApprovalEditor
                          key={`approvals:${scope.projectId}:${scope.worldId}:${scope.workId}`} owner={scope} revision={editBasis.revision} value={settings}
                          onVision={() => go('vision')} onDiscard={discardSeatApprovalCopy} onApply={(pending, plan, policy) => {
                            if (!sameScope(currentScope.current, scope) || !sameScope(editBasis.scope, scope) || row.draft?.revision !== editBasis.revision)
                              throw new SfProjectCopyError("/source_60cb40e3b153d07871e03a86", '作品或方案已变化，请先恢复原作品并核对版本');
                            // Recheck in the owner before merging only these two Settings fields.
                            reviewSeatApprovalDraft(pending, scope, editBasis.revision, settings);
                            const next = { ...settings, authoringSeatPlan: plan, openAuthoring: { ...settings.openAuthoring, companionPolicy: policy } };
                            markSeatApprovalApplied(pending, next); setSettings(next); setDirty(true);
                          }}/>
                          : <p><SfProjectMessage id="/source_d7ea9081f8ba4054aeb2c28f" /></p>)}
                        {step === 7 && (
                          <label><SfProjectMessage id="/source_e8b32002f522af2c9cff0adf" params={{p0: (<select disabled={!canAuthor}
                              value={settings.qualityProfile}
                              onChange={(e) => {
                                setSettings((s) => ({
                                  ...s,
                                  qualityProfile: e.target
                                    .value as typeof s.qualityProfile,
                                }));
                                setDirty(true);
                              }}
                            >
                              <option value="prototype">
                                <SfProjectMessage id="/source_a5d7751302a7da5eb61735a0" /></option>
                              <option value="internal"><SfProjectMessage4 id="/source_d4beadf5c3a19ebdd6693f65" /></option>
                              <option value="commercial-candidate">
                                <SfProjectMessage id="/source_3e531f9c1b6630d2f48e8a59" /></option>
                            </select>)}} /></label>
                        )}
                        {step === 8 && settings.runFormat === 'open' && productionId && <p>
                          <SfProjectMessage id="/source_6fbfcb0e0579b1635603854f" /></p>}
                        <div className="avg-actions">
                          <button disabled={!canAuthor}
                            className="lf-action lf-action-primary"
                            onClick={() =>
                              void run(async () => {
                                const target = await save();
                                navigate(path(page[0], target), {
                                  replace: true,
                                });
                                setNotice(new SfProjectCopyText("/source_d7b4cfdd01787518b670e940", "制作配置已保存"));
                              })
                            }
                          >
                            <SfProjectMessage id="/source_2ec78312a8a20e894691a75e" /></button>
                          {step === 8 ? (
                            <button disabled={!canAuthor} className="lf-action" onClick={compile}>
                              <SfProjectMessage id="/source_0d3f4a99aaab6f90924cad02" /></button>
                          ) : null}
                          {step === 8 && settings.runFormat === 'open' && productionId && (
                            <button disabled={!canAuthor} className="lf-action" onClick={compileStagePolicyRevision}>
                              <SfProjectMessage id="/source_9d9c46b2dfde8b0bb6167226" /></button>
                          )}
                          {step === 8 && settings.runFormat === 'open' && productionId && <button disabled={!canAuthor} className="lf-action" onClick={compileCompatibleOpeningRevision}><SfProjectMessage id="/source_a339bce7ec2207c479349392" /></button>}
                          {step === 8 && settings.runFormat === 'open' && productionId && <div>
                            <p><SfProjectMessage id="/source_c00b22be03dd62494aaf6798" /></p>
                            <button disabled={!canAuthor} className="lf-action" onClick={compileAuthoringRevision}><SfProjectMessage id="/source_728cbb6176292d7fb90f0f02" /></button>
                          </div>}
                        </div>
                      </fieldset>
                      {row && !row.draft && (
                        <button
                          className="lf-action"
                          disabled={busy}
                          onClick={() => go("production")}
                        >
                          <SfProjectMessage id="/source_eaebe3a81f5196b4575ed67d" /></button>
                      )}
                    </section>
                    {step === 8 && row?.draft && !row.draft.worldReleaseId
                      ? needsSource
                      : null}
                    {step === 8 && productionId && (
                      <section className="lf-paper">
                        <p>
                          <SfProjectMessage id="/source_8391d9b50fa3311bad9aed85" /></p>
                        <button
                          className="lf-action"
                          disabled={busy}
                          onClick={() => go("agent")}
                        >
                          <SfProjectMessage id="/source_aadb8577f2ae7f2751d6f08e" /></button>
                        <button
                          className="lf-action"
                          disabled={busy}
                          onClick={() => go("production")}
                        >
                          <SfProjectMessage id="/source_4c3f53557b2c577d9deef829" /></button>
                      </section>
                    )}
                  </>
                ) : page[0] === "source" ? (
                  <>
                    <section className="lf-paper">
                      <h3><SfProjectMessage id="/source_2856da4770785422f8a39444" /></h3>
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
                                const target =
                                  dirty || !row ? await save() : row;
                                const sc = {
                                  projectId: target.project.id!,
                                  workId: target.work.id!,
                                  worldId: target.work.worldId,
                                };
                                const d = await readTtrpgDraft(sc);
                                await selectTtrpgWorld(sc, d.revision, w.id, w.sourceDeclarationHash);
                                navigate(path("source", target));
                                setNotice(new SfProjectCopyText("/source_bdf94e74ca64946d726b64b3", "世界版本已选择"));
                              })
                            }
                          >
                            <SfProjectMessage3 id="/source_6444bfcd430a7320f098ed65" /></button>
                        </article>
                      ))}
                      {!worlds.length && (
                        <p><SfProjectMessage id="/source_8be622a757c832e6b6032e68" /></p>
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
                            <h3><SfProjectMessage id="/source_76f001b6a4843fccf1929375" /></h3>
                            <label><SfProjectMessage id="/source_7c9a0fa6b7de51d625017495" params={{p0: (<select disabled={!canAuthor}
                                value={suggestionKey}
                                onChange={(e) => {
                                  setSuggestionKey(e.target.value);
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
                                ["storyResourceKeys", "storySources", getSfHelperCopy().text("/source_2a031ca1f3c959c9daecb639")],
                                ["characterResourceKeys", "characters", getSfHelperCopy().text("/source_666fafff5315f505178076b1")],
                                [
                                  "importantLocationResourceKeys",
                                  "importantLocations",
                                  getSfHelperCopy().text("/source_55b8aaed71d132f626a13a11"),
                                ],
                                ["artifactResourceKeys", "artifacts", getSfHelperCopy().text("/source_ab42f07de8c8c114c5faf0ea")],
                                [
                                  "codexEntryResourceKeys",
                                  "codexEntries",
                                  getSfHelperCopy().text("/source_d9b0425b985b71f443eaef59"),
                                ],
                                ["storyArcResourceKeys", "storyArcs", getSfHelperCopy().text("/source_e8968d4c3efe641c08dc456a")],
                              ] as const
                            ).map(([key, field, label]) => (
                              <fieldset disabled={!canAuthor} key={key}>
                                <legend>{label}</legend>
                                {sources.sourceOptions[field].map((o) => (
                                  <label
                                    className="ttrpg-check"
                                    key={o.resourceKey}
                                  >
                                    <input disabled={!canAuthor}
                                      type="checkbox"
                                      checked={selection[key].includes(
                                        o.resourceKey,
                                      )}
                                      onChange={(e) =>
                                        setSelection({
                                          ...selection,
                                          [key]: e.target.checked
                                            ? [...selection[key], o.resourceKey]
                                            : selection[key].filter(
                                                (v) => v !== o.resourceKey,
                                              ),
                                        })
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
                                  await saveTtrpgSourceSelection(
                                    scope,
                                    row.draft!.revision,
                                    suggestionKey,
                                    selection,
                                  );
                                  setNotice(new SfProjectCopyText("/source_0b9a5c9c475e052795a71f1e", "出口范围已保存"));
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
                  scope && productionId ? (
                    <Proposal scope={scope} productionId={productionId} onProduction={() => go('production')} />
                  ) : (
                    <section className="lf-paper">
                      <h3><SfProjectMessage id="/source_e3759ef271328057479f45b8" /></h3>
                      <p>
                        <SfProjectMessage id="/source_8f5a1bbbd625a263439bcf60" /></p>
                      <button
                        className="lf-action"
                        disabled={busy}
                        onClick={() => go("instruction")}
                      >
                        <SfProjectMessage id="/source_b9ada2fe893edefaeef01b34" /></button>
                      <button disabled={!canAuthor} className="lf-action" onClick={compile}>
                        <SfProjectMessage id="/source_1562fc661869c9ac086ed14c" /></button>
                    </section>
                  )
                ) : ["production", "review", "release"].includes(page[0]) ? (
                  <>
                    {scope && productionId ? (
                      <>
                        <section className="lf-paper">
                          {row?.draft &&
                            row.draft.preparedRevision !==
                              row.draft.revision && (
                              <p>
                                <SfProjectMessage id="/source_7eab885b4ede002aa1d551ca" /></p>
                            )}
                          <button
                            className="lf-action"
                            disabled={busy}
                            onClick={() => go("confirm")}
                          >
                            <SfProjectMessage id="/source_5e8d008bf9c1e72cfb349ae7" /></button>
                          {!row?.project.productPlatformOptIns
                            ?.productProductionV3 && (
                            <button disabled={!canAuthor}
                              className="lf-action"
                              onClick={() =>
                                void run(async () => {
                                  await updateWorkspace(scope.projectId, {
                                    productPlatformOptIns: {
                                      ...row?.project.productPlatformOptIns,
                                      productProductionV3: true,
                                    },
                                  });
                                  setNotice(new SfProjectCopyText("/source_b037bc8e339b0c818f13ea84", "已启用自动制作，仍需单独授权开始"));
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
                            initialProduct="ttrpg"
                            initialProductionId={productionId}
                            onProductionSelected={onProductionSelected}
                            managedCreation
                            view={
                              page[0] as "production" | "review" | "release"
                            }
                            authorOptIn={
                              row?.project.productPlatformOptIns
                                ?.productProductionV3 === true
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
                        <p><SfProjectMessage id="/source_4a918bd84d584e587b4a4a23" /></p>
                        <button
                          className="lf-action"
                          disabled={busy}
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
                                `${row?.work.title ?? getSfHelperCopy().text("/source_e78824f3facddd170db4885d")}.json`,
                              ),
                            )
                          }
                        >
                          <SfProjectMessage id="/source_6d144aef9208c54560904b4d" /></button>
                      </section>
                    )}
                  </>
                ) : page[0] === "play" && sessionId && !row?.draft && !row?.productionId ? (
                  <Session key={sessionId} sessionId={sessionId} embedded />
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
                      <h3><SfProjectMessage id="/source_cda3a38c9bcb6805f5366d14" /></h3>
                      <p>
                        <SfProjectMessage id="/source_12feb3bfd2a1005b3c963c15" /></p>
                      <button
                        className="lf-action"
                        disabled={busy}
                        onClick={() => go("release")}
                      >
                        <SfProjectMessage id="/source_4da473866af5f38cea04d717" /></button>
                    </section>
                    <button className="lf-action" onClick={() => navigate(`/community/market${scope ? `?project=${scope.projectId}&work=${scope.workId}` : ""}`)}><SfProjectMessage id="/source_91dc94b95cbc661b92265a21" /></button>
                    <Community embedded />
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
