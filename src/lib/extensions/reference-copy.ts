import bindings from '../../i18n/reference-plugin-copy.json'
import {messageCatalogSourceHash} from '../../i18n/catalog-source-contract.mjs'
import type {ExtensionContext, ExtensionManifest} from './types'
import type {CatalogEntry} from './catalog'
import type {ExtensionConnector} from './types'
import type {LangCode} from '../../i18n/catalog'
import {ProjectCopyFragment, readPreparedProjectCopy} from '../../i18n/project-copy-value'

type Reader = Pick<ExtensionContext['i18n'], 'text'>
type Key = Parameters<Reader['text']>[0]

function projectFields<T>(original: T, fields: Readonly<Record<string,string|undefined>>, copy: Reader): T {
  const native=structuredClone(original)
  for(const[pointer,key]of Object.entries(fields)) {
    if(typeof key!=='string')throw Error('I18N_REFERENCE_FIELD_INVALID')
    const names=pointer.split('/').slice(1).map(name=>name.replace(/~1/g,'/').replace(/~0/g,'~'))
    let parent=native as unknown as Record<string,unknown>
    for(const name of names.slice(0,-1))parent=parent[name] as Record<string,unknown>
    parent[names[names.length-1]]=copy.text(key as Key)
  }
  return native
}

/** A presentation/request projection of an exact shipped source. Frozen raw
 * manifests remain the authority for validation, scope, hashes and adoption. */
export function localizeReferenceManifest<T extends ExtensionManifest>(manifest: T, copy: Reader): T {
  const identity = messageCatalogSourceHash(manifest)
  const source = bindings.manifests.find(entry=>entry.manifestHash===identity)
  if (!source) return manifest
  return projectFields(manifest,{...source.fields,...source.defaults},copy)
}

export function localizeReferenceRuleAsset<T>(value: T, identity: {pluginId:string;digest:string;asset:string}, copy: Reader): T {
  const source=bindings.ruleAssets.find(entry=>entry.pluginId===identity.pluginId && entry.digest===identity.digest
    && entry.asset===identity.asset && entry.sourceHash===messageCatalogSourceHash(value))
  return source ? projectFields(value,source.fields,copy) : value
}

/** Display changes never replace the catalog entry used by installation. URL
 * resolution is excluded from identity; content digest and all other fields bind. */
export function localizeReferenceCatalogEntry<T extends CatalogEntry>(entry: T, copy: Reader): T {
  const identity = messageCatalogSourceHash({...entry,url:undefined})
  const link = bindings.catalogEntries.find(item=>item.identityHash===identity)
  const source = link && bindings.manifests.find(item=>item.manifestHash===link.manifestHash)
  if (!source) return entry
  return {...entry,name:copy.text(source.fields['/name'] as Key),description:copy.text(source.fields['/description'] as Key)}
}

class ReferenceName extends ProjectCopyFragment {
  private readonly manifest: ExtensionManifest
  constructor(manifest: ExtensionManifest) {super(manifest.name); this.manifest=structuredClone(manifest)}
  formatNative(locale: LangCode): string {return localizeReferenceManifest(this.manifest,readPreparedProjectCopy(locale)).name}
}

/** Only ephemeral UI feedback keeps this identity. Stored manifests and author
 * names stay raw; callbacks choose the already prepared display locale. */
export function referenceManifestName(manifest: ExtensionManifest): string | ProjectCopyFragment {
  return bindings.manifests.some(item=>item.manifestHash===messageCatalogSourceHash(manifest)) ? new ReferenceName(manifest) : manifest.name
}

export function localizeReferenceConnectorTitle(value: {pluginId: string; digest: string; connector: ExtensionConnector}, copy: Reader): string {
  const link=bindings.catalogEntries.find(item=>item.pluginId===value.pluginId && item.digest===value.digest)
  const source=link && bindings.manifests.find(item=>item.manifestHash===link.manifestHash)
  const key=source && (source.connectorTitles as Record<string,string>)[messageCatalogSourceHash(value.connector)]
  return key ? copy.text(key as Key) : value.connector.title
}
