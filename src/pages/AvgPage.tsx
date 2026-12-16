import { getUpperProductNavigation } from '../i18n/upper-product-navigation'
import {getProjectCopy as getSfHelperCopy} from "../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy } from "../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../i18n/project-copy-react"
import { useMountedProjectSection } from "../lib/workspace/mounted-project-section";
import { assertCurrentProductEntryV1, evaluateCurrentProductEntryV1 } from '../lib/product/product-catalog'
import BrandIcon from '../components/shared/BrandIcon'
import { DeleteProductWorkButton } from '../components/product/ProductDeleteButton'
import ExampleLibrary from '../components/examples/ExampleLibrary'
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { liveQuery } from "dexie";
import { BookOpen } from "lucide-react";
import { db } from "../lib/db/schema";
import type { Project, Work, WorkspaceScope } from "../lib/types";
import {
  DEFAULT_AVG_SETTINGS,
  type AvgAuthoringDraftV1,
  type AvgAuthoringSettingsV1,
} from "../lib/avg/authoring-contract";
import {
  createAvgDraftV1,
  saveAvgDraftV1,
  selectAvgWorldV1,
} from "../lib/avg/draft-service";
import { parseProductProductionHandoffV1 } from "../lib/product-production/handoff";
import { listLocalWorldReferenceChoicesV1 } from "../lib/world-engine/reference-cache";
import { updateWorkspace } from "../lib/workspace/works";
import { exportProjectJSON, downloadJSON } from "../lib/export/json-export";
import { useAutoBackup } from "../hooks/useAutoBackup";
import { useBeforeUnload } from "../hooks/useBeforeUnload";
import { useGistAutoBackup } from "../hooks/useGistAutoBackup";
import { useProductNavigation } from "../components/navigation/product-navigation";
import { AVG_PAGES, AVG_WORKBENCH_GROUPS, AVG_PLAYER_PAGES, avgPrimaryForPage } from "../components/avg/navigation";
import "../components/longform/longform.css";
import "../components/avg/avg.css";
import "../components/avg/author-layout.css";
const Studio = lazy(
  () => import("../components/product/ProductProductionStudio"),
);
const Player = lazy(() => import("../components/text-game/AvgGamePlayer"));
const Outlet = lazy(
  () => import("../components/world-engine/WorldResourceBrowser"),
);
const Inspector = lazy(() => import("../components/avg/BuildInspector"));
const AssemblyWorkbench = lazy(() => import('../components/avg/AssemblyWorkbench'));
const Consultation = lazy(() => import("../components/avg/Consultation"));
type Row = {
  project: Project;
  work: Work;
  draft?: AvgAuthoringDraftV1;
  productionId?: number;
};
const PRODUCTS = ["avg"] as const;
export default function AvgPage() {
 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy = useSfProjectCopy()
  const nativeNavigation = getUpperProductNavigation("avg")

  const { navigation: productNavigation, t: navigationText } = useProductNavigation()
  const catalogEntry = evaluateCurrentProductEntryV1('upper.avg')
  const canAuthor = catalogEntry.enterable
  const { pageId = "library" } = useParams();
  const page = AVG_PAGES.find((p) => p[0] === pageId) ?? AVG_PAGES[0];
  const primaryId = avgPrimaryForPage(page[0]);
  const hasContentNav = primaryId === 'workbench' || primaryId === 'player';
  const [contentMenu, setContentMenu] = useState(false);
  const contentNavRef = useRef<HTMLElement>(null);
  useEffect(() => {
    contentNavRef.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({block:'nearest'});
  }, [pageId, contentMenu]);
  const [params, setParams] = useSearchParams();
  const nativeFlushRef = useRef<(()=>Promise<void>)|null>(null);
  const registerNativeFlush = useCallback((flush:(()=>Promise<void>)|null)=>{nativeFlushRef.current=flush},[]);
  const narrativePreview = import.meta.env.DEV && params.has('narrative-preview');
  const navigate = useNavigate();
  const projectId = Number(params.get("project")) || null;
  const workId = Number(params.get("work")) || null;
  const productionId = Number(params.get("production")) || null;
  const sessionId = Number(params.get("session")) || null;
  const contentRef = useRef<HTMLElement>(null);
  useEffect(() => {
    contentRef.current?.scrollTo(0, 0);
  }, [pageId]);
  const [rows, setRows] = useState<Row[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useSfProjectMessageState(''),
    [notice, setNotice] = useSfProjectMessageState(''),
    [busy, setBusy] = useState(false),
    [menu, setMenu] = useState(false);
  const [settings, setSettings] = useState<AvgAuthoringSettingsV1>({
      ...DEFAULT_AVG_SETTINGS,
    }),
    [title, setTitle] = useState(""),
    [dirty, setDirty] = useState(false),
    [search, setSearch] = useState("");
  const [worlds, setWorlds] = useState<
    Awaited<ReturnType<typeof listLocalWorldReferenceChoicesV1>>
  >([]);
  const row = rows.find(
    (r) => r.project.id === projectId && (!workId || r.work.id === workId),
  );
  const scope = useMemo<WorkspaceScope | null>(
    () =>
      row
        ? {
            projectId: row.project.id!,
            worldId: row.work.worldId,
            workId: row.work.id!,
          }
        : null,
    // Keep scope identity stable while authoring data changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [row?.project.id, row?.work.worldId, row?.work.id],
  );
  useMountedProjectSection(scope, page[0] === "library" ? null : page[0]);
  const nativeAssembly = useMemo(()=>{
    if(params.get('assembly')==='1')return true;
    try{return !!row?.draft?.editorJson&&JSON.parse(row.draft.editorJson).schema==='storyforge.avg.author-workspace'}catch{return false}
  },[params,row?.draft?.editorJson]);
  useAutoBackup(projectId);
  useGistAutoBackup(projectId);
  useEffect(() => {
    const sub = liveQuery(async () => {
      const [projects, works, drafts, productions] = await Promise.all([
        db.projects.toArray(),
        db.works.toArray(),
        db.avgAuthoringDrafts.toArray(),
        db.productProductions.toArray(),
      ]);
      return works
        .flatMap((work) => {
          const project = projects.find((p) => p.id === work.projectId);
          const production = productions
            .filter((p) => p.productType === "avg" && p.workId === work.id)
            .sort((a, b) => b.updatedAt - a.updatedAt)[0];
          const draft = drafts.find((d) => d.workId === work.id);
          return project && (work.kind === "avg" || production)
            ? [{ project, work, draft, productionId: production?.id }]
            : [];
        })
        .sort((a, b) => b.work.updatedAt - a.work.updatedAt);
    }).subscribe({
      next: (value) => {
        setRows(value);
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
      setSettings(
        row?.draft
          ? JSON.parse(row.draft.settingsJson)
          : { ...DEFAULT_AVG_SETTINGS },
      );
      setTitle(row?.work.title ?? "");
    }
  }, [row?.work.id, row?.draft?.revision, dirty]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let current = true;
    void listLocalWorldReferenceChoicesV1({ purpose: 'avg', ...(narrativePreview ? { narrativeProductType: 'avg' as const } : {}) })
      .then((choices) => {
        if (current) setWorlds(choices);
      })
      .catch((e) => {
        if (current) setError(preserveSfProjectMessage(e, String(e), "string"));
      });
    return () => { current = false; };
  }, [pageId, row?.draft?.worldReleaseId, narrativePreview, setError]);
  useBeforeUnload(dirty);
  const path = (id: string, target = row, extra = "") =>
    `/avg/${id}${target ? `?project=${target.project.id}&work=${target.work.id}${(target === row ? productionId : target.productionId) ? `&production=${target === row ? productionId : target.productionId}` : ""}${extra}` : ""}${narrativePreview ? `${target ? '&' : '?'}narrative-preview=1` : ''}`;
  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (e) {
      setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  };
  const save = async () => {
    assertCurrentProductEntryV1('upper.avg')

    if (scope && row?.draft) {
      await saveAvgDraftV1(scope, row.draft.revision, settings, title);
      setDirty(false);
      setNotice(new SfProjectCopyText("/source_3c2559b305609417f2e6ee8d", "制作方案已保存"));
      return row;
    }
    if (row)
      throw new SfProjectCopyError("/source_bd4a0f428c0ae8ff4de1d822", "这是一份已有生产记录，请在制作流程中继续；新方案请从作品库新建 AVG。");
    const created = await createAvgDraftV1(
      title.trim() || getSfHelperCopy().text("/source_4e615a5fd70ac06b0253db4e"),
      settings,
    );
    const target = { project: created.project, work: created.work };
    setDirty(false);
    navigate(path(page[0] === "library" ? "vision" : page[0], target));
    return target;
  };
  const go = (id: string) =>
    void run(async () => {
      await nativeFlushRef.current?.();
      const target = dirty ? await save() : row;
      setMenu(false);
      setContentMenu(false);
      navigate(path(id, target, (["play", "history"].includes(id) && sessionId ? `&session=${sessionId}` : "")+(params.get('assembly')==='1'?'&assembly=1':'')));
    });
  const update = <K extends keyof AvgAuthoringSettingsV1>(
    key: K,
    value: AvgAuthoringSettingsV1[K],
  ) => {
    setSettings((s) => ({ ...s, [key]: value }));
    setDirty(true);
  };
  const field = (
    key: keyof AvgAuthoringSettingsV1,
    label: string,
    area = false,
  ) => (
    <label key={key}>
      {label}
      {area ? (
        <textarea disabled={!canAuthor}
          value={String(settings[key])}
          maxLength={5000}
          onChange={(e) => update(key, e.target.value as never)}
        />
      ) : (
        <input disabled={!canAuthor}
          value={String(settings[key])}
          maxLength={5000}
          onChange={(e) => update(key, e.target.value as never)}
        />
      )}
    </label>
  );
  const setup = useMemo(
    () =>
      row?.draft
        ? {
            settings: JSON.parse(
              row.draft.settingsJson,
            ) as AvgAuthoringSettingsV1,
            title: row.work.title,
            worldReleaseId: row.draft.worldReleaseId, sourcePurpose: row.draft.sourcePurpose,
          }
        : undefined,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [row?.draft?.settingsJson, row?.draft?.worldReleaseId, row?.work.title],
  );
  const selectProduction = useCallback(
    (id: number | null) => {
      const next = new URLSearchParams(params);
      if (id) next.set("production", String(id));
      else next.delete("production");
      if (next.toString() !== params.toString())
        navigate({ search: next.toString() }, { replace: true });
    },
    [params, navigate],
  );
  const handoff = params.get("worldHandoff");
  let handedOffId: number | null = null;
  let handoffError = "";
  if (handoff) {
    try {
      const v = parseProductProductionHandoffV1(JSON.parse(handoff));
      if (v.productType !== "avg") throw new SfProjectCopyError("/source_cd00d1a7ec8a44e835f3c06b", "世界交接的产品类型不匹配");
      const w = worlds.find((w) => w.id === v.worldReleaseId);
      if (w && w.hash !== v.worldContentHash)
        throw new SfProjectCopyError("/source_a8736b72a7a6a9e844c4b65b", "交接世界版本已变化，请重新选择");
      handedOffId = v.worldReleaseId;
    } catch (e) {
      handoffError = String(e);
    }
  }
  const visibleRows = rows.filter((r) => r.work.title.includes(search));
  const enable = () =>
    void run(async () => {
      if (!row) return;
      await updateWorkspace(row.project.id!, {
        productPlatformOptIns: {
          ...row.project.productPlatformOptIns,
          productProductionV3: true,
        },
      });
      setNotice(new SfProjectCopyText("/source_a7d79e012394f9643b6a210b", "已启用本作品的自动制作；仍需确认方案并明确开始。"));
    });
  return (
    <div
      className={`longform-app avg-app avg-author-app ${menu ? "lf-navigation-open" : ""} ${contentMenu ? "lf-step-menu-open" : ""}`}
      data-testid="avg-page"
      data-avg-page={page[0]}
      onClickCapture={event=>{
        if(!nativeFlushRef.current||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
        const anchor=event.target instanceof Element?event.target.closest('a'):null;
        const href=anchor?.getAttribute('href');
        if(!anchor||!href?.startsWith('/')||anchor.hasAttribute('download')||anchor.target==='_blank')return;
        event.preventDefault();event.stopPropagation();
        void run(async()=>{await nativeFlushRef.current?.();navigate(href.replace(/^\/storyforge(?=\/)/,''))});
      }}
    >
      <header className="lf-top">
        <Link className="lf-brand" to="/" aria-label={navigationText('nav.returnHome')}>
          <BrandIcon/>
          <span>
            <strong>StoryForge</strong>
            <small>{navigationText('nav.brandTagline')}</small>
          </span>
        </Link>
        <nav aria-label={navigationText('nav.productNavigation')}>
          {productNavigation.map((item) => (
            <Link
              key={item.id}
              to={item.path}
              aria-current={item.id === "avg" ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      <aside className="lf-sidebar">
        <small><SfProjectMessage id="/source_62b273a708f49ecc496ec03b" /></small>
        <h1><SfProjectMessage id="/source_249a90b07ed10bd0cd2bcc98" /></h1>
        <p><SfProjectMessage id="/source_b24bde8153b9251f62fd353e" /></p>
        <button className="lf-current" disabled={busy} onClick={() => go("library")}>
          <BookOpen />
          {row?.work.title ?? <SfProjectMessage2 id="/source_0bfdeddc4b84ae0d3add880e" />}
        </button>
        <nav aria-label={sfProjectCopy.text("/source_0df4cc464109c4c5871b6662")}>
          {nativeNavigation.primary.map(([id, label, entry]) => (
            <button key={id} disabled={busy} aria-current={primaryId === id ? 'page' : undefined} onClick={() => go(nativeAssembly&&id==='workbench'?'production':entry)}>{label}</button>
          ))}
          <button disabled={busy} onClick={() => void run(async () => { await nativeFlushRef.current?.(); if (dirty) await save(); navigate('/home/settings'); })}><SfProjectMessage3 id="/source_6f0841bfad97cb0b2b72b8ba" /></button>
        </nav>
      </aside>
      <section className="lf-main">
        <header className="lf-heading">
          <div className="avg-heading-line">
            <h2>{nativeNavigation.pageLabel(page[0])}</h2>
            {row && page[0] !== 'library' && <span className="avg-current-title">{row.work.title}</span>}
          </div>
            {primaryId !== 'library' && primaryId !== 'player' && <nav className="avg-phases" aria-label={sfProjectCopy.text("/source_5ca18c52162d8a714ecc5f8f")}>
              {[
                ["source", sfDisplayCopy.text("/source_de6dea4a0cc59553d4b9a857")],
                ["vision", sfDisplayCopy.text("/source_eb2abcf36e3e4fdf9d567536")],
                ["production", sfDisplayCopy.text("/source_8d73294ecce98d31f02580f6")],
              ].map(([id, label]) => (
                <button key={id} disabled={busy} aria-current={(id === 'source' ? page[0] === 'source' : id === 'vision' ? page[2] === 'S2 · 产品定向' : page[2] === 'S3 · 产品执行') ? 'step' : undefined} onClick={() => go(id)}>
                  {label}
                </button>
              ))}
            </nav>}
          <div className="lf-mobile-controls">
            <button aria-expanded={menu} onClick={() => {setMenu(!menu);setContentMenu(false);}}><SfProjectMessage id="/source_604d058939b82f6b93e78ed9" /></button>
            {hasContentNav && <button aria-expanded={contentMenu} onClick={() => {setContentMenu(!contentMenu);setMenu(false);}}>{primaryId === 'workbench' ? <SfProjectMessage2 id="/source_69ec96728511dc5bf43aff0c" /> : <SfProjectMessage2 id="/source_8109ae14fd346dc2d7dfc0ab" />}</button>}
          </div>
        </header>
        <div className={`lf-body ${hasContentNav ? 'lf-with-steps' : ''}`}>
          {hasContentNav && <aside ref={contentNavRef} className="lf-steps avg-content-sidebar">
            <nav aria-label={sfProjectCopy.text("/source_45bd21aff1152198db558276")}>
              {primaryId === 'workbench' ? AVG_WORKBENCH_GROUPS.map(group => <section key={group.pages[0][0]}>
                <h3>{nativeNavigation.groupLabel(group.pages[0][0])}</h3>
                {group.pages.map(item => <button key={item[0]} disabled={busy} aria-current={page[0] === item[0] ? 'page' : undefined} onClick={() => go(item[0])}>{nativeNavigation.pageLabel(item[0])}</button>)}
              </section>) : <section><h3><SfProjectMessage id="/source_3814d361fc6fcc7da082bc02" /></h3>{AVG_PLAYER_PAGES.map(item => <button key={item[0]} disabled={busy} aria-current={page[0] === item[0] ? 'page' : undefined} onClick={() => go(item[0])}>{nativeNavigation.pageLabel(item[0])}</button>)}</section>}
            </nav>
          </aside>}
          <main ref={contentRef} className="lf-content">
      {!canAuthor && <p role="status" className="lf-paper"><SfProjectMessage3 id="/source_a4f24bb2b0dfea9026e780b2" /></p>}

            {error && (
              <p className="avg-alert" role="alert">
                {error}
              </p>
            )}
            {notice && <p role="status">{notice}</p>}
            {loading ? (
              <p role="status"><SfProjectMessage id="/source_27e9c742e6a3558134d3d380" /></p>
            ) : (
              <Suspense fallback={<p role="status"><SfProjectMessage id="/source_a82c26d0664f9be846603efe" /></p>}>
                {page[0] === "library" ? (
                  <>
                    <section className="avg-library-tools" aria-label={sfProjectCopy.text("/source_f9f6c1ce2bdefdefa38a59bf")}>
                      <div className="avg-actions">
                        <button disabled={!canAuthor}
                          className="lf-action lf-action-primary"
                          onClick={() => {
                            setDirty(false);
                            setTitle("");
                            setSettings({ ...DEFAULT_AVG_SETTINGS });
                            navigate("/avg/vision");
                          }}
                        >
                          <SfProjectMessage id="/source_c9246744ddc2eba9f9468533" /></button>
                        <input
                          className="author-library-search"
                          aria-label={sfProjectCopy.text("/source_11b02b4ed2f97313b5b587df")}
                          placeholder={sfProjectCopy.text("/source_f02a9cc3b2fd267c604f65a0")}
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                        />
                      </div>
                      <p className="avg-library-hint"><SfProjectMessage id="/source_5b22bb56d3219b774860647d" params={{p0: (rows.length)}} /></p>
                      {!rows.length ? (
                        <p className="avg-library-empty" role="status"><SfProjectMessage id="/source_05e9f308380561bea35570c0" /></p>
                      ) : !visibleRows.length ? (
                        <p className="avg-library-empty" role="status"><SfProjectMessage id="/source_893e99ba5999526bcff15680" params={{p0: (<button className="lf-action" onClick={() => setSearch("")}><SfProjectMessage id="/source_ee32f25f70508f9c7f88ddd9" /></button>)}} /></p>
                      ) : null}
                    </section>
                    <div className="lf-library-grid avg-library-grid">
                      {visibleRows.map((r) => (
                          <article className="lf-paper avg-library-card" key={r.work.id}>
                            <small>
                              {r.draft ? <SfProjectMessage2 id="/source_44ea4b2d379e106ff983d5e1" /> : <SfProjectMessage2 id="/source_b7073babf26b9d9a1c04b5c0" />}
                            </small>
                            <h3>{r.work.title}</h3>
                            <p>
                              {r.draft?.worldReleaseId
                                ? <SfProjectMessage2 id="/source_40ebefa6fabfb5d39efc784c" />
                                : <SfProjectMessage2 id="/source_d625ef58fe100da65c0d054f" />}
                            </p>
                            <div className="avg-actions">
                              <Link
                                className="lf-action lf-action-primary"
                                to={path(r.draft ? "vision" : "production", r)}
                              >
                                <SfProjectMessage3 id="/source_14600eaa90837eb7a7c4a0b4" /></Link>
                              <Link className="lf-action" to={path("play", r)}>
                                <SfProjectMessage3 id="/source_93c3e4351848ad8eadbc63d1" /></Link>
                              <DeleteProductWorkButton work={r.work} disabled={busy} onDeleted={() => {
                                if (workId === r.work.id) { setDirty(false); navigate('/avg/library'); }
                              }} />
                            </div>
                          </article>
                        ))}
                    </div>
                    <div className="avg-examples"><ExampleLibrary kind="avg"/></div>
                  </>
                ) : page[0] === "vision" || page[0] === "routes" ? (
                  <section className="lf-paper">
                    <h3>
                      {page[0] === "vision"
                        ? <SfProjectMessage2 id="/source_cc55e8bcdc0ebf1bbeef3127" />
                        : <SfProjectMessage2 id="/source_28a2802d5d0d24b26a8cf05b" />}
                    </h3>
                    <p><SfProjectMessage id="/source_2e0ffe64d506f09ad519023e" /></p>
                    <fieldset
                      disabled={(busy || Boolean(row && !row.draft)) || !canAuthor}
                      className="avg-form"
                    >
                      {(!row || row.draft) && (
                        <label><SfProjectMessage id="/source_8f72e67ac979049fb7c47550" params={{p0: (<input disabled={!canAuthor}
                            aria-label={sfProjectCopy.text("/source_419af2690ee09aaaf5dd2c7c")}
                            value={title}
                            maxLength={200}
                            onChange={(e) => {
                              setTitle(e.target.value);
                              setDirty(true);
                            }}
                          />)}} /></label>
                      )}
                      {page[0] === "vision" ? (
                        <>
                          {field("playerRole", getSfHelperCopy().text("/source_b49a9a91057b5e3b49e8f867"))}
                          {field("openingSituation", getSfHelperCopy().text("/source_1a5de1b1f34cc638f5fc36b0"), true)}
                          {field("experience", getSfHelperCopy().text("/source_771ae9472b38171556142dbb"), true)}
                          <label><SfProjectMessage id="/source_c4c1e5a10ebca67c6417f33f" params={{p0: (<select disabled={!canAuthor}
                              value={settings.aspectRatio}
                              onChange={(e) =>
                                update(
                                  "aspectRatio",
                                  e.target.value as "16:9" | "4:3",
                                )
                              }
                            >
                              <option>16:9</option>
                              <option>4:3</option>
                            </select>)}} /></label>
                          <label><SfProjectMessage id="/source_1b550825d891bc03978485d9" params={{p0: (<input disabled={!canAuthor}
                              type="number"
                              min={1}
                              max={900}
                              value={settings.targetPlayMinutes}
                              onChange={(e) =>
                                update(
                                  "targetPlayMinutes",
                                  Number(e.target.value),
                                )
                              }
                            />)}} /></label>
                          <label><SfProjectMessage id="/source_05bf1b69dc0a82f361a205b2" params={{p0: (<select disabled={!canAuthor}
                              value={settings.visualLevel}
                              onChange={(e) =>
                                update(
                                  "visualLevel",
                                  e.target.value as "none" | "key-scenes",
                                )
                              }
                            >
                              <option value="none"><SfProjectMessage3 id="/source_254f8295e4ebdc6bc84e9ecb" /></option>
                              <option value="key-scenes">
                                <SfProjectMessage id="/source_3cd3f868d62200be81193443" /></option>
                            </select>)}} /></label>
                          <label><SfProjectMessage id="/source_da7b0ede4477acd284114e5a" params={{p0: (<select disabled={!canAuthor}
                              value={settings.audioLevel}
                              onChange={(e) =>
                                update(
                                  "audioLevel",
                                  e.target.value as "none" | "music-sfx",
                                )
                              }
                            >
                              <option value="none"><SfProjectMessage3 id="/source_b6a0daac930dacaf974ed11f" /></option>
                              <option value="music-sfx"><SfProjectMessage3 id="/source_75da1a6367beaf3aeec8c98a" /></option>
                            </select>)}} /></label>
                          <label><SfProjectMessage id="/source_e8b32002f522af2c9cff0adf" params={{p0: (<select disabled={!canAuthor}
                              value={settings.qualityProfile}
                              onChange={(e) =>
                                update(
                                  "qualityProfile",
                                  e.target
                                    .value as AvgAuthoringSettingsV1["qualityProfile"],
                                )
                              }
                            >
                              <option value="prototype">
                                <SfProjectMessage id="/source_de47dcc53d20ce127dac3351" /></option>
                              <option value="internal">
                                <SfProjectMessage id="/source_0f6d2469c4ff51b16e9cb964" /></option>
                              <option value="commercial-candidate">
                                <SfProjectMessage id="/source_a15b621ec46027bf187cf432" /></option>
                            </select>)}} /></label>
                        </>
                      ) : (
                        <>
                          {field("routes", getSfHelperCopy().text("/source_2db45a79cffeb27ba9a8a989"), true)}
                          {field("variables", getSfHelperCopy().text("/source_7b6651a6a660a33073098d3c"), true)}
                          {field("endings", getSfHelperCopy().text("/source_ffc7d6caba7255bab51188fa"), true)}
                          <label><SfProjectMessage id="/source_7e6fdd4c405b2081d8bc13c8" params={{p0: (<input disabled={!canAuthor}
                              type="number"
                              min={1}
                              max={8}
                              value={settings.targetEndingCount}
                              onChange={(e) =>
                                update(
                                  "targetEndingCount",
                                  Number(e.target.value),
                                )
                              }
                            />)}} /></label>
                          {field("choiceBoundaries", getSfHelperCopy().text("/source_921b2598217edd3e64c5fe73"), true)}
                        </>
                      )}
                      <div className="avg-actions">
                        <button disabled={!canAuthor}
                          className="lf-action lf-action-primary"
                          onClick={() =>
                            void run(async () => {
                              await save();
                            })
                          }
                        >
                          <SfProjectMessage id="/source_2ec78312a8a20e894691a75e" /></button>
                        <button
                          className="lf-action"
                          onClick={() =>
                            go(page[0] === "vision" ? "routes" : "agent")
                          }
                        >
                          <SfProjectMessage id="/source_63ec50121ae3fb3867445f5e" /></button>
                      </div>
                    </fieldset>
                    {row && !row.draft && (
                      <button
                        className="lf-action"
                        disabled={busy}
                        onClick={() => go("production")}
                      >
                        <SfProjectMessage id="/source_44eed41b88f47303922d659d" /></button>
                    )}
                  </section>
                ) : page[0] === "source" ? (
                  <>
                    <section className="lf-paper">
                      <h3><SfProjectMessage id="/source_4d0d533c744e56e95da0e13b" /></h3>
                      <p>
                        <SfProjectMessage id="/source_1e08e9b5cff9372bb5b56b33" /></p>
                      <div className="avg-actions">
                        <Link className="lf-action" to="/world/worlds">
                          <SfProjectMessage id="/source_0530a8d9cd4af9862d99fe89" /></Link>
                        <button
                          className="lf-action"
                          disabled={busy}
                          onClick={() => go("vision")}
                        >
                          <SfProjectMessage id="/source_85d9c32b3bfe4fcb08580d27" /></button>
                      </div>
                      {handoffError && <p role="alert">{handoffError}</p>}
                      {handedOffId && (
                        <p><SfProjectMessage id="/source_4eed6239c857ffafecd38ddf" /></p>
                      )}
                      {worlds.map((w) => (
                        <article className="avg-source" key={w.choiceKey ?? w.id}>
                          <div>
                            <h4>
                              {w.label}
                              {w.id === handedOffId
                                ? <SfProjectMessage2 id="/source_134b1144185436d80b96e83a" />
                                : ""}
                            </h4>
                            <p><SfProjectMessage id="/source_c67b17a4d64c42bce815c5c6" params={{p0: (w.worldCode), p1: (w.version), p2: (w.narrative ? getSfHelperCopy().text("/source_17991c15750d2c5cbba34f01") : '')}} /></p>{w.authorName && <p className="text-xs">{w.authorName} · {w.license}</p>}{w.attribution && <p className="text-xs">{w.attribution}</p>}{w.contentWarnings?.map((warning, index) => <p key={index} className="text-xs">{warning}</p>)}{w.purposeAllowed === false && <p className="text-xs"><SfProjectMessage3 id="/source_b1dba53d628e8f154225bbe1" /></p>}
                          </div>
                          <button
                            className="lf-action"
                            disabled={(w.purposeAllowed === false || busy || Boolean(row && !row.draft)) || !canAuthor}
                            onClick={() =>
                              void run(async () => {
                                let target = row;
                                if (target?.draft && scope && dirty) {
                                  await saveAvgDraftV1(
                                    scope,
                                    target.draft.revision,
                                    settings,
                                  );
                                  setDirty(false);
                                }
                                if (!target) {
                                  const made = await createAvgDraftV1(
                                    title || getSfHelperCopy().text("/source_4e615a5fd70ac06b0253db4e"),
                                    settings,
                                  );
                                  target = {
                                    project: made.project,
                                    work: made.work,
                                  };
                                  setDirty(false);
                                }
                                const targetScope = {
                                  projectId: target.project.id!,
                                  worldId: target.work.worldId,
                                  workId: target.work.id!,
                                };
                                const draft = await db.avgAuthoringDrafts
                                  .where("workId")
                                  .equals(targetScope.workId)
                                  .first();
                                if (!draft) throw new SfProjectCopyError("/source_ad307a937667a6aa2a33b350", "请新建 AVG 方案");
                                await selectAvgWorldV1(
                                  targetScope,
                                  draft.revision,
                                  w.id, w.sourceDeclarationHash,
                                );
                                navigate(path("source", target));
                                setNotice(
                                  new SfProjectCopyText("/source_a3aba4a8128520cf04a56b49", "世界版本已引用，可以查看出口并确认制作。"),
                                );
                              })
                            }
                          >
                            <SfProjectMessage3 id="/source_6444bfcd430a7320f098ed65" /></button>
                        </article>
                      ))}
                      {!worlds.length && (
                        <p>
                          <SfProjectMessage id="/source_dfd5eb5be0c705832b138d3e" /></p>
                      )}
                    </section>
                    {scope && row?.draft?.worldReleaseId && (
                      <Outlet
                        projectId={scope.projectId}
                        worldId={scope.worldId}
                        initialReleaseId={row.draft.worldReleaseId}
                        onVersions={() => navigate("/world/worlds")}
                      />
                    )}
                  </>
                ) : page[0] === "agent" ? (
                  <Consultation
                    scope={scope}
                    draft={row?.draft}
                    settings={settings}
                    onConfirm={(value) =>
                      void run(async () => {
                        if (!scope || !row?.draft) return;
                        await saveAvgDraftV1(scope, row.draft.revision, value);
                        setSettings(value);
                        setDirty(false);
                        navigate(path("vision"));
                        setNotice(new SfProjectCopyText("/source_4fc660fbbf02cc396e398f93", "候选方案已确认并保存"));
                      })
                    }
                    onSource={() => go("source")}
                  />
                ) : canAuthor&&scope&&nativeAssembly&&['confirm','production','narrative','variables','visual','audio','media-all','review','release'].includes(page[0]) ? (
                  <AssemblyWorkbench key={scope.workId} scope={scope} productionId={productionId??row?.draft?.productionId??row?.productionId??null}
                    page={page[0]} onRegisterFlush={registerNativeFlush} onSource={()=>go('source')}
                    onPreviewStarted={id=>navigate(path('play',row,`&session=${id}`))}/>
                ) : ["confirm", "production", "review", "release"].includes(
                    page[0],
                  ) ? (
                  <>
                    {!scope ? (
                      <section className="lf-paper">
                        <h3>{nativeNavigation.pageLabel(page[0])}</h3>
                        <p>
                          <SfProjectMessage id="/source_bd81a1f2f83533ee09967512" /></p>
                        <button
                          className="lf-action"
                          disabled={busy}
                          onClick={() => go("vision")}
                        >
                          <SfProjectMessage id="/source_2c997a9ef5633d12aba470dc" /></button>
                      </section>
                    ) : (
                      <>
                        <section className="lf-paper"><h3><SfProjectMessage id="/source_936aa861327b8172bed1137e" /></h3><p><SfProjectMessage id="/source_ee9a65368f95996dc2def11c" /></p>
                          <button disabled={!canAuthor} className="lf-action" onClick={()=>void run(async()=>{if(dirty)await save();navigate(path('production',row,'&assembly=1'))})}><SfProjectMessage id="/source_797553eaf76981dd1d079144" /></button>
                        </section>
                        {row?.draft && !row.draft.worldReleaseId ? (
                          <section className="lf-paper">
                            <h3><SfProjectMessage3 id="/source_d16873e8db5278f7edc36f91" /></h3>
                            <p>
                              <SfProjectMessage id="/source_5cd6c64a5cb7170f32577695" /></p>
                            <button
                              className="lf-action lf-action-primary"
                              disabled={busy}
                              onClick={() => go("source")}
                            >
                              <SfProjectMessage3 id="/source_dc423ec488332d701a5f1ff5" /></button>
                          </section>
                        ) : (
                          <>
                            {!row?.project.productPlatformOptIns
                              ?.productProductionV3 && (
                              <section className="lf-paper">
                                <h3><SfProjectMessage id="/source_58ead46536449d9f89b90da3" /></h3>
                                <p>
                                  <SfProjectMessage id="/source_a7d80cebc310acaf74524a32" /></p>
                                <button disabled={!canAuthor} className="lf-action" onClick={enable}>
                                  <SfProjectMessage id="/source_82ceea6c292dd8a2eea2dbe8" /></button>
                              </section>
                            )}
                            <div
                              className={`avg-production avg-production-${page[0]}`}
                            >
                              <Studio
                                key={`${scope.workId}:${setup?.worldReleaseId ?? ""}`}
                                scope={scope}
                                allowedProducts={PRODUCTS}
                                initialProduct="avg"
                                view={
                                  page[0] as
                                    | "confirm"
                                    | "production"
                                    | "review"
                                    | "release"
                                }
                                avgSetup={setup}
                                initialProductionId={
                                  productionId ?? row?.productionId
                                }
                                onProductionSelected={selectProduction}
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
                        )}
                        {page[0] === "release" && (
                          <section className="lf-paper">
                            <h3><SfProjectMessage3 id="/source_9f80c385143ef00591dc44c0" /></h3>
                            <p>
                              <SfProjectMessage id="/source_33d02c097f24982e221b6be0" /></p>
                            <button
                              className="lf-action"
                              onClick={() =>
                                void run(async () =>
                                  await downloadJSON(
                                    await exportProjectJSON(scope.projectId),
                                    `${row?.work.title ?? "AVG"}.json`,
                                  ),
                                )
                              }
                            >
                              <SfProjectMessage id="/source_f28b49e379e2bdc4c261aad2" /></button>
                          </section>
                        )}
                      </>
                    )}
                  </>
                ) : page[0] === "play" || page[0] === "history" ? (
                  scope && row ? (
                    <Player
                      key={scope.workId}
                      project={row.project}
                      scope={scope}
                      worldGroupId={null}
                      initialSessionId={sessionId}
                      initialPanel={page[0] === "history" ? "saves" : null}
                      onSessionChanged={id=>{const next=new URLSearchParams(params);if(id==null)next.delete('session');else next.set('session',String(id));setParams(next,{replace:true})}}
                      onReturnToWorkbench={nativeAssembly?()=>go('production'):undefined}
                    />
                  ) : (
                    <section className="lf-paper">
                      <h3>{nativeNavigation.pageLabel(page[0])}</h3>
                      <p>
                        <SfProjectMessage id="/source_4bf83ce2f714b68267976d2f" /></p>
                      <Link className="lf-action" to="/play/mist-harbor">
                        <SfProjectMessage id="/source_682e86bcce19917156e09faa" /></Link>
                    </section>
                  )
                ) : (
                  <Inspector
                    scope={scope}
                    productionId={productionId ?? row?.productionId ?? null}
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
