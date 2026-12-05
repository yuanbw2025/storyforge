import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useState } from 'react'
import { readTtrpgOpenTableHistoricalResponseV1, type TtrpgOpenTableInputV1 } from '../../lib/ttrpg/open-table-service'
import type { TtrpgOpenHistoricalResponseV1 } from '../../lib/ttrpg/open-imported-response'
/** Owner-scoped display only. The parent keys it by viewer, Instance and current sequence. */
export default function TtrpgOpenHistoricalResponses(props: {
  input: TtrpgOpenTableInputV1; entries: Array<{ runId: number; requestKey: string; purpose: string }>;
  busy: boolean; perform: (job: () => Promise<void>) => Promise<void>
}) {
  const sfProjectCopy = useSfProjectCopy()

  const [historicalResponse, setHistoricalResponse] = useState<TtrpgOpenHistoricalResponseV1 | null>(null)
  const { busy, perform } = props
  if (!props.entries.length) return null
  return (
      <section className="sf-open-table-card" aria-label={sfProjectCopy.text("/source_fbfe97aeba0c9d59691fd281")}><h2><SfProjectMessage id="/source_fbfe97aeba0c9d59691fd281" /></h2>
        <p><SfProjectMessage id="/source_4d19ec7ec6ab84c76f060413" /></p>
        {props.entries.map(saved => <button key={saved.requestKey} disabled={busy} onClick={() => void perform(async () => {
          const response = await readTtrpgOpenTableHistoricalResponseV1({ ...props.input, runId: saved.runId, requestKey: saved.requestKey });setHistoricalResponse(response)
        })}><SfProjectMessage id="/source_513f375eff9fffed98c8abfd" params={{p0: (saved.purpose)}} /></button>)}
        {historicalResponse && <div aria-label={sfProjectCopy.text("/source_56baaa6c866d48b7883fdaf5")}><pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{historicalResponse.text}</pre>
          <p><SfProjectMessage id="/source_ff005c6816b0954fc315cdac" params={{p0: (historicalResponse.usage.inputTokens), p1: (historicalResponse.usage.outputTokens), p2: (historicalResponse.usage.actualCostUsd === null ? getSfHelperCopy().text("/source_fefb0dc2ec85666e2e9f04a9") : getSfHelperCopy().text("/source_b1b60efbff6f2bf512ae219c",{p0:(`${(historicalResponse.usage.actualCostUsd)}`)}))}} /></p>
          <p><SfProjectMessage id="/source_2b2e5bc326f2db96dac8c26c" /></p>
          <button disabled={busy} onClick={() => setHistoricalResponse(null)}><SfProjectMessage id="/source_10ab2afb1c77a6ec723e2e89" /></button></div>}
      </section>
  )
}
