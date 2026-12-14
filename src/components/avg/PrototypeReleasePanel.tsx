import {ProjectCopyText as SfFeedbackText, captureProjectCopyParameter as captureSfFeedbackParameter} from "../../i18n/project-copy-value"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProductBuildRecordV1, WorkspaceScope } from '../../lib/types';
import { listCompletedProductBuildPlaythroughsV1, readLatestProductBuildMainRouteGateV1, readLatestProductMediaRuntimeGateV1, recordProductBuildMainRoutePlaythroughV1 } from '../../lib/product-production/quality-receipts';
import { prepareProductProductionAdoption, publishProductProductionBuild } from '../../lib/product-production/adoption';
import { scanAvgPrototypeMediaV1 } from '../../lib/avg/prototype-media-scan';
import { createProductRuntimeInstance } from '../../lib/product/runtime-instances';
function browserEnvironment() { return { browserName: 'browser', browserVersion: navigator.userAgent, platform: navigator.platform || 'unknown', viewport: { width: Math.max(1, innerWidth), height: Math.max(1, innerHeight) } }; }
async function readEvidence(scope: WorkspaceScope, buildId: number) {
    const [sessions, route, media] = await Promise.all([listCompletedProductBuildPlaythroughsV1({ scope, productBuildId: buildId }), readLatestProductBuildMainRouteGateV1({ scope, productBuildId: buildId }), readLatestProductMediaRuntimeGateV1({ scope, productBuildId: buildId })]);
    return { sessions, route, media };
}
export default function PrototypeReleasePanel({ scope, productionId, build, disabled, writesEnabled, onChanged, onStarted, onBusyChange }: {
    scope: WorkspaceScope;
    productionId: number;
    build: ProductBuildRecordV1;
    disabled: boolean;
    writesEnabled: boolean;
    onChanged: () => Promise<void>;
    onStarted: (sessionId: number) => void;
    onBusyChange: (busy: boolean) => void;
}) {
  const sfProjectCopy = useSfProjectCopy()

    const [evidence, setEvidence] = useState<Awaited<ReturnType<typeof readEvidence>> | null>(null), [sessionId, setSessionId] = useState<number | null>(null);
    const [confirmed, setConfirmed] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useSfProjectMessageState(''), [notice, setNotice] = useSfProjectMessageState('');
    const [progress, setProgress] = useSfProjectMessageState(''), [prepared, setPrepared] = useState<Awaited<ReturnType<typeof prepareProductProductionAdoption>> | null>(null), [publishConfirmed, setPublishConfirmed] = useState(false);
    const generation = useRef(0), operation = useRef(false), abort = useRef<AbortController | null>(null);
    const refresh = useCallback(async () => { const token = ++generation.current; const next = await readEvidence(scope, build.id!); if (token === generation.current) {
        setEvidence(next);
        setSessionId(current => next.sessions.some(row => row.sessionId === current) ? current : next.sessions[0]?.sessionId ?? null);
    } }, [scope, build.id]);
    useEffect(() => { const requests = generation; void refresh().catch(cause => setError(preserveSfProjectMessage(cause, String(cause), "string"))); return () => { ++requests.current; }; }, [refresh, build.stateRevision, setError]);
    useEffect(() => () => { abort.current?.abort(); }, [scope, build.id, build.previewHash]);
    const run = async (task: (signal: AbortSignal) => Promise<void>) => {
        if (operation.current)
            return;
        operation.current = true;
        setBusy(true);
        onBusyChange(true);
        setError('');
        setNotice('');
        setProgress('');
        const controller = new AbortController();
        abort.current = controller;
        try {
            await task(controller.signal);
        }
        catch (cause) {
            if (!controller.signal.aborted)
                setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)));
        }
        finally {
            operation.current = false;
            setBusy(false);
            onBusyChange(false);
        }
    };
    const locked = busy || disabled, writeLocked = locked || !writesEnabled, released = build.releasedProductReleaseId != null;
    const invalidateReview = () => { setPrepared(null); setPublishConfirmed(false); };
    return <section aria-label={sfProjectCopy.text("/source_686c2ac85b32bd25d32872f6")} className="avg-assembly-candidate"><h4><SfProjectMessage id="/source_686c2ac85b32bd25d32872f6" /></h4>
    <p><SfProjectMessage id="/source_26a6746264a06a759dc87498" /></p>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}{progress && <p role="status">{progress}</p>}
    {!released && <>
      <button className="lf-action" disabled={locked} onClick={() => void run(async () => { invalidateReview(); await refresh(); setNotice(new SfProjectCopyText("/source_d39a0a870ebbdfcba624cb02", '已重新读取当前预览的完整试玩与验收结果。')); })}><SfProjectMessage id="/source_f461ab16817d21333185c787" /></button>
      <label><SfProjectMessage id="/source_0fcf4e92f8f6f3d05ddbdfe8" params={{p0: (<select disabled={locked} value={sessionId ?? ''} onChange={event => { setSessionId(event.target.value ? Number(event.target.value) : null); setConfirmed(false); }}><option value=""><SfProjectMessage2 id="/source_b6ed7d2b8d853d68a155cd56" /></option>{evidence?.sessions.map(session => <option value={session.sessionId} key={session.sessionId}><SfProjectMessage id="/source_51429212eecc7c66ec124778" params={{p0: (session.sessionId), p1: (session.endingKey), p2: (session.choiceCount)}} /></option>)}</select>)}} /></label>
      {!evidence?.sessions.length && <p><SfProjectMessage id="/source_a1a9d6415909289bb8dd9edd" /></p>}
      <label><SfProjectMessage id="/source_761e4ea5bbb5eba64413dbfa" params={{p0: (<input type="checkbox" checked={confirmed} disabled={writeLocked || !sessionId} onChange={event => setConfirmed(event.target.checked)}/>)}} /></label>
      <button className="lf-action" disabled={writeLocked || !confirmed || !sessionId} onClick={() => void run(async () => { invalidateReview(); await recordProductBuildMainRoutePlaythroughV1({ scope, productBuildId: build.id!, productRuntimeSessionId: sessionId!, authorConfirmation: 'author-confirmed-main-route', environment: browserEnvironment() }); await refresh(); await onChanged(); setNotice(new SfProjectCopyText("/source_eb7268489e74ca359bd5156a", '准确预览路线已确认，原试玩存档继续保留。')); })}><SfProjectMessage id="/source_1956fed088e7657386bcd21e" /></button>
      <button className="lf-action" disabled={writeLocked} onClick={() => void run(async (signal) => { invalidateReview(); const gate = await scanAvgPrototypeMediaV1({ scope, buildId: build.id!, expectedPreviewHash: build.previewHash, environment: browserEnvironment(), signal, onProgress: (done, total) => setProgress(new SfFeedbackText('/source_2c5d6d990470cb28a20f2a8b', `全目录媒资解码 ${done} / ${total}`, { p0: done, p1: total })) }); await refresh(); await onChanged(); setNotice(gate ? gate.evidence.passed ? new SfFeedbackText("/source_46d999ac91e2374632be6a0e", '全部冻结媒资已实际解码。') : new SfFeedbackText("/source_9b4ebe54d22e6f05243276db", '部分媒资解码失败，已保存失败结果；请修复来源后重新验收。') : new SfFeedbackText("/source_98aaa2efa3d82ff6184e10a5", '此预览没有媒资，无需解码验收。')); })}><SfProjectMessage id="/source_f894ea18500bbad4048c54d0" /></button>
      <p><SfProjectMessage id="/source_88385d1e670ceea04730f331" params={{p0: (evidence?.route?.gateReceipt.status === 'passed' ? getSfHelperCopy().text("/source_d91004e5dddcc3c956e39b25") : getSfHelperCopy().text("/source_c4e96b245697f14155716ed5")), p1: (evidence?.media ? evidence.media.evidence.passed ? getSfHelperCopy().text("/source_636e01e0493f5a9244c19d01") : getSfHelperCopy().text("/source_18c9e97fd010fbaf74c504c2") : getSfHelperCopy().text("/source_4ed4625d3c25e5e02a584d5e"))}} /></p>
      <button className="lf-action" disabled={writeLocked} onClick={() => void run(async () => {
        invalidateReview(); setProgress(new SfFeedbackText('/source_5116d89bbda8ac674f85be43', '正在核对预览和素材，请稍候。'));
        try { const next = await prepareProductProductionAdoption({ scope, productionId }); setPrepared(next); setNotice(new SfProjectCopyText("/source_2ef86a5216f111a0056a25e8", '本地原型版本已准备，请核对后保存。')); }
        finally { setProgress(''); }
      })}><SfProjectMessage id="/source_7f0bcc4c8f0f299b1a524cb0" /></button>
      {prepared && <div><p><SfProjectMessage id="/source_981e2bdfd27957b0ecea1257" params={{p0: (prepared.intent.buildNumber), p1: (prepared.releaseVersion), p2: (prepared.mediaAssetKeys.length)}} /></p><p><SfProjectMessage id="/source_0964652bcc39598796e8104d" params={{p0: (build.previewHash.slice(0, 12)), p1: (prepared.adoptionIntentHash.slice(0, 12))}} /></p>
        <label><SfProjectMessage id="/source_e2c8c43695301f99bbefae23" params={{p0: (<input type="checkbox" disabled={writeLocked} checked={publishConfirmed} onChange={event => setPublishConfirmed(event.target.checked)}/>)}} /></label>
        <button className="lf-action" disabled={writeLocked || !publishConfirmed} onClick={() => void run(async () => { const receipt = await publishProductProductionBuild({ scope, productionId, command: { type: 'publish', commandId: `avg.prototype.publish.${crypto.randomUUID()}`, expectedStateRevision: prepared.intent.expectedStateRevision, buildNumber: prepared.intent.buildNumber, expectedManifestHash: prepared.intent.manifestHash, adoptionIntentHash: prepared.adoptionIntentHash } }); invalidateReview(); await onChanged(); setNotice(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_5fa4ddc2417965fcee3d7ad2", `本地原型 v${sfFeedbackP0} 已保存。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(receipt.releaseVersion))); })}><SfProjectMessage id="/source_a31d4902fdbb4a95ae0978fa" /></button>
      </div>}
    </>}
    {released && <><p><SfProjectMessage id="/source_e0e75989cadbc36f4051b29d" /></p><button className="lf-action" disabled={locked} onClick={() => void run(async signal => { const session = await createProductRuntimeInstance({ scope, kind: 'avg', title: '本地原型新存档', productSource: { kind: 'release', productReleaseId: build.releasedProductReleaseId! } }); if (!signal.aborted) onStarted(session.id!); })}><SfProjectMessage id="/source_556c0ddb69a4dfd8501044c4" /></button></>}
  </section>;
}
