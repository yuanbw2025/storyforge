const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('storyforgeClient', Object.freeze({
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
