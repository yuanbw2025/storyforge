import { useTranslation } from '../../i18n'
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useState } from 'react'
import { LayoutList } from 'lucide-react'
import { storyStructures, type StoryStructure } from '../../lib/types/outline'

export default function OutlineStructureMenu({ onSelect }: { onSelect: (structure: StoryStructure) => void }) {
  const { lang } = useTranslation()
  const [open, setOpen] = useState(false)

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)}
        className="flex items-center gap-1 px-2 py-1 text-xs text-text-muted hover:text-accent border border-border rounded-md transition-colors"><SfProjectMessage id="/source_7a72ec4363f5d5a126b14763" params={{p0: (<LayoutList className="w-3 h-3" />)}} /></button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1 z-20 bg-bg-elevated border border-border rounded-lg shadow-lg py-1 min-w-[160px]">
            {(Object.entries(storyStructures(lang)) as [StoryStructure, { label: string; blocks: string[] }][]).map(([key, definition]) => (
              <button key={key} onClick={() => { onSelect(key); setOpen(false) }}
                className="w-full px-3 py-1.5 text-left text-xs text-text-primary hover:bg-bg-hover transition-colors">
                <span className="font-medium">{definition.label}</span>
                {definition.blocks.length > 0 && (
                  <span className="text-text-muted ml-1"><SfProjectMessage id="/source_ecb8228e255ca69473d2c474" params={{p0: (definition.blocks.length)}} /></span>
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
