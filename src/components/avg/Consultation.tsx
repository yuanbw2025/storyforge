import { productProductionMessage as notice, type ProductProductionKey, type ProductProductionUiText } from '../../i18n/product-production'
import { ProductProductionNotice, useProductProductionText } from '../product/ProductProductionNotice'
import { assertCurrentProductEntryV1, evaluateCurrentProductEntryV1 } from '../../lib/product/product-catalog'
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import type { WorkspaceScope } from "../../lib/types";
import type {
  AvgAuthoringDraftV1,
  AvgAuthoringSettingsV1,
} from "../../lib/avg/authoring-contract";
import { consultAvgV1 } from "../../lib/avg/consultation";
import { archiveAvgConversationV1,type AvgConversationTurnV1 } from "../../lib/avg/draft-service";
import { useAIConfigStore } from "../../stores/ai-config";
import { isAIConfigReady } from "../../lib/ai/config-readiness";
import { readLatestVerifiedAgentRunCheckpointV1 } from "../../lib/agent/run/checkpoint";
const LABELS: Record<string, ProductProductionKey> = {
  playerRole: 'direction60',
  openingSituation: 'direction61',
  experience: 'direction62',
  aspectRatio: 'direction63',
  targetPlayMinutes: 'direction64',
  targetEndingCount: 'direction65',
  routes: 'direction66',
  variables: 'direction67',
  endings: 'direction68',
  choiceBoundaries: 'direction69',
  visualLevel: 'direction70',
  audioLevel: 'direction71',
  qualityProfile: 'direction72',
};
const VALUES: Record<string, ProductProductionKey> = {
  none: 'direction73',
  "key-scenes": 'direction74',
  "music-sfx": 'direction75',
  prototype: 'direction76',
  internal: 'direction77',
  "commercial-candidate": 'direction78',
};
export default function Consultation({
  scope,
  draft,
  onConfirm,
  onSource,
}: {
  scope: WorkspaceScope | null;
  draft?: AvgAuthoringDraftV1;
  settings: AvgAuthoringSettingsV1;
  onConfirm: (value: AvgAuthoringSettingsV1) => void;
  onSource: () => void;
}) {
  const { lang, productText } = useProductProductionText()
  const canAuthor = evaluateCurrentProductEntryV1('upper.avg').enterable
  const config = useAIConfigStore((s) => s.config);
  const [question, setQuestion] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<ProductProductionUiText>(""),
    [recovered, setRecovered] = useState<AvgConversationTurnV1 | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const turns = draft
    ? (JSON.parse(draft.conversationJson) as AvgConversationTurnV1[])
    : [];
  const send = async () => {
    if (!scope || busy) return;
    setBusy(true);
    setError("");
    controller.current = new AbortController();
    try {
      assertCurrentProductEntryV1('upper.avg')
      await consultAvgV1({
        scope,
        question,
        config,
        locale: lang,
        signal: controller.current.signal,
      });
      setQuestion(current => current === question ? "" : current);
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setBusy(false);
    }
  };
  const candidate = recovered ?? [...turns].reverse().find((t) => !t.archived&&t.settings);
  return (
    <div className="avg-consult">
      {!canAuthor && <p role="status">{productText('direction79')}</p>}
      <section className="lf-paper">
        <h3>{productText('direction80')}</h3>
        <p>
          {productText('direction81')}</p>
        {!scope || !draft ? (
          <p>{productText('direction82')}</p>
        ) : (
          <>
            {!draft.worldReleaseId && (
              <button className="lf-action" onClick={onSource}>
                {productText('direction83')}</button>
            )}
            <button className="lf-action" disabled={busy||!turns.some(t=>!t.archived)} onClick={()=>void archiveAvgConversationV1(scope,draft.revision).then(()=>setRecovered(null)).catch(e=>setError(e instanceof Error ? e : new Error(String(e))))}>{productText('direction84')}</button>
            {turns.some(t=>t.archived)&&<details><summary>{productText('direction85')}</summary>{turns.filter(t=>t.archived).map(t=><article key={t.id}><p>{t.question}</p><p>{t.answer}</p>{t.error && <ProductProductionNotice value={t.error} failure />}</article>)}</details>}
            <div className="avg-messages">
              {turns.filter(t=>!t.archived).map((t) => (
                <article key={t.id}>
                  <h4>{productText('direction86')}</h4>
                  <p>{t.question}</p>
                  <h4>{productText('direction87')}</h4>
                  {t.error && !t.answer ? <ProductProductionNotice value={t.error} failure /> : <p>{t.answer || productText('direction88')}</p>}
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
                                r.resumePayload as AvgConversationTurnV1,
                              );
                            else
                              setError(notice('direction89'));
                          })
                          .catch((e) => setError(e instanceof Error ? e : new Error(String(e))))
                      }
                    >
                      {productText('direction90')}</button>
                  )}
                </article>
              ))}
            </div>
            <label>
              {productText('direction91')}<textarea disabled={!canAuthor}
                aria-label={productText('direction92')}
                value={question}
                maxLength={5000}
                onChange={(e) => setQuestion(e.target.value)}
              />
            </label>
            {!isAIConfigReady(config) && (
              <p>
                {productText('direction93')}<Link to="/home/settings">{productText('direction94')}</Link>
              </p>
            )}
            <div className="avg-actions">
              <button
                className="lf-action lf-action-primary"
                disabled={busy || !canAuthor || !question.trim() || !isAIConfigReady(config)}
                onClick={() => void send()}
              >
                {busy ? productText('direction95') : productText('direction96')}
              </button>
              {busy && (
                <button
                  className="lf-action"
                  onClick={() => controller.current?.abort()}
                >
                  {productText('direction97')}</button>
              )}
            </div>
          </>
        )}
        {error && <ProductProductionNotice value={error} failure />}
      </section>
      <aside className="lf-paper">
        <h3>{productText('direction98')}</h3>
        {candidate?.settings ? (
          <>
            <p>{candidate.answer}</p>
            <dl>
              {Object.entries(candidate.settings)
                .filter(([key]) => key !== "version")
                .map(([key, value]) => (
                  <div key={key}>
                    <dt>{productText(LABELS[key])}</dt>
                    <dd>
                      {['visualLevel', 'audioLevel', 'qualityProfile'].includes(key) && VALUES[String(value)] ? productText(VALUES[String(value)]) : typeof value === 'number' ? value.toLocaleString(lang) : String(value) || productText('direction99')}
                    </dd>
                  </div>
                ))}
            </dl>
            <button
              className="lf-action lf-action-primary"
              disabled={busy || !canAuthor}
              onClick={() => onConfirm(candidate.settings!)}
            >
              {productText('direction100')}</button>
          </>
        ) : (
          <p>{productText('direction101')}</p>
        )}
      </aside>
    </div>
  );
}
