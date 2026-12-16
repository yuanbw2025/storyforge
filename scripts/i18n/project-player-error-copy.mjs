import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import ts from 'typescript'
import {collectRepositorySource} from './collect-source-text.mjs'
import {findHan} from './inventory.mjs'
import {projectResourceRows} from './registered-project-copy.mjs'
import {messageCatalogSourceHash} from '../../src/i18n/catalog-source-contract.mjs'
import {formatMessage,messageParameters} from '../../src/i18n/message-contract.mjs'
import {validateSourceTranslation} from './translation-controls.mjs'

const locales=['zh-CN','en','fr','de','it','es']
const generator='scripts/i18n/project-player-error-copy.mjs'
const runtime='src/i18n/open-world-player-errors.generated.ts'
const manifestFile='docs/roadmap/internationalization-player-error-manifest.json'
const profiles=[
  {profile:'issue',path:'src/lib/open-world/player-resilience.ts',fields:['title','message','guidance']},
  {profile:'failure',path:'src/lib/open-world/runtime-ai-resilience.ts',fields:['message','recovery']},
]
/** @typedef {import('./registered-project-copy.mjs').ProjectResourceRow} ProjectResourceRow */
/** @typedef {{path: string; profile: string; field: string; codes: string[];
 * origin: {start: number; end: number; line: number | null | undefined; textHash: string};
 * resourceKey: string; reference: [string, string]; frameHash?: string; valueHash?: string}} PlayerErrorOrigin */
/** @param {string | Buffer} value */
const sha=value=>createHash('sha256').update(value).digest('hex')
/** @returns {never} */
const fail=()=>{throw Error('I18N_PLAYER_ERROR_SOURCE_INVALID')}
/** @param {unknown} a @param {unknown} b */
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
/** @param {ts.Node} node @returns {string[]} */
const codes=node=>ts.isStringLiteralLike(node)?[node.text]:ts.isConditionalExpression(node)?[...codes(node.whenTrue),...codes(node.whenFalse)]:[]

/** Fixed software failure fields only. Raw diagnostic normalization, matching
 * rules, decisions, receipts, author text and model calls are never changed.
 * @param {string} root */
export function playerErrorCopyPlan(root){
  const table=JSON.parse(fs.readFileSync(path.join(root,'i18n/translations.json'),'utf8'))
  const resources=projectResourceRows(table),byKey=new Map(resources.map(r=>[r.key,r]))
  /** @type {Map<string, ProjectResourceRow>} */
  const byReference=new Map()
  for(const resource of resources)if(resource.reference)byReference.set(resource.reference.join('\0'),resource)
  /** @type {PlayerErrorOrigin[]} */
  const entries=[]
  /** @type {Map<string, PlayerErrorOrigin>} */
  const mappings=new Map()
  /** @type {PlayerErrorOrigin | undefined} */
  let http
  const sources=[]
  for(const profile of profiles){
    const source=fs.readFileSync(path.join(root,profile.path),'utf8'),tree=ts.createSourceFile(profile.path,source,ts.ScriptTarget.Latest,true)
    /** @type {ts.Node[]} */
    const nodes=[]
    /** @param {ts.Node} node */
    function visit(node){nodes.push(node);ts.forEachChild(node,visit)}visit(tree)
    if(!('parseDiagnostics' in tree)||!Array.isArray(tree.parseDiagnostics)||tree.parseDiagnostics.length)fail()
    const occurrences=collectRepositorySource({table,includeEnglish:true,
      files:[{path:profile.path,area:'application',status:'text-scanned',sha256:sha(source),han:findHan(source)}],readFile:()=>source}).indexed[0].occurrences
    sources.push({path:profile.path,sha256:sha(source)})
    for(const occurrence of occurrences){
      /** @type {ts.Node | undefined} */
      const node=nodes.find(n=>n.getStart(tree)===occurrence.start&&n.end===occurrence.end)
      if(!node)continue
      /** @type {ts.Node | undefined} */
      let property=node
      while(property&&!ts.isPropertyAssignment(property))property=property.parent
      if(!property||!profile.fields.includes(property.name.getText(tree))||!ts.isObjectLiteralExpression(property.parent))continue
      const code=property.parent.properties.filter(ts.isPropertyAssignment).find(p=>p.name.getText(tree)==='code')
      if(!code)continue
      const identities=codes(code.initializer)
      if(!identities.length)continue
      const resource=occurrence.lookupKey?byKey.get(occurrence.lookupKey):occurrence.references.length===1
        ?byReference.get(occurrence.references[0].join('\0'))??byKey.get(occurrence.references[0][1]):undefined
      if(!resource||occurrence.start===undefined||occurrence.end===undefined||!occurrence.textHash)fail()
      const field=property.name.getText(tree),parameters=messageParameters(resource.source)
      const slots=Object.fromEntries(parameters.map(name=>[name,'{'+name+'}']))
      if(sha(formatMessage(resource.sourceLocale??'zh-CN',resource.key,resource.source,slots))!==occurrence.textHash)fail()
      for(const [i,locale]of locales.entries()){
        const translated=resource.row[i+2]
        if(typeof translated!=='string'||!translated.trim()||!validateSourceTranslation(resource.source,translated,{targetLocale:locale}).valid)
          throw Error('I18N_PLAYER_ERROR_SOURCE_INVALID:'+resource.key+':'+locale)
        if(locale!=='zh-CN'&&/\p{Script=Han}/u.test(formatMessage(locale,resource.key,translated,Object.fromEntries(parameters.map(name=>[name,'PARAM'])))))fail()
      }
      /** @type {PlayerErrorOrigin} */
      const entry={path:profile.path,profile:profile.profile,field,codes:identities,
        origin:{start:occurrence.start,end:occurrence.end,line:occurrence.line,textHash:occurrence.textHash},
        resourceKey:resource.key,reference:resource.reference??['domain:project-source',resource.key]}
      if(parameters.length){
        if(profile.profile!=='failure'||field!=='message'||!same(identities,['provider_request_rejected'])
          ||!same(occurrence.params,['cause.status'])||!same(parameters,['p0'])||http)fail()
        /** @type {ts.PropertyAssignment | undefined} */
        const status=property.parent.properties.filter(ts.isPropertyAssignment).find(p=>p.name.getText(tree)==='responseStatus')
        if(status?.initializer.getText(tree)!=='cause.status')fail()
        entry.frameHash=messageCatalogSourceHash(formatMessage('zh-CN',resource.key,resource.source,slots))
        http=entry
      }else{
        if(!ts.isStringLiteralLike(node))fail()
        entry.valueHash=messageCatalogSourceHash(node.text)
        for(const identity of identities){
          const id=[profile.profile,identity,field,entry.valueHash].join('|'),old=mappings.get(id)
          if(old&&old.resourceKey!==entry.resourceKey)fail()
          mappings.set(id,entry)
        }
      }
      entries.push(entry)
    }
  }
  if(!http||profiles.some(p=>!entries.some(e=>e.path===p.path)))fail()
  return{entries,sources,mappings:[...mappings].sort(([a],[b])=>a.localeCompare(b,'en')),http}
}

/** @param {ReturnType<typeof playerErrorCopyPlan>} plan */
function moduleText(plan){
  return `// Generated from declared player failure fields and the one master table. Do not edit.
import type { TextOpenWorldPlayerIssueV1 } from '../lib/open-world/player-resilience'
import type { TextOpenWorldRuntimeAIFailureV1 } from '../lib/open-world/runtime-ai-error'
import type { LangCode } from './catalog'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { ProjectCopyFragment, readPreparedProjectCopy } from './project-copy-value'

type Render = (locale: LangCode) => string
class PlayerFailureFieldCopy extends ProjectCopyFragment {
  constructor(original: string, private readonly render: Render) { super(original) }
  formatNative(locale: LangCode): string { return this.render(locale) }
}
const fields = new Map<string, Render>([
${plan.mappings.map(([id,e])=>`  [${JSON.stringify(id)}, locale => readPreparedProjectCopy(locale).text(${JSON.stringify(e.resourceKey)})],`).join('\n')}
])
function fieldCopy(profile: 'issue' | 'failure', code: string, field: string, original: string): string | ProjectCopyFragment {
  const render = fields.get([profile, code, field, messageCatalogSourceHash(original)].join('|'))
  return render ? new PlayerFailureFieldCopy(original, render) : original
}
/** Exact owned software fields are presented; unknown codes/diagnostics stay verbatim. */
export function textOpenWorldPlayerIssueFieldCopyV1(issue: TextOpenWorldPlayerIssueV1, field: 'title' | 'message' | 'guidance'): string | ProjectCopyFragment {
  return fieldCopy('issue', issue.code, field, issue[field])
}
export function textOpenWorldRuntimeFailureFieldCopyV1(failure: TextOpenWorldRuntimeAIFailureV1, field: 'message' | 'recovery'): string | ProjectCopyFragment {
  if (failure.code === 'provider_request_rejected' && field === 'message' && typeof failure.responseStatus === 'number' && Number.isFinite(failure.responseStatus)) {
    const status = failure.responseStatus, token = String(status), start = failure.message.indexOf(token)
    const frame = start < 0 || failure.message.indexOf(token, start + token.length) >= 0 ? null
      : failure.message.slice(0, start) + '{p0}' + failure.message.slice(start + token.length)
    if (frame !== null && messageCatalogSourceHash(frame) === ${JSON.stringify(plan.http.frameHash)}) {
      return new PlayerFailureFieldCopy(failure.message, locale => readPreparedProjectCopy(locale).text(${JSON.stringify(plan.http.resourceKey)}, {p0: status}))
    }
  }
  return fieldCopy('failure', failure.code, field, failure[field])
}
export function textOpenWorldPlayerIssueFieldTextV1(locale: LangCode, issue: TextOpenWorldPlayerIssueV1, field: 'title' | 'message' | 'guidance'): string {
  const copy = textOpenWorldPlayerIssueFieldCopyV1(issue, field)
  return typeof copy === 'string' ? copy : copy.formatNative(locale)
}
export function textOpenWorldRuntimeFailureFieldTextV1(locale: LangCode, failure: TextOpenWorldRuntimeAIFailureV1, field: 'message' | 'recovery'): string {
  const copy = textOpenWorldRuntimeFailureFieldCopyV1(failure, field)
  return typeof copy === 'string' ? copy : copy.formatNative(locale)
}
`
}

/** @param {string} root */
export function projectPlayerErrorCopy(root,write=false){
  const plan=playerErrorCopyPlan(root),content=moduleText(plan)
  const manifest={schema:'storyforge.i18n.player-error-native-source.v1',locales,
    generatorHash:sha(fs.readFileSync(path.join(root,generator))),sources:plan.sources,
    runtime:{path:runtime,sha256:sha(content)},entries:plan.entries}
  const outputs=[[runtime,content],[manifestFile,JSON.stringify(manifest,null,2)+'\n']],changed=[]
  for(const[file,text]of outputs)if(!fs.existsSync(path.join(root,file))||fs.readFileSync(path.join(root,file),'utf8')!==text){changed.push(file);if(write)fs.writeFileSync(path.join(root,file),text)}
  return{origins:plan.entries.length,issueOrigins:plan.entries.filter(e=>e.profile==='issue').length,failureOrigins:plan.entries.filter(e=>e.profile==='failure').length,
    staticMappings:plan.mappings.length,httpStatusFrame:true,locales:locales.length,changedFiles:changed,wholeProjectAccepted:false}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const mode=process.argv[2]
  if(process.argv.length!==3||!['--write','--check'].includes(mode))fail()
  const result=projectPlayerErrorCopy(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),mode==='--write')
  if(mode==='--check'&&result.changedFiles.length)throw Error('I18N_PLAYER_ERROR_PROJECTION_STALE')
  console.log(JSON.stringify(result))
}
