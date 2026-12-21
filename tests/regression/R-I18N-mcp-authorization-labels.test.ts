import { expect, it } from 'vitest'
import { prepareLocale } from '../../src/i18n'
import { APPEARANCE_NAMES, MODEL_SETTING_NAMES, PRODUCTION_ACTIONS } from '../../src/components/settings/mcp-approval/labels'
import { COMMUNITY_LFG_ACTIONS } from '../../src/components/settings/mcp-approval/Community'
import { LONGFORM_CANDIDATE_BUTTONS } from '../../src/components/settings/mcp-approval/Manuscript'

it('names the destructive operation and preserves separate approval of directory access in every locale', async () => {
  const cases = [
    ['zh-CN', '删除预设', '另行确认', '公开发布招募'],
    ['en', 'Delete preset', 'separate approval', 'Publish recruitment'],
    ['fr', 'Supprimer le préréglage', 'autorisations distinctes', 'Publier l’annonce de recrutement'],
    ['de', 'Voreinstellung löschen', 'getrennt bestätigt', 'Spielersuche veröffentlichen'],
    ['it', 'Elimina la preimpostazione', 'autorizzazioni separate', 'Pubblica l’annuncio di reclutamento'],
    ['es', 'Eliminar el ajuste', 'autorizaciones independientes', 'Publicar la convocatoria'],
  ] as const
  for (const [locale, deletion, separate, publish] of cases) {
    await prepareLocale(locale)
    expect(MODEL_SETTING_NAMES['preset-delete'](locale)).toBe(deletion)
    expect(APPEARANCE_NAMES.memoryWorkspace(locale)).toContain(separate)
    expect(COMMUNITY_LFG_ACTIONS.create(locale)).toBe(publish)
    const decisions = Object.values(LONGFORM_CANDIDATE_BUTTONS).map(label => label(locale))
    expect(new Set(decisions).size).toBe(3)
    expect(decisions.every(text => text.trim() && !text.includes('/source_'))).toBe(true)
  }
})

it('distinguishes removing a draft from rechecking an import without a model call', async () => {
  for (const [locale, keep, noModel] of [
    ['zh-CN', '保留原作品', '不调用模型'],
    ['en', 'Keep the original work', 'No model will be called'],
    ['fr', 'Conserver l’œuvre originale', 'Aucun modèle ne sera appelé'],
    ['de', 'Ursprüngliches Werk', 'kein Modell aufgerufen'],
    ['it', 'Conserva l’opera originale', 'Non verrà chiamato alcun modello'],
    ['es', 'Conservar la obra original', 'No se invocará ningún modelo'],
  ] as const) {
    await prepareLocale(locale)
    expect(PRODUCTION_ACTIONS['delete-adventure-draft'](locale)).toContain(keep)
    expect(PRODUCTION_ACTIONS['revalidate-import'](locale)).toContain(noModel)
  }
})
