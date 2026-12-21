import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText, ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { TableSpec } from '../registry/types'

type StructureSpec = Pick<TableSpec, 'name' | 'exportIdField' | 'tree' | 'exportRemap'>

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isPortableId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function inspectRows(spec: StructureSpec, input: readonly unknown[], locale?: LangCode) {
  const errors: string[] = []
  const ordered: Record<string, unknown>[] = []
  if (!spec.exportIdField && !spec.tree) return { errors, ordered }
  const rows = new Map<number, Record<string, unknown>>()
  for (const [index, row] of input.entries()) {
    const path = `${spec.name}[${index}]`
    if (!isRecord(row)) { errors.push(formatProjectCopyText(locale, '/source_4a747097b1adff315666fc8a', `${path} 必须是对象。`, { p0: path })); continue }
    if (!isPortableId(row._exportId)) { errors.push(formatProjectCopyText(locale, '/source_407055799f7be546494e745f', `${path}._exportId 必须是非负安全整数。`, { p0: path })); continue }
    if (rows.has(row._exportId)) errors.push(formatProjectCopyText(locale, '/source_8672d71c8678365f6444ed61', `${path}._exportId=${row._exportId} 重复。`, { p0: path, p1: row._exportId }))
    rows.set(row._exportId, row)
  }
  if (errors.length || !spec.tree) return { errors, ordered }
  const parent = spec.exportRemap?.find(ref => ref.selfTree && ref.field === spec.tree!.parentField)
  if (!spec.exportIdField || !parent) throw ((sfErrorP04) => new SfProjectCopyError("/source_7cb290901d4f80d95b6ca148", `${sfErrorP04} 的树形便携身份/父引用未登记。`, {p0: sfErrorP04}))(`${(spec.name)}`)
  const roots: number[] = []
  const sourceIndex = new Map<number, number>()
  const children = new Map<number, number[]>()
  for (const [id, row] of rows) {
    sourceIndex.set(id, sourceIndex.size)
    const parentId = row[parent.exportAs]
    if (parentId == null) { roots.push(id); continue }
    if (!isPortableId(parentId) || !rows.has(parentId)) {
      errors.push(formatProjectCopyText(locale, '/source_27d4ed9909f196840e86e30f', `${spec.name}[_exportId=${id}].${parent.exportAs}=${String(parentId)} 父记录缺失或 ID 无效。`, { p0: spec.name, p1: id, p2: parent.exportAs, p3: String(parentId) }))
      continue
    }
    const siblings = children.get(parentId) ?? []
    siblings.push(id); children.set(parentId, siblings)
  }
  if (errors.length) return { errors, ordered }
  // The legacy importer scanned the input from left to right on each pass.
  // A child appearing before its parent waits one extra pass. Keep that
  // stable order without repeatedly scanning reversed chains.
  const passByIndex = Array<number>(rows.size).fill(0)
  for (let index = 0; index < roots.length; index++) {
    const id = roots[index]
    const parentIndex = sourceIndex.get(id)!
    for (const child of children.get(id) ?? []) {
      const childIndex = sourceIndex.get(child)!
      passByIndex[childIndex] = passByIndex[parentIndex] + (childIndex < parentIndex ? 1 : 0)
      roots.push(child)
    }
  }
  if (roots.length !== rows.size) {
    const placed = new Set(roots)
    const blocked = [...rows.keys()].find(id => !placed.has(id))!
    errors.push(formatProjectCopyText(locale, '/source_64d527e34c463d0223ad5e9a', `${spec.name}[_exportId=${blocked}] 的父链形成循环。`, { p0: spec.name, p1: blocked }))
    return { errors, ordered }
  }
  const passes: Record<string, unknown>[][] = []
  for (const [id, row] of rows) {
    const pass = passByIndex[sourceIndex.get(id)!]
    passes[pass] ??= []
    passes[pass].push(row)
  }
  return { errors, ordered: passes.flat() }
}

/** Shared by the read-only preflight and the direct registry import boundary. */
export function inspectPortableTableStructure(spec: StructureSpec, rows: readonly unknown[], locale?: LangCode): string[] {
  return inspectRows(spec, rows, locale).errors
}

export function orderPortableTreeRows<T extends Record<string, unknown>>(spec: StructureSpec, rows: T[]): T[] {
  if (!spec.tree) throw ((sfErrorP03) => new SfProjectCopyError("/source_dca82637e567572a4dece9a2", `${sfErrorP03} 未登记为树表。`, {p0: sfErrorP03}))(`${(spec.name)}`)
  const result = inspectRows(spec, rows)
  if (result.errors.length) throw ((sfErrorP02) => new SfProjectCopyError("/source_5b4d406735af225e467424d6", `[deriveImport] ${sfErrorP02}`, {p0: sfErrorP02}))(`${(result.errors.join('；'))}`)
  return result.ordered as T[]
}

type ReferenceSpec = Pick<TableSpec, 'name' | 'exportIdField' | 'exportRemap' | 'domainOwner'>
type PortableOwnerShadow = { kind: 'world' | 'work' | 'instance'; exportId: number; field: string }

/** Interpret the existing portable owner shadows once at both boundaries. A
 * malformed non-null opposite value is never the same thing as an empty slot. */
export function readPortableOwnerShadowV1(spec: ReferenceSpec, row: Record<string, unknown>): PortableOwnerShadow | null {
  if (spec.name === 'worlds' || spec.name === 'works') return null
  const locator = spec.domainOwner?.locator
  if (!locator || locator.kind === 'workspace' || locator.kind === 'parent') return null
  const world = row._worldOwnerExportId
  const work = row._workOwnerExportId
  const instance = row._instanceOwnerExportId
  const invalid = () => { throw ((sfErrorP0) => new SfProjectCopyError("/source_3593cf49d82b1b1b9dbe4c0b", `${sfErrorP0} owner 缺失或越界：便携归属无效或存在多个 owner。`, {p0: sfErrorP0}))(`${(spec.name)}`) }
  if (locator.kind === 'field') {
    if (locator.owner === 'world') return isPortableId(world) && work == null && instance == null
      ? { kind: 'world', exportId: world, field: locator.field } : invalid()
    if (locator.owner === 'work') return isPortableId(work) && world == null && instance == null
      ? { kind: 'work', exportId: work, field: locator.field } : invalid()
    // The runtime instance table is itself the root; it has no owner shadow.
    return null
  }
  if (locator.kind === 'exclusive-fields') {
    if (isPortableId(world) && work == null && instance == null) return { kind: 'world', exportId: world, field: locator.worldField }
    if (isPortableId(work) && world == null && instance == null) return { kind: 'work', exportId: work, field: locator.workField }
  } else {
    if (locator.worldField && isPortableId(world) && work == null && instance == null) return { kind: 'world', exportId: world, field: locator.worldField }
    if (isPortableId(work) && world == null && instance == null) return { kind: 'work', exportId: work, field: locator.workField }
    if (isPortableId(instance) && work == null && world == null) return { kind: 'instance', exportId: instance, field: locator.instanceField }
  }
  return invalid()
}

/** Pure structure/ownership preflight shared by public inspection and direct
 * derive import. Existing nullable remaps still validate only when supplied. */
export function inspectPortableRequiredReferencesV1(
  specs: readonly ReferenceSpec[], backup: Record<string, unknown>, locale?: LangCode,
): string[] {
  const errors: string[] = []
  const specByName = new Map(specs.map(spec => [spec.name, spec]))
  const idMaps = new Map<string, Map<number, Record<string, unknown>>>()
  function indexFor(name: string) {
    const cached = idMaps.get(name)
    if (cached) return cached
    const index = new Map<number, Record<string, unknown>>()
    const spec = specByName.get(name)
    const rows = backup[name]
    if (spec && Array.isArray(rows)) rows.forEach((row, position) => {
      if (!isRecord(row)) return
      const id = spec.exportIdField ? row._exportId : position
      if (isPortableId(id)) index.set(id, row)
    })
    idMaps.set(name, index)
    return index
  }
  const worldOfWork = (work: Record<string, unknown> | undefined) => {
    const worldRef = specByName.get('works')?.exportRemap?.find(ref => ref.field === 'worldId')
    return worldRef && work?.[worldRef.exportAs]
  }

  for (const spec of specs) {
    const rows = spec.name === 'projects' ? [backup.project] : backup[spec.name]
    if (!Array.isArray(rows)) continue
    for (const [position, row] of rows.entries()) {
      if (!isRecord(row)) continue
      const path = spec.name === 'projects' ? 'project' : `${spec.name}[${position}]`
      for (const ref of spec.exportRemap ?? []) {
        if (!ref.requiredOnImport && ref.onUnmapped !== 'require') continue
        const portable = row[ref.exportAs]
        const label = `${path}.${ref.exportAs}`
        if (portable == null && !ref.requiredOnImport) continue
        if (!isPortableId(portable)) {
          errors.push(formatProjectCopyText(locale, '/source_faaf9452d91d030c1875f3be', `${label} 必须是非空的非负安全整数。`, { p0: label }))
          continue
        }
        const target = indexFor(ref.remapVia).get(portable)
        if (!target) {
          errors.push(formatProjectCopyText(locale, '/source_4a07e9931e6fdcab46343e81', `${label}=${portable} 没有对应的 ${ref.remapVia} 记录。`, { p0: label, p1: portable, p2: ref.remapVia }))
          continue
        }
        if (ref.sameWorkOnImport && (!isPortableId(row._workOwnerExportId) || row._workOwnerExportId !== target._workOwnerExportId))
          errors.push(formatProjectCopyText(locale, '/source_4690c8b29b7000cbdc2be360', `${label} 只允许指向同一 Work 的记录。`, { p0: label }))
      }

      let shadow: PortableOwnerShadow | null
      try { shadow = readPortableOwnerShadowV1(spec, row) }
      catch (error) {
        errors.push(`${path}: ${error instanceof Error ? error.message : String(error)}`)
        continue
      }
      if (!shadow) continue
      const targetTable = shadow.kind === 'world' ? 'worlds' : shadow.kind === 'work' ? 'works' : 'productRuntimeSessions'
      if (!indexFor(targetTable).has(shadow.exportId))
        errors.push(formatProjectCopyText(locale, '/source_db3a2e5bc5e6e105d7ef85d9', `${path} owner 越界：没有对应的 ${targetTable} 根。`, { p0: path, p1: targetTable }))
      const locator = spec.domainOwner?.locator
      const same = spec.exportRemap?.find(ref => ref.field === shadow.field)
      if (same && row[same.exportAs] != null && row[same.exportAs] !== shadow.exportId)
        errors.push(formatProjectCopyText(locale, '/source_3dda9d7b72eff2d4ae075bf9', `${path}.${same.exportAs} 与便携 owner 不一致。`, { p0: path, p1: same.exportAs }))
      if (locator?.kind === 'exclusive-fields' || locator?.kind === 'exclusive-work-instance') {
        const fields = locator.kind === 'exclusive-fields'
          ? [locator.workField, locator.worldField]
          : [locator.workField, locator.instanceField, locator.worldField]
        for (const field of fields.filter(field => field && field !== shadow.field)) {
          const opposite = spec.exportRemap?.find(ref => ref.field === field)
          if (opposite && row[opposite.exportAs] != null) errors.push(formatProjectCopyText(locale, '/source_3c8f9506f402d95d8f4382fc', `${path}.${opposite.exportAs} 与互斥 owner 冲突。`, { p0: path, p1: opposite.exportAs }))
        }
      }
    }
  }

  const ownership = backup.ownership
  if (isRecord(ownership) && ownership.contractVersion === 1) {
    const world = ownership.worldExportId
    const work = ownership.workExportId
    if (!isPortableId(world) || !indexFor('worlds').has(world) ||
      !isPortableId(work) || worldOfWork(indexFor('works').get(work)) !== world)
      errors.push(formatProjectCopyText(locale, '/source_95a73a5e045fa58fef6a099e', 'ownership 的 active Work 不属于指定 World，或引用了不存在的根。'))
    const project = backup.project
    if (isRecord(project)) {
      const refs = specByName.get('projects')?.exportRemap
      const activeWorld = refs?.find(ref => ref.field === 'activeWorldId')
      const activeWork = refs?.find(ref => ref.field === 'activeWorkId')
      if (activeWorld && project[activeWorld.exportAs] !== world) errors.push(formatProjectCopyText(locale, '/source_3a5df5f82bdf36336bbdad96', `project.${activeWorld.exportAs} 与 ownership 不一致。`, { p0: activeWorld.exportAs }))
      if (activeWork && project[activeWork.exportAs] !== work) errors.push(formatProjectCopyText(locale, '/source_3a5df5f82bdf36336bbdad96', `project.${activeWork.exportAs} 与 ownership 不一致。`, { p0: activeWork.exportAs }))
    }
  }
  return errors
}
