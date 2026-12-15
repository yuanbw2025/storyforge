import { getLang, useTranslation } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { comicUiTextV1 } from '../../i18n/comic-ui'
import ComicFields from './ComicFields'
import ComicGalleryItem from './ComicGalleryItem'
import { nanoid } from 'nanoid'
import { Check, ImagePlus, Merge, Plus, RefreshCw, Save, Scissors, Sparkles, Trash2, X } from 'lucide-react'
import type {
  AdaptationSourceUnit,
  ComicLetteringItemV1,
  ComicMediaAsset,
  ComicPanel,
  ComicVisualSubject,
  WorkspaceScope,
} from '../../lib/types'
import {
  comicPanelFramesV1,
  mergeComicPanelsV1,
  moveComicPanelV1,
  splitComicPanelV1,
} from '../../lib/comic/service'
import type {
  ComicPageGroup,
  ComicRequestAbortRef,
  ComicRightsState,
  ComicStudioAction,
  RemoveComicAsset,
  SelectComicAsset,
  StateSetter,
} from './studio-model'

interface Props {
  readOnly?: boolean
  scope: WorkspaceScope
  groups: ComicPageGroup[]
  currentGroup: ComicPageGroup | null
  editingPanel: ComicPanel | null
  setEditingPanel: StateSetter<ComicPanel | null>
  units: AdaptationSourceUnit[]
  subjects: ComicVisualSubject[]
  busy: boolean
  savePanel: () => void
  rights: ComicRightsState
  generateMedia: (regenerate: boolean, subject?: boolean) => Promise<void>
  abortRef: ComicRequestAbortRef
  upload: (file: File, subject?: boolean) => Promise<void>
  panelAssets: ComicMediaAsset[]
  assetUrls: Record<string, string>
  selectAsset: SelectComicAsset
  removeAsset: RemoveComicAsset
  act: ComicStudioAction
}

function newLettering(): ComicLetteringItemV1 {
  return {
    id: `letter_${nanoid(8)}`,
    kind: 'speech',
    text: comicUiTextV1(getLang(), 'msg_8b42c4b64e'),
    frame: { x: 0.58, y: 0.08, width: 0.34, height: 0.24 },
    direction: 'horizontal',
    fontFamily: 'storyforge-sans',
    fontSize: 32,
    textColor: '#111111',
    fillColor: '#ffffff',
    strokeColor: '#111111',
    strokeWidth: 3,
    tail: null,
    zIndex: 10,
  }
}

const SHOT_SIZES = (ownedLocale: LangCode) => ([['extreme-wide', comicUiTextV1(ownedLocale, 'msg_6c8fdaea6b')], ['wide', comicUiTextV1(ownedLocale, 'msg_813c670d5c')], ['full', comicUiTextV1(ownedLocale, 'msg_bdd621401a')], ['medium', comicUiTextV1(ownedLocale, 'msg_9f5579e35c')], ['close-up', comicUiTextV1(ownedLocale, 'msg_4c5520c4cf')], ['extreme-close-up', comicUiTextV1(ownedLocale, 'msg_1ea74a0fc8')], ['insert', comicUiTextV1(ownedLocale, 'msg_edb664a1e6')]] as const)
const SHOT_ANGLES = (ownedLocale: LangCode) => ([['eye-level', comicUiTextV1(ownedLocale, 'msg_3f2e434fee')], ['high', comicUiTextV1(ownedLocale, 'msg_7d5f06405a')], ['low', comicUiTextV1(ownedLocale, 'msg_7c58bdb093')], ['overhead', comicUiTextV1(ownedLocale, 'msg_2462c4fc43')], ['dutch', comicUiTextV1(ownedLocale, 'msg_8e0b3ae226')]] as const)
const SHOT_MOVEMENTS = (ownedLocale: LangCode) => ([['static', comicUiTextV1(ownedLocale, 'msg_2e925050b6')], ['pan', comicUiTextV1(ownedLocale, 'msg_6420817cf7')], ['tilt', comicUiTextV1(ownedLocale, 'msg_0fbe16da8a')], ['track', comicUiTextV1(ownedLocale, 'msg_745f7356c7')], ['zoom', comicUiTextV1(ownedLocale, 'msg_d5403ae39e')], ['handheld', comicUiTextV1(ownedLocale, 'msg_11c81ff6f4')]] as const)
const LETTERING_KINDS = (ownedLocale: LangCode) => ([['speech', comicUiTextV1(ownedLocale, 'msg_46f83ed593')], ['thought', comicUiTextV1(ownedLocale, 'msg_9d76373f3f')], ['caption', comicUiTextV1(ownedLocale, 'msg_d1f013336a')], ['sfx', comicUiTextV1(ownedLocale, 'msg_b331769f24')]] as const)

export default function ComicPanelInspector({
  readOnly=false,
  scope,
  groups,
  currentGroup,
  editingPanel,
  setEditingPanel,
  units,
  subjects,
  busy,
  savePanel,
  rights,
  generateMedia,
  abortRef,
  upload,
  panelAssets,
  assetUrls,
  selectAsset,
  removeAsset,
  act,
}: Props) {
  const { lang } = useTranslation()
  const frameLabels = { x: 'X', y: 'Y', width: comicUiTextV1(lang, 'msg_3b730da0ad'), height: comicUiTextV1(lang, 'msg_968dd036cb') }

  if (!editingPanel) return <aside className="comic-inspector"><p>{comicUiTextV1(getLang(), 'msg_3e237e3688')}</p></aside>

  const patchPanel = (patch: Partial<ComicPanel>) => setEditingPanel({ ...editingPanel, ...patch })
  const patchShot = (patch: Partial<ComicPanel['shot']>) => patchPanel({ shot: { ...editingPanel.shot, ...patch } })
  const patchTransform = (patch: Partial<ComicPanel['imageTransform']>) => patchPanel({ imageTransform: { ...editingPanel.imageTransform, ...patch } })
  const patchLettering = (index: number, patch: Partial<ComicLetteringItemV1>) => patchPanel({
    lettering: editingPanel.lettering.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item),
  })

  return (
    <aside className="comic-inspector"><fieldset disabled={readOnly}>
      <header>
        <div><strong>{comicUiTextV1(getLang(), 'msg_250a12882d', { p0: String(editingPanel.order + 1) })}</strong><small>{editingPanel.stableKey}</small></div>
        <select value={editingPanel.status} onChange={(event) => patchPanel({ status: event.target.value as ComicPanel['status'] })}>
          <option value="draft">{comicUiTextV1(getLang(), 'msg_2a2fd29bd2')}</option>
          <option value="reviewed">{comicUiTextV1(getLang(), 'msg_28b7978380')}</option>
          <option value="locked">{comicUiTextV1(getLang(), 'msg_ff9872a023')}</option>
        </select>
      </header>
      <section data-comic-content="layout">
        <h3>{comicUiTextV1(getLang(), 'msg_f9bdca5ef4')}</h3>
        <p className="comic-section-hint">{comicUiTextV1(getLang(), 'msg_b7df0212a4')}</p>
        <div className="comic-number-grid">
          {(['x', 'y', 'width', 'height'] as const).map((key) => (
            <label key={key}>{frameLabels[key]}<input type="number" min={0} max={1} step={0.01} value={editingPanel.frame[key]} onChange={(event) => patchPanel({ frame: { ...editingPanel.frame, [key]: Number(event.target.value) } })} /></label>
          ))}
        </div>
        <div className="comic-select-grid">
          <label className="comic-field"><span>{comicUiTextV1(getLang(), 'msg_a17a09842c')}</span><select value={editingPanel.shot.size} onChange={(event) => patchShot({ size: event.target.value as ComicPanel['shot']['size'] })}>{SHOT_SIZES(getLang()).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="comic-field"><span>{comicUiTextV1(getLang(), 'msg_f43578c9ee')}</span><select value={editingPanel.shot.angle} onChange={(event) => patchShot({ angle: event.target.value as ComicPanel['shot']['angle'] })}>{SHOT_ANGLES(getLang()).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="comic-field"><span>{comicUiTextV1(getLang(), 'msg_e33276aef5')}</span><select value={editingPanel.shot.movement} onChange={(event) => patchShot({ movement: event.target.value as ComicPanel['shot']['movement'] })}>{SHOT_MOVEMENTS(getLang()).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        </div>
        <label className="comic-field"><span>{comicUiTextV1(getLang(), 'msg_a1eb6f0724')}</span><textarea value={editingPanel.shot.composition} onChange={(event) => patchShot({ composition: event.target.value })} placeholder={comicUiTextV1(getLang(), 'msg_bffd22be4e')} /></label>
        <label className="comic-field"><span>{comicUiTextV1(getLang(), 'msg_75c33e56fd')}</span><textarea value={editingPanel.moment ?? ''} onChange={e=>patchPanel({moment:e.target.value})}/></label>
        <label className="comic-field"><span>{comicUiTextV1(getLang(), 'msg_7ab283ecc6')}</span><select value={editingPanel.narrativeFunction ?? 'develop'} onChange={e=>patchPanel({narrativeFunction:e.target.value})}>{[['establish',comicUiTextV1(getLang(), 'msg_1482f0f57e')],['develop',comicUiTextV1(getLang(), 'msg_e0ff6ac57a')],['reveal',comicUiTextV1(getLang(), 'msg_8fc24fdd45')],['reaction',comicUiTextV1(getLang(), 'msg_ccc8f43267')],['turn',comicUiTextV1(getLang(), 'msg_1545435365')],['climax',comicUiTextV1(getLang(), 'msg_24d894eab1')],['resolution',comicUiTextV1(getLang(), 'msg_16c15f5a54')],['transition',comicUiTextV1(getLang(), 'msg_b5d8ead366')]].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <label className="comic-field"><span>{comicUiTextV1(getLang(), 'msg_f9a6c0ee92')}</span><textarea value={editingPanel.action} onChange={(event) => patchPanel({ action: event.target.value })} placeholder={comicUiTextV1(getLang(), 'msg_6a9807761e')} /></label>
      </section>
      <section data-comic-content="media">
        <h3>{comicUiTextV1(getLang(), 'msg_dbd3b74b21')}</h3>
        <div className="comic-select-grid">
          <label>{comicUiTextV1(getLang(), 'msg_72891f7a3b')}<select value={editingPanel.imageTransform.fit} onChange={(event) => patchTransform({ fit: event.target.value as ComicPanel['imageTransform']['fit'] })}><option value="cover">{comicUiTextV1(getLang(), 'msg_2bd69f7646')}</option><option value="contain">{comicUiTextV1(getLang(), 'msg_530aa02103')}</option></select></label>
          {([
            ['scale', comicUiTextV1(getLang(), 'msg_b762aec769'), 0.1, 5, 0.05],
            ['offsetX', comicUiTextV1(getLang(), 'msg_df114744eb'), -1, 1, 0.01],
            ['offsetY', comicUiTextV1(getLang(), 'msg_f39150c244'), -1, 1, 0.01],
            ['rotation', comicUiTextV1(getLang(), 'msg_0798f8c3df'), -180, 180, 1],
          ] as const).map(([key, label, min, max, step]) => (
            <label key={key}>{label}<input type="number" min={min} max={max} step={step} value={editingPanel.imageTransform[key]} onChange={(event) => patchTransform({ [key]: Number(event.target.value) })} /></label>
          ))}
        </div>
      </section>
      <section data-comic-content="layout">
        <h3>{comicUiTextV1(getLang(), 'msg_6c63be8383')}</h3>
        <div className="comic-check-list">
          {units.map((unit) => (
            <label key={unit.id}>
              <input
                type="checkbox"
                checked={editingPanel.sourceUnitIds.includes(unit.id!)}
                onChange={(event) => patchPanel({
                  sourceUnitIds: event.target.checked
                    ? [...editingPanel.sourceUnitIds, unit.id!]
                    : editingPanel.sourceUnitIds.filter((id) => id !== unit.id),
                })}
              />
              {unit.label}
            </label>
          ))}
          {subjects.map((subject) => {
            const continuity = editingPanel.continuityRefs.find((ref) => ref.subjectKey === subject.stableKey)
            return (
              <div className="comic-continuity-row" key={subject.stableKey}>
                <label>
                  <input
                    type="checkbox"
                    checked={!!continuity}
                    onChange={(event) => patchPanel({
                      continuityRefs: event.target.checked
                        ? [...editingPanel.continuityRefs, { subjectKey: subject.stableKey, note: '' }]
                        : editingPanel.continuityRefs.filter((ref) => ref.subjectKey !== subject.stableKey),
                    })}
                  />
                  {subject.label}
                </label>
                {continuity && <input value={continuity.note} placeholder={comicUiTextV1(getLang(), 'msg_5d2c5b3adc')} onChange={(event) => patchPanel({ continuityRefs: editingPanel.continuityRefs.map((ref) => ref.subjectKey === subject.stableKey ? { ...ref, note: event.target.value } : ref) })} />}
              </div>
            )
          })}
        </div>
      </section>
      <section data-comic-content="media">
        <h3>{comicUiTextV1(getLang(), 'msg_a17a490a70')}</h3>
        <h4>{comicUiTextV1(getLang(), 'msg_e4bef169c8')}</h4><ComicFields value={editingPanel.subjectStates ?? []} options={{subjectKey:subjects.map(s=>({value:s.stableKey,label:s.label}))}} onChange={v=>patchPanel({subjectStates:v as ComicPanel['subjectStates']})}/><button disabled={!subjects.length} onClick={()=>patchPanel({subjectStates:[...(editingPanel.subjectStates??[]),{subjectKey:subjects[0].stableKey,costume:'',condition:'',props:[],position:''}]})}>{comicUiTextV1(getLang(), 'msg_c18e3026ab')}</button>
        <h4>{comicUiTextV1(getLang(), 'msg_bcd9b4d8fd')}</h4><ComicFields value={editingPanel.protectedAreas??[]} onChange={v=>patchPanel({protectedAreas:v as ComicPanel['protectedAreas']})}/><button onClick={()=>patchPanel({protectedAreas:[...(editingPanel.protectedAreas??[]),{x:0.05,y:0.05,width:0.3,height:0.2}]})}>{comicUiTextV1(getLang(), 'msg_b813becb52')}</button>
        <p className="comic-section-hint">{comicUiTextV1(getLang(), 'msg_7418bcdff2')}</p>
        <label className="comic-field"><span>{comicUiTextV1(getLang(), 'msg_08e9ceb8f7')}</span><textarea value={editingPanel.visualPrompt} onChange={(event) => patchPanel({ visualPrompt: event.target.value })} /></label>
        <label className="comic-field"><span>{comicUiTextV1(getLang(), 'msg_11f90573c9')}</span><textarea value={editingPanel.negativePrompt} onChange={(event) => patchPanel({ negativePrompt: event.target.value })} /></label>
      </section>
      <section data-comic-content="lettering">
        <h3>{comicUiTextV1(getLang(), 'msg_291e05b7f2')}</h3>
        {editingPanel.lettering.map((item, index) => (
          <article className="comic-lettering" key={item.id}>
            <div>
              <select value={item.kind} onChange={(event) => patchLettering(index, { kind: event.target.value as ComicLetteringItemV1['kind'] })}>{LETTERING_KINDS(getLang()).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
              <select value={item.direction} onChange={(event) => patchLettering(index, { direction: event.target.value as ComicLetteringItemV1['direction'] })}><option value="horizontal">{comicUiTextV1(getLang(), 'msg_bf11c90e73')}</option><option value="vertical">{comicUiTextV1(getLang(), 'msg_1e845c0991')}</option></select>
              <button onClick={() => patchPanel({ lettering: editingPanel.lettering.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 /></button>
            </div>
            <textarea aria-label={comicUiTextV1(getLang(), 'msg_f9bd99b2ed', { p0: String(index+1) })} value={item.text} onChange={(event) => patchLettering(index, { text: event.target.value })} />
            <div className="comic-select-grid">
              <label>{comicUiTextV1(getLang(), 'msg_078838da42')}<select value={item.fontFamily} onChange={e=>patchLettering(index,{fontFamily:e.target.value as ComicLetteringItemV1['fontFamily']})}><option value="storyforge-sans">{comicUiTextV1(getLang(), 'msg_26ae4ba26a')}</option><option value="storyforge-serif">{comicUiTextV1(getLang(), 'msg_8059e059b3')}</option></select></label>
              {(['fontSize','strokeWidth','zIndex'] as const).map((k,i)=><label key={k}>{[comicUiTextV1(getLang(), 'msg_f71561b5af'),comicUiTextV1(getLang(), 'msg_c0aa8919a8'),comicUiTextV1(getLang(), 'msg_7405cf3b52')][i]}<input type="number" value={item[k]} onChange={e=>patchLettering(index,{[k]:Number(e.target.value)})}/></label>)}
              {(['textColor','fillColor','strokeColor'] as const).map((k,i)=><label key={k}>{[comicUiTextV1(getLang(), 'msg_f21ef4aba5'),comicUiTextV1(getLang(), 'msg_54f5431ad3'),comicUiTextV1(getLang(), 'msg_d86fd32b7c')][i]}<input value={item[k]} onChange={e=>patchLettering(index,{[k]:e.target.value})}/></label>)}
              <label>{comicUiTextV1(getLang(), 'msg_65c869de29')}<input type="checkbox" checked={!!item.tail} onChange={e=>patchLettering(index,{tail:e.target.checked?{x:0.5,y:0.8}:null})}/></label>
              {item.tail&&(['x','y'] as const).map(k=><label key={k}>{comicUiTextV1(getLang(), 'msg_88d9071fe8')}{k}<input type="number" min={0} max={1} step={0.01} value={item.tail![k]} onChange={e=>patchLettering(index,{tail:{...item.tail!,[k]:Number(e.target.value)}})}/></label>)}
            </div>
            <div className="comic-number-grid">
              {(['x', 'y', 'width', 'height'] as const).map((key) => (
                <label key={key}>{frameLabels[key]}<input type="number" min={0} max={1} step={0.01} value={item.frame[key]} onChange={(event) => patchLettering(index, { frame: { ...item.frame, [key]: Number(event.target.value) } })} /></label>
              ))}
            </div>
          </article>
        ))}
        <button onClick={() => patchPanel({ lettering: [...editingPanel.lettering, newLettering()] })}><Plus />{comicUiTextV1(getLang(), 'msg_79b478bc5b')}</button>
      </section>
      <section data-comic-content="layout">
        <h3>{comicUiTextV1(getLang(), 'msg_38f7082838')}</h3>
        <div className="comic-inline-actions">
          <button onClick={() => void act(() => splitComicPanelV1({ locale:getLang(), scope, panelId: editingPanel.id!, expectedRevision: editingPanel.revision, direction: 'vertical' }))}><Scissors />{comicUiTextV1(getLang(), 'msg_d8ad94279a')}</button>
          <button onClick={() => void act(() => splitComicPanelV1({ scope, panelId: editingPanel.id!, expectedRevision: editingPanel.revision, direction: 'horizontal' }))}><Scissors />{comicUiTextV1(getLang(), 'msg_c2e5f0bf49')}</button>
          {(() => {
            const next = currentGroup?.panels[editingPanel.order + 1]
            return next ? <button onClick={() => void act(() => mergeComicPanelsV1({ scope, firstPanelId: editingPanel.id!, secondPanelId: next.id!, expectedFirstRevision: editingPanel.revision, expectedSecondRevision: next.revision }))}><Merge />{comicUiTextV1(getLang(), 'msg_a66f3824d1')}</button> : null
          })()}
          {groups.length > 1 && (
            <select
              aria-label={comicUiTextV1(getLang(), 'msg_7800466d9a')}
              defaultValue=""
              onChange={(event) => {
                const target = groups.find((group) => group.page.id === Number(event.target.value))
                if (target) void act(() => moveComicPanelV1({
                  scope,
                  panelId: editingPanel.id!,
                  targetPageId: target.page.id!,
                  targetOrder: target.panels.length,
                  targetFrame: comicPanelFramesV1(target.panels.length + 1)[target.panels.length],
                  expectedRevision: editingPanel.revision,
                }))
                event.currentTarget.value = ''
              }}
            >
              <option value="">{comicUiTextV1(getLang(), 'msg_6a3a2c5244')}</option>
              {groups.filter((group) => group.page.id !== currentGroup?.page.id && group.panels.length < 9).map((group) => <option key={group.page.id} value={group.page.id}>{comicUiTextV1(getLang(), 'msg_548f02eaf5', { p0: String(group.page.order + 1) })}</option>)}
            </select>
          )}
        </div>
      </section>
      <button className="comic-save-panel" onClick={savePanel} disabled={busy || editingPanel.status === 'locked'}><Save />{comicUiTextV1(getLang(), 'msg_bdad0c7626')}</button>
      <section data-comic-content="media">
        <h3>{comicUiTextV1(getLang(), 'msg_76de71ddb7')}</h3>
        <div className="comic-rights">
          <textarea value={rights.declaration} onChange={(event) => rights.setDeclaration(event.target.value)} placeholder={comicUiTextV1(getLang(), 'msg_7bc9b775ce')} />
          <select value={rights.commercialUse} onChange={(event) => rights.setCommercialUse(event.target.value as ComicRightsState['commercialUse'])}><option value="unknown">{comicUiTextV1(getLang(), 'msg_3fac5aa74b')}</option><option value="allowed">{comicUiTextV1(getLang(), 'msg_5382c46c0d')}</option><option value="restricted">{comicUiTextV1(getLang(), 'msg_1d1c0aaddf')}</option></select>
          <select value={rights.redistribution} onChange={(event) => rights.setRedistribution(event.target.value as ComicRightsState['redistribution'])}><option value="unknown">{comicUiTextV1(getLang(), 'msg_6f28105079')}</option><option value="allowed">{comicUiTextV1(getLang(), 'msg_d9630ea86d')}</option><option value="restricted">{comicUiTextV1(getLang(), 'msg_34f8d7edef')}</option></select>
        </div>
        <div className="comic-inline-actions">
          <button onClick={() => void generateMedia(false)} disabled={busy}><Sparkles />{comicUiTextV1(getLang(), 'msg_bfc137d2f8')}</button>
          <button onClick={() => void generateMedia(true)} disabled={busy}><RefreshCw />{comicUiTextV1(getLang(), 'msg_0c91667a86')}</button>
          {busy && abortRef.current && <button onClick={() => abortRef.current?.abort()}><X />{comicUiTextV1(getLang(), 'msg_6f88b3b88f')}</button>}
          <label className="comic-upload">
            <ImagePlus />{comicUiTextV1(getLang(), 'msg_458cfed686')}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file) }} />
          </label>
        </div>
        <div className="comic-gallery">
          {panelAssets.map((asset) => (
            <ComicGalleryItem key={asset.stableKey} asset={asset} selectedKey={editingPanel.selectedMediaAssetKey}
              preview={assetUrls[asset.stableKey] ? <img src={assetUrls[asset.stableKey]} alt={comicUiTextV1(lang, 'msg_e866871fe5')} /> : <div>{comicUiTextV1(lang, 'msg_30883c0103')}</div>}>
              <button onClick={() => selectAsset(asset)}><Check />{comicUiTextV1(lang, 'msg_ecf4837014')}</button>
              <button aria-label={comicUiTextV1(lang, 'msg_2f9daa8289')} onClick={() => void removeAsset(asset)}><Trash2 /></button>
            </ComicGalleryItem>
          ))}
        </div>
      </section>
    </fieldset></aside>
  )
}
