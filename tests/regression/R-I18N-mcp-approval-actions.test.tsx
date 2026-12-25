import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import AuthorApproval from '../../src/components/settings/mcp-approval/AuthorApproval'
import { changeLanguage } from '../../src/i18n'
import { McpApplication, type McpApproval } from '../../src/lib/storyforge-mcp/application'
import { McpAuthorWindow } from '../../src/lib/storyforge-mcp/author-window'
import { mcpUnavailable, prepareMcpGrant } from '../../src/lib/storyforge-mcp/authorization'

vi.mock('pdfjs-dist/build/pdf.worker.mjs?url', () => ({ default: 'data:application/javascript,' }))

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

it('keeps the same pending approval and file requirement while displaying six localized action labels', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const originalUrl = location.href
  const showModal = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'showModal')
  const controller = new AbortController()
  const actor = new McpAuthorWindow()
  let approvals: readonly McpApproval[] = []
  const app = new McpApplication({
    ...await prepareMcpGrant('project-import'), expiresAt: null, signal: controller.signal,
  }, actor, rows => { approvals = rows }, vi.fn(), vi.fn(), { start: vi.fn() })
  const name = 'storyforge_project_import_backup'
  const requestKey = crypto.randomUUID()
  const onReview = vi.fn()

  history.replaceState(null, '', '/')
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: vi.fn() })
  try {
    const queued = await app.dispatch(name, { requestKey })
    const approval = approvals[0]
    expect(queued).toMatchObject({ state: 'awaiting_author', operationId: approval.operationId })
    await act(async () => {
      await changeLanguage('zh-CN')
      root.render(<MemoryRouter><AuthorApproval approval={approval} app={app} onReview={onReview} /></MemoryRouter>)
    })
    const dialog = host.querySelector('dialog')
    const advance = dialog?.querySelector<HTMLButtonElement>('.lf-action-primary')
    const decline = dialog?.querySelector<HTMLButtonElement>('button[autofocus], .lf-action:not(.lf-action-primary)')
    const fileInput = dialog?.querySelector<HTMLInputElement>('input[type="file"]')
    const selectFile = vi.spyOn(app, 'selectImportFile')
    expect(advance?.disabled).toBe(true)
    expect(decline?.disabled).toBe(false)
    expect(fileInput?.accept).toBe('.json,application/json')
    for (const [locale, label, approve, reject, fileLabel, fileName] of [
      ['zh-CN', 'StoryForge MCP 操作确认', '确认导入', '拒绝请求',
        '选择要导入的 StoryForge JSON 备份', '选择 MCP 导入备份'],
      ['en', 'StoryForge MCP approval', 'Confirm import', 'Decline request',
        'Choose the StoryForge JSON backup to import', 'Choose MCP import backup'],
      ['fr', 'Approbation d’une opération MCP de StoryForge', 'Confirmer l’importation', 'Refuser la demande',
        'Choisir la sauvegarde JSON StoryForge à importer', 'Choisir la sauvegarde à importer via MCP'],
      ['de', 'StoryForge-MCP-Vorgang bestätigen', 'Import bestätigen', 'Anfrage ablehnen',
        'Zu importierende StoryForge-JSON-Sicherung auswählen', 'Sicherungsdatei für den MCP-Import auswählen'],
      ['it', 'Approvazione di un’operazione MCP di StoryForge', 'Conferma importazione', 'Rifiuta la richiesta',
        'Seleziona il backup JSON di StoryForge da importare', 'Seleziona il backup da importare con MCP'],
      ['es', 'Aprobación de una operación MCP de StoryForge', 'Confirmar importación', 'Rechazar la solicitud',
        'Seleccionar la copia de seguridad JSON de StoryForge que se va a importar',
        'Seleccionar la copia de seguridad que se importará mediante MCP'],
    ] as const) {
      await act(async () => { await changeLanguage(locale) })
      expect(dialog?.getAttribute('aria-label')).toBe(label)
      expect(advance?.textContent).toBe(approve)
      expect(advance?.disabled).toBe(true)
      expect(decline?.textContent).toBe(reject)
      expect(fileInput?.closest('label')?.textContent).toBe(fileLabel)
      expect(fileInput?.getAttribute('aria-label')).toBe(fileName)
      expect(dialog?.querySelector('input[type="file"]')).toBe(fileInput)
      expect(approvals).toEqual([approval])
    }
    expect(selectFile).not.toHaveBeenCalled()
    const cancel = vi.spyOn(app, 'cancel')
    await act(async () => {
      decline?.click()
      expect(cancel).toHaveBeenCalledOnce()
      expect(cancel).toHaveBeenCalledWith(approval.operationId)
      await expect(cancel.mock.results[0].value).resolves.toMatchObject({ state: 'cancelled', operationId: approval.operationId })
    })
    expect(approvals).toEqual([])
    expect(onReview).not.toHaveBeenCalled()
  } finally {
    await act(async () => { root.unmount(); await changeLanguage('zh-CN') })
    controller.abort()
    app.dispose()
    actor.close()
    host.remove()
    if (showModal) Object.defineProperty(HTMLDialogElement.prototype, 'showModal', showModal)
    else Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
    history.replaceState(null, '', originalUrl)
  }
})

it('keeps a denied backup-folder operation pending while its picker and error change language', async () => {
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  const originalUrl = location.href
  const showModal = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'showModal')
  const showDirectoryPicker = Object.getOwnPropertyDescriptor(window, 'showDirectoryPicker')
  const queryPermission = vi.fn().mockResolvedValue('denied')
  const requestPermission = vi.fn().mockResolvedValue('denied')
  const picker = vi.fn().mockResolvedValue({ kind: 'directory', name: '备份原路径', queryPermission, requestPermission })
  const controller = new AbortController()
  const actor = new McpAuthorWindow()
  const onReview = vi.fn()
  let approvals: readonly McpApproval[] = []
  const app = new McpApplication({
    ...await prepareMcpGrant('project-import'), expiresAt: null, signal: controller.signal,
  }, actor, rows => { approvals = rows }, vi.fn(), vi.fn(), { start: vi.fn() })
  const select = vi.spyOn(app, 'selectBackupFolder')
  history.replaceState(null, '', '/')
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: vi.fn() })
  Object.defineProperty(window, 'showDirectoryPicker', { configurable: true, value: picker })
  try {
    const queued = await app.dispatch('storyforge_project_import_backup_folder', { requestKey: crypto.randomUUID() })
    const approval = approvals[0]
    expect(queued).toMatchObject({ state: 'awaiting_author', operationId: approval.operationId })
    await act(async () => {
      await changeLanguage('zh-CN')
      root.render(<MemoryRouter><AuthorApproval approval={approval} app={app} onReview={onReview} /></MemoryRouter>)
    })
    const choose = [...host.querySelectorAll('button')].find(button => button.textContent === '选择备份文件夹')
    const advance = host.querySelector<HTMLButtonElement>('.lf-action-primary')
    expect(choose).toBeDefined()
    expect(advance?.disabled).toBe(true)
    await act(async () => { choose?.click() })
    expect(picker).toHaveBeenCalledExactlyOnceWith({ id: 'storyforge-json-backup-import', mode: 'read' })
    expect(queryPermission).toHaveBeenCalledExactlyOnceWith({ mode: 'read' })
    expect(requestPermission).toHaveBeenCalledExactlyOnceWith({ mode: 'read' })
    for (const [locale, pickerLabel, denied] of [
      ['zh-CN', '选择备份文件夹', '未获得此文件夹的读取权限。'],
      ['en', 'Choose backup folder', 'Read access to this folder was not granted.'],
      ['fr', 'Choisir le dossier des sauvegardes', 'L’accès en lecture à ce dossier n’a pas été accordé.'],
      ['de', 'Sicherungsordner auswählen', 'Der Lesezugriff auf diesen Ordner wurde nicht gewährt.'],
      ['it', 'Scegli la cartella dei backup', 'L’accesso in lettura a questa cartella non è stato concesso.'],
      ['es', 'Elegir la carpeta de las copias de seguridad', 'No se concedió acceso de lectura a esta carpeta.'],
    ] as const) {
      await act(async () => { await changeLanguage(locale) })
      expect(choose?.textContent).toBe(pickerLabel)
      expect(host.textContent).toContain(denied)
      expect(advance?.disabled).toBe(true)
      expect(approvals).toEqual([approval])
    }
    expect(select).not.toHaveBeenCalled()
    expect(onReview).not.toHaveBeenCalled()
    expect(picker).toHaveBeenCalledOnce()
  } finally {
    await act(async () => { root.unmount(); await changeLanguage('zh-CN') })
    controller.abort()
    app.dispose()
    actor.close()
    host.remove()
    if (showModal) Object.defineProperty(HTMLDialogElement.prototype, 'showModal', showModal)
    else Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
    if (showDirectoryPicker) Object.defineProperty(window, 'showDirectoryPicker', showDirectoryPicker)
    else Reflect.deleteProperty(window, 'showDirectoryPicker')
    history.replaceState(null, '', originalUrl)
  }
})

it('changes the live source-evidence labels without losing pasted author input or advancing the import', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const originalUrl = location.href
  const showModal = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'showModal')
  const controller = new AbortController()
  const actor = new McpAuthorWindow()
  let approvals: readonly McpApproval[] = []
  const app = new McpApplication({
    ...await prepareMcpGrant('project-import'), expiresAt: null, signal: controller.signal,
  }, actor, rows => { approvals = rows }, vi.fn(), vi.fn(), { start: vi.fn() })
  const onReview = vi.fn()
  const requestKey = crypto.randomUUID()
  const previewInput = vi.spyOn(app, 'selectPastedImport')

  history.replaceState(null, '', '/')
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: vi.fn() })
  try {
    const queued = await app.dispatch('storyforge_project_import_original', { requestKey, source: 'paste' })
    const approval = approvals[0]
    expect(queued).toMatchObject({ state: 'awaiting_author', operationId: approval.operationId })
    expect(approval.pastedImport).toBe(true)
    await act(async () => {
      await changeLanguage('zh-CN')
      root.render(<MemoryRouter><AuthorApproval approval={approval} app={app} onReview={onReview} /></MemoryRouter>)
    })
    const field = host.querySelector('textarea')!
    const label = field.closest('label')
    const preview = [...host.querySelectorAll('button')].find(button => button.textContent === '预览粘贴内容')!
    expect(preview.disabled).toBe(true)
    const raw = '原创章节 e\u0301 🧭'
    await act(async () => {
      field.focus()
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(field, raw)
      field.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(preview.disabled).toBe(false)
    for (const [locale, fieldLabel, button] of [
      ['zh-CN', '粘贴 MCP 原文', '预览粘贴内容'],
      ['en', 'Paste the MCP source text', 'Preview pasted text'],
      ['fr', 'Coller le texte source MCP', 'Prévisualiser le texte collé'],
      ['de', 'MCP-Quelltext einfügen', 'Eingefügten Text anzeigen'],
      ['it', 'Incolla il testo sorgente MCP', 'Anteprima del testo incollato'],
      ['es', 'Pegar el texto original de MCP', 'Previsualizar el texto pegado'],
    ] as const) {
      await act(async () => { await changeLanguage(locale) })
      expect(label?.textContent?.trim().startsWith(fieldLabel)).toBe(true)
      expect(preview.textContent).toBe(button)
      expect(host.querySelector('textarea')).toBe(field)
      expect(field.value).toBe(raw)
      expect(document.activeElement).toBe(field)
      expect(approvals).toEqual([approval])
    }
    expect(previewInput).not.toHaveBeenCalled()
    expect(onReview).not.toHaveBeenCalled()
    const failure = mcpUnavailable()
    previewInput.mockRejectedValueOnce(failure)
    await act(async () => { preview.click() })
    for (const [locale, message] of [
      ['es', 'La conexión actual a StoryForge no permite acceder al recurso solicitado.'],
      ['fr', 'Cette connexion à StoryForge ne permet pas d’accéder à la ressource demandée.'],
      ['de', 'Die angeforderte Ressource ist über diese StoryForge-Verbindung nicht verfügbar.'],
      ['it', 'La risorsa richiesta non è disponibile per questa connessione a StoryForge.'],
      ['zh-CN', '当前 StoryForge 连接无法访问请求的资源。'],
      ['en', failure.message],
    ] as const) {
      await act(async () => { await changeLanguage(locale) })
      expect(host.querySelector('[role="alert"]')?.textContent).toBe(message)
      expect(field.value).toBe(raw)
      expect(approvals).toEqual([approval])
      expect(previewInput).toHaveBeenCalledExactlyOnceWith(approval.operationId, raw)
    }
    previewInput.mockRejectedValueOnce(new Error(failure.message))
    await act(async () => { preview.click() })
    await act(async () => { await changeLanguage('fr') })
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(failure.message)
    expect(previewInput).toHaveBeenCalledTimes(2)
  } finally {
    await act(async () => { root.unmount(); await changeLanguage('zh-CN') })
    controller.abort()
    app.dispose()
    actor.close()
    host.remove()
    if (showModal) Object.defineProperty(HTMLDialogElement.prototype, 'showModal', showModal)
    else Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
    history.replaceState(null, '', originalUrl)
  }
})
