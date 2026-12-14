import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useMemo, useState } from "react";
import { ImageIcon, Loader2, RefreshCw, Sparkles, XCircle } from "lucide-react";
import { useTtrpgMediaUrls } from "./useTtrpgMediaUrls";
import {
  cancelTtrpgRuntimeAssetRequestV1,
  readVisibleTtrpgRuntimeMediaRequestsV1,
  recoverTtrpgRuntimeMediaQueueV1,
  requestConfiguredTtrpgRuntimeAssetV1,
  retryConfiguredTtrpgRuntimeAssetRequestV1,
  type VisibleTtrpgRuntimeMediaRequestV1 as VisibleRequest,
} from "../../lib/ttrpg/runtime-media";
import type {
  ProductRuntimePackageV1,
  ProductRuntimeSourceV1,
  WorkspaceScope,
} from "../../lib/types";
import type { TtrpgViewerProjectionV1 } from "../../lib/ttrpg/viewer-projection";

type MediaProjection = NonNullable<TtrpgViewerProjectionV1["media"]>;



function requestKey(sessionId: number): string {
  return `runtime.${sessionId}.${Date.now().toString(36)}.${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

export default function TtrpgRuntimeMediaPanel(props: {
  sessionId: number;
  scope: WorkspaceScope;
  runtimePackage: ProductRuntimePackageV1;
  source: ProductRuntimeSourceV1;
  media: MediaProjection;
  viewerKey: string;
  disabled: boolean;
  publicPresentation?: boolean;
  onChanged: () => Promise<void>;
}) {
 const sfDisplayCopy=useSfDisplayCopy()
const KIND_LABELS: Record<MediaProjection["slots"][number]["kind"], string> = {
  scene: sfDisplayCopy.text("/source_bd7533862b4c778efd964816"),
  map: sfDisplayCopy.text("/source_41ab2e0ecbec6674679cf06c"),
  "character-portrait": sfDisplayCopy.text("/source_82d38587d720c0a1bb0e8823"),
  "character-expression": sfDisplayCopy.text("/source_fd348c0376af87cb8e0e7d05"),
  token: sfDisplayCopy.text("/source_ef9510066053dede77b4c235"),
  "item-icon": sfDisplayCopy.text("/source_e531643f63d70a737a3d2393"),
  handout: sfDisplayCopy.text("/source_87c6f4351e5cae86f1631a17"),
}
const STATUS_LABELS: Record<
  MediaProjection["slots"][number]["status"],
  string
> = {
  placeholder: sfDisplayCopy.text("/source_8e5b4482f1080a88ce3b6564"),
  queued: sfDisplayCopy.text("/source_d6f766f2adf532274a487ddd"),
  available: sfDisplayCopy.text("/source_4d99c976beb8827ecac5f423"),
  failed: sfDisplayCopy.text("/source_be5303a3d96fa17bcd075e0f"),
  cancelled: sfDisplayCopy.text('/source_1f09917d209d3af7bbcd9e65'),
}

  const sfProjectCopy = useSfProjectCopy()

  const [requests, setRequests] = useState<VisibleRequest[]>([]);
  const [promptAddition, setPromptAddition] = useState("");
  const [workingSlotKey, setWorkingSlotKey] = useState("");
  const [error, setError] = useSfProjectMessageState('');
  const onChanged = props.onChanged;

  const refreshRequests = useCallback(async () => {
    const rows = await readVisibleTtrpgRuntimeMediaRequestsV1({
      sessionId: props.sessionId,
      viewerKey: props.viewerKey,
    });
    setRequests(rows);
    return rows;
  }, [props.sessionId, props.viewerKey]);

  useEffect(() => {
    let cancelled = false;
    void refreshRequests().catch((cause) => {
      if (!cancelled)
        setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)));
    });
    return () => {
      cancelled = true;
    };
  }, [props.media.generatedCount, props.media.slots, refreshRequests, setError]);

  const urls = useTtrpgMediaUrls({ scope: props.scope, sessionId: props.sessionId,
    source: props.source, viewerKey: props.viewerKey, media: props.media });

  const pending = requests.some(
    (row) => row.status === "queued" || row.status === "generating",
  );
  useEffect(() => {
    if (!pending) return;
    const timer = window.setInterval(() => {
      void refreshRequests().then((rows) => {
        if (
          rows.every(
            (row) => row.status !== "queued" && row.status !== "generating",
          )
        ) {
          void onChanged();
        }
      });
    }, 1_500);
    return () => window.clearInterval(timer);
  }, [onChanged, pending, refreshRequests]);

  const processing = requests.some((row) => row.status === "generating");
  useEffect(() => {
    if (props.disabled || props.publicPresentation || !processing) return;
    let cancelled = false;
    async function recover() {
      try {
        if (await recoverTtrpgRuntimeMediaQueueV1({ sessionId: props.sessionId }) && !cancelled) {
          await refreshRequests();
          await onChanged();
        }
      } catch (cause) {
        if (!cancelled) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)));
      }
    }
    void recover();
    const timer = window.setInterval(() => void recover(), 30_000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [onChanged, processing, props.disabled, props.publicPresentation, props.sessionId, refreshRequests, setError]);

  const requestByKey = useMemo(
    () => new Map(requests.map((row) => [row.requestKey, row])),
    [requests],
  );
  const act = async (slotKey: string, action: () => Promise<unknown>) => {
    setWorkingSlotKey(slotKey);
    setError("");
    try {
      await action();
      await refreshRequests();
      await props.onChanged();
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)));
    } finally {
      setWorkingSlotKey("");
    }
  };

  return (
    <section
      className="rounded border border-border bg-bg-base p-4"
      data-testid="ttrpg-runtime-media-panel"
      aria-label={sfProjectCopy.text("/source_52585c024b6addf52ed4b4da")}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_e0e3bc8599e5add94cb32e15" params={{p0: (<ImageIcon className="h-4 w-4 text-accent" />)}} /></div>
          <p className="mt-1 max-w-3xl text-xs leading-5 text-text-muted">
            <SfProjectMessage id="/source_6f392a827ddfeca720c07f66" /></p>
        </div>
        <div className="rounded bg-bg-surface px-3 py-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_348cbac54498ddb3460dba1a" params={{p0: (props.media.generatedCount), p1: (" "), p2: (props.media.maximumGeneratedAssets)}} /></div>
      </div>
      {!props.publicPresentation && <label className="mt-3 grid gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_1feb246cf416e570094cbb0a" params={{p0: (<input
          value={promptAddition}
          onChange={(event) => setPromptAddition(event.target.value)}
          maxLength={4000}
          placeholder={sfProjectCopy.text("/source_2a65f303478003dd178dfeab")}
          className="rounded border border-border bg-bg-surface px-3 py-2 text-xs text-text-primary"
        />)}} /></label>}
      {!props.publicPresentation && error && <p className="mt-2 text-xs text-danger">{error}</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {props.media.slots.map((slot) => {
          const row = slot.requestKey
            ? requestByKey.get(slot.requestKey)
            : undefined;
          const working = workingSlotKey === slot.slotKey;
          const url = urls[slot.slotKey];
          return (
            <article
              key={slot.slotKey}
              className="overflow-hidden rounded border border-border bg-bg-surface"
            >
              <div className="aspect-[3/2] bg-bg-hover">
                {url ? (
                  <img
                    src={url}
                    alt={slot.altText}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center">
                    {row?.status === "generating" || (slot.status === "queued" && !row?.hasUnresolvedAttempt) ? (
                      <Loader2 className="h-6 w-6 animate-spin text-accent" />
                    ) : (
                      <ImageIcon className="h-6 w-6 text-text-muted" />
                    )}
                    <p className="line-clamp-4 text-[10px] leading-4 text-text-muted">
                      {slot.fallbackText}
                    </p>
                  </div>
                )}
              </div>
              <div className="p-3">
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-xs text-text-primary">
                    {KIND_LABELS[slot.kind]}
                  </strong>
                  <span
                    className={`text-[9px] ${slot.status === "failed" ? "text-danger" : slot.status === "available" ? "text-success" : "text-text-muted"}`}
                  >
                    {url
                      ? slot.runtimeAsset ? <SfProjectMessage2 id="/source_489176e534fadb0de9c51345" /> : <SfProjectMessage2 id="/source_2cb0fcaf06cf754e65928dc2" />
                      : row?.status === "generating"
                      ? <SfProjectMessage2 id="/source_969ef41f7e5bf3a8b5c80c2c" />
                      : row?.hasUnresolvedAttempt && slot.status !== "cancelled" ? <SfProjectMessage2 id="/source_400d8fa7bdd9dfb63b5798d6" />
                      : STATUS_LABELS[slot.status]}
                  </span>
                </div>
                <p
                  className="mt-1 truncate text-[9px] text-text-muted"
                  title={slot.slotKey}
                >
                  {slot.slotKey}
                </p>
                {slot.lastErrorCode && (
                  <p className="mt-1 text-[10px] text-danger"><SfProjectMessage id="/source_97cca60ab3ac9ad5395c8077" params={{p0: (slot.lastErrorCode)}} /></p>
                )}
                {!props.publicPresentation && row?.hasUnresolvedAttempt && (
                  <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_1fbcdf595ab42e394a61eeed" /></p>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {!url && (slot.status === "placeholder" ||
                    slot.status === "cancelled") && (
                    <button
                      disabled={
                        props.disabled ||
                        working ||
                        props.media.generatedCount >=
                          props.media.maximumGeneratedAssets
                      }
                      onClick={() =>
                        void act(slot.slotKey, () =>
                          requestConfiguredTtrpgRuntimeAssetV1({
                            sessionId: props.sessionId,
                            viewerKey: props.viewerKey,
                            slotKey: slot.slotKey,
                            requestKey: requestKey(props.sessionId),
                            promptAddition,
                            onSettled: async () => {
                              await refreshRequests();
                              await props.onChanged();
                            },
                          }),
                        )
                      }
                      className="rounded bg-accent px-2 py-1 text-[10px] text-white disabled:opacity-40"
                    ><SfProjectMessage id="/source_3d8ba9fb8719432e3f1d8ce2" params={{p0: (<Sparkles className="mr-1 inline h-3 w-3" />)}} /></button>
                  )}
                  {row && ((slot.status === "failed" && row.canRetry) ||
                    (slot.status === "queued" && row.canResume)) && (
                      <button
                        disabled={props.disabled || working}
                        onClick={() =>
                          void act(slot.slotKey, () =>
                            retryConfiguredTtrpgRuntimeAssetRequestV1({
                              requestId: row.id!,
                              viewerKey: props.viewerKey,
                              onSettled: async () => {
                                await refreshRequests();
                                await props.onChanged();
                              },
                            }),
                          )
                        }
                        className="rounded border border-border px-2 py-1 text-[10px] text-text-secondary disabled:opacity-40"
                      >
                        <RefreshCw className="mr-1 inline h-3 w-3" />
                        {row.canResume ? <SfProjectMessage2 id="/source_8f56d4582e974bd868549e88" /> : <SfProjectMessage2 id="/source_4777a0b9a459ee2151f15877" params={{p0: (`${(row.attemptCount)}`), p1: (`${(row.maximumAttempts)}`)}} />}
                      </button>
                    )}
                  {(row?.status === "queued" || slot.status === "failed") &&
                    row && (
                      <button
                        disabled={props.disabled || working}
                        onClick={() =>
                          void act(slot.slotKey, () =>
                            cancelTtrpgRuntimeAssetRequestV1({
                              requestId: row.id!,
                              viewerKey: props.viewerKey,
                            }),
                          )
                        }
                        className="rounded border border-danger/40 px-2 py-1 text-[10px] text-danger disabled:opacity-40"
                      ><SfProjectMessage id="/source_6ca323c058497231b4d39cc1" params={{p0: (<XCircle className="mr-1 inline h-3 w-3" />)}} /></button>
                    )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {!props.media.slots.length && (
        <p className="mt-3 text-xs text-text-muted">
          <SfProjectMessage id="/source_f83ee01593a0c033afa52d2d" /></p>
      )}
    </section>
  );
}
