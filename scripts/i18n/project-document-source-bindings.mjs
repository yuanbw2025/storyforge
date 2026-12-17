import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {checkPublicDocumentMedia, PUBLIC_MEDIA_MANIFEST} from './public-document-media.mjs'
import {reconcileMapStudyMedia} from './project-map-study-media.mjs'

const manifestFile='website-docs/.vitepress/i18n-source-manifest.json'
const locales=['zh-CN','en','fr','de','it','es']
/** @typedef {{start: number; end: number; references: [string, string][]}} DocumentBinding */
/** @typedef {{source: string; sourceHash: string; historicalOriginal: boolean; bindings: DocumentBinding[]}} DocumentSource */
/** @typedef {{source: string; locale: string; target: string; targetHash: string}} DocumentTarget */
/** @typedef {{schema: string; locales: string[]; generatorHash: string; sources: DocumentSource[]; targets: DocumentTarget[]}} DocumentManifest */
/** @typedef {{path: string; sha256: string}} FileDigest */
/** @typedef {DocumentBinding & {translations: Record<string, string>; textHash: string}} ReadmeOrigin */
/** @typedef {{schema: string; locales: string[]; source: FileDigest; generator?: FileDigest; origins: ReadmeOrigin[];
 * targets: FileDigest[]; supportProfile?: FileDigest & {labels: Record<string, string>}}} ReadmeManifest */
/** @typedef {{manifest: string; manifestHash: string; source?: string; role?: string}} DocumentProof */
/** @typedef {{binding?: string; start?: number; end?: number; textHash?: string; references?: [string, string][];
 * canonicalProjection?: DocumentProof}} DocumentOccurrence */
/** @typedef {{path: string; sha256?: string; occurrences?: DocumentOccurrence[];
 * mediaReview?: {classification: string; reason?: string; method?: string; publicEdition?: {
 * manifest: string; manifestHash: string; assetHash: string; role: 'source' | 'edition'}};
 * historicalOriginal?: {manifest: string; manifestHash: string; sourceHash?: string; localizedNotices?: DocumentTarget[]; policy?: string}}} IndexedDocument */
/** @param {string | Buffer} value */
const sha=value=>createHash('sha256').update(value).digest('hex')
/** @param {unknown} value */
const validHash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value)
/** @returns {never} */
const fail=()=>{throw Error('I18N_DOCUMENT_PROJECTION_PROOF_INVALID')}

/** Reconcile exact canonical text positions only after the existing document
 * generator has checked every target. Historical originals stay in their
 * existing review category; this is not an exemption for a whole document.
 * @param {IndexedDocument[]} indexed @param {DocumentManifest} manifest @param {string} manifestHash */
export function bindCheckedDocumentSources(indexed,manifest,manifestHash){
  if(manifest.schema!=='storyforge.i18n.documents.v1'||JSON.stringify(manifest.locales)!==JSON.stringify(locales)
    ||!Array.isArray(manifest.sources)||!Array.isArray(manifest.targets)||!/^[a-f0-9]{64}$/.test(manifestHash))fail()
  /** @type {Map<string, DocumentSource>} */
  const sources=new Map()
  /** @type {Map<string, DocumentTarget>} */
  const targets=new Map()
  let bindings=0,files=0,historicalFiles=0,historicalOccurrences=0
  for(const source of manifest.sources){
    if(sources.has(source.source)||!/^website-docs\/(?!en\/|fr\/|de\/|it\/|es\/).+\.md$/.test(source.source)
      ||source.source.includes('..')||typeof source.historicalOriginal!=='boolean'||!Array.isArray(source.bindings))fail()
    sources.set(source.source,source)
  }
  for(const target of manifest.targets){
    if(!sources.has(target.source)||!locales.slice(1).includes(target.locale)
      ||target.target!==`website-docs/${target.locale}/`+target.source.slice('website-docs/'.length)
      ||!/^[a-f0-9]{64}$/.test(target.targetHash))fail()
    const id=target.source+'\0'+target.locale;if(targets.has(id))fail();targets.set(id,target)
  }
  for(const file of indexed){
    const source=sources.get(file.path);if(!source)continue
    if(source.sourceHash!==file.sha256)fail()
    const editions=locales.slice(1).map(locale=>{
      const target=targets.get(file.path+'\0'+locale)
      if(!target)fail()
      return target
    })
    if(source.historicalOriginal){
      if(!(file.path.startsWith('website-docs/archive/')&&!file.path.endsWith('/index.md')||file.path==='website-docs/updates/historical-feature-updates.md')||source.bindings.length)fail()
      let count=0
      for(const occurrence of file.occurrences??[])if(/^requires-/.test(occurrence.binding??'')){
        occurrence.binding='retained-historical-original'
        count++;historicalOccurrences++
      }
      file.historicalOriginal={manifest:manifestFile,manifestHash,sourceHash:source.sourceHash,
        localizedNotices:editions,
        policy:'website-docs/AGENTS.md: retain historical Chinese records; foreign notices explicitly link the Chinese original'}
      if(count)historicalFiles++
      continue
    }
    /** @type {Map<string, DocumentBinding>} */
    const positions=new Map()
    for(const binding of source.bindings){
      if(!Number.isInteger(binding.start)||!Number.isInteger(binding.end)||binding.end<=binding.start
        ||!Array.isArray(binding.references)||!binding.references.length||binding.references.some(ref=>!Array.isArray(ref)||ref.length!==2||ref.some(v=>typeof v!=='string')))fail()
      const id=binding.start+':'+binding.end;if(positions.has(id))fail();positions.set(id,binding)
    }
    let count=0
    for(const occurrence of file.occurrences??[]){
      const binding=positions.get(occurrence.start+':'+occurrence.end)
      if(!binding||!/^requires-/.test(occurrence.binding??''))continue
      occurrence.binding='bound-document-projection'
      occurrence.references=binding.references
      occurrence.canonicalProjection={manifest:manifestFile,manifestHash,source:file.path}
      count++;bindings++
    }
    if(count)files++
  }
  return{manifest:manifestFile,manifestHash,generatorHash:manifest.generatorHash,locales,canonicalFiles:files,
    canonicalBindings:bindings,historicalOriginalFiles:historicalFiles,retainedHistoricalOccurrences:historicalOccurrences,sourcePages:manifest.sources.length,translatedPages:manifest.targets.length,
    validation:{script:'scripts/i18n/project-documents.mjs',args:['--check']},
    scope:{host:'documentation',applicationAccepted:false,clientsAccepted:false,playersAccepted:false,wholeProjectAccepted:false}}
}

/** @param {string} root @param {IndexedDocument[]} indexed */
export function reconcileDocumentSourceBindings(root,indexed){
  // Separate process avoids a circular evaluation of the document generator,
  // which itself uses the source collector. This does not invoke a model or UI.
  execFileSync(process.execPath,[path.join(root,'scripts/i18n/project-documents.mjs'),'--check'],{
    cwd:root,stdio:['ignore','pipe','pipe'],maxBuffer:2*1024*1024,
  })
  const raw=fs.readFileSync(path.join(root,manifestFile))
  /** @type {DocumentManifest} */
  const manifest=JSON.parse(raw.toString('utf8'))
  bindCheckedDocumentSources([],manifest,sha(raw))
  if(manifest.generatorHash!==sha(fs.readFileSync(path.join(root,'scripts/i18n/project-documents.mjs'))))fail()
  for(const source of manifest.sources??[])if(source.sourceHash!==sha(fs.readFileSync(path.join(root,source.source))))fail()
  for(const target of manifest.targets??[])if(target.targetHash!==sha(fs.readFileSync(path.join(root,target.target))))fail()
  return {
    ...bindCheckedDocumentSources(indexed,manifest,sha(raw)),
    publicMedia:reconcilePublicDocumentMedia(root,indexed),
    mapStudyMedia:reconcileMapStudyMedia(root,indexed),
  }
}

/** Only mark the exact original and complete native editions after the
 * existing public-media check has verified every path, digest and dimension.
 * @param {string} root @param {IndexedDocument[]} indexed */
export function reconcilePublicDocumentMedia(root,indexed){
  const raw=fs.readFileSync(path.join(root,PUBLIC_MEDIA_MANIFEST))
  /** @type {import('./public-document-media.mjs').PublicMediaManifest} */
  const manifest=JSON.parse(raw.toString('utf8'))
  const validation=checkPublicDocumentMedia(root,manifest)
  const manifestHash=sha(raw)
  const files=new Map(indexed.map(file=>[file.path,file]))
  const reviewed=new Set()
  for(const asset of manifest.assets) {
    for(const [role,images] of /** @type {const} */ ([['source',asset.sources],['edition',Object.values(asset.editions)]])){
      for(const image of images){
        const file=files.get(image.path)
        if(!file||file.sha256!==image.sha256||reviewed.has(image.path)
          ||file.occurrences?.some(occurrence=>occurrence.binding==='requires-localized-asset'))fail()
        reviewed.add(image.path)
        file.mediaReview={...file.mediaReview,classification:'public-media-complete-locale-editions',
          method:'Checked public document media paths, digests and dimensions',
          reason:'The documented image and its full set of native-language editions have verified bytes.',
          publicEdition:{manifest:PUBLIC_MEDIA_MANIFEST,manifestHash,assetHash:image.sha256,role}}
      }
    }
  }
  return {manifest:PUBLIC_MEDIA_MANIFEST,manifestHash,files:reviewed.size,validation}
}

const readmeManifestFile='docs/roadmap/internationalization-readme-manifest.json'
/** @param {IndexedDocument[]} indexed @param {ReadmeManifest} manifest @param {string} manifestHash */
export function bindCheckedReadmeSources(indexed,manifest,manifestHash){
  if(manifest.schema!=='storyforge.i18n.readme-native-source.v1'
    ||JSON.stringify(manifest.locales)!==JSON.stringify(locales)||!validHash(manifestHash)
    ||manifest.source?.path!=='README.md'||!validHash(manifest.source.sha256)
    ||!Array.isArray(manifest.origins)||!manifest.origins.length||!Array.isArray(manifest.targets)
    ||JSON.stringify(manifest.targets.map(t=>t.path).sort())!==JSON.stringify(locales.slice(1).map(l=>'README.'+l+'.md').sort())
    ||manifest.targets.some(t=>!validHash(t.sha256)))fail()
  /** @type {Map<string, ReadmeOrigin>} */
  const positions=new Map()
  for(const origin of manifest.origins){
    if(!Number.isInteger(origin.start)||!Number.isInteger(origin.end)||origin.start<0||origin.end<=origin.start
      ||!validHash(origin.textHash)||!Array.isArray(origin.references)||!origin.references.length
      ||origin.references.some(r=>!Array.isArray(r)||r.length!==2||r.some(v=>typeof v!=='string'||!v))
      ||JSON.stringify(Object.keys(origin.translations??{}).sort())!==JSON.stringify([...locales].sort())
      ||Object.values(origin.translations).some(v=>!validHash(v)))fail()
    const id=origin.start+':'+origin.end
    if(positions.has(id))fail()
    positions.set(id,origin)
  }
  let bindings=0,files=0
  for(const file of indexed){
    if(file.path!=='README.md')continue
    if(file.sha256!==manifest.source.sha256)fail()
    for(const occurrence of file.occurrences??[]){
      const origin=positions.get(occurrence.start+':'+occurrence.end)
      if(!origin)continue
      if(occurrence.textHash!==origin.textHash||!/^requires-/.test(occurrence.binding??'')
        &&!(occurrence.binding==='bound-document-projection'&&occurrence.canonicalProjection?.manifest===readmeManifestFile))fail()
      occurrence.binding='bound-document-projection';occurrence.references=origin.references
      occurrence.canonicalProjection={manifest:readmeManifestFile,manifestHash,source:'README.md',role:'native-readme'}
      bindings++
    }
    if(bindings!==positions.size)fail()
    files++
  }
  return{manifest:readmeManifestFile,manifestHash,locales,canonicalFiles:files,canonicalBindings:bindings,
    verifiedOrigins:positions.size,translatedPages:manifest.targets.length,
    validation:{script:'scripts/i18n/project-readmes.mjs',args:['--check']},scope:{exactOrigins:true,wholeProjectAccepted:false}}
}

/** @param {string} root @param {IndexedDocument[]} indexed */
export function reconcileReadmeSourceBindings(root,indexed){
  execFileSync(process.execPath,[path.join(root,'scripts/i18n/project-readmes.mjs'),'--check'],{cwd:root,stdio:['ignore','pipe','pipe'],maxBuffer:2*1024*1024})
  const bytes=fs.readFileSync(path.join(root,readmeManifestFile))
  /** @type {ReadmeManifest} */
  const manifest=JSON.parse(bytes.toString('utf8'))
  bindCheckedReadmeSources([],manifest,sha(bytes))
  if(manifest.generator?.path!=='scripts/i18n/project-readmes.mjs'
    ||manifest.generator.sha256!==sha(fs.readFileSync(path.join(root,manifest.generator.path)))
    ||manifest.source?.path!=='README.md'||manifest.source.sha256!==sha(fs.readFileSync(path.join(root,'README.md')))
    ||manifest.targets.some(target=>target.sha256!==sha(fs.readFileSync(path.join(root,target.path)))))fail()
  const result = bindCheckedReadmeSources(indexed,manifest,sha(bytes))
  const profile = indexed.find(file => file.path === 'docs/assets/support/afdian-aloneone.jpeg')
  if (profile?.mediaReview?.classification === 'third-party-profile-card-needs-localized-presentation') {
    const proof = manifest.supportProfile
    if (!proof || proof.path !== profile.path || proof.sha256 !== profile.sha256
      || JSON.stringify(Object.keys(proof.labels)) !== JSON.stringify(locales)
      || Object.values(proof.labels).some(value => !validHash(value))) fail()
    profile.mediaReview = {...profile.mediaReview,
      classification: 'third-party-profile-original-with-localized-link',
      reason: 'Each README links to the original Chinese Afdian card with a verified native label. The original profile and QR remain intact.',
      method: 'Verified README projection and original file checksum',
    }
  }
  return result
}
