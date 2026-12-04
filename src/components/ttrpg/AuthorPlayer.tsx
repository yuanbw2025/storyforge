import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useLocation } from 'react-router';
import type { OnlineRoomJoinHandoffV1 } from '../../lib/online/http-transport';
import { useEffect, useState } from "react";
import type { Project, WorkspaceScope, ProductRelease } from "../../lib/types";
import { db } from "../../lib/db/schema";
import { createProductRuntimeInstanceFromSource } from "../../lib/product/runtime-instances";
import TtrpgRuntimePanel from "./TtrpgRuntimePanel";
import TtrpgCommunityPage from "../../pages/TtrpgCommunityPage";
export default function AuthorPlayer({
  scope,
  project,
  sessionId,
  page,
  onSession,
}: {
  scope: WorkspaceScope | null;
  project?: Project;
  sessionId: number | null;
  page: string;
  onSession: (id: number) => void;
}) {
  const location = useLocation();
  const [onlineHandoff, setOnlineHandoff] = useState<OnlineRoomJoinHandoffV1 | null>(location.state?.onlineHandoff ?? null);
  const [releases, setReleases] = useState<ProductRelease[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useSfProjectMessageState('');
  useEffect(() => {
    let active = true;
    setReleases([]);
    if (scope)
      void db.productReleases
        .where("workId")
        .equals(scope.workId)
        .filter(
          (r) => r.projectId === scope.projectId && r.productType === "ttrpg",
        )
        .toArray()
        .then((v) => {
          if (active) setReleases(v);
        })
        .catch((e) => {
          if (active) setError(preserveSfProjectMessage(e, String(e), "string"));
        });
    return () => {
      active = false;
    };
  }, [scope, setError]);
  if (!scope || !project)
    return (
      <>
        <section className="lf-paper">
          <h3><SfProjectMessage id="/source_dd19c271323341d81cad647a" /></h3>
          <p>
            <SfProjectMessage id="/source_380aeb76333dd5ef196ca949" /></p>
        </section>
        <TtrpgCommunityPage embedded />
      </>
    );
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <section className="lf-paper">
        <h3><SfProjectMessage id="/source_b1586c3d2a4cd6726e804695" /></h3>
        <p><SfProjectMessage id="/source_6e441862387b9be53fe34680" /></p>
        {releases.map((r) => (
          <button
            key={r.id}
            className="lf-action"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              setError("");
              void createProductRuntimeInstanceFromSource({
                scope,
                source: { kind: "release", productReleaseId: r.id! },
                title: `${r.label} · 新团局`,
              })
                .then((s) => onSession(s.id!))
                .catch((e) => setError(preserveSfProjectMessage(e, String(e), "string")))
                .finally(() => setBusy(false));
            }}
          ><SfProjectMessage id="/source_52cb834c0774976a3a592217" params={{p0: (r.label), p1: (r.version)}} /></button>
        ))}
        {!releases.length && (
          <p><SfProjectMessage id="/source_86617e367931dc5476c5ee57" /></p>
        )}
      </section>
      <div className="ttrpg-runtime">
        <TtrpgRuntimePanel
          key={`${scope.workId}:${sessionId ?? ""}`}
          project={project}
          worldGroupId={null}
          workspaceScope={scope}
          initialSessionId={sessionId}
          initialOnlineHandoff={onlineHandoff}
          onOnlineHandoffConsumed={() => setOnlineHandoff(null)}
          authorPanel={
            page === "play"
              ? undefined
              : (page as "inventory" | "tabletop" | "room" | "history")
          }
          onSessionSelected={onSession}
        />
      </div>
    </>
  );
}
