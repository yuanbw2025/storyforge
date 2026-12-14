import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useAuthorRecordSavesV1 } from '../shared/AuthorRecordSaveScope'
import type { LocalSaveIntentV1, LocalSaveAckV1 } from '../../lib/authoring/local-save-evidence'
import { useMemo } from 'react'
import { Plus, Sparkles, Trash2, Search, RefreshCw } from 'lucide-react'
import type { OutlineNode, StoryStructure, WorldGroup } from '../../lib/types'
import AcknowledgedTextField from '../shared/AcknowledgedTextField'
import { useDragReorder } from './useDragReorder'
import OutlineStructureMenu from './OutlineStructureMenu'
import { OutlineChapterRow, OutlineStoryBlockSection } from './OutlineChapterTree'
import type { ChapterDragPayload, GetActiveChapterDrag } from './chapter-drag'
import {
  INITIAL_RECORD_TARGET_CLASS,
  initialRecordTargetAttributes,
} from '../shared/initial-record-target'

interface Props {
  volume: OutlineNode | null
  nodes: OutlineNode[]
  initialTargetNodeId?: number | null
  multiWorldEnabled: boolean
  worldGroups: WorldGroup[]
  aiStreaming: boolean
  activeChapterDrag: ChapterDragPayload | null
  getActiveChapterDrag: GetActiveChapterDrag
  onChapterDragStart: (payload: ChapterDragPayload) => void
  onChapterDragEnd: () => void
  onUpdateNode: (id: number, patch: Partial<OutlineNode>, options?: { expected?: Partial<OutlineNode>; confirmation?: LocalSaveIntentV1 }) => void | Promise<void | LocalSaveAckV1>
  onDeleteNode: (id: number) => void
  onGenerateVolume: (volumeId: number) => void
  onGenerateAllChapters: () => void
  onAddChapter: (parentId?: number) => void
  onDeleteVolume: () => void
  onAddStructure: (structure: StoryStructure) => void
  onInsertChapterAfter: (chapterId: number, parentId: number) => void
  onGenerateChapter: (chapterId: number) => void
  onOpenChapter?: (chapterId: number) => void
  onOpenDetailedOutline?: (chapterId: number) => void
  onReorderNodes: (orderedIds: number[]) => void
  onMoveChapter: (chapterId: number, targetParentId: number, index: number) => Promise<void>
  onReviewChapters: () => void
  onClearChapters: () => void
}

export default function OutlineVolumeDetail({
  volume,
  nodes,
  initialTargetNodeId,
  multiWorldEnabled,
  worldGroups,
  aiStreaming,
  activeChapterDrag,
  getActiveChapterDrag,
  onChapterDragStart,
  onChapterDragEnd,
  onUpdateNode,
  onDeleteNode,
  onGenerateVolume,
  onGenerateAllChapters,
  onAddChapter,
  onDeleteVolume,
  onAddStructure,
  onInsertChapterAfter,
  onGenerateChapter,
  onOpenChapter,
  onOpenDetailedOutline,
  onReorderNodes,
  onMoveChapter,
  onReviewChapters,
  onClearChapters,
}: Props) {
  const sfProjectCopy = useSfProjectCopy()

  const savedText = useAuthorRecordSavesV1('outlineNodes', volume)
  const storyBlocks = useMemo(() => (
    volume
      ? nodes.filter(node => node.parentId === volume.id && node.type === 'storyBlock').sort((a, b) => a.order - b.order)
      : []
  ), [nodes, volume])
  const directChapters = useMemo(() => (
    volume
      ? nodes.filter(node => node.parentId === volume.id && node.type === 'chapter').sort((a, b) => a.order - b.order)
      : []
  ), [nodes, volume])
  const blockChapterCount = useMemo(() => nodes.filter(node => (
    node.type === 'chapter' && storyBlocks.some(block => block.id === node.parentId)
  )).length, [nodes, storyBlocks])
  const directChaptersDnD = useDragReorder(directChapters.map(chapter => chapter.id), onReorderNodes)
  const hasBlocks = storyBlocks.length > 0

  if (!volume) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-text-muted gap-3">
        <div className="text-4xl opacity-20">📖</div>
        <p className="text-sm"><SfProjectMessage id="/source_325a6d13343e987d3c22de84" /></p>
      </div>
    )
  }

  return (
    <div
      {...initialRecordTargetAttributes(volume.id === initialTargetNodeId, volume.id)}
      className={`space-y-4 rounded-xl ${volume.id === initialTargetNodeId ? INITIAL_RECORD_TARGET_CLASS : ''}`}
    >
      <div className="flex items-center justify-between">
        <AcknowledgedTextField input label={sfProjectCopy.text("/source_a096c7dc5d3d4e7a857533bd")}
          value={volume.title}
          localSave={savedText('title')}
          onCommit={(value, expected, confirmation) => onUpdateNode(volume.id!, { title: value }, { expected: { title: expected as string }, ...(confirmation ? { confirmation } : {}) })}
          className="text-lg font-bold bg-transparent text-text-primary outline-none flex-1"
        />
        <div className="flex items-center gap-1.5">
          {!volume.summary.trim() && (
            <button
              onClick={() => onGenerateVolume(volume.id!)}
              disabled={aiStreaming}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-bg-elevated text-accent rounded-md hover:bg-accent/10 border border-accent/30 disabled:opacity-50 transition-colors"
            ><SfProjectMessage id="/source_215c256f5ca4f13682b11e5d" params={{p0: (<Sparkles className="w-3.5 h-3.5" />)}} /></button>
          )}
          <button
            onClick={onGenerateAllChapters}
            disabled={aiStreaming}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-accent text-white rounded-md hover:bg-accent-hover disabled:opacity-50 transition-colors"
          ><SfProjectMessage id="/source_a271ed3d9cdf591893ce5f3b" params={{p0: (<Sparkles className="w-3.5 h-3.5" />)}} /></button>
          <button
            onClick={onClearChapters}
            disabled={aiStreaming}
            title={sfProjectCopy.text("/source_4d790a3f476a75047c5f52c3")}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-warning/10 text-warning rounded-md hover:bg-warning/20 border border-warning/30 disabled:opacity-50 transition-colors"
          ><SfProjectMessage id="/source_cd4609976880be4897ef3b36" params={{p0: (<RefreshCw className="w-3.5 h-3.5" />)}} /></button>
          <button
            onClick={() => onAddChapter()}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-bg-elevated text-text-secondary rounded-md hover:text-text-primary border border-border transition-colors"
          ><SfProjectMessage id="/source_dcf9d9af768f0350de3ed1d2" params={{p0: (<Plus className="w-3.5 h-3.5" />)}} /></button>
          <button onClick={onDeleteVolume} title={sfProjectCopy.text("/source_210f9bf00cc5fdb229d3a923")} className="p-1.5 text-text-muted hover:text-error rounded transition-colors">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {multiWorldEnabled && worldGroups.length > 1 && (
        <div className="flex items-center gap-2">
          <label className="text-xs text-text-muted"><SfProjectMessage id="/source_c641d406eb342f759648cadd" /></label>
          <AcknowledgedTextField label={sfProjectCopy.text("/source_c641d406eb342f759648cadd")}
            value={volume.worldGroupId === undefined ? undefined : volume.worldGroupId == null ? '' : String(volume.worldGroupId)}
            onCommit={(value, expected) => onUpdateNode(volume.id!, { worldGroupId: value ? Number(value) : null }, { expected: { worldGroupId: expected === undefined ? undefined : expected === '' ? null : Number(expected) } })}
            choices={[{ value: '', label: sfProjectCopy.text('/source_495b4dd308f47400ccee0333') }, ...worldGroups.map(group => ({ value: String(group.id), label: `${group.icon || '🌐'} ${group.name}` }))]}
            className="px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent cursor-pointer"
          />
        </div>
      )}

      <div>
        <label className="text-xs text-text-muted mb-1 block"><SfProjectMessage id="/source_0b6b1fda69f4b0dee32b57ad" /></label>
        <AcknowledgedTextField markdownRead autoGrow label={sfProjectCopy.text("/source_0b6b1fda69f4b0dee32b57ad")}
          value={volume.summary}
          localSave={savedText('summary')}
          onCommit={(value, expected, confirmation) => onUpdateNode(volume.id!, { summary: value }, { expected: { summary: expected as string }, ...(confirmation ? { confirmation } : {}) })}
          placeholder={sfProjectCopy.text("/source_abb08fea19615fa7270dc3cc")}
          rows={3}
          className="w-full px-3 py-2 bg-bg-surface border border-border rounded-md text-text-secondary text-sm focus:outline-none focus:border-accent"
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium text-text-primary">
            {hasBlocks ? <SfProjectMessage2 id="/source_ba5856e1f6d9ef2d9e246553" /> : <SfProjectMessage2 id="/source_b944b729cbbef2b73fbbb263" />}
            <span className="text-text-muted font-normal ml-1"><SfProjectMessage id="/source_e5c2590b38d03352f322a57f" params={{p0: (directChapters.length + blockChapterCount)}} /></span>
          </h3>
          <div className="flex items-center gap-2">
            {directChapters.length + blockChapterCount > 0 && (
              <button
                onClick={onReviewChapters}
                className="flex items-center gap-1 px-2 py-1 text-[10px] text-accent border border-accent/30 rounded hover:bg-accent/10 transition-colors"
                title={sfProjectCopy.text("/source_837e906fd8bf88b67499229d")}
              ><SfProjectMessage id="/source_14dcc0365afc29b51ad53027" params={{p0: (<Search className="w-3 h-3" />)}} /></button>
            )}
            {!hasBlocks && <OutlineStructureMenu onSelect={onAddStructure} />}
          </div>
        </div>

        {hasBlocks && (
          <div className="space-y-3 mb-3">
            {storyBlocks.map(block => {
              const blockChapters = nodes
                .filter(node => node.parentId === block.id && node.type === 'chapter')
                .sort((a, b) => a.order - b.order)
              return (
                <OutlineStoryBlockSection
                  key={block.id}
                  block={block}
                  chapters={blockChapters}
                  initialTargetNodeId={initialTargetNodeId}
                  onUpdateNode={onUpdateNode}
                  onDeleteNode={onDeleteNode}
                  onAddChapter={() => onAddChapter(block.id!)}
                  onOpenChapter={onOpenChapter}
                  onOpenDetailedOutline={onOpenDetailedOutline}
                  onReorder={onReorderNodes}
                  onInsertAfter={chapterId => onInsertChapterAfter(chapterId, block.id!)}
                  onGenerateChapter={onGenerateChapter}
                  onMoveChapter={onMoveChapter}
                  activeChapterDrag={activeChapterDrag}
                  getActiveChapterDrag={getActiveChapterDrag}
                  onChapterDragStart={onChapterDragStart}
                  onChapterDragEnd={onChapterDragEnd}
                />
              )
            })}
            <button
              onClick={() => onAddStructure('custom')}
              className="w-full py-2 text-xs text-text-muted border border-dashed border-border rounded-lg hover:text-accent hover:border-accent/50 transition-colors"
            >
              <SfProjectMessage id="/source_66418a2986286df2281cb6f6" /></button>
          </div>
        )}

        {hasBlocks && directChapters.length > 0 && <h4 className="text-xs text-text-muted mb-2"><SfProjectMessage id="/source_88a9d3e61a4d1ac229df4893" /></h4>}
        {(!hasBlocks || directChapters.length > 0) && (
          directChapters.length === 0 ? (
            <div className="text-center py-8 text-text-muted text-sm border border-dashed border-border rounded-lg">
              <SfProjectMessage id="/source_0110af64203c81e8f93d7e37" /></div>
          ) : (
            <div className="space-y-1">
              {directChapters.map((chapter, index) => (
                <OutlineChapterRow
                  key={chapter.id}
                  ch={chapter}
                  idx={index}
                  targeted={chapter.id === initialTargetNodeId}
                  onUpdate={onUpdateNode}
                  onDelete={onDeleteNode}
                  onOpen={onOpenChapter}
                  onOpenDetail={onOpenDetailedOutline}
                  dnd={directChaptersDnD.itemDnD(chapter.id)}
                  onInsertAfter={() => onInsertChapterAfter(chapter.id!, volume.id!)}
                  onGenerate={() => onGenerateChapter(chapter.id!)}
                  parentId={volume.id!}
                  onMoveChapter={onMoveChapter}
                  activeChapterDrag={activeChapterDrag}
                  getActiveChapterDrag={getActiveChapterDrag}
                  onChapterDragStart={onChapterDragStart}
                  onChapterDragEnd={onChapterDragEnd}
                />
              ))}
            </div>
          )
        )}
      </div>
    </div>
  )
}
