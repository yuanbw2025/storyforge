import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {getLang} from '../../i18n'
import {prepareProjectCopyLocale, projectCopyTranslator} from '../../i18n/project-copy'
import { createWorkspace } from '../workspace/create-workspace'
import { createHistory } from './domain'
import { readCatalog, installFromCatalog } from './catalog'
import { activePackages, enablePackage, extensionScope, putExtensionRecord } from './store'
import type { ExtensionOwner, ExtensionPackage } from './types'

/** Called only after explicit host confirmation; creates new isolated example content. */
export async function createWorkshopExample(owner: ExtensionOwner): Promise<number> {
  const locale = getLang()
  await prepareProjectCopyLocale(locale)
  const copy = projectCopyTranslator(locale)
  const catalog = await readCatalog()
  const ids = owner === 'world' ? ['storyforge.world-timeline'] : ['storyforge.writer-kit', 'storyforge.story-board', 'storyforge.plot-flow', 'storyforge.research-desk']
  const packages: ExtensionPackage[] = []
  for (const id of ids) {
    const entry = catalog.entries.find(entry => entry.id === id)
    if (!entry) throw ((sfErrorP0) => new SfProjectCopyError("/source_667b759fafe261ce8bdff8f5", `官方参考目录缺少 ${sfErrorP0}`, {p0: sfErrorP0}))(`${(id)}`)
    const installed = await installFromCatalog(entry, catalog)
    packages.push(installed.find(pkg => pkg.pluginId === id)!)
  }
  const created = await createWorkspace({ name: owner === 'world' ? copy.text("/source_4e7a842a57825dc6f9797c19") : copy.text("/source_f153b36958f6c9d31c9e24c4"), description: '', genres: [], status: 'drafting', targetWordCount: 30000 }, {purpose: owner === 'world' ? 'world-engine' : 'independent-work', kind:'novel', novelProfile:'long'})
  const scope = await extensionScope(created.project.id!, owner)
  for (const pkg of packages) await enablePackage(pkg,scope,undefined,locale)
  const active = await activePackages(scope)
  if (owner === 'world') {
    const profile = active.find(row=>row.pkg.pluginId === 'storyforge.world-timeline')!.profile
    await createHistory(profile,{title:copy.text("/source_23d812cc636cfc904341a7a2"),time:'1',description:copy.text("/source_6d2774084ab481e8e8a91c7f")})
    await createHistory(profile,{title:copy.text("/source_dd4c76d881352b6eee6c726f"),time:'125',description:copy.text("/source_adcecfea70c29532a31ed324")})
  } else {
    const notes = active.find(row=>row.pkg.pluginId === 'storyforge.writing-notes')!
    await putExtensionRecord(notes.profile, notes.pkg.manifest, {key:'main',schemaId:'note',expectedRevision:null,payload:{text:copy.text("/source_b61fd1a0dc10a5d3f70e26c5")}})
    const board = active.find(row=>row.pkg.pluginId === 'storyforge.story-board')!.profile
    await createHistory(board,{title:copy.text("/source_754e72893230839d3a357312"),time:copy.text("/source_1f3e6000d301b7813cbf7615"),description:copy.text("/source_63e1eca49fb90ef98eaf65ad")})
  }
  return created.project.id!
}
