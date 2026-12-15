import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { creatorArtifactLabel, creatorReferenceFieldLabel } from '../../src/i18n/creator-artifact-captions.generated'
import proof from '../../docs/roadmap/internationalization-artifact-captions-manifest.json'

it('renders all fixed artifact/reference captions in six locales without changing source metadata or unknown values', async () => {
  const source=readFileSync(proof.source.path,'utf8')
  const unique=new Map(proof.entries.map(e=>[e.role+'\0'+e.id,e]))
  expect(unique.size).toBe(92)
  for(const locale of SUPPORTED_LOCALES){
    await prepareProjectCopyLocale(locale)
    for(const e of unique.values()){
      const original=source.slice(e.origin.start+1,e.origin.end-1)
      const native=e.role==='artifact' ? creatorArtifactLabel(locale,e.id,original)
        : creatorReferenceFieldLabel(locale,e.id.split('\0')[0],original)
      expect(native).toBe(projectCopyTranslator(locale).text(e.key as `/source_${string}`))
      if(locale!=='zh-CN')expect(native).not.toMatch(/\p{Script=Han}/u)
    }
    expect(creatorArtifactLabel(locale,'author.custom','作者 title Français {p0}')).toBe('作者 title Français {p0}')
    expect(creatorReferenceFieldLabel(locale,'author.custom','作者 field')).toBe('作者 field')
  }
  expect(readFileSync(proof.source.path,'utf8')).toBe(source)
},20000)

it('rejects changed known software captions in foreign display without guessing a translation', async () => {
  await prepareProjectCopyLocale('en')
  expect(()=>creatorArtifactLabel('en','text-open-world.source-pin','Changed')).toThrow(/I18N_ARTIFACT_CAPTION_CHANGED/)
})
