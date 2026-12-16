const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('storyforgeClient', Object.freeze({
  getLanguage: () => ipcRenderer.invoke('client-language:get'),
  setLanguage: (/** @type {{locale:string}} */ value) => ipcRenderer.invoke('client-language:set', value),
  mcp: /** @param {unknown} message */ message => ipcRenderer.invoke('storyforge-mcp:window', message),
  http: Object.freeze({
    getCapabilities: () => ipcRenderer.invoke('client-http:capabilities'),
    open: /** @param {unknown} options */ options => ipcRenderer.invoke('client-http:open', options),
    openChunked: /** @param {unknown} options */ options => ipcRenderer.invoke('client-http:openChunked', options),
    read: /** @param {unknown} options */ options => ipcRenderer.invoke('client-http:read', options),
    cancel: /** @param {unknown} options */ options => ipcRenderer.invoke('client-http:cancel', options),
  }),
  getState: () => ipcRenderer.invoke('client-update:state'),
  check: (/** @type {unknown} */ request) => ipcRenderer.invoke('client-update:check', request),
  download: (/** @type {unknown} */ request) => ipcRenderer.invoke('client-update:download', request),
  install: (/** @type {unknown} */ request) => ipcRenderer.invoke('client-update:install', request),
  updateReceipt: (/** @type {string} */ operationId, /** @type {string} */ browserToken) => ipcRenderer.invoke('client-update:receipt', operationId, browserToken),
  onRestartPreparation: (/** @type {(request:import('../../src/lib/platform/client-restart-request.js').DesktopRestartRequest)=>Promise<boolean>} */ prepare,
    /** @type {(id:string)=>void} */ resume) => {
    /** @type {(_event:import('electron').IpcRendererEvent,request:import('../../src/lib/platform/client-restart-request.js').DesktopRestartRequest)=>void} */
    const onPrepare = (_event, request) => {
      void Promise.resolve().then(() => prepare(request)).then(
        ready => ipcRenderer.send('client-restart:ready', request.id, ready === true),
        () => ipcRenderer.send('client-restart:ready', request.id, false),
      ).catch(() => {})
    }
    /** @type {(_event:import('electron').IpcRendererEvent,id:string)=>void} */
    const onResume = (_event, id) => resume(id)
    ipcRenderer.on('client-restart:prepare', onPrepare)
    ipcRenderer.on('client-restart:resume', onResume)
    return () => {
      ipcRenderer.removeListener('client-restart:prepare', onPrepare)
      ipcRenderer.removeListener('client-restart:resume', onResume)
    }
  },
  diagnostics: () => ipcRenderer.invoke('client-diagnostics:read'),
  diagnosticContext: (/** @type {unknown} */ value) => ipcRenderer.invoke('client-diagnostics:context', value),
  telemetryAllowed: () => ipcRenderer.invoke('client-diagnostics:allowed'),
  subscribe: (/** @type {(state:unknown)=>void} */ callback) => {
    /** @type {(_event:import('electron').IpcRendererEvent,state:unknown)=>void} */
    const listener = (_event, state) => callback(state)
    ipcRenderer.on('client-update:changed', listener)
    return () => ipcRenderer.removeListener('client-update:changed', listener)
  },
}))
