import { useState, useRef, useCallback, useEffect } from 'react'
import { ChevronDown, ChevronRight, ClipboardPaste, Download, File, Folder, FolderPlus, Globe, Grid2x2, Grid3X3, Keyboard, Link, List, Pencil, Search, Square, SquareCheck, Trash2, Upload, X } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'
import { copyTextToClipboard } from '@/lib/utils'
import Toolbar from '@/shared/layout/Toolbar'
import { Button } from '@/shared/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu'
import { useMessage } from '@/shared/hooks/useMessage'
import { ToggleGroup, ToggleGroupItem } from '@/shared/components/ui/toggle-group'
import ApNodeSidebar from '@/domain/apnode/components/ApNodeSidebar'
import ApNodeContextMenu from '@/domain/apnode/components/ApNodeContextMenu'
import ApNodeModals from '@/domain/apnode/components/ApNodeModals'
import ApNodeFileArea from '@/domain/apnode/components/ApNodeFileArea'
import ApNodePublicShareModal from '@/domain/apnode/components/ApNodePublicShareModal'
import ApNodeQuickLook from '@/domain/apnode/components/ApNodeQuickLook'
import ShortcutHelpDialog from '@/shared/components/ShortcutHelpDialog'
import { APNODE_SHORTCUTS } from '@/domain/apnode/utils/apNodeShortcuts'
import { useApNodeData } from '@/domain/apnode/hooks/useApNodeData'
import { useApNodeMutations } from '@/domain/apnode/hooks/useApNodeMutations'
import { canView, getPublicFileUrl } from '@/domain/apnode/utils/apNodeUtils'
import type { ApNode, Clipboard, CtxMenu } from '@/domain/apnode/types/apnode'

export default function ApNodePage() {
  const { showMessage } = useMessage()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dragCounter = useRef(0)
  const isResizing = useRef(false)

  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'grid' | 'bigGrid' | 'list'>('grid')
  const [isDragging, setIsDragging] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [sidebarWidth, setSidebarWidth] = useState(240)

  const [filterText, setFilterText] = useState('')
  const [publicFilter, setPublicFilter] = useState<'all' | 'public' | 'private'>('all')
  // 'folder': 현재 폴더를 입력 즉시 필터 / 'all': Enter 로 전체 트리 검색
  const [searchScope, setSearchScope] = useState<'folder' | 'all'>('folder')
  const [searchMode, setSearchMode] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [focusId, setFocusId] = useState<string | null>(null)
  const [quickLookId, setQuickLookId] = useState<string | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  // 키보드 커서 (방향키 이동 기준 항목). 클릭/키보드 이동/미리보기 이동 시 갱신, 폴더 이동 시 초기화
  const [cursorId, setCursorId] = useState<string | null>(null)
  // 전체 검색 결과에서 키보드(↑/↓/Enter)로 고르는 항목. 새 검색마다 첫 항목으로 되돌린다.
  const [activeIndex, setActiveIndex] = useState(0)
  const [prevSearchQuery, setPrevSearchQuery] = useState(searchQuery)
  if (searchQuery !== prevSearchQuery) {
    setPrevSearchQuery(searchQuery)
    setActiveIndex(0)
  }
  const resultListRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const [createFolderOpen, setCreateFolderOpen] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [renameOpen, setRenameOpen] = useState(false)
  const [renameNode, setRenameNode] = useState<ApNode | null>(null)
  const [renameName, setRenameName] = useState('')
  const [renameExt, setRenameExt] = useState('')
  const [shareModalNode, setShareModalNode] = useState<ApNode | null>(null)
  const [clipboard, setClipboard] = useState<Clipboard | null>(null)
  const [ctxMenu, setCtxMenu] = useState<CtxMenu>({ show: false, x: 0, y: 0, node: null })

  // ── 사이드바 너비 조절 ──
  const startResizing = useCallback(() => {
    isResizing.current = true
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }, [])

  const stopResizing = useCallback(() => {
    isResizing.current = false
    document.body.style.cursor = 'default'
    document.body.style.userSelect = 'auto'
  }, [])

  const resize = useCallback((e: MouseEvent) => {
    if (!isResizing.current) return
    const w = e.clientX
    if (w > 150 && w < 600) setSidebarWidth(w)
  }, [])

  useEffect(() => {
    window.addEventListener('mousemove', resize)
    window.addEventListener('mouseup', stopResizing)
    return () => {
      window.removeEventListener('mousemove', resize)
      window.removeEventListener('mouseup', stopResizing)
    }
  }, [resize, stopResizing])

  // ── 데이터 ──
  const { currentItems, breadcrumb, ancestorIds, isLoading, rootDirs } = useApNodeData(currentFolderId)

  const displayItems = currentItems
    .filter((n) => (publicFilter === 'all' ? true : publicFilter === 'public' ? !!n.isPublic : !n.isPublic))
    .filter((n) => (searchScope === 'folder' && filterText.trim() ? n.name.toLowerCase().includes(filterText.toLowerCase()) : true))

  const { data: searchResults = [], isFetching: isSearching } = useQuery({
    queryKey: ['apnode-search', searchQuery],
    queryFn: () => apiClient.get<ApNode[]>(`/apnode/search?q=${encodeURIComponent(searchQuery)}`),
    enabled: searchMode && searchQuery.length >= 2,
    staleTime: 30_000,
  })

  // ── 네비게이션 ──
  const navigate = useCallback((id: string | null) => {
    setCurrentFolderId(id)
    setSelectedIds(new Set())
    setCursorId(null)
    setCtxMenu((m) => ({ ...m, show: false }))
    setFilterText('')
    setSearchMode(false)
    setSearchQuery('')
  }, [])

  // ── 검색 ──
  const SEARCH_MAX = 100 // 백엔드 searchByName LIMIT 과 동일

  function runSearch(text: string) {
    const q = text.trim()
    if (q.length < 2) {
      showMessage('전체 검색은 2글자 이상 입력하세요.', 'warning')
      return
    }
    setSearchQuery(q)
    setSearchMode(true)
  }

  function clearSearch() {
    setFilterText('')
    setSearchMode(false)
    setSearchQuery('')
  }

  function changeScope(scope: 'folder' | 'all') {
    setSearchScope(scope)
    if (scope === 'all' && filterText.trim().length >= 2) {
      runSearch(filterText)
    } else {
      setSearchMode(false)
      setSearchQuery('')
    }
    searchInputRef.current?.focus()
  }

  // 폴더는 그 폴더로, 파일/링크는 상위 폴더로 이동한 뒤 해당 항목을 선택·강조한다.
  function openSearchResult(node: ApNode) {
    if (node.nodeType === 'D') {
      navigate(node.id)
      return
    }
    navigate(node.parentId ?? null)
    setSelectedIds(new Set([node.id]))
    setCursorId(node.id)
    setFocusId(node.id)
  }

  const clearFocus = useCallback(() => setFocusId(null), [])

  // ── Quick Look ── (목록이 바뀌어 항목이 사라지면 자동으로 닫힌 것으로 본다)
  const quickLookNode = quickLookId ? displayItems.find((n) => n.id === quickLookId) ?? null : null

  const openQuickLook = useCallback((node: ApNode) => {
    setQuickLookId(node.id)
    setSelectedIds(new Set([node.id]))
    setCursorId(node.id)
  }, [])

  // ── 키보드 커서 ── (커서 이동 = 단일 선택)
  const moveCursor = useCallback((id: string) => {
    setCursorId(id)
    setSelectedIds(new Set([id]))
  }, [])

  // 상위 폴더로 가면서, 방금 있던 폴더에 커서를 두어 다시 Enter 로 들어갈 수 있게 한다 (yazi 방식)
  const parentFolderId = breadcrumb.length >= 2 ? breadcrumb[breadcrumb.length - 2].id : null
  const goParent = useCallback(() => {
    if (!currentFolderId) return
    const from = currentFolderId
    navigate(parentFolderId)
    setCursorId(from)
    setSelectedIds(new Set([from]))
  }, [currentFolderId, parentFolderId, navigate])

  function closeQuickLook() {
    setQuickLookId(null)
  }

  const activeResultIndex = Math.min(activeIndex, Math.max(searchResults.length - 1, 0))

  useEffect(() => {
    if (!searchMode) return
    resultListRef.current
      ?.querySelector<HTMLElement>(`[data-result-idx="${activeResultIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [activeResultIndex, searchMode])

  // 검색창에서: ↑/↓ 결과 이동, Enter 는 검색어가 그대로면 선택 항목 열기 / 바뀌었으면 새로 검색
  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    const hasResults = searchMode && searchResults.length > 0
    if (e.key === 'ArrowDown' && hasResults) {
      e.preventDefault()
      setActiveIndex(Math.min(activeResultIndex + 1, searchResults.length - 1))
    } else if (e.key === 'ArrowUp' && hasResults) {
      e.preventDefault()
      setActiveIndex(Math.max(activeResultIndex - 1, 0))
    } else if (e.key === 'Enter' && searchScope === 'all') {
      if (hasResults && filterText.trim() === searchQuery) openSearchResult(searchResults[activeResultIndex])
      else runSearch(filterText)
    } else if (e.key === 'Escape') {
      clearSearch()
      e.currentTarget.blur()
    }
  }

  // '/' 또는 Ctrl+K 로 검색창 포커스, '?' 로 단축키 도움말 (입력 중일 때는 '/', '?' 무시)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      // 탭 레이아웃은 비활성 탭도 display:none 으로 마운트해 두므로, 검색창이 보일 때만 반응한다.
      if (!searchInputRef.current || searchInputRef.current.offsetParent === null) return
      const target = e.target as HTMLElement
      const typing = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
      } else if (e.key === '?' && !typing) {
        e.preventDefault()
        setHelpOpen(true)
      } else if (e.key === '/' && !typing) {
        e.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // ── Mutations ──
  const { createDirMutation, renameMutation, deleteMutation, invalidate } =
    useApNodeMutations({
      currentFolderId,
      breadcrumb,
      onNavigate: navigate,
      onFolderCreated: (newNode) => {
        setCreateFolderOpen(false)
        setNewFolderName('')
        navigate(newNode.id)
      },
      onRenamed: () => { setRenameOpen(false); setRenameNode(null) },
    })

  // ── 핸들러 ──
  function openRename(node: ApNode) {
    // 파일은 확장자를 고정하고 이름 부분만 편집하게 해서 실수로 확장자가 사라지는 것을 막는다
    const dot = node.nodeType === 'D' ? -1 : node.name.lastIndexOf('.')
    const hasExt = dot > 0 && dot < node.name.length - 1
    setRenameNode(node)
    setRenameName(hasExt ? node.name.slice(0, dot) : node.name)
    setRenameExt(hasExt ? node.name.slice(dot) : '')
    setRenameOpen(true)
  }

  function handleDelete(node: ApNode) {
    if (!confirm(`"${node.name}" 및 하위 모든 항목을 삭제하시겠습니까?`)) return
    deleteMutation.mutate(node.id)
  }

  async function handleDeleteSelected() {
    if (selectedIds.size === 0) return
    if (!confirm(`선택된 ${selectedIds.size}개 항목을 삭제하시겠습니까?`)) return
    try {
      await Promise.all(Array.from(selectedIds).map((id) => apiClient.delete(`/apnode/${id}`)))
      setSelectedIds(new Set())
      invalidate()
    } catch {
      showMessage('삭제에 실패했습니다.', 'error')
    }
  }

  async function handleDownloadSelected() {
    if (selectedIds.size === 0) {
      showMessage('선택된 파일이 없습니다.', 'error')
      return
    }
    try {
      const ids = Array.from(selectedIds)
      const folderName = breadcrumb.length > 0 ? breadcrumb[breadcrumb.length - 1].name : 'root'
      const blob = await apiClient.post<Blob>(
        `/apnode/download-zip?folderName=${encodeURIComponent(folderName)}`,
        ids,
        { responseType: 'blob' }
      )
      const now = new Date()
      const ts = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}_${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}${String(now.getSeconds()).padStart(2,'0')}`
      const url = window.URL.createObjectURL(blob as unknown as Blob)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `${folderName}_${ts}.zip`)
      document.body.appendChild(link)
      link.click()
      link.parentNode?.removeChild(link)
      window.URL.revokeObjectURL(url)
    } catch {
      showMessage('다운로드에 실패했습니다.', 'error')
    }
  }

  async function handleDownload(node: ApNode) {
    try {
      const response = await apiClient.get<Blob>(`/apnode/${node.id}/download`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([response]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', node.name)
      document.body.appendChild(link)
      link.click()
      link.parentNode?.removeChild(link)
      window.URL.revokeObjectURL(url)
    } catch {
      showMessage('다운로드에 실패했습니다.', 'error')
    }
  }

  async function handleView(node: ApNode) {
    try {
      const data = await apiClient.get<{ url: string }>(`/apnode/${node.id}/view-url`)
      window.open(data.url, '_blank')
    } catch {
      showMessage('파일 보기에 실패했습니다.', 'error')
    }
  }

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

  async function handlePaste() {
    if (!clipboard) return
    try {
      if (clipboard.type === 'cut') {
        await Promise.all(
          clipboard.items.map((item) =>
            apiClient.put(`/apnode/${item.id}/move`, { targetParentId: currentFolderId })
          )
        )
      } else {
        await Promise.all(
          clipboard.items.map((item) =>
            apiClient.post('/apnode/links', {
              name: `${item.name} 링크`,
              targetId: item.id,
              parentId: currentFolderId,
            })
          )
        )
      }
      setClipboard(null)
      invalidate()
    } catch {
      showMessage('붙여넣기에 실패했습니다.', 'error')
    }
  }

  function showCtxMenu(e: React.MouseEvent, node: ApNode | null) {
    e.preventDefault()
    e.stopPropagation()
    setCtxMenu({ show: true, x: e.clientX, y: e.clientY, node })
  }

  async function uploadFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    for (const file of Array.from(files)) {
      const fd = new FormData()
      fd.append('file', file)
      if (currentFolderId) fd.append('parentId', currentFolderId)
      try {
        await apiClient.post('/apnode/files', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      } catch (e: unknown) {
        const status = (e as { response?: { status?: number; data?: unknown } })?.response?.status
        const detail = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail
        console.error(`[upload] "${file.name}" 실패 status=${status ?? 'N/A'}`, e)
        showMessage(`"${file.name}" 업로드 실패${status ? ` (${status}${detail ? ': ' + detail : ''})` : ''}`, 'error')
      }
    }
    invalidate()
  }

  // ── 드래그 앤 드롭 ──
  function onDragEnter(e: React.DragEvent) { e.preventDefault(); dragCounter.current++; setIsDragging(true) }
  function onDragOver(e: React.DragEvent) { e.preventDefault() }
  function onDragLeave(e: React.DragEvent) {
    e.preventDefault()
    dragCounter.current--
    if (dragCounter.current === 0) setIsDragging(false)
  }
  function onDrop(e: React.DragEvent) {
    e.preventDefault()
    dragCounter.current = 0
    setIsDragging(false)
    uploadFiles(e.dataTransfer.files)
  }

  // ── 아이템 이벤트 ──
  function handleItemClick(e: React.MouseEvent, id: string) {
    e.stopPropagation()
    setCursorId(id)
    const isMulti = e.ctrlKey || e.metaKey || e.shiftKey
    setSelectedIds((prev) => {
      const next = new Set(isMulti ? prev : [])
      if (next.has(id) && isMulti) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function selectAllItems() {
    setSelectedIds(new Set(displayItems.map((item) => item.id)))
  }

  function deselectAllItems() {
    setSelectedIds(new Set())
  }

  function handleSelectAll() {
    if (selectedIds.size === displayItems.length && displayItems.length > 0) deselectAllItems()
    else selectAllItems()
  }

  async function handleDblClick(node: ApNode) {
    if (node.nodeType === 'D') {
      navigate(node.id)
    } else if (node.nodeType === 'L') {
      if (node.linkTargetId) {
        try {
          const target = await apiClient.get<ApNode>(`/apnode/${node.linkTargetId}`)
          if (target.nodeType === 'D') navigate(target.id)
          else if (canView(node)) handleView(node)
          else handleDownload(node)
        } catch {
          showMessage('링크 대상을 찾을 수 없습니다.', 'error')
        }
      }
    } else {
      if (canView(node)) handleView(node)
      else handleDownload(node)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Toolbar />

      <div className="container mx-auto px-4 flex flex-col flex-1" style={{ height: 'calc(100vh - 64px)' }}>

        {/* 상단 헤더 */}
        <header className="bg-white border-b border-gray-100 px-6 py-3 flex items-center gap-4">
          <nav className="hidden sm:flex items-center gap-1 text-sm flex-1 min-w-0">
            <button
              onClick={() => navigate(null)}
              className="px-2 py-1 rounded hover:bg-blue-50 hover:text-blue-600 transition-colors text-gray-500 font-medium"
            >
              /
            </button>
            {breadcrumb.map((item, idx) => (
              <span key={item.id} className="flex items-center gap-1">
                <ChevronRight className="w-3.5 h-3.5 text-gray-300" />
                <button
                  onClick={() => navigate(item.id)}
                  className={`px-2 py-1 rounded hover:bg-blue-50 hover:text-blue-600 transition-colors ${
                    idx === breadcrumb.length - 1 ? 'font-semibold text-gray-800' : 'text-gray-500'
                  }`}
                >
                  {item.name}
                </button>
              </span>
            ))}
          </nav>

          <div className="hidden sm:flex items-center gap-1.5">
            {selectedIds.size > 0 && (
              <label className="flex items-center gap-1.5 cursor-pointer select-none text-sm text-blue-600 font-medium px-2 py-1 bg-blue-50 rounded-md whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={selectedIds.size > 0}
                  onChange={() => setSelectedIds(new Set())}
                  className="accent-blue-600 cursor-pointer"
                />
                {selectedIds.size}개 선택됨
              </label>
            )}
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={publicFilter}
              onValueChange={(v) => { if (v) setPublicFilter(v as 'all' | 'public' | 'private') }}
              className="shrink-0"
            >
              <ToggleGroupItem value="all" className="text-xs h-7 px-2.5">전체</ToggleGroupItem>
              <ToggleGroupItem value="public" className="text-xs h-7 px-2.5">공개</ToggleGroupItem>
              <ToggleGroupItem value="private" className="text-xs h-7 px-2.5">비공개</ToggleGroupItem>
            </ToggleGroup>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={searchScope}
              onValueChange={(v) => { if (v) changeScope(v as 'folder' | 'all') }}
              className="shrink-0"
            >
              <ToggleGroupItem value="folder" className="text-xs h-7 px-2.5" title="현재 폴더 안에서 입력 즉시 필터">현재 폴더</ToggleGroupItem>
              <ToggleGroupItem value="all" className="text-xs h-7 px-2.5" title="전체 폴더에서 이름으로 찾기 (Enter)">전체</ToggleGroupItem>
            </ToggleGroup>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder={searchScope === 'all' ? '전체에서 찾기 (Enter)' : '현재 폴더 필터 ( / )'}
                className={`pl-8 pr-7 py-1 text-sm border rounded-lg w-52 focus:outline-none focus:ring-2 ${
                  searchScope === 'all' ? 'border-purple-200 focus:ring-purple-300' : 'border-gray-200 focus:ring-blue-300'
                }`}
              />
              {filterText && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {clipboard && (
              <Button size="sm" variant="ghost" className="text-blue-600 hover:bg-blue-50" onClick={handlePaste}>
                <ClipboardPaste className="w-4 h-4 mr-1" />
                붙여넣기{clipboard.items.length > 1 ? ` ${clipboard.items.length}개` : ''} ({clipboard.type === 'cut' ? '이동' : '링크'})
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline">
                  액션 <ChevronDown className="w-3.5 h-3.5 ml-1" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => fileInputRef.current?.click()}>
                  <Upload className="w-4 h-4 mr-2 text-green-500" /> 업로드
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setCreateFolderOpen(true)}>
                  <FolderPlus className="w-4 h-4 mr-2 text-blue-500" /> 새 폴더
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem disabled={displayItems.length === 0} onClick={selectAllItems}>
                  <SquareCheck className="w-4 h-4 mr-2 text-blue-500" /> 모두 선택
                </DropdownMenuItem>
                <DropdownMenuItem disabled={selectedIds.size === 0} onClick={deselectAllItems}>
                  <Square className="w-4 h-4 mr-2 text-gray-400" /> 모두 해제
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={selectedIds.size === 0}
                  onClick={handleDownloadSelected}
                  className="text-green-700 focus:text-green-700"
                >
                  <Download className="w-4 h-4 mr-2" /> 선택파일 다운로드 {selectedIds.size > 0 && `(${selectedIds.size}개)`}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {selectedIds.size === 1 && (() => {
                  const selectedNode = currentItems.find((item) => selectedIds.has(item.id))
                  if (selectedNode && (selectedNode.nodeType === 'F' || selectedNode.nodeType === 'L')) {
                    return (
                      <>
                        {selectedNode.isPublic && (
                          <DropdownMenuItem onClick={() => handleCopyPublicLink(selectedNode)}>
                            <Link className="w-4 h-4 mr-2 text-emerald-600" />
                            공개 링크 복사
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem onClick={() => setShareModalNode(selectedNode)}>
                          <Globe className="w-4 h-4 mr-2 text-emerald-600" />
                          공개 링크 관리 {selectedNode.isPublic ? '(공개 중)' : ''}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                      </>
                    )
                  }
                  return null
                })()}
                <DropdownMenuItem
                  disabled={!currentFolderId}
                  onClick={() => { const n = breadcrumb[breadcrumb.length - 1]; if (n) openRename(n) }}
                >
                  <Pencil className="w-4 h-4 mr-2 text-gray-400" /> 이름 변경
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={selectedIds.size === 0}
                  className="text-red-600 focus:text-red-600"
                  onClick={handleDeleteSelected}
                >
                  <Trash2 className="w-4 h-4 mr-2" /> 선택항목 삭제 {selectedIds.size > 0 && `(${selectedIds.size}개)`}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button size="sm" variant="ghost" onClick={() => setHelpOpen(true)} title="키보드 단축키 (?)" className="ml-1 px-2">
              <Keyboard className="w-4 h-4" />
            </Button>
            <div className="flex border border-gray-200 rounded-lg overflow-hidden ml-1">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 transition-colors ${viewMode === 'grid' ? 'bg-blue-50 text-blue-600' : 'text-gray-400 hover:bg-gray-50'}`}
                title="썸네일 보기"
              >
                <Grid3X3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('bigGrid')}
                className={`p-2 transition-colors ${viewMode === 'bigGrid' ? 'bg-blue-50 text-blue-600' : 'text-gray-400 hover:bg-gray-50'}`}
                title="큰 썸네일 보기"
              >
                <Grid2x2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 transition-colors ${viewMode === 'list' ? 'bg-blue-50 text-blue-600' : 'text-gray-400 hover:bg-gray-50'}`}
                title="목록 보기"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* 본문: 사이드바 + 파일 영역 */}
        <div className="flex flex-1 min-h-0">
          <ApNodeSidebar
            rootDirs={rootDirs}
            currentFolderId={currentFolderId}
            ancestorIds={ancestorIds}
            sidebarWidth={sidebarWidth}
            onNavigate={navigate}
            onContextMenu={showCtxMenu}
            onCreateFolder={() => setCreateFolderOpen(true)}
            onRenameCurrent={() => { const n = breadcrumb[breadcrumb.length - 1]; if (n) openRename(n) }}
            onDeleteCurrent={() => { const n = breadcrumb[breadcrumb.length - 1]; if (n) handleDelete(n) }}
            onUpload={() => fileInputRef.current?.click()}
            onResizeStart={startResizing}
          />

          {searchMode ? (
            <div className="flex-1 overflow-y-auto p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-gray-400">
                  &ldquo;{searchQuery}&rdquo; 전체 검색 결과 {isSearching ? '...' : `${searchResults.length}건`}
                  {!isSearching && searchResults.length >= SEARCH_MAX && ` (최대 ${SEARCH_MAX}건까지 표시 — 검색어를 더 구체적으로)`}
                  {!isSearching && searchResults.length > 0 && ' · ↑↓ 이동, Enter 열기'}
                </p>
                <button type="button" onClick={clearSearch} className="text-xs text-gray-500 hover:text-gray-800">
                  검색 닫기 ✕
                </button>
              </div>
              <div ref={resultListRef} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                {isSearching && (
                  <p className="text-center py-14 text-gray-400 text-sm">검색 중...</p>
                )}
                {!isSearching && searchResults.length === 0 && (
                  <p className="text-center py-14 text-gray-400 text-sm">검색 결과가 없습니다</p>
                )}
                {searchResults.map((node, idx) => (
                  <div
                    key={node.id}
                    data-result-idx={idx}
                    role="button"
                    tabIndex={-1}
                    onClick={() => openSearchResult(node)}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={`w-full flex items-center gap-3 px-4 py-3 border-b border-gray-100 border-l-2 transition-colors text-left cursor-pointer ${
                      idx === activeResultIndex ? 'bg-blue-50 border-l-blue-500' : 'border-l-transparent'
                    }`}
                  >
                    {node.nodeType === 'D'
                      ? <Folder className="w-4 h-4 text-yellow-500 shrink-0" />
                      : node.nodeType === 'L'
                        ? <Link className="w-4 h-4 text-blue-400 shrink-0" />
                        : <File className="w-4 h-4 text-gray-400 shrink-0" />
                    }
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">{node.name}</p>
                      {/* 경로 각 단계를 눌러 그 폴더로 바로 이동 */}
                      <div className="flex items-center flex-wrap gap-0.5 text-xs text-gray-400">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); navigate(null) }}
                          className="hover:text-blue-600 hover:underline"
                        >
                          /
                        </button>
                        {(node.pathNodes ?? []).map((p) => (
                          <span key={p.id} className="flex items-center gap-0.5">
                            <ChevronRight className="w-3 h-3 text-gray-300" />
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); navigate(p.id) }}
                              className="hover:text-blue-600 hover:underline"
                            >
                              {p.name}
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <ApNodeFileArea
              currentItems={displayItems}
              isLoading={isLoading}
              viewMode={viewMode}
              selectedIds={selectedIds}
              isDragging={isDragging}
              onDragEnter={onDragEnter}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              onContextMenu={showCtxMenu}
              onClick={() => setCtxMenu((m) => ({ ...m, show: false }))}
              onItemClick={handleItemClick}
              onItemDblClick={handleDblClick}
              onSelectAll={handleSelectAll}
              onSetSelectedIds={setSelectedIds}
              onRename={openRename}
              onView={handleView}
              onDownload={handleDownload}
              onDelete={handleDelete}
              onPublicShare={(node) => setShareModalNode(node)}
              focusId={focusId}
              onFocusDone={clearFocus}
              onQuickLook={openQuickLook}
              keyboardDisabled={!!quickLookNode || helpOpen}
              cursorId={cursorId}
              onCursorChange={moveCursor}
              onGoParent={goParent}
            />
          )}
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => { uploadFiles(e.target.files); e.target.value = '' }}
      />

      <ApNodeContextMenu
        ctxMenu={ctxMenu}
        clipboard={clipboard}
        selectedCount={selectedIds.size}
        totalCount={displayItems.length}
        isMultiSelected={!!(ctxMenu.node && selectedIds.has(ctxMenu.node.id) && selectedIds.size > 1)}
        onClose={() => setCtxMenu((m) => ({ ...m, show: false }))}
        onDownloadSelected={handleDownloadSelected}
        onSelectAll={selectAllItems}
        onDeselectAll={deselectAllItems}
        onRename={openRename}
        onView={handleView}
        onPublicShare={(node) => setShareModalNode(node)}
        onCut={(node) => {
          const useSelected = selectedIds.has(node.id) && selectedIds.size > 1
          const items = useSelected
            ? Array.from(selectedIds).flatMap((id) => {
                const n = currentItems.find((x) => x.id === id)
                return n ? [{ id: n.id, name: n.name }] : []
              })
            : [{ id: node.id, name: node.name }]
          setClipboard({ items, type: 'cut' })
        }}
        onCopy={(node) => {
          const useSelected = selectedIds.has(node.id) && selectedIds.size > 1
          const items = useSelected
            ? Array.from(selectedIds).flatMap((id) => {
                const n = currentItems.find((x) => x.id === id)
                return n ? [{ id: n.id, name: n.name }] : []
              })
            : [{ id: node.id, name: node.name }]
          setClipboard({ items, type: 'copy' })
        }}
        onDownload={handleDownload}
        onDelete={(node) => {
          if (selectedIds.has(node.id) && selectedIds.size > 1) handleDeleteSelected()
          else handleDelete(node)
        }}
        onCreateFolder={() => setCreateFolderOpen(true)}
        onUpload={() => fileInputRef.current?.click()}
        onPaste={handlePaste}
        onCancelClipboard={() => setClipboard(null)}
      />

      <ApNodeQuickLook
        node={quickLookNode}
        items={displayItems}
        onChange={(n) => { setQuickLookId(n.id); moveCursor(n.id) }}
        onClose={closeQuickLook}
        onOpenAView={handleView}
        onDownload={handleDownload}
        onOpenFolder={(n) => { closeQuickLook(); navigate(n.nodeType === 'L' && n.linkTargetId ? n.linkTargetId : n.id) }}
        onRename={(n, name) => renameMutation.mutate({ id: n.id, name })}
        isRenaming={renameMutation.isPending}
      />

      <ShortcutHelpDialog
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="파일관리 키보드 단축키"
        groups={APNODE_SHORTCUTS}
        note="검색창 등 입력칸에 커서가 있을 때는 목록 단축키가 동작하지 않습니다. PDF 미리보기를 클릭한 뒤에는 창의 빈 곳을 한 번 클릭하세요."
      />

      <ApNodeModals
        createFolderOpen={createFolderOpen}
        newFolderName={newFolderName}
        onNewFolderNameChange={setNewFolderName}
        onCreateFolder={() => createDirMutation.mutate(newFolderName.trim())}
        onCreateFolderClose={() => setCreateFolderOpen(false)}
        isCreating={createDirMutation.isPending}
        renameOpen={renameOpen}
        renameNode={renameNode}
        renameName={renameName}
        renameExt={renameExt}
        onRenameNameChange={setRenameName}
        onRename={() => {
          if (!renameNode) return
          const base = renameName.trim()
          const name = renameExt && !base.toLowerCase().endsWith(renameExt.toLowerCase()) ? base + renameExt : base
          renameMutation.mutate({ id: renameNode.id, name })
        }}
        onRenameClose={() => setRenameOpen(false)}
        isRenaming={renameMutation.isPending}
      />

      <ApNodePublicShareModal
        node={shareModalNode}
        onClose={() => setShareModalNode(null)}
        onNodeUpdated={(updated) => {
          invalidate()
          setShareModalNode(updated)
        }}
      />
    </div>
  )
}
