import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { assertCurrentProductEntryV1, evaluateCurrentProductEntryV1 } from '../../lib/product/product-catalog'
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import type { WorkspaceScope } from "../../lib/types";
import type {
  AiTownAuthoringDraftV1,
  AiTownAuthoringSettingsV1,
} from "../../lib/ai-town/authoring-contract";
import { consultAiTownV1 } from "../../lib/ai-town/consultation";
import { archiveAiTownConversationV1,type AiTownConversationTurnV1 } from "../../lib/ai-town/authoring-service";
import { useAIConfigStore } from "../../stores/ai-config";
import { isAIConfigReady } from "../../lib/ai/config-readiness";
import { readLatestVerifiedAgentRunCheckpointV1 } from "../../lib/agent/run/checkpoint";
const LABELS:Record<string,string>={openingSituation:'生活愿景',qualityProfile:'制作质量',playerRole:'玩家身份',playerName:'玩家称呼',homeConcept:'住所',townTitle:'小镇名',elapsedDays:'结局后天数',romance:'恋爱边界',residentTarget:'居民数量',majorLocationTarget:'地点数量',actionsPerDay:'每天行动',offlineEnabled:'离线推进',offlineMaximumDays:'离线天数上限',resourceKeys:'资源',startingMoney:'初始货币',sharedProjectConcept:'共同目标',portraits:'立绘',expressions:'表情',locationCards:'地点画面',ambientAudio:'环境音'};
const VALUES: Record<string, string> = {
  none: "不使用",
  "key-scenes": "关键画面",
  "music-sfx": "音乐与音效",
  prototype: "原型",
  internal: "内部评审",
  "commercial-candidate": "商业候选",
};
export default function Consultation({
  scope,
  draft,
  onConfirm,
  onSource,
}: {
  scope: WorkspaceScope | null;
  draft?: AiTownAuthoringDraftV1;
  settings: AiTownAuthoringSettingsV1;
  onConfirm: (value: AiTownAuthoringSettingsV1) => void;
  onSource: () => void;
}) {
  const sfProjectCopy = useSfProjectCopy()

  const canAuthor = evaluateCurrentProductEntryV1('upper.ai-town').enterable
  const config = useAIConfigStore((s) => s.config);
  const [question, setQuestion] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useSfProjectMessageState(''),
    [recovered, setRecovered] = useState<AiTownConversationTurnV1 | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const turns = draft
    ? (JSON.parse(draft.conversationJson) as AiTownConversationTurnV1[])
    : [];
  const send = async () => {
    if (!scope || busy) return;
    setBusy(true);
    setError("");
    controller.current = new AbortController();
    try {
      assertCurrentProductEntryV1('upper.ai-town')
      await consultAiTownV1({
        scope,
        question,
        config,
        signal: controller.current.signal,
      });
      setQuestion("");
    } catch (e) {
      setError(preserveSfProjectMessage(e, String(e), "string"));
    } finally {
      setBusy(false);
    }
  };
  const candidate = recovered ?? [...turns].reverse().find((t) => !t.archived&&t.settings);
  return (
    <div className="avg-consult">
      {!canAuthor && <p role="status"><SfProjectMessage2 id="/source_913a02cb77eebe0a8cc8fca7" /></p>}
      <section className="lf-paper">
        <h3><SfProjectMessage id="/source_ed35e8430b971c072917a478" /></h3>
        <p>
          <SfProjectMessage id="/source_6e57c9d844adab5324a6996a" /></p>
        {!scope || !draft ? (
          <p><SfProjectMessage2 id="/source_22b005d785652fdd20b8d5d0" /></p>
        ) : (
          <>
            {!draft.worldReleaseId && (
              <button className="lf-action" onClick={onSource}>
                <SfProjectMessage2 id="/source_d93bfb2963a45d0648c62dab" /></button>
            )}
            <button className="lf-action" disabled={busy||!turns.some(t=>!t.archived)} onClick={()=>void archiveAiTownConversationV1(scope,draft.revision).then(()=>setRecovered(null)).catch(e=>setError(preserveSfProjectMessage(e, String(e), "string")))}><SfProjectMessage2 id="/source_68b692355984b95db9fb0ff0" /></button>
            {turns.some(t=>t.archived)&&<details><summary><SfProjectMessage2 id="/source_fff988145349480271815638" /></summary>{turns.filter(t=>t.archived).map(t=><article key={t.id}><p>{t.question}</p><p>{t.answer||t.error}</p></article>)}</details>}
            <div className="avg-messages">
              {turns.filter(t=>!t.archived).map((t) => (
                <article key={t.id}>
                  <h4>你</h4>
                  <p>{t.question}</p>
                  <h4>主 Agent</h4>
                  <p>
                    {t.answer ||
                      t.error ||
                      <SfProjectMessage2 id="/source_effba6eee85cfdecec764763" />}
                  </p>
                  {t.runId && !t.answer && (
                    <button
                      className="lf-action"
                      onClick={() =>
                        void readLatestVerifiedAgentRunCheckpointV1(
                          scope,
                          t.runId!,
                        )
                          .then((r) => {
                            if (r?.resumePayload)
                              setRecovered(
                                r.resumePayload as AiTownConversationTurnV1,
                              );
                            else
                              setError(new SfProjectCopyText("/source_9c409e604e2f1bea88996550", "没有完成的候选，请重新发送本轮问题。"));
                          })
                          .catch((e) => setError(preserveSfProjectMessage(e, String(e), "string")))
                      }
                    >
                      <SfProjectMessage2 id="/source_48848516d8e634a4c3ac84ca" /></button>
                  )}
                </article>
              ))}
            </div>
            <label><SfProjectMessage id="/source_f691aadaeb1729cf97dbae2d" params={{p0: (<textarea disabled={!canAuthor}
                aria-label={sfProjectCopy.text("/source_2c36d06e1febae2766420d72")}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />)}} /></label>
            {!isAIConfigReady(config) && (
              <p><SfProjectMessage id="/source_28044d7af79be36e09930e48" params={{p0: (<Link to="/home/settings"><SfProjectMessage2 id="/source_57eff2a7cc96788ea11791c9" /></Link>)}} /></p>
            )}
            <div className="avg-actions">
              <button
                className="lf-action lf-action-primary"
                disabled={busy || !canAuthor || !question.trim() || !isAIConfigReady(config)}
                onClick={() => void send()}
              >
                {busy ? <SfProjectMessage2 id="/source_3439d231211ab29726885f5c" /> : <SfProjectMessage2 id="/source_23f2bda03bd53f9ef78d0060" />}
              </button>
              {busy && (
                <button
                  className="lf-action"
                  onClick={() => controller.current?.abort()}
                >
                  <SfProjectMessage2 id="/source_69076ce75184ec551579d5ac" /></button>
              )}
            </div>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
      <aside className="lf-paper">
        <h3><SfProjectMessage2 id="/source_b2329994e52c786fc84c45e5" /></h3>
        {candidate?.settings ? (
          <>
            <p>{candidate.answer}</p>
            <dl>
              {Object.entries({...candidate.settings.town,openingSituation:candidate.settings.openingSituation,qualityProfile:candidate.settings.qualityProfile})
                .filter(([key]) => key !== "version")
                .map(([key, value]) => (
                  <div key={key}>
                    <dt>{LABELS[key]}</dt>
                    <dd>
                      {VALUES[String(value)] || String(value) || "尚未填写"}
                    </dd>
                  </div>
                ))}
            </dl>
            <button
              className="lf-action lf-action-primary"
              disabled={busy || !canAuthor}
              onClick={() => onConfirm(candidate.settings!)}
            >
              <SfProjectMessage2 id="/source_cde0d57547967899b79c5ac0" /></button>
          </>
        ) : (
          <p><SfProjectMessage2 id="/source_37e3617805ff3112d5975fee" /></p>
        )}
      </aside>
    </div>
  );
}
