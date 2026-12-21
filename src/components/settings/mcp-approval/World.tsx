import type { LangCode } from '../../../i18n/catalog'
import { readPreparedProjectCopy } from '../../../i18n/project-copy-value'
import { useProjectCopy as useConsentCopy } from '../../../i18n/project-copy-react'
import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { useTranslation } from '../../../i18n'
import { projectCopyTranslator } from '../../../i18n/project-copy'
import { atlasLayerLabels, atlasStyleLabels, atlasSymbolLabels } from '../../../i18n/atlas-copy'
import type { McpApproval } from '../../../lib/storyforge-mcp/application'
import { WORLD_PACKAGE_USES, type WorldPackageUse } from '../../../lib/types/world-sharing'
import type { AtlasLayers } from '../../../lib/world-map/atlas/layers'

export function AtlasConsent({ atlas }: { atlas: NonNullable<McpApproval['atlas']> }) {
  const { lang } = useTranslation()
  const copy = projectCopyTranslator(lang)
  const labels = atlasLayerLabels(lang)
  const changes = Object.entries(atlas.layers ?? {}) as [keyof AtlasLayers, boolean][]
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{atlasStyleLabels(lang)[atlas.style]} · {atlasSymbolLabels(lang)[atlas.symbols]}</p>
    <p>{atlas.artworkState === 'stale'
      ? copy.text('/source_bc95b4693b45f7d31234a75a')
      : atlas.geometry === 'saved-reference'
      ? copy.text('/source_06917f9dcf1e11af7b9bb7ec')
      : copy.text('/source_2f157ef227d85a336a82e216')}</p>
    {atlas.artHash
      ? <p className="break-all">{atlas.artworkState === 'stale'
        ? copy.text('/source_f10da13791275ba9bac7c83f') : atlas.artworkState === 'temporary'
          ? copy.text('/source_97326505402b139c9fce65dc')
          : copy.text('/source_4c96c98727076c150d8ef956')} <code>{atlas.artHash}</code></p>
      : <p>{copy.text('/source_cc1791198d96975f65eaf083')}</p>}
    {atlas.textScale != null && <p>{copy.text('/source_c5e9cfbf0797a42fe891e723')} · {Math.round(atlas.textScale * 100)}%</p>}
    {!!changes.length && <ul>{changes.map(([layer, shown]) => <li key={layer}>
      {labels[layer]} · {shown ? copy.text('/source_af70a5930949b6663f24d41c') : copy.text('/source_a5dc22b98310cb22d9764d24')}
    </li>)}</ul>}
  </div>
}

export function WorldPackageConsent({ declaration }: { declaration: NonNullable<McpApproval['sharing']> }) {
  const { lang } = useTranslation()
  const copy = projectCopyTranslator(lang)
  const uses: Record<WorldPackageUse, string> = {
    'world-remix': copy.text('/source_2da6ec5cd9948cfa800700a1'),
    ttrpg: copy.text('/source_e78824f3facddd170db4885d'),
    'character-interaction': copy.text('/source_95d838dbf46652615cce5944'),
    'ai-town': copy.text('/source_86a5e9193b6f02045ac6e721'),
    'text-adventure': copy.text('/source_b78bf4f3891aff5d842939b2'),
    avg: copy.text('/source_9f75bc370d985bbd5d5e0b14'),
    'text-open-world': copy.text('/source_5e647f08a64b46d9661370c2'),
  }
  return <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
    <p>{<SfProjectMessage id="/source_60f7e8b8869c6ddca0cde554" />} · {declaration.authorName}</p>
    <p>{copy.text('/source_fb0950a39b0dc7e80554b10b')} · {declaration.attribution}</p>
    <p>{<SfProjectMessage id="/source_2e1ad00d88a33ad10fac47d2" />} · {declaration.license}</p>
    <ul>{WORLD_PACKAGE_USES.map(use => <li key={use}>
      {uses[use]} · {declaration.allowedUses[use] ? copy.text('/source_83063f6f9e718f4ecfdfd459') : copy.text('/source_564110adaf05f4c5aa1feb0c')}
    </li>)}</ul>
    {!!declaration.contentWarnings.length && <ul aria-label={copy.text('/source_2d1bad3679731aa7585e165e')}>
      {declaration.contentWarnings.map((warning, index) => <li key={index}>{warning}</li>)}
    </ul>}
    <p className="break-all">{copy.text('/source_85b5d694f578f4eb5603caae')} <code>{declaration.releaseHash}</code></p>
  </div>
}

export function LocationChangeReview({ location }: { location: NonNullable<McpApproval['location']> }) {
  const { lang } = useTranslation()
  const copy = projectCopyTranslator(lang)
  const actions = {
    read: copy.text('/source_e49e1a51f1d3972d06cd5d8c'),
    add: copy.text('/source_dd7e79fc28319f6ee4bb10dc'),
    edit: copy.text('/source_6bf8a8f71991059686bbbde2'),
    move: copy.text('/source_b3e73e3f3a93b0b16ba253ac'),
    remove: copy.text('/source_0c24f3e3caa13662a4609a72'),
  }
  const fieldLabels = {
    name: copy.text('/source_f28f5f1437ab025bf0720afa'),
    tags: copy.text('/source_1d0fd5f9336d9103b3ed62c6'),
    description: copy.text('/source_dc2ba467fc7ac96247845dff'),
    significance: copy.text('/source_1bb04ed8b98350cf09736c24'),
  }
  const fields = (values: NonNullable<typeof location.before> | NonNullable<typeof location.after>) =>
    Object.entries(fieldLabels).map(([key, label]) => {
      const value: unknown = Reflect.get(values, key)
      return typeof value === 'string' && <div key={key}><dt>{label}</dt><dd className="whitespace-pre-wrap">{value || '—'}</dd></div>
    })
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p className="font-medium">{actions[location.action]} · {location.name}</p>
    {(location.parent || location.root) && <p>{copy.text('/source_f1ac2686f63b56967c6745ba')} · {location.parent ?? copy.text('/source_4c5f99fd6a90ed3cb26356fe')}</p>}
    {location.before && <dl>{fields(location.before)}</dl>}
    {location.after && <div><p>{copy.text('/source_c068e6379e80ac209ff907a0')}</p><dl>{fields(location.after)}</dl></div>}
    {!!location.removedLocations?.length && <div><p>{copy.text('/source_3806a1930c73e387b48741bf')}</p>
      <ul>{location.removedLocations.map(row => <li key={row.id}>#{row.id} · {row.name}</li>)}</ul></div>}
    {!!location.links?.length && <div><p>{copy.text('/source_1cb86081282d5aee75dc46d2')}</p>
      <ul>{location.links.map(link => <li key={link.table + ':' + link.recordId}>{link.table === 'characters'
        ? copy.text('/source_1be1b87e201a88ce09544aef') : copy.text('/source_6bc9e75f518cdcb25e7a28d5')} · #{link.recordId} · {link.name}</li>)}</ul></div>}
  </div>
}

const LOCATION_EXTRACTION_ACTIONS = {
  generate: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_ad34970014f4832fdcbdbc44'), resume: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_f8901a0b3b5bd07d6a1d6f8e'),
  'read-candidate': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_170f9b1a4c46ae253da7b602'), 'read-response': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_f28e9b644bde9c3a180456e0'),
  adopt: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_49c745b3e0ceb9ca9686e5ee'), reject: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_040759f2019f2d64339b6a28'),
  end: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_a23ccda4b2552363044138bb'),
} as const

export function GeographyReview({ geography }: { geography: NonNullable<McpApproval['geography']> }) {
  const { lang } = useTranslation()
  const copy = projectCopyTranslator(lang)
  const actions = {
    read: copy.text('/source_84699abc77b018d4b8203e3e'),
    overview: copy.text('/source_dd66f22a537ae38b608b356d'),
    add: copy.text('/source_81d5e824a649792b3e628063'),
    edit: copy.text('/source_8668cd10bfac54d2ed68916f'),
    move: copy.text('/source_eed10d36b9729d25ca58be6b'),
    remove: copy.text('/source_0dde91502e3428cfbd098cf5'),
  }
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p className="font-medium">{actions[geography.action]} · {geography.title}{geography.groupName && ` · ${geography.groupName}`}</p>
    {geography.action === 'read' && <p>{copy.text('/source_cf9f39314dcda7ca77889d07')} · {geography.overviewLength} · {copy.text('/source_1c22966a68247e09100290ef')} · {geography.treeLength}</p>}
    {geography.action === 'move' && <p>{copy.text('/source_f1ac2686f63b56967c6745ba')} · {geography.parent ?? copy.text('/source_4c5f99fd6a90ed3cb26356fe')}</p>}
    {geography.original !== undefined && <div><p>{copy.text('/source_af22ce9db2433d8e6cfd026a')}</p><pre className="whitespace-pre-wrap">{geography.original}</pre></div>}
    {geography.revised !== undefined && <div><p>{copy.text('/source_036f357c0f7cd3c3ea42def4')}</p><pre className="whitespace-pre-wrap">{geography.revised}</pre></div>}
    {!!geography.removed?.length && <div>
      <p>{copy.text('/source_41a42077e3ca4fce2e5e1026')}</p>
      <ul>{geography.removed.map(node => <li key={node.id}>{node.name} · {node.id}</li>)}</ul>
    </div>}
  </div>
}

const CODEX_REVIEW_ACTIONS = {
  read: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_f82e043e29f986a369f6d43d'), add: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_2c470bcbcdc2cb7217b83bb4'), edit: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_649ef5b880add2e3ebbb2782'), remove: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_3019a848b7bcfdbd10fe8c97'),
} as const

export function CodexReview({ codex }: { codex: NonNullable<McpApproval['codex']>; zh: boolean }) {
  const { lang } = useTranslation()
  const consentCopy = useConsentCopy()
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p className="font-medium">{CODEX_REVIEW_ACTIONS[codex.action](lang)} · {codex.category} · {codex.name}{codex.groupName && ` · ${codex.groupName}`}</p>
    {codex.original && <div><p>{consentCopy.text('/source_af22ce9db2433d8e6cfd026a')}</p><pre className="whitespace-pre-wrap">{JSON.stringify(codex.original, null, 2)}</pre></div>}
    {codex.proposed && <div><p>{consentCopy.text('/source_036f357c0f7cd3c3ea42def4')}</p><pre className="whitespace-pre-wrap">{JSON.stringify(codex.proposed, null, 2)}</pre></div>}
    {!!codex.links?.length && <div><p>{consentCopy.text('/source_815baae16db9425f1cb8573e')}</p>
      <ul>{codex.links.map(link => <li key={`${link.field}:${link.table}:${link.id}`}>{link.name} · #{link.id}</li>)}</ul></div>}
    {!!codex.affected?.length && <div><p>{consentCopy.text('/source_73986b0f16da4b42eabefc76')}</p>
      <ul>{codex.affected.map(item => <li key={`${item.table}:${item.id}`}>{item.name && `${item.name} · `}{item.table} · #{item.id}</li>)}</ul></div>}
  </div>
}

const CODEX_CATEGORY_REVIEW_ACTIONS = {
  read: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_963dfcb8b79e86bbfcd85568'), add: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_5a2668a1d84946998d2da686'), edit: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_2077702228b363ff52e134a0'), remove: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_ae2d70d8a5fe636c2adc81d2'),
} as const

const CODEX_CATEGORY_DOMAINS = {
  natural: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_d86ac052ee4168ecd41153f9'), humanity: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_62fb003344f00cbc5e115aa8'), origin: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_a6bb2afb4c35f73e38beaffe'),
} as const

export function CodexCategoryReview({ category }: { category: NonNullable<McpApproval['codexCategory']>; zh: boolean }) {
  const { lang } = useTranslation()
  const consentCopy = useConsentCopy()
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p className="font-medium">{CODEX_CATEGORY_REVIEW_ACTIONS[category.action](lang)} · {CODEX_CATEGORY_DOMAINS[category.domain](lang)} · {category.title}</p>
    {category.parent !== undefined && <p>{consentCopy.text('/source_f1ac2686f63b56967c6745ba')} · {category.parent ?? (consentCopy.text('/source_c8cc1ea47b91a4f674c2bc12'))}</p>}
    {category.original && <div><p>{consentCopy.text('/source_af22ce9db2433d8e6cfd026a')}</p><pre className="whitespace-pre-wrap">{JSON.stringify(category.original, null, 2)}</pre></div>}
    {category.proposed && <div><p>{consentCopy.text('/source_036f357c0f7cd3c3ea42def4')}</p><pre className="whitespace-pre-wrap">{JSON.stringify(category.proposed, null, 2)}</pre></div>}
    {!!category.initializing?.length && <p>{consentCopy.text('/source_3a195d2a62b0182d9b5e952a')} · {category.initializing.join(', ')}</p>}
    {!!category.retainedFields?.length && <p>{consentCopy.text('/source_0eb36b32ed92bb6768c0fef3')} · {category.retainedFieldEntryCount} {consentCopy.text('/source_3e8abd5c93efb68c57f91acf')} · {category.retainedFields.join(', ')}</p>}
    {!!category.categories?.length && <div><p>{consentCopy.text('/source_e6f54e0ad21a66bfb07f938b')} · {category.categories.length}</p>
      <ul>{category.categories.map(item => <li key={item.id}>{item.name} · #{item.id}</li>)}</ul></div>}
    {!!category.entries?.length && <div><p>{consentCopy.text('/source_f4c5f8a04a36980c7f8b8fb9')} · {category.entries.length}</p>
      <ul>{category.entries.map(item => <li key={item.id}>{item.name} · #{item.id}{item.worldGroupId != null && ` · ${consentCopy.text('/source_8e19fb84bf9d450c3b881346')} #${item.worldGroupId}`}</li>)}</ul></div>}
    {!!category.references?.length && <div><p>{consentCopy.text('/source_e7eae2c00c06e6ea24bf457f')}</p>
      <ul>{category.references.map(item => <li key={`${item.table}:${item.id}`}>{item.name && `${item.name} · `}{item.table} · #{item.id}</li>)}</ul></div>}
  </div>
}

export function HistoryAnalysisReview({ analysis, zh }: { analysis: NonNullable<McpApproval['historyAnalysis']>; zh: boolean }) {
  const consentCopy = useConsentCopy()
  const task = analysis.mode === 'consult' ? (consentCopy.text('/source_395355ee4c49c0d6614747e1')) : (consentCopy.text('/source_80f8f26612ccce778c556560'))
  const action = {
    start: consentCopy.text('/source_d0b66c02f67f1d378248156d'), adopt: analysis.continuingAdoption
      ? (consentCopy.text('/source_afc4cb14f182c8e81d712491')) : (consentCopy.text('/source_3d30d2669ee661e6c7891b69')),
    reject: consentCopy.text('/source_979833fa6c0585747a9e4d7a'), end: consentCopy.text('/source_a55f8851d1a695d094574d83'),
    'read-candidate': consentCopy.text('/source_d915f2877ad96e2fa99f23a2'), 'read-response': consentCopy.text('/source_4704cb6a8391d49067c60e37'),
  }[analysis.action]
  const target = analysis.targetKind === 'event' ? (consentCopy.text('/source_a3ebea4a716f7261955040ec')) : (consentCopy.text('/source_967429de52f409a44a3a6e81'))
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p className="font-medium">{action} · {task}{analysis.targetId && ` · ${target} ${analysis.item ?? `#${analysis.targetId}`}`}
      {analysis.group && ` · ${analysis.group}`}{analysis.runId && ` · #${analysis.runId}`}</p>
    {analysis.sources?.length ? <p>{zh ? '已登记来源' : <SfProjectMessage2 id="/source_da12f317fb9efd20bc281a2f" />} · {analysis.sources.join(', ')}</p> : null}
    {analysis.instructions && <pre className="whitespace-pre-wrap">{analysis.instructions}</pre>}
    {analysis.responseHash && <p className="break-all">{analysis.responseHash}</p>}
    {analysis.candidateText && <pre className="whitespace-pre-wrap">{analysis.candidateText}</pre>}
  </div>
}

export function CodexProductionReview({ production }: { production: NonNullable<McpApproval['codexProduction']>; zh: boolean }) {
  const { lang } = useTranslation()
  const consentCopy = useConsentCopy()
  const action = { start: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_682a2b21776c75512e811723'), resume: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_9ddd3f3fe65473d51198fd45'),
    revise: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_e6caf6e14c0745e218354a0d'), adopt: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_30b0800a86cb1a8a08c25fc4'),
    reject: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_c3e2832a30ceb4fbb1e1ffa7'), end: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_a55f8851d1a695d094574d83'), disclose: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_d12045911accb8a31f502552') }[production.action]
  const mode = production.mode === 'extract' ? (consentCopy.text('/source_b62edd67d6aee3b341832d30')) : (consentCopy.text('/source_fb3a199442945debf5e26962'))
  return <div className="space-y-2 text-xs">
    <p className="font-medium">{action(lang)} · {mode} · {production.category ?? `#${production.categoryId}`}
      {production.worldGroup && ` · ${production.worldGroup}`}
      {production.runId && ` · #${production.runId}`}
    </p>
    {production.action === 'start' && <p>{production.supplementTags
      ? (consentCopy.text('/source_7548cb23822d032d0e0e776d')) : (consentCopy.text('/source_7ce04de50afb45a504db1427'))}</p>}
    {production.context && <p>{consentCopy.text('/source_9bf34f25b01e25a74b20868f')} · {production.context.sources.join(', ')}</p>}
    {production.recoverySource && <p>{({
      'saved-response': consentCopy.text('/source_78d17060a69f63adbb06a4f7'),
      'provider-receipt': consentCopy.text('/source_04c72aebf48ca20cc285f7b2'),
      'original-model': consentCopy.text('/source_d8efeb71a17bd27af14d0383'),
    })[production.recoverySource]}</p>}
    {production.disclosure && <p className="break-all">
      {({ candidate: consentCopy.text('/source_6e31f7869c05c249362b8793'), draft: consentCopy.text('/source_6118db8fe1138c1145e90ecb'),
        source: consentCopy.text('/source_85fecc399d58b03c810504f8'), response: consentCopy.text('/source_745ee575e2f58873477aecfd') })[production.disclosure.kind]}
      {production.disclosure.hash && ` · ${production.disclosure.hash}`}
    </p>}
    {production.text && <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words">{production.text}</pre>}
    {production.rows?.map(({ index, name, ...fields }) => <details key={index} className="rounded border border-[var(--color-line)] p-2">
      <summary>{index + 1}. {name}</summary>
      <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{JSON.stringify(fields, null, 2)}</pre>
    </details>)}
  </div>
}

export function LocationExtractionReview({ extraction, zh }: { extraction: NonNullable<McpApproval['locationExtraction']>; zh: boolean }) {
  const { lang } = useTranslation()
  const consentCopy = useConsentCopy()
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p>{LOCATION_EXTRACTION_ACTIONS[extraction.action](lang)}{extraction.runId !== undefined && <> · #{extraction.runId}</>}</p>
    {extraction.source && <div>
      <p>{consentCopy.text('/source_46f57c49522f76f04978e90b')} · {extraction.source.chapterCount} · {zh ? <SfProjectMessage2 id="/source_3186fef1a2be5f84f805f99c" /> : 'Model requests'} · {extraction.source.callCount}</p>
      <p>{consentCopy.text('/source_7a4c2a407d941bd0aea8c78a')}</p>
    </div>}
    {extraction.callIndex !== undefined && <p>{consentCopy.text('/source_8533c0e879a4507a1b6f06ce')} · {extraction.callIndex + 1}</p>}
    {extraction.recoveringAdoption && <p>{consentCopy.text('/source_9ff915aeba70afb296e1f1a5')}</p>}
    {extraction.rows?.map(row => <div key={row.index}>
      <p className="font-medium">{row.name} {row.tags.join(' · ')}</p>
      {row.description && <p className="whitespace-pre-wrap">{row.description}</p>}
      {row.significance && <p className="whitespace-pre-wrap">{row.significance}</p>}
    </div>)}
  </div>
}

export function WorldPatchReview({ selection, zh }: {
  selection: NonNullable<NonNullable<McpApproval['ttrpgOpen']>['worldPatch']>; zh: boolean
}) {
  const consentCopy = useConsentCopy()
  const audience = zh
    ? { 'gm-only': '仅主持', private: '私密', party: '队伍', public: '公开' }
    : { 'gm-only': 'Host only', private: 'Private', party: 'Party', public: 'Public' }
  return <section className="space-y-2 rounded border border-border p-3">
    <p>{consentCopy.text('/source_414681096b726a53b4e7541c')}</p>
    <p>{consentCopy.text('/source_d43636bda8e7de8f5a078a2b')} · {audience.public} · {audience.party}
      {selection.includePrivate && ' · ' + audience.private}
      {selection.includeGmOnly && ' · ' + audience['gm-only']}</p>
    <p>{consentCopy.text('/source_40b27a04d754795eeb269935')} {selection.facts.length} · {consentCopy.text('/source_f19acab27d13bf3c24dcb117')} {selection.pendingCount}</p>
    <ul className="max-h-56 space-y-2 overflow-auto">
      {selection.facts.map(fact => <li key={fact.factKey} className="border-t border-border pt-2">
        <strong>{audience[fact.audience]}</strong> · <code>{fact.factKey}</code>
        <p className="whitespace-pre-wrap">{fact.detail}</p>
        <code>{[fact.subjectRef, fact.predicateKey, fact.objectRef].filter(Boolean).join(' · ')} = {JSON.stringify(fact.canonicalValue)}</code>
      </li>)}
    </ul>
  </section>
}
