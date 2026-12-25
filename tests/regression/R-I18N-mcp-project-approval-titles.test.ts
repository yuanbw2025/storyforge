import { expect, it } from 'vitest'
import { prepareLocale } from '../../src/i18n'
import { approvalTitle } from '../../src/components/settings/mcp-approval/titles'

it('names the worldbuilding revision in the selected language without replacing the original MCP title', async () => {
  const approval = Object.freeze({ name: 'storyforge_worldview_candidate_revise', title: 'Revise the native worldview candidate for review' } as const)
  for (const [locale, title] of [
    ['zh-CN', '保存修改后的世界观候选'],
    ['en', approval.title],
    ['fr', 'Enregistrer la proposition révisée d’univers pour examen'],
    ['de', 'Überarbeiteten Weltentwurf zur Prüfung speichern'],
    ['it', 'Salva la proposta modificata di ambientazione per la revisione'],
    ['es', 'Guardar la propuesta de ambientación modificada para su revisión'],
  ] as const) {
    await prepareLocale(locale)
    expect(approvalTitle(approval, locale)).toBe(title)
  }
}, 20_000)

it('reads all six titles for project import and permanent workspace deletion', async () => {
  const importApproval = { name: 'storyforge_project_import_backup', title: 'Import the specified backup' } as const
  const removal = { name: 'storyforge_workspace_delete', title: 'Delete the selected workspace after confirmation' } as const
  const cases = [
    ['zh-CN', '导入完整项目备份', '永久删除选定工作区或作品'],
    ['en', importApproval.title, removal.title],
    ['fr', 'Importer une sauvegarde complète du projet', 'Supprimer définitivement l’espace de travail ou l’œuvre sélectionnés'],
    ['de', 'Vollständige Projektsicherung importieren', 'Ausgewählten Arbeitsbereich oder ausgewähltes Werk endgültig löschen'],
    ['it', 'Importa un backup completo del progetto', 'Elimina definitivamente l’area di lavoro o l’opera selezionata'],
    ['es', 'Importar una copia de seguridad completa del proyecto', 'Eliminar de forma permanente el espacio de trabajo o la obra seleccionada'],
  ] as const
  await Promise.all(cases.map(([locale]) => prepareLocale(locale)))
  for (const [locale, importTitle, removalTitle] of cases) {
    expect(approvalTitle(importApproval, locale)).toBe(importTitle)
    expect(approvalTitle(removal, locale)).toBe(removalTitle)
  }
}, 20_000)

it('uses native six-language approval titles for desktop updates and saved cover removal', async () => {
  const update = { name: 'storyforge_device_update_control', title: 'Confirm the requested desktop update action' } as const
  const removeCover = { name: 'storyforge_work_cover_remove', title: 'Review the cover backup and removal' } as const
  const cases = [
    ['zh-CN', '确认客户端更新操作', '备份并移除已保存的作品封面'],
    ['en', update.title, removeCover.title],
    ['fr', 'Confirmer l’action de mise à jour du client', 'Sauvegarder puis supprimer la couverture enregistrée de l’œuvre'],
    ['de', 'Die Aktion zur Aktualisierung des Clients bestätigen', 'Das gespeicherte Cover des Werks sichern und entfernen'],
    ['it', 'Conferma l’operazione di aggiornamento del client', 'Esegui il backup e rimuovi la copertina salvata dell’opera'],
    ['es', 'Confirmar la acción de actualización del cliente', 'Hacer una copia de seguridad y quitar la portada guardada de la obra'],
  ] as const
  await Promise.all(cases.map(([locale]) => prepareLocale(locale)))
  for (const [locale, updateTitle, coverTitle] of cases) {
    expect(approvalTitle(update, locale)).toBe(updateTitle)
    expect(approvalTitle(removeCover, locale)).toBe(coverTitle)
  }
}, 20_000)
