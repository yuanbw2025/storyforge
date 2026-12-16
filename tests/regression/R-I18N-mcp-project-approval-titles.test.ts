import { expect, it } from 'vitest'
import { prepareLocale } from '../../src/i18n'
import { approvalTitle } from '../../src/components/settings/mcp-approval/titles'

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
