import { expect, it } from 'vitest'
import { prepareLocale } from '../../src/i18n'
import { APPEARANCE_NAMES, MODEL_SETTING_NAMES } from '../../src/components/settings/mcp-approval/labels'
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
