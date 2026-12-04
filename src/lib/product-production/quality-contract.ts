import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { ProductBuildQualityReportV1 } from '../types'
import { isSha256Hash } from './hash'

// Keep the public adoption parser's historical shape and error text. Both
// publication and readiness projections share this single deterministic codec.
function fail(message:string | SfProjectCopyFragment):never { throw ((sfErrorP0) => new SfProjectCopyError("/source_54a37430cd7ba653911db479", `[product-production-adoption] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function object(value:unknown,label:string | SfProjectCopyFragment):Record<string,unknown> {
  if(!value||typeof value!=='object'||Array.isArray(value))fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string,unknown>
}
function exactKeys(value:Record<string,unknown>,keys:readonly string[],label:string | SfProjectCopyFragment):void {
  const actual=Object.keys(value).sort(),expected=[...keys].sort()
  if(actual.length!==expected.length||actual.some((key,index)=>key!==expected[index]))fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_bed33038436238695fbf0a28",`${sfDetailP02} 字段不符合合同:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
}

export function parseProductBuildQualityReportV1(value: string): ProductBuildQualityReportV1 {
  let raw: unknown
  try { raw = JSON.parse(value) } catch { fail(new SfProjectCopyText("/source_ab85679d93011d042beade7f",'Quality report 不是合法 JSON')) }
  const row = object(raw, new SfProjectCopyText("/source_070eadfdbcec9c72e13e1bcb",'Quality report'))
  exactKeys(row, [
    'schema', 'version', 'buildNumber', 'packageHash', 'hardGateResults', 'softGateResults',
    'mediaCoverage', 'playable', 'releaseReady', 'warnings',
  ], new SfProjectCopyText("/source_070eadfdbcec9c72e13e1bcb",'Quality report'))
  if (row.schema !== 'storyforge.product-build-quality-report' || row.version !== 1
    || !Number.isInteger(row.buildNumber) || !isSha256Hash(row.packageHash)
    || !Array.isArray(row.hardGateResults) || !Array.isArray(row.softGateResults)
    || !Array.isArray(row.warnings) || typeof row.playable !== 'boolean'
    || typeof row.releaseReady !== 'boolean' || typeof row.mediaCoverage !== 'number'
    || row.mediaCoverage < 0 || row.mediaCoverage > 1) fail(new SfProjectCopyText("/source_97fcc56dd0019db170257df1",'Quality report 基础字段无效'))
  const gates = (values: unknown[], label: string) => values.map((value, index) => {
    const gate = object(value, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
    exactKeys(gate, ['gateId', 'passed', 'evidence'], sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
    if (typeof gate.gateId !== 'string' || !gate.gateId.trim() || typeof gate.passed !== 'boolean'
      || !Array.isArray(gate.evidence) || gate.evidence.some(item => typeof item !== 'string' || !item.trim())) {
      fail(((sfDetailP03,sfDetailP12)=>new SfProjectCopyText("/source_93851eb04fb4db3f5abfb69d",`${sfDetailP03}[${sfDetailP12}] 无效`,{p0:sfDetailP03,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(index)))
    }
    return { gateId: gate.gateId.trim(), passed: gate.passed, evidence: [...gate.evidence] as string[] }
  })
  return {
    schema: 'storyforge.product-build-quality-report', version: 1,
    buildNumber: Number(row.buildNumber), packageHash: row.packageHash,
    hardGateResults: gates(row.hardGateResults, 'hardGateResults'),
    softGateResults: gates(row.softGateResults, 'softGateResults'),
    mediaCoverage: row.mediaCoverage, playable: row.playable, releaseReady: row.releaseReady,
    warnings: row.warnings.map(value => String(value)),
  }
}
