import { useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useState, useRef, useCallback, useEffect, useLayoutEffect, type ReactNode } from 'react'
import { PanelLeftClose, PanelLeft } from 'lucide-react'
import { registerMountedWorkPanelLayout, type WorkPanelLayoutKind } from '../../lib/editor/mounted-panel-layout'
import type { Project } from '../../lib/types'

interface Props {
  project: Pick<Project, 'id' | 'activeWorldId' | 'activeWorkId'>
  layoutKind: WorkPanelLayoutKind
  /** 侧栏内容 */
  sidebar: ReactNode
  /** 主编辑区内容 */
  children: ReactNode
  /** 侧栏默认宽度 (px) */
  defaultWidth?: number
  /** 侧栏最小宽度 (px) */
  minWidth?: number
  /** 侧栏最大宽度 (px) */
  maxWidth?: number
  /** 侧栏标题（显示在侧栏顶部） */
  sidebarTitle?: string
  /** 额外的 className */
  className?: string
  /** Longform steps stack the chapter picker above the editor on narrow screens. */
  mobileStack?: boolean
}

/**
 * 通用侧栏+编辑区布局组件
 *
 * - 侧栏宽度可通过拖拽分割线调整
 * - 侧栏可折叠/展开
 * - 拖拽时有视觉反馈
 */
export default function PanelLayout({
  project,
  layoutKind,
  sidebar,
  children,
  defaultWidth = 220,
  minWidth = 160,
  maxWidth = 400,
  sidebarTitle,
  className = '',
  mobileStack = false,
}: Props) {
  const sfProjectCopy = useSfProjectCopy()

  const [sidebarState, setSidebarState] = useState({ width: defaultWidth, collapsed: false, sequence: 0 })
  const { width: sidebarWidth, collapsed } = sidebarState
  const [dragging, setDragging] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const state = useRef({ ...sidebarState, dragging })
  const { id: projectId, activeWorldId: worldId, activeWorkId: workId } = project

  const changeSidebar = useCallback((next: { width?: number; collapsed?: boolean }) => {
    setSidebarState(current => {
      const updated = { ...current, ...next }
      if (updated.width === current.width && updated.collapsed === current.collapsed) return current
      return { ...updated, sequence: current.sequence + 1 }
    })
  }, [])

  useLayoutEffect(() => { state.current = { ...sidebarState, dragging } }, [sidebarState, dragging])

  useLayoutEffect(() => {
    if (!projectId || !worldId || !workId) return
    return registerMountedWorkPanelLayout({
      kind: layoutKind,
      scope: { projectId, worldId, workId },
      read() {
        const element = containerRef.current
        if (!element?.getClientRects().length) return
        const style = getComputedStyle(element)
        if (style.visibility === 'hidden') return
        const { width, collapsed, sequence, dragging } = state.current
        return { sequence, width, collapsed, minWidth, maxWidth,
          stacked: style.flexDirection === 'column', busy: dragging || !!element.closest('fieldset:disabled') }
      },
      change(action) {
        changeSidebar(action.kind === 'resize' ? { width: action.width } : { collapsed: action.kind === 'collapse' })
      },
    })
  }, [changeSidebar, layoutKind, maxWidth, minWidth, projectId, workId, worldId])

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    setDragging(true)
  }, [])

  useEffect(() => {
    if (!dragging) return

    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      const newWidth = Math.min(maxWidth, Math.max(minWidth, e.clientX - rect.left))
      changeSidebar({ width: newWidth })
    }

    const handleMouseUp = () => {
      setDragging(false)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [dragging, minWidth, maxWidth, changeSidebar])

  return (
    <div ref={containerRef} className={`flex h-full ${mobileStack ? 'sf-step-panel' : ''} ${className}`}>
      {/* 侧栏 */}
      {!collapsed && (
        <div
          className="sf-step-sidebar shrink-0 flex flex-col border-r border-border bg-bg-surface overflow-hidden"
          style={{ width: sidebarWidth }}
        >
          {/* 侧栏头 */}
          <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-bg-elevated">
            {sidebarTitle && (
              <span className="text-xs font-medium text-text-muted truncate">{sidebarTitle}</span>
            )}
            <button
              onClick={() => changeSidebar({ collapsed: true })}
              className="text-text-muted hover:text-text-primary ml-auto"
              title={sfProjectCopy.text("/source_bb0b6e36b3ae63825f914a92")}
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>
          {/* 侧栏内容 */}
          <div className="flex-1 overflow-y-auto">
            {sidebar}
          </div>
        </div>
      )}

      {/* 拖拽分割线 */}
      {!collapsed && (
        <div
          onMouseDown={handleMouseDown}
          className={`sf-step-divider w-1 shrink-0 cursor-col-resize transition-colors ${
            dragging ? 'bg-accent' : 'bg-transparent hover:bg-accent/30'
          }`}
        />
      )}

      {/* 主编辑区 */}
      <div className="relative flex-1 min-w-0 overflow-y-auto">
        {collapsed && (
          <div className="sticky top-3 z-40 h-0 pointer-events-none">
            <button
              onClick={() => changeSidebar({ collapsed: false })}
              className="pointer-events-auto -ml-px inline-flex items-center gap-1.5 rounded-r-xl border border-l-0 border-border bg-bg-elevated/95 px-2.5 py-2 text-xs font-medium text-text-secondary shadow-theme-md backdrop-blur transition-colors hover:border-accent/60 hover:text-text-primary"
              title={sfProjectCopy.text("/source_658ff1eade42c4b40bcd23bb")}
            >
              <PanelLeft className="h-4 w-4" />
              {sidebarTitle && <span className="max-w-16 truncate">{sidebarTitle.replace(/^[^\p{L}\p{N}]+/u, '')}</span>}
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}
