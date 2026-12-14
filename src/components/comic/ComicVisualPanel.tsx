import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { comicDialogNoticeV1 } from '../../i18n/comic-ui'
import { getLang, useTranslation } from '../../i18n'

import { comicUiTextV1 } from '../../i18n/comic-ui'
import { comicChoiceLabelsV1 } from '../../i18n/comic-choice-labels'
import ComicGalleryItem from './ComicGalleryItem'
import { nanoid } from 'nanoid'
import { Check, ImagePlus, Plus, Save, Sparkles, Trash2 } from 'lucide-react'
import type {
  AdaptationSourceUnit,
  ComicMediaAsset,
  ComicVisualSubject,
  WorkspaceScope,
} from '../../lib/types'
import { deleteComicVisualSubject } from '../../lib/comic/service'
import { useDialog } from '../shared/Dialog'
import {
  EMPTY_COMIC_SUBJECT_DESIGN,
  type ComicStudioAction,
  type ComicRightsState,
  type ComicSubjectDraft,
  type RemoveComicAsset,
  type SelectComicAsset,
  type StateSetter,
} from './studio-model'

interface Props {
  readOnly?: boolean
  rights: ComicRightsState
  scope: WorkspaceScope
  units: AdaptationSourceUnit[]
  subjects: ComicVisualSubject[]
  selectedSubjectId: number | null
  setSelectedSubjectId: StateSetter<number | null>
  subjectDraft: ComicSubjectDraft
  setSubjectDraft: StateSetter<ComicSubjectDraft>
  characterOptions: Array<{ id: number; name: string }>
  locationOptions: Array<{ id: string; name: string }>
  selectedSubject: ComicVisualSubject | null
  subjectAssets: ComicMediaAsset[]
  assetUrls: Record<string, string>
  busy: boolean
  saveSubject: () => void
  generateMedia: (regenerate: boolean, subject?: boolean) => Promise<void>
  upload: (file: File, subject?: boolean) => Promise<void>
  selectAsset: SelectComicAsset
  removeAsset: RemoveComicAsset
  act: ComicStudioAction
}

function lines(value: string): string[] {
  return value.split('\n').map((item) => item.trim()).filter(Boolean)
}

export default function ComicVisualPanel({
  readOnly=false,
  rights,
  scope,
  units,
  subjects,
  selectedSubjectId,
  setSelectedSubjectId,
  subjectDraft,
  setSubjectDraft,
  characterOptions,
  locationOptions,
  selectedSubject,
  subjectAssets,
  assetUrls,
  busy,
  saveSubject,
  generateMedia,
  upload,
  selectAsset,
  removeAsset,
  act,
}: Props) {
  const { lang } = useTranslation()
  const kindLabels = comicChoiceLabelsV1(lang)

  const dialog = useDialog()
  const selectedReference = selectedSubject?.selectedMediaAssetKey
    ? subjectAssets.find(asset => asset.stableKey === selectedSubject.selectedMediaAssetKey) ?? null
    : null
  const patchDesign = <K extends keyof ComicSubjectDraft['design']>(
    key: K,
    value: ComicSubjectDraft['design'][K],
  ) => setSubjectDraft((current) => ({ ...current, design: { ...current.design, [key]: value } }))

  const beginNewSubject = () => {
    setSelectedSubjectId(null)
    setSubjectDraft({
      stableKey: `subject_${nanoid(8)}`,
      kind: 'prop',
      characterId: null,
      locationRefKey: null,
      label: '',
      design: structuredClone(EMPTY_COMIC_SUBJECT_DESIGN),
      sourceUnitIds: units.flatMap((unit) => unit.id ? [unit.id] : []).slice(0, 1),
      status: 'draft',
    })
  }

  return (
    <fieldset disabled={readOnly} className="comic-visual-layout">
      <aside>
        <header>
          <div><span>{comicUiTextV1(getLang(), 'msg_18f28a547a')}</span><strong>{comicUiTextV1(getLang(), 'msg_d826a41d92')}</strong></div>
          <button onClick={beginNewSubject}><Plus />{comicUiTextV1(getLang(), 'msg_50ef2f4cf6')}</button>
        </header>
        {subjects.map((subject) => (
          <button
            key={subject.id}
            className={subject.id === selectedSubjectId ? 'active' : ''}
            onClick={() => setSelectedSubjectId(subject.id!)}
          >
            <span><strong>{subject.label}</strong><small>{kindLabels[subject.kind]}</small></span>
            <em>{subject.status === 'locked' ? comicUiTextV1(getLang(), 'msg_56cee90958') : subject.status === 'reviewed' ? comicUiTextV1(getLang(), 'msg_28b7978380') : comicUiTextV1(getLang(), 'msg_2a2fd29bd2')}</em>
            {subject.selectedMediaAssetKey && <Check />}
          </button>
        ))}
      </aside>
      <main>
        <section className="comic-subject-hero">
          <div className="comic-subject-reference">
            {selectedReference && assetUrls[selectedReference.stableKey]
              ? <img src={assetUrls[selectedReference.stableKey]} alt={comicUiTextV1(getLang(), 'msg_5e972e7b60', { p0: String(selectedSubject?.label ?? comicUiTextV1(getLang(), 'msg_f973b33739')) })} />
              : <div><Sparkles /><span>{selectedSubject ? comicUiTextV1(getLang(), 'msg_a2ff9bbfb5') : comicUiTextV1(getLang(), 'msg_b40ff77b22')}</span><small>{comicUiTextV1(getLang(), 'msg_139c360d56')}</small></div>}
          </div>
          <div className="comic-subject-summary">
            <span>{selectedSubject?.kind?.toUpperCase() ?? <SfProjectMessage id="/source_adc1ebe3640caf4d2043afd0" />}</span>
            <h3>{selectedSubject?.label || subjectDraft.label || comicUiTextV1(getLang(), 'msg_340366e54e')}</h3>
            <p>{subjectDraft.design.description || comicUiTextV1(getLang(), 'msg_8e35c20208')}</p>
            <div>{subjectDraft.design.palette.slice(0, 5).map(color => <i key={color} title={color} style={{ background: /^#[0-9a-f]{6}$/i.test(color) ? color : undefined }}><span>{color}</span></i>)}</div>
          </div>
        </section>
        <div className="comic-visual-form">
          <label>
            {comicUiTextV1(getLang(), 'msg_3ec83311c8')}<input value={subjectDraft.stableKey} readOnly={selectedSubject != null}
              onChange={(event) => setSubjectDraft({ ...subjectDraft, stableKey: event.target.value })} />
            {selectedSubject && <small>{comicUiTextV1(getLang(), 'msg_9ef17d972f')}</small>}
          </label>
          <label>
            {comicUiTextV1(getLang(), 'msg_ba40014ff4')}<select
              value={subjectDraft.kind}
              onChange={(event) => setSubjectDraft({
                ...subjectDraft,
                kind: event.target.value as ComicVisualSubject['kind'],
                characterId: null,
                locationRefKey: null,
              })}
            >
              {['character', 'location', 'prop', 'style'].map((value) => <option key={value} value={value}>{kindLabels[value]}</option>)}
            </select>
          </label>
          <label>
            {comicUiTextV1(getLang(), 'msg_d44e9b3d3b')}<input value={subjectDraft.label} onChange={(event) => setSubjectDraft({ ...subjectDraft, label: event.target.value })} />
          </label>
          <label>
            {comicUiTextV1(getLang(), 'msg_6320b4a872')}<select value={subjectDraft.status} onChange={(event) => setSubjectDraft({ ...subjectDraft, status: event.target.value as ComicVisualSubject['status'] })}>
              <option value="draft">{comicUiTextV1(getLang(), 'msg_2a2fd29bd2')}</option>
              <option value="reviewed">{comicUiTextV1(getLang(), 'msg_28b7978380')}</option>
              <option value="locked">{comicUiTextV1(getLang(), 'msg_ff9872a023')}</option>
            </select>
          </label>
          {subjectDraft.kind === 'character' && (
            <label>
              {comicUiTextV1(getLang(), 'msg_6fe30107f1')}<select value={subjectDraft.characterId ?? ''} onChange={(event) => setSubjectDraft({ ...subjectDraft, characterId: event.target.value ? Number(event.target.value) : null })}>
                <option value="">{comicUiTextV1(getLang(), 'msg_22920ded29')}</option>
                {characterOptions.map((character) => <option key={character.id} value={character.id}>{character.name}</option>)}
              </select>
            </label>
          )}
          {subjectDraft.kind === 'location' && (
            <label>
              {comicUiTextV1(getLang(), 'msg_6764ffae53')}<select value={subjectDraft.locationRefKey ?? ''} onChange={(event) => setSubjectDraft({ ...subjectDraft, locationRefKey: event.target.value || null })}>
                <option value="">{comicUiTextV1(getLang(), 'msg_d12b7e854b')}</option>
                {locationOptions.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
              </select>
            </label>
          )}
          <label className="wide">{comicUiTextV1(getLang(), 'msg_f9da02744d')}<textarea value={subjectDraft.design.description} onChange={(event) => patchDesign('description', event.target.value)} /></label>
          <label>{comicUiTextV1(getLang(), 'msg_574301cad8')}<textarea value={subjectDraft.design.silhouette} onChange={(event) => patchDesign('silhouette', event.target.value)} /></label>
          <label>{comicUiTextV1(getLang(), 'msg_e38523caeb')}<textarea value={subjectDraft.design.facialFeatures} onChange={(event) => patchDesign('facialFeatures', event.target.value)} /></label>
          <label>{comicUiTextV1(getLang(), 'msg_f7c4bf32c2')}<textarea value={subjectDraft.design.hairAndCostume} onChange={(event) => patchDesign('hairAndCostume', event.target.value)} /></label>
          <label>{comicUiTextV1(getLang(), 'msg_6a6a4ca12a')}<textarea value={subjectDraft.design.palette.join('\n')} onChange={(event) => patchDesign('palette', lines(event.target.value))} /></label>
          <label>{comicUiTextV1(getLang(), 'msg_8c1987941e')}<textarea value={subjectDraft.design.materials.join('\n')} onChange={(event) => patchDesign('materials', lines(event.target.value))} /></label>
          <label>{comicUiTextV1(getLang(), 'msg_21558ae004')}<textarea value={subjectDraft.design.distinguishingMarks.join('\n')} onChange={(event) => patchDesign('distinguishingMarks', lines(event.target.value))} /></label>
          <label>{comicUiTextV1(getLang(), 'msg_84afbb8314')}<textarea value={subjectDraft.design.prohibitedChanges.join('\n')} onChange={(event) => patchDesign('prohibitedChanges', lines(event.target.value))} /></label>
          <fieldset className="wide comic-source-units">
            <legend>{comicUiTextV1(getLang(), 'msg_c1ef66481c')}</legend>
            {units.map((unit) => (
              <label key={unit.id}>
                <input
                  type="checkbox"
                  checked={subjectDraft.sourceUnitIds.includes(unit.id!)}
                  onChange={(event) => setSubjectDraft({
                    ...subjectDraft,
                    sourceUnitIds: event.target.checked
                      ? [...subjectDraft.sourceUnitIds, unit.id!]
                      : subjectDraft.sourceUnitIds.filter((id) => id !== unit.id),
                  })}
                />
                {unit.label}
              </label>
            ))}
          </fieldset>
        </div>
        <div className="comic-rights">
          <label>{comicUiTextV1(getLang(), 'msg_41493b651c')}<textarea value={rights.declaration} onChange={e=>rights.setDeclaration(e.target.value)}/></label>
          <label>{comicUiTextV1(getLang(), 'msg_73dec0192e')}<select value={rights.commercialUse} onChange={e=>rights.setCommercialUse(e.target.value as ComicRightsState['commercialUse'])}><option value="unknown">{comicUiTextV1(getLang(), 'msg_10e9fccc03')}</option><option value="allowed">{comicUiTextV1(getLang(), 'msg_5382c46c0d')}</option><option value="restricted">{comicUiTextV1(getLang(), 'msg_1d1c0aaddf')}</option></select></label>
          <label>{comicUiTextV1(getLang(), 'msg_4de3e40c19')}<select value={rights.redistribution} onChange={e=>rights.setRedistribution(e.target.value as ComicRightsState['redistribution'])}><option value="unknown">{comicUiTextV1(getLang(), 'msg_10e9fccc03')}</option><option value="allowed">{comicUiTextV1(getLang(), 'msg_d9630ea86d')}</option><option value="restricted">{comicUiTextV1(getLang(), 'msg_34f8d7edef')}</option></select></label>
        </div><div className="comic-inline-actions">
          <button className="primary" onClick={saveSubject}><Save />{comicUiTextV1(getLang(), 'msg_609458900a')}</button>
          {selectedSubject && (
            <>
              <button onClick={() => void generateMedia(false, true)} disabled={busy}><Sparkles />{comicUiTextV1(getLang(), 'msg_2012b40d5d')}</button><button disabled={busy} onClick={()=>void generateMedia(true,true)}>{comicUiTextV1(getLang(), 'msg_0c91667a86')}</button>
              <label className="comic-upload">
                <ImagePlus />{comicUiTextV1(getLang(), 'msg_388830c041')}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file, true) }} />
              </label>
              <button
                className="danger"
                onClick={() => void (async () => {


                  if (await dialog.confirm({
                    title: comicDialogNoticeV1('msg_ef242c8c22'),
                    message: comicDialogNoticeV1('msg_78016bfeac'),
                    confirmText: comicDialogNoticeV1('msg_dfe1076e30'),
                    tone: 'danger',
                  })) {
                    await act(() => deleteComicVisualSubject({ scope, subjectId: selectedSubject.id!, clearReferences: true }))
                  }
                })()}
              >
                <Trash2 />{comicUiTextV1(getLang(), 'msg_2f9daa8289')}</button>
            </>
          )}
        </div>
        {selectedSubject && (
          <div className="comic-gallery subject">
            {subjectAssets.map((asset) => (
              <ComicGalleryItem key={asset.stableKey} asset={asset} selectedKey={selectedSubject.selectedMediaAssetKey}
                preview={assetUrls[asset.stableKey]
                  ? <img src={assetUrls[asset.stableKey]} alt={comicUiTextV1(lang, 'msg_91a91fec83', { p0: String(selectedSubject.label) })} />
                  : <div>{comicUiTextV1(lang, 'msg_30883c0103')}</div>}>
                <button onClick={() => selectAsset(asset, true)}><Check />{comicUiTextV1(lang, 'msg_ecf4837014')}</button>
                <button aria-label={comicUiTextV1(lang, 'msg_2f9daa8289')} onClick={() => void removeAsset(asset)}><Trash2 /></button>
              </ComicGalleryItem>
            ))}
          </div>
        )}
      </main>
    </fieldset>
  )
}
