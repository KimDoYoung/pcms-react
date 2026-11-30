/**
 * 목적: ApNode 파일/폴더 목록 영역 (썸네일/큰 썸네일/리스트 뷰 + 드래그 앤 드롭 + 단축키)
 * 사용법: ApNodePage 의 메인 콘텐츠 영역으로 사용. viewMode에 따라 썸네일/큰 썸네일/리스트 전환
 * props:
 *   - currentItems: 현재 폴더의 노드 목록
 *   - isLoading: 로딩 상태
 *   - viewMode: 'grid'(썸네일) | 'bigGrid'(큰 썸네일) | 'list'
 *   - selectedIds: 선택된 노드 ID Set
 *   - isDragging: 드래그 오버 상태
 *   - onDrag*: 드래그 이벤트 핸들러
 *   - onContextMenu: 우클릭 메뉴 핸들러
 *   - onClick: 배경 클릭 (선택 해제 등)
 *   - onItemClick/onItemDblClick: 아이템 클릭/더블클릭
 *   - onSelectAll: 전체 선택 토글
 *   - onSetSelectedIds: 선택 상태 업데이트 (그리드/리스트 체크박스 공통)
 *   - onRename/onView/onDownload/onDelete: 아이템 액션 콜백
 *   - onPublicShare: 아이템의 공개 링크 관리 모달 열기 콜백
 *   - focusId: 목록이 로드되면 해당 항목으로 스크롤하고 잠깐 강조 (검색 결과에서 이동할 때 사용)
 *   - onFocusDone: 강조를 마친 뒤 호출 (호출부에서 focusId 를 비우도록)
 *   - onQuickLook: Space(또는 파일에서 Enter)로 Quick Look 미리보기 열기
 *   - keyboardDisabled: true 면 단축키를 받지 않음 (Quick Look 등 위에 창이 떠 있을 때)
 *   - cursorId: 키보드 커서가 있는 항목 (테두리로 표시)
 *   - onCursorChange: 키보드로 커서를 옮길 때 호출 (호출부에서 커서 = 단일 선택으로 반영)
 *   - onGoParent: Backspace 로 상위 폴더 이동
 *
 * 키보드 이동 (yazi/탐색기 방식):
 *   - ← ↑ ↓ → (h k j l): 커서 이동. 그리드는 ↑↓ 가 한 줄(열 수만큼) 이동, 커서가 없으면 첫 항목부터
 *   - Home / End: 처음 / 마지막
 *   - Enter: 폴더면 진입, 파일이면 Quick Look
 *   - Backspace: 상위 폴더
 *
 * 항목 단축키 (대상 = 마우스로 호버한 항목, 없으면 커서 항목):
 *   - Space: Quick Look 미리보기
 *   - x: 선택/해제 토글
 *   - r: 이름 변경 (Rename)
 *   - v: 파일 보기 (AView)
 *   - d: 다운로드 (Download)
 *   - Delete: 삭제 (Delete)
 * (입력 필드에 포커스가 있을 때는 동작하지 않음).
 */
import { useEffect, useRef, useState } from 'react'
import { Download, Eye, Folder, Globe, Paperclip, Pencil, Trash2, Upload } from 'lucide-react'
import { copyTextToClipboard, formatDate, formatFileSize } from '@/lib/utils'
import { useMessage } from '@/shared/hooks/useMessage'
import type { ApNode } from '../types/apnode'
import { canView, getNodeIcon, getPublicFileUrl, isImage } from '../utils/apNodeUtils'

interface ApNodeFileAreaProps {
  currentItems: ApNode[]
  isLoading: boolean
  viewMode: 'grid' | 'bigGrid' | 'list'
  selectedIds: Set<string>
  isDragging: boolean
  onDragEnter: (e: React.DragEvent) => void
  onDragOver: (e: React.DragEvent) => void
  onDragLeave: (e: React.DragEvent) => void
  onDrop: (e: React.DragEvent) => void
  onContextMenu: (e: React.MouseEvent, node: ApNode | null) => void
  onClick: () => void
  onItemClick: (e: React.MouseEvent, id: string) => void
  onItemDblClick: (node: ApNode) => void
  onSelectAll: () => void
  onSetSelectedIds: React.Dispatch<React.SetStateAction<Set<string>>>
  onRename: (node: ApNode) => void
  onView: (node: ApNode) => void
  onDownload: (node: ApNode) => void
  onDelete: (node: ApNode) => void
  onPublicShare?: (node: ApNode) => void
  focusId?: string | null
  onFocusDone?: () => void
  onQuickLook?: (node: ApNode) => void
  keyboardDisabled?: boolean
  cursorId?: string | null
  onCursorChange?: (id: string) => void
  onGoParent?: () => void
}

export default function ApNodeFileArea({
  currentItems,
  isLoading,
  viewMode,
  selectedIds,
  isDragging,
  onDragEnter,
  onDragOver,
  onDragLeave,
  onDrop,
  onContextMenu,
  onClick,
  onItemClick,
  onItemDblClick,
  onSelectAll,
  onSetSelectedIds,
  onRename,
  onView,
  onDownload,
  onDelete,
  onPublicShare,
  focusId,
  onFocusDone,
  onQuickLook,
  keyboardDisabled = false,
  cursorId = null,
  onCursorChange,
  onGoParent,
}: ApNodeFileAreaProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const areaRef = useRef<HTMLDivElement>(null)

  // 폴더 이동 후 목록이 비동기로 로드되므로, 대상 항목이 그려진 뒤에 스크롤/강조한다.
  // 강조는 Web Animations API 로 처리해 React 가 관리하는 className 과 충돌하지 않게 한다.
  useEffect(() => {
    if (!focusId || isLoading) return
    const el = areaRef.current?.querySelector<HTMLElement>(`[data-node-id="${focusId}"]`)
    if (!el) return
    el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    el.animate(
      // 리스트 뷰의 <tr> 은 box-shadow 가 약하게 보여 배경색도 함께 깜빡인다.
      [
        { boxShadow: '0 0 0 3px rgb(251 191 36)', backgroundColor: 'rgb(254 243 199)' },
        { boxShadow: '0 0 0 0 rgb(251 191 36 / 0)', backgroundColor: 'transparent' },
      ],
      { duration: 800, iterations: 3 },
    )
    onFocusDone?.()
  }, [focusId, isLoading, currentItems, onFocusDone])
  const { showMessage } = useMessage()

  async function handleCopyPublicLink(node: ApNode) {
    const url = getPublicFileUrl(node)
    if (!url) {
      showMessage('공개 링크 URL을 찾을 수 없습니다.', 'error')
      return
    }
    try {
      await copyTextToClipboard(url)
      showMessage('공개 링크가 클립보드에 복사되었습니다.', 'success')
    } catch {
      showMessage('클립보드 복사에 실패했습니다.', 'error')
    }
  }

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (keyboardDisabled) return
      // 탭 레이아웃은 비활성 탭도 display:none 으로 마운트해 두므로 화면에 보일 때만 반응한다.
      if (!areaRef.current || areaRef.current.offsetParent === null) return
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return

      if (e.ctrlKey || e.metaKey || e.altKey) return
      // 버튼에 포커스가 있으면 Space/Enter 는 버튼 클릭이므로 양보한다.
      if (target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return

      // ── 커서 이동 ──
      const cursorIndex = currentItems.findIndex((i) => i.id === cursorId)
      const moveTo = (index: number) => {
        if (currentItems.length === 0) return
        const next = currentItems[Math.max(0, Math.min(index, currentItems.length - 1))]
        // 키보드로 움직이면 마우스 호버 대상은 버린다 (그대로 두면 단축키 대상이 마우스 쪽으로 간다)
        setHoveredId(null)
        onCursorChange?.(next.id)
      }
      const step = (delta: number) => moveTo(cursorIndex < 0 ? 0 : cursorIndex + delta)

      switch (e.key) {
        case 'ArrowLeft': case 'h': e.preventDefault(); step(-1); return
        case 'ArrowRight': case 'l': e.preventDefault(); step(1); return
        case 'ArrowUp': case 'k': e.preventDefault(); step(-gridColumns(areaRef.current)); return
        case 'ArrowDown': case 'j': e.preventDefault(); step(gridColumns(areaRef.current)); return
        case 'Home': e.preventDefault(); moveTo(0); return
        case 'End': e.preventDefault(); moveTo(currentItems.length - 1); return
        case 'Backspace': e.preventDefault(); onGoParent?.(); return
      }

      const targetItem = currentItems.find((i) => i.id === (hoveredId ?? cursorId))

      if (e.key === 'Enter') {
        if (!targetItem) return
        e.preventDefault()
        // 폴더(또는 폴더를 가리키는 링크)는 진입, 파일은 미리보기
        if (targetItem.nodeType === 'D' || (targetItem.nodeType === 'L' && !targetItem.fileUrl)) onItemDblClick(targetItem)
        else onQuickLook?.(targetItem)
        return
      }

      if (e.code === 'Space') {
        const onlySelectedId = selectedIds.size === 1 ? Array.from(selectedIds)[0] : null
        const quickItem = targetItem ?? currentItems.find((i) => i.id === onlySelectedId)
        if (quickItem && onQuickLook) {
          e.preventDefault()
          onQuickLook(quickItem)
        }
        return
      }

      if (!targetItem) return
      const hoveredItem = targetItem

      if (e.code === 'KeyX' || e.key.toLowerCase() === 'x') {
        e.preventDefault()
        onSetSelectedIds((prev) => {
          const next = new Set(prev)
          if (next.has(hoveredItem.id)) next.delete(hoveredItem.id)
          else next.add(hoveredItem.id)
          return next
        })
      } else if (e.code === 'KeyR' || e.key.toLowerCase() === 'r') {
        e.preventDefault()
        onRename(hoveredItem)
      } else if (e.code === 'KeyV' || e.key.toLowerCase() === 'v') {
        if (canView(hoveredItem)) {
          e.preventDefault()
          onView(hoveredItem)
        }
      } else if (e.code === 'KeyD' || e.key.toLowerCase() === 'd') {
        if (hoveredItem.nodeType === 'F' || hoveredItem.nodeType === 'L') {
          e.preventDefault()
          onDownload(hoveredItem)
        }
      } else if (e.code === 'Delete' || e.key === 'Delete') {
        e.preventDefault()
        onDelete(hoveredItem)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [hoveredId, cursorId, currentItems, selectedIds, keyboardDisabled, onQuickLook, onCursorChange, onGoParent, onItemDblClick, onSetSelectedIds, onRename, onView, onDownload, onDelete])

  // 커서가 바뀌거나(키보드 이동, 상위 폴더 복귀) 목록이 로드되면 커서 항목이 보이도록 스크롤
  useEffect(() => {
    if (!cursorId || isLoading) return
    areaRef.current
      ?.querySelector<HTMLElement>(`[data-node-id="${cursorId}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [cursorId, isLoading, currentItems])

  return (
    <section
      ref={areaRef}
      className="flex-1 flex flex-col min-w-0 bg-white relative overflow-hidden"
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onClick={onClick}
      onContextMenu={(e) => onContextMenu(e, null)}
    >
      {isDragging && (
        <div className="absolute inset-0 bg-blue-50/90 z-50 flex items-center justify-center border-2 border-dashed border-blue-400 m-2 rounded-xl pointer-events-none">
          <div className="text-center">
            <Upload className="w-16 h-16 text-blue-400 mx-auto mb-3" />
            <p className="text-xl font-bold text-blue-600">파일을 여기에 놓으세요</p>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-4 border-gray-100 border-t-blue-400" />
          </div>
        ) : currentItems.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <Folder className="w-16 h-16 mx-auto mb-3 text-gray-200" />
            <p className="font-medium">이 폴더는 비어 있습니다</p>
            <p className="text-sm mt-1 text-gray-300">파일을 드래그하거나 업로드하세요</p>
          </div>
        ) : viewMode === 'grid' || viewMode === 'bigGrid' ? (
          <GridView
            size={viewMode === 'bigGrid' ? 'lg' : 'sm'}
            items={currentItems}
            selectedIds={selectedIds}
            cursorId={cursorId}
            onHoverChange={setHoveredId}
            onItemClick={onItemClick}
            onItemDblClick={onItemDblClick}
            onContextMenu={onContextMenu}
            onSetSelectedIds={onSetSelectedIds}
            onRename={onRename}
            onView={onView}
            onDownload={onDownload}
            onDelete={onDelete}
            onPublicShare={onPublicShare}
            onCopyPublicLink={handleCopyPublicLink}
          />
        ) : (
          <ListView
            items={currentItems}
            selectedIds={selectedIds}
            cursorId={cursorId}
            onHoverChange={setHoveredId}
            onItemClick={onItemClick}
            onItemDblClick={onItemDblClick}
            onContextMenu={onContextMenu}
            onSelectAll={onSelectAll}
            onSetSelectedIds={onSetSelectedIds}
            onRename={onRename}
            onView={onView}
            onDownload={onDownload}
            onDelete={onDelete}
            onPublicShare={onPublicShare}
            onCopyPublicLink={handleCopyPublicLink}
          />
        )}
      </div>

      <div className="bg-gray-50 border-t border-gray-100 px-4 py-1.5 text-xs text-gray-400 flex justify-between">
        <span>
          전체 {currentItems.length}개 항목
          {selectedIds.size > 0 && (
            <span className="ml-2 font-medium text-blue-600">({selectedIds.size}개 선택됨)</span>
          )}
        </span>
        <span className="hidden md:inline">←↑↓→ 이동 · Enter 열기 · Space 미리보기 · <kbd className="font-mono">?</kbd> 단축키 도움말</span>
      </div>
    </section>
  )
}

// 그리드 열 수는 화면 폭에 따라 바뀌므로 첫 줄에 놓인 항목 수를 DOM 에서 센다 (리스트 뷰는 1).
function gridColumns(root: HTMLElement | null): number {
  const els = root?.querySelectorAll<HTMLElement>('[data-node-id]')
  if (!els || els.length === 0 || els[0].tagName === 'TR') return 1
  const top = els[0].offsetTop
  let cols = 0
  for (const el of els) {
    if (el.offsetTop !== top) break
    cols++
  }
  return Math.max(cols, 1)
}

// ── Grid View ──────────────────────────────────────────────────────────────

interface GridViewProps {
  cursorId: string | null
  items: ApNode[]
  selectedIds: Set<string>
  size: 'sm' | 'lg'
  onHoverChange: (id: string | null) => void
  onItemClick: (e: React.MouseEvent, id: string) => void
  onItemDblClick: (node: ApNode) => void
  onContextMenu: (e: React.MouseEvent, node: ApNode) => void
  onSetSelectedIds: React.Dispatch<React.SetStateAction<Set<string>>>
  onRename: (node: ApNode) => void
  onView: (node: ApNode) => void
  onDownload: (node: ApNode) => void
  onDelete: (node: ApNode) => void
  onPublicShare?: (node: ApNode) => void
  onCopyPublicLink: (node: ApNode) => void
}

function GridView({ items, selectedIds, cursorId, size, onHoverChange, onItemClick, onItemDblClick, onContextMenu, onSetSelectedIds, onRename, onView, onDownload, onDelete, onPublicShare, onCopyPublicLink }: GridViewProps) {
  const isBig = size === 'lg'
  return (
    <div
      className={
        isBig
          ? 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4'
          : 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3'
      }
    >
      {items.map((item) => {
        const isSelected = selectedIds.has(item.id)
        return (
          <div
            key={item.id}
            data-node-id={item.id}
            onDoubleClick={() => onItemDblClick(item)}
            onContextMenu={(e) => onContextMenu(e, item)}
            onClick={(e) => onItemClick(e, item.id)}
            onMouseEnter={() => onHoverChange(item.id)}
            onMouseLeave={() => onHoverChange(null)}
            className={`group relative border rounded-2xl p-4 cursor-pointer hover:shadow-md transition-all flex flex-col items-center gap-2 ${isBig ? 'h-72' : 'h-40'} ${
              item.id === cursorId
                ? 'bg-blue-50 border-blue-300 ring-2 ring-blue-400'
                : isSelected ? 'bg-blue-50 border-blue-200 ring-1 ring-blue-200' : 'bg-white border-gray-100 hover:border-gray-200'
            }`}
          >
            <div className="absolute top-2 left-2 z-10" onClick={(e) => e.stopPropagation()}>
              <input
                type="checkbox"
                className={`rounded border-gray-300 cursor-pointer transition-opacity ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                checked={isSelected}
                onChange={() => onSetSelectedIds((prev) => {
                  const next = new Set(prev)
                  if (next.has(item.id)) next.delete(item.id)
                  else next.add(item.id)
                  return next
                })}
              />
            </div>
            {item.isPublic && (
              <div className="absolute top-2 left-8 z-10 opacity-100 group-hover:opacity-0 group-hover:pointer-events-none transition-opacity">
                <button
                  type="button"
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 shadow-xs hover:bg-emerald-200 transition-colors cursor-pointer"
                  title="공개 링크 복사"
                  onClick={(e) => { e.stopPropagation(); onCopyPublicLink(item) }}
                >
                  <Paperclip className="w-2.5 h-2.5" />
                  공개
                </button>
              </div>
            )}
            <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
              <button
                onClick={(e) => { e.stopPropagation(); onRename(item) }}
                className="p-1.5 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded-full transition-colors"
                title="이름 변경"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              {canView(item) && (
                <button
                  onClick={(e) => { e.stopPropagation(); onView(item) }}
                  className="p-1.5 text-gray-400 hover:text-indigo-500 hover:bg-indigo-50 rounded-full transition-colors"
                  title="보기"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              )}
              {(item.nodeType === 'F' || item.nodeType === 'L') && (
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    if (item.isPublic) {
                      onCopyPublicLink(item)
                    } else {
                      onPublicShare?.(item)
                    }
                  }}
                  className={`p-1.5 rounded-full transition-colors ${
                    item.isPublic
                      ? 'text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50'
                      : 'text-gray-400 hover:text-emerald-500 hover:bg-emerald-50'
                  }`}
                  title={item.isPublic ? '공개 링크 복사' : '공개 링크 설정'}
                >
                  {item.isPublic ? <Paperclip className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
                </button>
              )}
              {(item.nodeType === 'F' || item.nodeType === 'L') && (
                <button
                  onClick={(e) => { e.stopPropagation(); onDownload(item) }}
                  className="p-1.5 text-gray-400 hover:text-green-500 hover:bg-green-50 rounded-full transition-colors"
                  title="다운로드"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={(e) => { e.stopPropagation(); onDelete(item) }}
                className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
                title="삭제"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 flex items-center justify-center w-full">
              {item.thumbnailUrl || (item.fileUrl && isImage(item)) ? (
                <img
                  src={item.thumbnailUrl || item.fileUrl}
                  className={`${isBig ? 'max-h-56' : 'max-h-20'} max-w-full object-contain rounded`}
                  loading="lazy"
                />
              ) : (
                <div className={`scale-100 group-hover:scale-110 transition-transform duration-200 ${isBig ? 'scale-150' : ''}`}>
                  {getNodeIcon(item)}
                </div>
              )}
            </div>

            <div className="w-full text-center px-1">
              <p className={`font-medium text-gray-700 truncate ${isBig ? 'text-sm' : 'text-xs'}`} title={item.name}>
                {item.name}
              </p>
              <p className={`text-gray-400 mt-0.5 ${isBig ? 'text-xs' : 'text-[10px]'}`}>
                {item.nodeType === 'D' ? `${item.childCount}개 항목` : formatFileSize(item.fileSize ?? 0)}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ── List View ──────────────────────────────────────────────────────────────

interface ListViewProps {
  cursorId: string | null
  items: ApNode[]
  selectedIds: Set<string>
  onHoverChange: (id: string | null) => void
  onItemClick: (e: React.MouseEvent, id: string) => void
  onItemDblClick: (node: ApNode) => void
  onContextMenu: (e: React.MouseEvent, node: ApNode) => void
  onSelectAll: () => void
  onSetSelectedIds: React.Dispatch<React.SetStateAction<Set<string>>>
  onRename: (node: ApNode) => void
  onView: (node: ApNode) => void
  onDownload: (node: ApNode) => void
  onDelete: (node: ApNode) => void
  onPublicShare?: (node: ApNode) => void
  onCopyPublicLink: (node: ApNode) => void
}

function ListView({ items, selectedIds, cursorId, onHoverChange, onItemClick, onItemDblClick, onContextMenu, onSelectAll, onSetSelectedIds, onRename, onView, onDownload, onDelete, onPublicShare, onCopyPublicLink }: ListViewProps) {
  return (
    <div className="rounded-lg border border-gray-100 overflow-hidden">
      <table className="w-full table-fixed text-sm">
        <thead className="bg-gray-50 border-b border-gray-100">
          <tr>
            <th className="p-3 w-10 text-center">
              <input
                type="checkbox"
                className="rounded border-gray-300"
                checked={items.length > 0 && selectedIds.size === items.length}
                onChange={onSelectAll}
              />
            </th>
            <th className="text-left p-3 text-xs font-semibold text-gray-500 uppercase w-7/12">이름</th>
            <th className="text-right p-3 text-xs font-semibold text-gray-500 uppercase w-2/12">크기</th>
            <th className="text-left p-3 text-xs font-semibold text-gray-500 uppercase w-3/12">수정일</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const isSelected = selectedIds.has(item.id)
            return (
              <tr
                key={item.id}
                data-node-id={item.id}
                onDoubleClick={() => onItemDblClick(item)}
                onContextMenu={(e) => onContextMenu(e, item)}
                onClick={(e) => onItemClick(e, item.id)}
                onMouseEnter={() => onHoverChange(item.id)}
                onMouseLeave={() => onHoverChange(null)}
                className={`border-b transition-colors group cursor-pointer ${
                  isSelected ? 'bg-blue-50 border-blue-100' : 'border-gray-50 hover:bg-gray-50'
                } ${item.id === cursorId ? 'outline-2 -outline-offset-2 outline-blue-400' : ''}`}
              >
                <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    className="rounded border-gray-300"
                    checked={isSelected}
                    onChange={() => onSetSelectedIds((prev) => {
                      const next = new Set(prev)
                      if (next.has(item.id)) next.delete(item.id)
                      else next.add(item.id)
                      return next
                    })}
                  />
                </td>
                <td className="p-2">
                  <div className="flex items-center gap-2">
                    <div className="flex-shrink-0">{getNodeIcon(item)}</div>
                    <span className="font-medium text-gray-800 truncate">{item.name}</span>
                    {item.isPublic && (
                      <button
                        type="button"
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 shrink-0 shadow-xs hover:bg-emerald-200 transition-colors cursor-pointer"
                        title="공개 링크 설정 관리"
                        onClick={(e) => { e.stopPropagation(); onPublicShare?.(item) }}
                      >
                        <Paperclip className="w-2.5 h-2.5" />
                        공개
                      </button>
                    )}
                    <div className="ml-auto hidden group-hover:flex items-center gap-1 pr-2">
                      <button
                        onClick={(e) => { e.stopPropagation(); onRename(item) }}
                        className="p-1 text-gray-400 hover:text-blue-500 rounded"
                        title="이름 변경"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {canView(item) && (
                        <button
                          onClick={(e) => { e.stopPropagation(); onView(item) }}
                          className="p-1 text-gray-400 hover:text-indigo-500 rounded"
                          title="보기"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {(item.nodeType === 'F' || item.nodeType === 'L') && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            if (item.isPublic) {
                              onCopyPublicLink(item)
                            } else {
                              onPublicShare?.(item)
                            }
                          }}
                          className={`p-1 rounded transition-colors ${
                            item.isPublic
                              ? 'text-emerald-600 hover:text-emerald-700'
                              : 'text-gray-400 hover:text-emerald-500'
                          }`}
                          title={item.isPublic ? '공개 링크 복사' : '공개 링크 설정'}
                        >
                          {item.isPublic ? <Paperclip className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
                        </button>
                      )}
                      {(item.nodeType === 'F' || item.nodeType === 'L') && (
                        <button
                          onClick={(e) => { e.stopPropagation(); onDownload(item) }}
                          className="p-1 text-gray-400 hover:text-green-500 rounded"
                          title="다운로드"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={(e) => { e.stopPropagation(); onDelete(item) }}
                        className="p-1 text-gray-400 hover:text-red-500 rounded"
                        title="삭제"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </td>
                <td className="p-3 text-gray-500 text-right">
                  {item.nodeType === 'D' ? '-' : formatFileSize(item.fileSize ?? 0)}
                </td>
                <td className="p-3 text-gray-500">
                  {formatDate(item.modifyDt ?? item.createDt ?? undefined, false)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
