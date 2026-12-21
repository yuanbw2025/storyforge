import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy } from "../../i18n/project-copy-react"
import { useLocation } from 'react-router';
import { clearCommunityRoomEntry, readCommunityRoomEntry } from '../../lib/community/room-entry';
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
  const copy = useProjectCopy()
  const location = useLocation();
  const key: unknown = location.state?.onlineHandoffKey;
  const roomEntry = readCommunityRoomEntry(key, scope, sessionId);
  const [usedRoom, setUsedRoom] = useState<{ key: string; sessionId: number; worldGroupId: number | null } | null>(null);
  const connectedHandoff = usedRoom?.key === key && usedRoom?.sessionId === sessionId ? usedRoom : null;
  const onlineHandoff = roomEntry?.handoff;
  const { projectId, worldId, workId } = scope ?? {};
  const selectedRoom = roomEntry ?? connectedHandoff;
  const roomKey = page === 'room' && !selectedRoom && scope && sessionId != null ? [projectId, worldId, workId, sessionId].join(':') : null;
  const [persistedRoom, setPersistedRoom] = useState<{ key: string; worldGroupId: number | null } | null>(null);
  const worldGroupId = selectedRoom ? selectedRoom.worldGroupId : persistedRoom?.key === roomKey ? persistedRoom.worldGroupId : null;
  const [releases, setReleases] = useState<ProductRelease[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useSfProjectMessageState('');
  useEffect(() => {
    if (!roomKey || sessionId == null) return;
    let active = true;
    void db.productRuntimeSessions.get(sessionId).then(session => {
      if (!active) return;
      const owned = session?.kind === 'ttrpg' && session.status !== 'archived' && session.projectId === projectId &&
        session.worldId === worldId && session.workId === workId;
      setPersistedRoom({ key: roomKey, worldGroupId: owned ? session.worldGroupId ?? null : null });
    }).catch(cause => {
      if (!active) return;
      setPersistedRoom({ key: roomKey, worldGroupId: null });
      setError(String(cause));
    });
    return () => { active = false; };
  }, [roomKey, sessionId, projectId, worldId, workId, setError]);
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
                title: copy.text('/source_d158b59434e66a4c65364419', { p0: r.label }),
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
        {roomKey && persistedRoom?.key !== roomKey ? <p role="status"><SfProjectMessage id="/source_8cb78e3e9cb1a66f2dc81479" /></p> : <TtrpgRuntimePanel
          key={`${scope.workId}:${sessionId ?? ""}`}
          project={project}
          worldGroupId={worldGroupId}
          workspaceScope={scope}
          initialSessionId={sessionId}
          initialOnlineHandoff={onlineHandoff}
          keepOnlineRoomOpen={Boolean(roomEntry || connectedHandoff)}
          onOnlineHandoffConsumed={() => {
            if (!roomEntry) return;
            setUsedRoom({ key: roomEntry.key, sessionId: roomEntry.sessionId, worldGroupId: roomEntry.worldGroupId });
            clearCommunityRoomEntry(roomEntry.key);
          }}
          authorPanel={
            page === "play"
              ? undefined
              : (page as "inventory" | "tabletop" | "room" | "history")
          }
          onSessionSelected={onSession}
        />}
      </div>
    </>
  );
}
