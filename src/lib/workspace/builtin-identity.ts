// The preset installer owns these workspaces. A user project can have the same
// Work kind, title and editor as a preset, so none of those identify an installation.
export const BUILTIN_WORKSPACE_UIDS = Object.freeze({
  mistHarbor: 'WS-7a0b2b8b-b950-524f-8246-d840b07e2caa',
  tidemark: 'WS-8d0fd100-b1e1-4ac7-9055-746964656d61',
  tidemarkEcho: 'WS-8d0fd100-b1e1-4ac7-9055-6563686f0001',
  aphelion: 'WS-4afebfa2-f318-45e7-a068-617068656c69',
  saltRidge: 'WS-5942cf5a-0dca-5ca2-b6de-e59863c8a9ef',
})

const reserved = new Set<string>(Object.values(BUILTIN_WORKSPACE_UIDS))

export function isBuiltinWorkspace(uid: unknown): boolean {
  return typeof uid === 'string' && reserved.has(uid)
}
