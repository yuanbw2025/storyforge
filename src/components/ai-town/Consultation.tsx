import { useTranslation } from '../../i18n'
import { productProductionText } from '../../i18n/product-production'
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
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
  const { lang } = useTranslation()
  const sfDisplayCopy = useSfDisplayCopy()
const LABELS:Record<string,string>={openingSituation:sfDisplayCopy.text("/source_68310ed501df00636514ade7"),qualityProfile:sfDisplayCopy.text("/source_23f011c0ebd497c56da60a9b"),playerRole:sfDisplayCopy.text('/source_7ce2ec01d363c98f273345ac'),playerName:sfDisplayCopy.text("/source_4a6ccb7f7bae667f35ec31db"),homeConcept:sfDisplayCopy.text("/source_f7107db329f699706994f650"),townTitle:sfDisplayCopy.text("/source_92c862d403384102bd46be39"),elapsedDays:sfDisplayCopy.text("/source_3b2b264510d8b47d71be4c12"),romance:sfDisplayCopy.text("/source_b9f3568e30ff55d8a1f66092"),residentTarget:sfDisplayCopy.text("/source_4c89dccb064f6aa23f238179"),majorLocationTarget:sfDisplayCopy.text("/source_c542b634c4a52d239277bc83"),actionsPerDay:sfDisplayCopy.text("/source_7457fff3bd3a953abf585c91"),offlineEnabled:sfDisplayCopy.text("/source_9c6b60043897d11a40cea8c3"),offlineMaximumDays:sfDisplayCopy.text("/source_daae049023494f6f563b423b"),resourceKeys:sfDisplayCopy.text('/source_daa6d02a55bc3de909f27179'),startingMoney:sfDisplayCopy.text("/source_0436f96285d5074686ab753b"),sharedProjectConcept:sfDisplayCopy.text("/source_70f259112c2c3e33e4eccd89"),portraits:sfDisplayCopy.text("/source_8797e8c0b84ba7fb0dd5fa81"),expressions:sfDisplayCopy.text("/source_c762ed73d49bee83bae7d83a"),locationCards:sfDisplayCopy.text("/source_0088ef57323d19c8d022c947"),ambientAudio:sfDisplayCopy.text("/source_52e81210f24c0a3533b1754a")}
const VALUES: Record<string, string> = {
  none: sfDisplayCopy.text("/source_5379ce2a8636484cd1072a8c"),
  "key-scenes": sfDisplayCopy.text("/source_072f374e0982daffc69c9bc8"),
  "music-sfx": sfDisplayCopy.text("/source_75da1a6367beaf3aeec8c98a"),
  prototype: productProductionText(lang, 'direction76'),
  internal: sfDisplayCopy.text('/source_d4beadf5c3a19ebdd6693f65'),
  "commercial-candidate": sfDisplayCopy.text("/source_42338d5ab6d8c21637bf20a0"),
}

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
                  <h4><SfProjectMessage3 id="/source_b759182aa16e08708bd19acb" /></h4>
                  <p>{t.question}</p>
                  <h4><SfProjectMessage3 id="/source_0dbe21a0ac82ac138d3f93ff" /></h4>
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
                      {VALUES[String(value)] || String(value) || <SfProjectMessage4 id="/source_04f59e5d1ad3abb61be7160b" />}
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
