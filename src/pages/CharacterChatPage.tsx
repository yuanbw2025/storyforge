import { ProjectCopyMessage as SfProjectMessage } from "../i18n/project-copy-react"
import { useTranslation } from '../i18n'
import { characterInteractionText, characterInteractionFailureText, CharacterInteractionError, type CharacterInteractionKey } from '../i18n/character-interaction'
import { authorSaveFailureText, isKnownAuthorSaveFailure } from '../i18n/author-save'
import { createDefaultChatSettingsV2, createDefaultChatSettingsV3 } from '../lib/character-interaction/default-settings'
import { useMountedProjectSection } from '../lib/workspace/mounted-project-section';
import { assertCurrentProductEntryV1, evaluateCurrentProductEntryV1 } from '../lib/product/product-catalog'
import { useCompactCategoryScroll } from '../hooks/useCompactCategoryScroll'
import BrandIcon from '../components/shared/BrandIcon'
import WorkflowGuide from '../components/character-interaction/WorkflowGuide'
import {ExperienceInfoForm} from '../components/character-interaction/ExperienceInfo'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { liveQuery } from 'dexie';
import { BookOpen } from 'lucide-react';
import { db } from '../lib/db/schema';
import type { Project, Work, WorkspaceScope } from '../lib/types';
import { type ChatAuthoringDraftV1, type ChatAuthoringSettings } from '../lib/character-interaction/authoring-contract';
import { createChatDraftV2, createChatDraftV1, saveChatDraftV1, selectChatWorldV1, readChatDraftV1 } from '../lib/character-interaction/draft-service';
import { characterChatPath } from '../lib/character-interaction/navigation';
import { listLocalWorldReferenceChoicesV1 } from '../lib/world-engine/reference-cache';
import { loadProductProductionConsultationSourceV2 } from '../lib/product-production/world-source';
import { updateWorkspace } from '../lib/workspace/works';
import { exportProjectJSON, downloadJSON } from '../lib/export/json-export';
import { useProductNavigation } from '../components/navigation/product-navigation';
import { chatPages, chatPrimaryPages, chatPrimary } from '../components/character-interaction/navigation';
import { useAutoBackup } from '../hooks/useAutoBackup';
import '../components/longform/longform.css';
import '../components/avg/avg.css';
import '../components/character-interaction/chat.css';
const Studio = lazy(() => import('../components/product/ProductProductionStudio'));
const Player = lazy(() => import('../components/character-interaction/CharacterInteractionPanel'));
const Consultation = lazy(() => import('../components/character-interaction/Consultation'));
const ConsultationEvidence = lazy(() => import('../components/character-interaction/ConsultationEvidence'));
const PrivateCharacters = lazy(() => import('../components/character-interaction/PrivateCharacters'));
const VisualIntent = lazy(() => import('../components/character-interaction/VisualIntent'));
const StarterExperiences = lazy(() => import('../components/character-interaction/StarterExperiences'));
const SourceReview = lazy(() => import('../components/character-interaction/SourceReview'));
const BackgroundSourceSelection = lazy(() => import('../components/character-interaction/BackgroundSourceSelection'));
const NarrativeSetup = lazy(() => import('../components/character-interaction/NarrativeSetup'));
const Inspector = lazy(() => import('../components/character-interaction/BuildInspector'));
const Outlet = lazy(() => import('../components/world-engine/WorldResourceBrowser'));
const PRODUCTS = ['character-interaction'] as const;
interface Row {
    project: Project;
    work: Work;
    draft?: ChatAuthoringDraftV1;
    productionId?: number;
    hasRelease: boolean;
}
export default function CharacterChatPage() {
  const { lang } = useTranslation()
  const ct = (key: CharacterInteractionKey) => characterInteractionText(lang, key)
  const pages = useMemo(() => chatPages(lang), [lang])
  const primaryPages = useMemo(() => chatPrimaryPages(lang), [lang])
  const { navigation: productNavigation, t: navigationText } = useProductNavigation()
  const catalogEntry = evaluateCurrentProductEntryV1('upper.character-interaction')
  const canAuthor = catalogEntry.enterable
    const { pageId = 'library' } = useParams();
    const id = pageId === 'media-all' ? 'media' : pageId;
    const page = pages.find(p => p[0] === id) ?? pages[0];
    const primary = chatPrimary(page[0]);
    const [params] = useSearchParams();
    const narrativePreview = import.meta.env.DEV && params.has('narrative-preview');
    const navigate = useNavigate();
    const contentRef = useRef<HTMLDivElement>(null);
    useEffect(() => { contentRef.current?.scrollTo(0, 0); }, [pageId]);
    useCompactCategoryScroll(contentRef, '.lf-step-nav', page[0]);
    const projectId = Number(params.get('project')) || null, workId = Number(params.get('work')) || null, productionId = Number(params.get('production')) || null, sessionId = Number(params.get('session')) || null;
    const [rows, setRows] = useState<Row[]>([]), [settings, setSettings] = useState<ChatAuthoringSettings>(() => createDefaultChatSettingsV2(lang)), [title, setTitle] = useState(''), [dirty, setDirty] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<unknown>(null), [notice, setNotice] = useState<CharacterInteractionKey | null>(null), [menu, setMenu] = useState(false);
    const [newTitle,setNewTitle] = useState('');
    const [newStory, setNewStory] = useState(false);
    const draftCache = useRef(new Map<number|null,{settings:ChatAuthoringSettings;title:string;revision:number|null}>());
    const editingRevision = useRef<number|null>(null);
    const activeDraftKey = useRef<number|null|undefined>(undefined);
    const [worlds, setWorlds] = useState<Awaited<ReturnType<typeof listLocalWorldReferenceChoicesV1>>>([]);
    const [characters, setCharacters] = useState<{
        resourceKey: string;
        name: string;
        description: string;
    }[]>([]);
    const row = rows.find(r => r.project.id === projectId && (!workId || r.work.id === workId));
    const scope = useMemo<WorkspaceScope | null>(() => row ? { projectId: row.project.id!, worldId: row.work.worldId, workId: row.work.id! } : null, [row?.project.id, row?.work.id, row?.work.worldId]); // eslint-disable-line react-hooks/exhaustive-deps
    useMountedProjectSection(scope, page[0] === 'library' ? null : page[0]);
    useAutoBackup(projectId);
    useEffect(() => { const subscription = liveQuery(async () => { const [projects, works, drafts, productions, releases] = await Promise.all([db.projects.toArray(), db.works.toArray(), db.chatAuthoringDrafts.toArray(), db.productProductions.toArray(), db.productReleases.toArray()]); return works.flatMap(work => { const project = projects.find(p => p.id === work.projectId); const production = productions.filter(p => p.productType === 'character-interaction' && p.workId === work.id).sort((a, b) => b.updatedAt - a.updatedAt)[0]; return project && (work.kind === 'character-interaction' || production) ? [{ project, work, draft: drafts.find(d => d.workId === work.id), productionId: production?.id, hasRelease: releases.some(release => release.workId === work.id && release.productType === 'character-interaction') }] : []; }).sort((a, b) => b.work.updatedAt - a.work.updatedAt); }).subscribe({ next: setRows, error: e => setError(e) }); return () => subscription.unsubscribe(); }, []);
    useEffect(() => {
        const key = row?.work.id ?? null;
        if (activeDraftKey.current !== key) {
            if (activeDraftKey.current !== undefined && dirty) draftCache.current.set(activeDraftKey.current,{settings,title,revision:editingRevision.current});
            activeDraftKey.current = key;
            const pending = draftCache.current.get(key);
            editingRevision.current = pending?.revision ?? row?.draft?.revision ?? null;
            setSettings(pending?.settings ?? (row?.draft ? JSON.parse(row.draft.settingsJson) : createDefaultChatSettingsV2(lang)));
            setTitle(pending?.title ?? row?.work.title ?? '');
            setDirty(Boolean(pending));
            return;
        }
        if (!dirty) {
            editingRevision.current = row?.draft?.revision ?? null;
            setSettings(row?.draft ? JSON.parse(row.draft.settingsJson) : createDefaultChatSettingsV2(lang));
            setTitle(row?.work.title ?? '');
        }
    // Only switch/refresh on identity or committed revision; edits stay local to their Work.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [row?.draft?.revision,row?.work.id,dirty]);
    useEffect(() => { void listLocalWorldReferenceChoicesV1({ purpose: 'character-interaction', ...(narrativePreview ? { narrativeProductType: 'character-interaction' as const } : {}) }).then(setWorlds).catch(e => setError(e)); }, [pageId, narrativePreview]);
    useEffect(() => { let active = true; setCharacters([]); if (scope && row?.draft?.worldReleaseId)
        void loadProductProductionConsultationSourceV2({ scope, worldReleaseId: row.draft.worldReleaseId, productType: 'character-interaction' }).then(v => { if (active)
            setCharacters(v.selectionOptions.characters.map(c => ({ resourceKey: c.resourceKey, name: c.label, description: c.summary }))); }).catch(e => { if (active)
            setError(e); }); return () => { active = false; }; }, [scope, row?.draft?.worldReleaseId]);
    const path = (p: string, target = row, selectedSession?: number | null) => characterChatPath(p,
        target && { projectId: target.project.id!, workId: target.work.id! },
        { productionId: (target === row ? productionId : null) || target?.productionId, sessionId: selectedSession, narrativePreview });
    useEffect(() => { const before = (event: BeforeUnloadEvent) => { if (dirty) {
        event.preventDefault();
        event.returnValue = '';
    } }; window.addEventListener('beforeunload', before); return () => window.removeEventListener('beforeunload', before); }, [dirty]);
    const save = async () => {
        assertCurrentProductEntryV1('upper.character-interaction');
        if (!row) {
        const c = await createChatDraftV2(title || ct('chatPage0'), settings);
        draftCache.current.delete(null);
        setDirty(false);
        navigate(path(page[0], { project: c.project, work: c.work, hasRelease: false }));
        return c.scope;
    } if (!scope || !row.draft)
        throw new CharacterInteractionError('chatPage1'); await saveChatDraftV1(scope, editingRevision.current ?? row.draft.revision, settings, title); draftCache.current.delete(scope.workId); setDirty(false); setNotice('chatPage2'); return scope; };
    const run = async (action: () => Promise<unknown>) => { if (busy)
        return; setBusy(true); setError(null); try {
        await action();
    }
    catch (e) {
        setError(e);
    }
    finally {
        setBusy(false);
    } };
    const go = (p: string) => void run(async () => { if (dirty) {
        const saved = await save();
        navigate(`/chat/${p}?project=${saved.projectId}&work=${saved.workId}`);
    }
    else
        navigate(path(p, row, sessionId)); setMenu(false); });
    const update = <K extends keyof ChatAuthoringSettings>(k: K, v: ChatAuthoringSettings[K]) => { setSettings(s => ({ ...s, [k]: v })); setDirty(true); };
    const field = (k: keyof ChatAuthoringSettings, label: string, numeric = false) => <label>{label}{numeric ? <input disabled={!canAuthor} type="number" min="1" value={Number(settings[k])} onChange={e => update(k, Number(e.target.value) as never)}/> : <textarea disabled={!canAuthor} aria-label={label} value={String(settings[k])} maxLength={5000} onChange={e => update(k, e.target.value as never)}/>}</label>;
    const setup = useMemo(() => row?.draft ? { settings: JSON.parse(row.draft.settingsJson) as ChatAuthoringSettings, title: row.work.title, worldReleaseId: row.draft.worldReleaseId, sourcePurpose: row.draft.sourcePurpose } : undefined, [row?.draft, row?.work.title]);
    const onProduction = useCallback((n: number | null) => { if (n && n !== productionId) contentRef.current?.scrollTo(0, 0); const next = new URLSearchParams(params); if (n)
        next.set('production', String(n));
    else
        next.delete('production'); if (next.toString() !== params.toString())
        navigate({ search: next.toString() }, { replace: true }); }, [params, navigate, productionId]);
    const onSession = useCallback((nextSessionId: number | null) => {
        // A store refresh after saving still reports the selected session. Only
        // actual navigation should reset the reader's position or replace the URL.
        if (nextSessionId === sessionId) return;
        if (nextSessionId) contentRef.current?.scrollTo(0, 0);
        const next = new URLSearchParams(params);
        if (nextSessionId) next.set('session', String(nextSessionId));
        else next.delete('session');
        navigate({ search: next.toString() }, { replace: true });
    }, [params, navigate, sessionId]);
    const privateCharacters = settings.version === 3 ? settings.privateCharacters ?? [] : [];
    const castCount = settings.characters.length + privateCharacters.length;
    const pageLinks = pages.filter(p => chatPrimary(p[0]) === primary);
    return <div className={`longform-app avg-app chat-app ${page[0] === 'play' ? 'chat-play-page' : ''} ${menu ? 'lf-navigation-open' : ''}`} data-testid="character-chat-page"><header className="lf-top"><Link className="lf-brand" to="/"><BrandIcon/><span><strong>StoryForge</strong><small>{navigationText('nav.brandTagline')}</small></span></Link><nav aria-label={navigationText('nav.productNavigation')}>{productNavigation.map(p => <Link key={p.id} to={p.path} aria-current={p.id === 'chat' ? 'page' : undefined}>{p.label}</Link>)}</nav></header>
 <aside className="lf-sidebar"><small>{ct('chatPage3')}</small><h1>{ct('chatPage4')}</h1><p>{ct('chatPage5')}</p><button className="lf-current" onClick={() => go('library')}><BookOpen />{row?.work.title ?? ct('chatPage6')}</button><nav aria-label={ct('chatPage7')}>{primaryPages.map(([key, label, entry]) => <button key={key} aria-current={primary === key ? 'page' : undefined} onClick={() => go(entry)}>{label}</button>)}<Link to="/community/releases">{ct('chatPage8')}</Link><Link to="/home/settings">{ct('chatPage9')}</Link></nav></aside>
 <main className="lf-main">
      {!canAuthor && <p role="status" className="lf-paper">{ct('chatPage10')}</p>}<header className="lf-heading"><h2>{primaryPages.find(p => p[0] === primary)?.[1]}</h2>{primary === 'workbench' && <div className="avg-phases"><button onClick={() => go('source')}>{ct('chatPage11')}</button><button onClick={() => go('vision')}>{ct('chatPage12')}</button><button onClick={() => go('production')}>{ct('chatPage13')}</button></div>}<div className="lf-mobile-controls"><button onClick={() => setMenu(!menu)} aria-label={ct('chatPage14')} aria-expanded={menu}>{ct('chatPage15')}</button></div></header><div ref={contentRef} className="lf-content">{error !== null && <p role="alert">{isKnownAuthorSaveFailure(error) ? authorSaveFailureText(lang, error) : characterInteractionFailureText(lang, error)}</p>}{dirty && <p>{ct('chatPage16')}</p>}{notice && <p role="status">{ct(notice)}</p>}

 <div className={pageLinks.length > 1 ? 'chat-layout' : ''}>{pageLinks.length > 1 && <nav className="lf-step-nav" aria-label={ct('chatPage17')}>{[ct('chatPage18'), ct('chatPage19'), ct('chatPage20')].map(group => <div key={group}>{pageLinks.some(p => p[2] === group) && <small>{group}</small>}{pageLinks.filter(p => p[2] === group).map(p => <button key={p[0]} aria-current={p[0] === page[0] ? 'page' : undefined} onClick={() => go(p[0])}>{p[1]}</button>)}</div>)}</nav>}
 <section className="chat-content"><Suspense fallback={<p>{ct('chatPage21')}</p>}>
 {scope && row?.draft && <WorkflowGuide page={page[0]} settings={settings} worldSelected={!!row.draft.worldReleaseId} hasProduction={!!row.productionId} hasRelease={row.hasRelease} busy={busy} onNavigate={go}/>}
 {page[0] === 'production' && scope && (productionId || row?.productionId) && <Suspense fallback={null}><ConsultationEvidence scope={scope} productionId={(productionId || row?.productionId)!}/></Suspense>}
 {page[0] === 'library' ? <><section className="lf-paper"><h3>{ct('chatPage22')}</h3><label><input type="checkbox" checked={newStory} disabled={busy || !canAuthor} onChange={event => setNewStory(event.target.checked)}/>{ct('chatPage23')}</label>{newStory && <p>{ct('chatPage24')}</p>}<label>{ct('chatPage25')}<input disabled={!canAuthor} value={newTitle} onChange={e => setNewTitle(e.target.value)}/></label><button className="lf-action lf-action-primary" disabled={(busy) || !canAuthor} onClick={() => void run(async () => { const c = newStory ? await createChatDraftV1(newTitle || ct('chatPage0'), createDefaultChatSettingsV3(lang)) : await createChatDraftV2(newTitle || ct('chatPage0'), createDefaultChatSettingsV2(lang)); setNewTitle(''); setDirty(false); navigate(`/chat/vision?project=${c.scope.projectId}&work=${c.scope.workId}`); })}>{newStory ? ct('chatPage26') : ct('chatPage27')}</button></section><StarterExperiences disabled={busy || !canAuthor} onCreated={created => {setDirty(false); navigate(`/chat/vision?project=${created.projectId}&work=${created.workId}`)}}/>{rows.map(r => <article className="lf-paper" key={r.work.id}><h3>{r.work.title}</h3><p>{r.draft ? ct('chatPage28') : ct('chatPage29')} · {new Date(r.work.updatedAt).toLocaleString(lang)}</p><div className="avg-actions"><Link className="lf-action" to={path(r.draft ? 'vision' : 'production', r)}>{ct('chatPage30')}</Link><Link className="lf-action" to={path('play', r)}>{ct('chatPage31')}</Link><Link className="lf-action" to={path('release', r)}>{ct('chatPage32')}</Link></div></article>)}</> :
            page[0] === 'source' ? <><section className="lf-paper"><h3>{ct('chatPage33')}</h3><p>{ct('chatPage34')}</p>{worlds.map(w => <article className="avg-source" key={w.choiceKey ?? w.id}><div><h4>{w.label}</h4><p><SfProjectMessage id="/source_c67b17a4d64c42bce815c5c6" params={{p0: (w.worldCode), p1: (w.version), p2: (w.narrative ? ct('chatPage35') : '')}} /></p>{w.authorName && <p>{w.authorName} · {w.license}</p>}{w.attribution && <p className="text-xs">{w.attribution}</p>}{w.contentWarnings?.map((warning, index) => <p key={index} className="text-xs">{warning}</p>)}{w.purposeAllowed === false && <p className="text-xs">{ct('chatPage36')}</p>}</div><button className="lf-action" disabled={(w.purposeAllowed === false || busy) || !canAuthor} onClick={() => void run(async () => { const target = dirty || !scope ? await save() : scope; const draft = await readChatDraftV1(target); await selectChatWorldV1(target, draft.revision, w.id, w.sourceDeclarationHash); setNotice('chatPage37'); })}>{ct('chatPage38')}</button></article>)}{!worlds.length && <p>{ct('chatPage39')}<Link to="/world/worlds">{ct('chatPage40')}</Link></p>}</section>{scope && setup?.worldReleaseId && <Outlet projectId={scope.projectId} worldId={scope.worldId} initialReleaseId={setup.worldReleaseId} onVersions={() => navigate('/world/worlds')}/>}</> :
                ['vision', 'cast', 'memory'].includes(page[0]) ? <section className="lf-paper"><h3>{page[1]}</h3><fieldset disabled={!canAuthor} style={{minWidth: 0, margin: 0, padding: 0, border: 0}} className="avg-form">{page[0] === 'vision' ? <><label>{ct('chatPage25')}<input disabled={!canAuthor} value={title} onChange={e => { setTitle(e.target.value); setDirty(true); }}/></label><label>{ct('chatPage41')}<select disabled={!canAuthor} value={settings.mode} onChange={e => update('mode', e.target.value as 'single' | 'multi')}><option value="single" disabled={castCount > 1}>{ct('chatPage42')}</option><option value="multi">{ct('chatPage43')}</option></select></label>{field('playerRole', ct('chatPage44'))}{field('openingSituation', ct('chatPage45'))}{field('experience', ct('chatPage46'))}{field('targetPlayMinutes', ct('chatPage47'), true)}{settings.version === 3 && <ExperienceInfoForm value={settings.experienceInfo} disabled={(busy) || !canAuthor} onChange={experienceInfo => {const {experienceInfo: _previousInfo, ...base} = settings; setSettings({...base, ...(experienceInfo ? {experienceInfo} : {})}); setDirty(true);}}/>}{settings.version === 3 && <NarrativeSetup value={settings.narrative} characters={characters} aiCharacterKeys={settings.characters.map(c => c.sourceKey)} hasSourceDiscoveries={!!settings.sourceReview?.classifications.some(c => c.discovery)} sourceUnitsJson={row?.draft?.sourceUnitsJson} onChange={narrative => { setSettings({...settings, narrative}); setDirty(true); }}/>}</> : page[0] === 'cast' ? <>{field('maxTurns', ct('chatPage48'), true)}{field('replyBudget', ct('chatPage49'), true)}{settings.version === 3 && <PrivateCharacters value={privateCharacters} worldCharacterCount={settings.characters.length} mode={settings.mode} disabled={(busy) || !canAuthor} onChange={value => {setSettings({...settings, privateCharacters: value}); setDirty(true);}}/>}{!characters.length && <p>{ct('chatPage50')}</p>}{characters.map(c => { const override = settings.characters.find(o => o.sourceKey === c.resourceKey) ?? { sourceKey: c.resourceKey, voiceRules: '', privateKnowledge: '', initialTrust: 0 }; const change = (patch: Partial<typeof override>) => update('characters', [...settings.characters.filter(o => o.sourceKey !== c.resourceKey), { ...override, ...patch }]); return <section key={c.resourceKey}><h4>{c.name}</h4><p>{c.description}</p><label><input type="checkbox" disabled={(busy || settings.version === 3 && settings.narrative.playerCharacterKey === c.resourceKey || !settings.characters.some(o => o.sourceKey === c.resourceKey) && (settings.mode === 'single' ? privateCharacters.length > 0 : castCount >= 8)) || !canAuthor} checked={settings.characters.some(o => o.sourceKey === c.resourceKey)} onChange={e => update('characters', e.target.checked ? (settings.mode === 'single' ? [override] : [...settings.characters, override]) : settings.characters.filter(o => o.sourceKey !== c.resourceKey))}/>{ct('chatPage51')}</label>{settings.version === 3 && settings.narrative.playerCharacterKey === c.resourceKey && <p>{ct('chatPage52')}</p>}<label>{ct('chatPage53')}<textarea disabled={!settings.characters.some(o => o.sourceKey === c.resourceKey)} value={override.voiceRules} onChange={e => change({ voiceRules: e.target.value })}/></label><label>{ct('chatPage54')}<input disabled={!settings.characters.some(o => o.sourceKey === c.resourceKey)} type="number" min="-100" max="100" value={override.initialTrust} onChange={e => change({ initialTrust: Number(e.target.value) })}/></label><label>{ct('chatPage55')}<textarea disabled={!settings.characters.some(o => o.sourceKey === c.resourceKey)} value={override.privateKnowledge} onChange={e => change({ privateKnowledge: e.target.value })}/></label></section>; })}</> : <>{field('contentBoundaries', ct('chatPage56'))}{field('maxMemoryEntries', ct('chatPage57'), true)}{field('relationshipThreshold', ct('chatPage58'), true)}<p>{ct('chatPage59')}</p></>}</fieldset>{page[0] === 'cast' && scope && row?.draft && <BackgroundSourceSelection scope={scope} worldReleaseId={row.draft.worldReleaseId} settings={settings} disabled={(busy) || !canAuthor} onChange={keys => {if (settings.version !== 1) {setSettings({...settings, backgroundResourceKeys: keys}); setDirty(true);}}}/>}{page[0] === 'cast' && scope && row?.draft && <SourceReview scope={scope} draft={row.draft} settings={settings} dirty={dirty} onConfirmed={() => setNotice('chatPage60')}/>}{page[0] === 'cast' && settings.version === 3 && <VisualIntent value={settings.visuals} characters={[...settings.characters.map(character => ({characterKey: character.sourceKey, name: characters.find(item => item.resourceKey === character.sourceKey)?.name ?? ct('chatPage61')})), ...privateCharacters.map(character => ({characterKey: character.characterKey, name: character.name || ct('chatPage62')}))]} disabled={(busy) || !canAuthor} onChange={visuals => {const {visuals: _previousVisuals, ...base} = settings; setSettings({...base, ...(visuals ? {visuals} : {})}); setDirty(true);}}/>}<div className="avg-actions"><button className="lf-action lf-action-primary" disabled={busy || !canAuthor} onClick={() => void run(save)}>{ct('chatPage63')}</button><button className="lf-action" onClick={() => go('agent')}>{ct('chatPage64')}</button></div></section> :
                    page[0] === 'agent' ? <><button className="lf-action" disabled={busy || !canAuthor} onClick={() => void run(save)}>{ct('chatPage65')}</button><Consultation scope={scope} draft={row?.draft} dirty={dirty} onSource={() => go('source')} onProduction={() => go('production')}/></> :
                        ['play', 'memory-review', 'history'].includes(page[0]) ? (scope && row ? <Player project={row.project} worldGroupId={null} workspaceScope={scope} initialSessionId={sessionId} view={page[0] === 'history' ? 'history' : page[0] === 'memory-review' ? 'memory' : 'chat'} onSessionSelected={onSession}/> : <section className="lf-paper"><h3>{page[1]}</h3><p>{ct('chatPage66')}</p><button className="lf-action" onClick={() => go('library')}>{ct('chatPage67')}</button></section>) :
                            ['characters', 'scenes', 'media'].includes(page[0]) ? <Inspector scope={scope} productionId={productionId ?? row?.productionId ?? null} page={page[0]} onProduction={() => go('production')}/> :
                                <>{!scope ? <section className="lf-paper"><h3>{page[1]}</h3><p>{ct('chatPage68')}</p><button className="lf-action" onClick={() => go('vision')}>{ct('chatPage69')}</button></section> : row?.draft && !setup?.worldReleaseId ? <section className="lf-paper"><h3>{ct('chatPage70')}</h3><p>{ct('chatPage71')}</p><button className="lf-action lf-action-primary" onClick={() => go('source')}>{ct('chatPage72')}</button></section> : <>{!row?.project.productPlatformOptIns?.productProductionV3 && <section className="lf-paper"><h3>{ct('chatPage73')}</h3><p>{ct('chatPage74')}</p><button disabled={!canAuthor} className="lf-action" onClick={() => void run(async () => { await updateWorkspace(scope.projectId, { productPlatformOptIns: { ...row?.project.productPlatformOptIns, productProductionV3: true } }); })}>{ct('chatPage75')}</button></section>}<div className={`avg-production avg-production-${page[0]}`}><Studio embedded key={`${scope.workId}:${setup?.worldReleaseId}`} scope={scope} allowedProducts={PRODUCTS} initialProduct="character-interaction" chatSetup={setup} view={page[0] as 'confirm' | 'production' | 'review' | 'release'} initialProductionId={productionId ?? row?.productionId} onProductionSelected={onProduction} authorOptIn={row?.project.productPlatformOptIns?.productProductionV3 === true} onPreviewStarted={(_, n) => navigate(path('play', row, n))} onPublished={() => go('play')}/></div></>}{page[0] === 'release' && scope && <section className="lf-paper"><h3>{ct('chatPage76')}</h3><button className="lf-action" onClick={() => void run(async () => downloadJSON(await exportProjectJSON(scope.projectId), ct('chatPage77')))}>{ct('chatPage78')}</button></section>}</>}
 </Suspense></section></div></div></main></div>;
}
