/**
 * MApNodePage
 *
 * 목적: 모바일 파일관리 화면(/m/files, /m/files/:folderId).
 *       휴대폰으로 찍은 사진/캡처를 바로 올리고, 폴더를 오가며 파일을 보고 관리한다.
 *       - 폴더 이동: 폴더를 누르면 /m/files/:folderId 로 이동 (휴대폰 뒤로가기로 상위로)
 *       - 미리보기: 파일을 누르면 전체화면 MApNodeViewer (?view=id, 뒤로가기로 닫힘)
 *       - 문서 보기: Word·Excel·PowerPoint 등 브라우저가 못 여는 파일은 누르면 AView 새 탭으로 연다
 *       - PDF: 휴대폰 브라우저는 화면 안에 끼운 PDF를 못 그려 '열기' 버튼만 보여주므로, 누르면 바로 새 탭으로 연다
 *       - 올리기: + 버튼 → 사진 찍기 / 사진·파일 고르기 / 새 폴더
 *       - 동작: ⋯ 버튼 → 이름 바꾸기, 옮기기, 삭제, 다른 앱으로 보내기, 다운로드, 공개 링크
 *       데이터 조회/변경은 데스크톱과 같은 useApNodeData, useApNodeMutations를 쓴다.
 * 사용법: mobileRouteConfig에 'files', 'files/:folderId' 로 등록되어 있다.
 * props: 없음
 */
import { useCallback, useRef, useState, type ChangeEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Camera, ChevronRight, FolderPlus, Images, LayoutGrid, List, MoreVertical, Plus } from 'lucide-react'
import { useApNodeData } from '@/domain/apnode/hooks/useApNodeData'
import { useApNodeMutations } from '@/domain/apnode/hooks/useApNodeMutations'
import { openApNodeInAView, uploadApNodeFile } from '@/domain/apnode/api/apNodeApi'
import { getNodeIcon, getNodeThumbSrc, isPdf, needsAView } from '@/domain/apnode/utils/apNodeUtils'
import { getApNodeViewMode, mApNodePath, setApNodeViewMode, setLastUploadFolderId, type MApNodeViewMode } from '@/domain/apnode/mobile/mApNodePrefs'
import MApNodeActionSheet from '@/domain/apnode/mobile/MApNodeActionSheet'
import MApNodeFolderPicker from '@/domain/apnode/mobile/MApNodeFolderPicker'
import MApNodeNameDialog from '@/domain/apnode/mobile/MApNodeNameDialog'
import MApNodeTile from '@/domain/apnode/mobile/MApNodeTile'
import MApNodeUploadSheet from '@/domain/apnode/mobile/MApNodeUploadSheet'
import MApNodeViewer from '@/domain/apnode/mobile/MApNodeViewer'
import BottomSheet, { SheetAction } from '@/mobile/components/BottomSheet'
import Fab from '@/mobile/components/Fab'
import { useFileUploadQueue } from '@/shared/upload/useFileUploadQueue'
import { isOverUploadLimit, MAX_UPLOAD_BYTES, normalizeUploadFileName } from '@/shared/upload/uploadFile'
import { useMessage } from '@/shared/hooks/useMessage'
import { cn, formatDate, formatFileSize } from '@/lib/utils'
import type { ApNode } from '@/domain/apnode/types/apnode'
import { MobileList, MobileListItem } from '@/mobile/components/MobileList'

type NameTarget = { mode: 'create' } | { mode: 'rename'; node: ApNode }

function isViewable(n: ApNode) {
  return n.nodeType === 'F' || (n.nodeType === 'L' && !!n.fileUrl)
}

function Thumb({ node, className }: { node: ApNode; className?: string }) {
  const src = getNodeThumbSrc(node)
  return (
    <div className={cn('bg-gray-100 overflow-hidden flex items-center justify-center', className)}>
      {src ? <img src={src} alt="" loading="lazy" className="w-full h-full object-cover" /> : getNodeIcon(node)}
    </div>
  )
}

export default function MApNodePage() {
  const { folderId } = useParams()
  const currentId = folderId ?? null
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { showMessage } = useMessage()

  const { currentItems, breadcrumb, isLoading } = useApNodeData(currentId)
  const folderName = breadcrumb.length > 0 ? breadcrumb[breadcrumb.length - 1].name : '최상위'
  // 폴더를 먼저, 그 안에서는 서버가 준 순서를 유지한다.
  const items = [...currentItems].sort((a, b) => Number(b.nodeType === 'D') - Number(a.nodeType === 'D'))
  const viewables = items.filter(isViewable)

  const [viewMode, setViewMode] = useState<MApNodeViewMode>(getApNodeViewMode)
  const [addSheetOpen, setAddSheetOpen] = useState(false)
  const [uploadSheetOpen, setUploadSheetOpen] = useState(false)
  const [actionNode, setActionNode] = useState<ApNode | null>(null)
  const [nameTarget, setNameTarget] = useState<NameTarget | null>(null)
  const [movingNode, setMovingNode] = useState<ApNode | null>(null)
  const cameraInput = useRef<HTMLInputElement>(null)
  const pickerInput = useRef<HTMLInputElement>(null)

  const { createDirMutation, renameMutation, moveMutation, deleteMutation, invalidate } = useApNodeMutations({
    currentFolderId: currentId,
    breadcrumb,
    onNavigate: (id) => navigate(mApNodePath(id), { replace: true }),
    onFolderCreated: () => { setNameTarget(null); showMessage('폴더를 만들었습니다.', 'success') },
    onRenamed: () => { setNameTarget(null); showMessage('이름을 바꿨습니다.', 'success') },
    onMoved: () => { setMovingNode(null); showMessage('옮겼습니다.', 'success') },
  })

  // ── 미리보기: URL(?view=id)로 열어 휴대폰 뒤로가기로 닫히게 한다 ──
  const viewId = searchParams.get('view')
  const openedViewerByPush = useRef(false)

  function openViewer(id: string) {
    openedViewerByPush.current = true
    setSearchParams({ view: id })
  }

  const closeViewer = useCallback(() => {
    if (openedViewerByPush.current) {
      openedViewerByPush.current = false
      navigate(-1)
    } else {
      setSearchParams({}, { replace: true })
    }
  }, [navigate, setSearchParams])

  async function openInNewTab(node: ApNode) {
    try {
      if (needsAView(node)) await openApNodeInAView(node.id)
      else if (!window.open(node.fileUrl, '_blank')) throw new Error('popup blocked')
    } catch {
      showMessage('문서를 열지 못했습니다. 팝업이 차단되어 있는지 확인해 주세요.', 'error')
    }
  }

  function handleItemClick(node: ApNode) {
    if (node.nodeType === 'D') navigate(mApNodePath(node.id))
    else if (node.nodeType === 'L' && !node.fileUrl && node.linkTargetId) navigate(mApNodePath(node.linkTargetId))
    else if (isViewable(node) && node.fileUrl && (isPdf(node) || needsAView(node))) openInNewTab(node)
    else if (isViewable(node)) openViewer(node.id)
  }

  // ── 올리기 ──
  const upload = useCallback(
    (file: File, onProgress: (p: number) => void) => uploadApNodeFile(file, currentId, onProgress),
    [currentId],
  )
  const queue = useFileUploadQueue({
    upload,
    onFinished: ({ done, failed }) => {
      invalidate()
      if (done > 0) setLastUploadFolderId(currentId)
      if (failed === 0) showMessage(`${done}개를 올렸습니다.`, 'success')
      else showMessage(`${failed}개를 올리지 못했습니다.`, 'error')
    },
  })

  function handleFilesPicked(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []).map((f, i) => normalizeUploadFileName(f, i))
    // 같은 파일을 다시 골라도 change 이벤트가 나도록 비운다.
    e.target.value = ''
    if (picked.length === 0) return
    const tooBig = picked.filter(isOverUploadLimit)
    if (tooBig.length > 0) {
      showMessage(`${tooBig.length}개는 ${formatFileSize(MAX_UPLOAD_BYTES)}를 넘어 뺐습니다. PC에서 올려 주세요.`, 'warning', 5000)
    }
    const ok = picked.filter((f) => !isOverUploadLimit(f))
    if (ok.length === 0) return
    queue.add(ok)
    setUploadSheetOpen(true)
  }

  function closeUploadSheet() {
    setUploadSheetOpen(false)
    queue.clear()
  }

  // ── ⋯ 동작 ──
  function handleDelete(node: ApNode) {
    setActionNode(null)
    deleteMutation.mutate(node.id, {
      onSuccess: () => {
        showMessage('삭제했습니다.', 'success')
        if (viewId === node.id) closeViewer()
      },
    })
  }

  function changeViewMode(mode: MApNodeViewMode) {
    setViewMode(mode)
    setApNodeViewMode(mode)
  }

  return (
    <main className="pb-24">
      {/* 경로 + 보기 방식 */}
      <div className="sticky top-0 z-10 bg-gray-50/95 backdrop-blur border-b border-gray-100">
        <nav className="flex items-center gap-0.5 overflow-x-auto px-3 pt-2 text-sm whitespace-nowrap" aria-label="경로">
          <button type="button" onClick={() => navigate(mApNodePath(null))} className={cn('px-1.5 py-1 rounded', !currentId ? 'font-bold text-gray-800' : 'text-gray-500')}>
            최상위
          </button>
          {breadcrumb.map((b, i) => (
            <span key={b.id} className="flex items-center">
              <ChevronRight className="w-3.5 h-3.5 text-gray-300" />
              <button
                type="button"
                onClick={() => navigate(mApNodePath(b.id))}
                className={cn('px-1.5 py-1 rounded max-w-[10rem] truncate', i === breadcrumb.length - 1 ? 'font-bold text-gray-800' : 'text-gray-500')}
              >
                {b.name}
              </button>
            </span>
          ))}
        </nav>
        <div className="flex items-center justify-between px-4 pb-1.5">
          <span className="text-xs text-gray-400">{isLoading ? '불러오는 중...' : `${items.length}개`}</span>
          <div className="flex">
            <button type="button" onClick={() => changeViewMode('grid')} className={cn('w-9 h-9 flex items-center justify-center rounded-lg', viewMode === 'grid' ? 'text-blue-600' : 'text-gray-400')} aria-label="격자 보기">
              <LayoutGrid className="w-5 h-5" />
            </button>
            <button type="button" onClick={() => changeViewMode('list')} className={cn('w-9 h-9 flex items-center justify-center rounded-lg', viewMode === 'list' ? 'text-blue-600' : 'text-gray-400')} aria-label="목록 보기">
              <List className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {!isLoading && items.length === 0 && (
        <div className="px-6 py-20 text-center text-sm text-gray-400">
          비어 있습니다.<br />오른쪽 아래 + 버튼으로 사진을 올려 보세요.
        </div>
      )}

      {viewMode === 'grid' ? (
        <ul className="grid grid-cols-3 gap-2 p-3">
          {items.map((node) => (
            <li key={node.id} className="relative">
              <button type="button" onClick={() => handleItemClick(node)} className="w-full text-left active:opacity-70">
                <MApNodeTile node={node} />
              </button>
              <button
                type="button"
                onClick={() => setActionNode(node)}
                className="absolute top-1 right-1 w-8 h-8 flex items-center justify-center rounded-full bg-black/30 text-white active:bg-black/50"
                aria-label={`${node.name} 더보기`}
              >
                <MoreVertical className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <MobileList flush>
          {items.map((node) => (
            <MobileListItem key={node.id} className="flex items-center">
              <button type="button" onClick={() => handleItemClick(node)} className="flex-1 min-w-0 flex items-center gap-3 pl-4 py-2 text-left">
                <Thumb node={node} className="w-12 h-12 shrink-0 rounded-lg" />
                <span className="min-w-0">
                  <span className="block text-sm text-gray-800 truncate">{node.name}</span>
                  <span className="block text-xs text-gray-400">
                    {node.nodeType === 'D' ? `항목 ${node.childCount}개` : node.fileSize != null ? formatFileSize(node.fileSize) : ''}
                    {' · '}{formatDate(node.modifyDt || node.createDt, false)}
                  </span>
                </span>
              </button>
              <button type="button" onClick={() => setActionNode(node)} className="w-12 h-12 flex items-center justify-center text-gray-400" aria-label={`${node.name} 더보기`}>
                <MoreVertical className="w-5 h-5" />
              </button>
            </MobileListItem>
          ))}
        </MobileList>
      )}

      <Fab label="올리기" onClick={() => setAddSheetOpen(true)}>
        <Plus />
      </Fab>

      <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFilesPicked} />
      <input ref={pickerInput} type="file" multiple className="hidden" onChange={handleFilesPicked} />

      <BottomSheet open={addSheetOpen} onClose={() => setAddSheetOpen(false)} title={`'${folderName}'에 추가`}>
        <SheetAction icon={<Camera />} label="사진 찍기" onClick={() => { setAddSheetOpen(false); cameraInput.current?.click() }} />
        <SheetAction icon={<Images />} label="사진·파일 고르기" onClick={() => { setAddSheetOpen(false); pickerInput.current?.click() }} />
        <SheetAction icon={<FolderPlus />} label="새 폴더" onClick={() => { setAddSheetOpen(false); setNameTarget({ mode: 'create' }) }} />
      </BottomSheet>

      <MApNodeUploadSheet open={uploadSheetOpen} folderName={folderName} queue={queue} onClose={closeUploadSheet} />

      {actionNode && (
        <MApNodeActionSheet
          key={actionNode.id}
          node={actionNode}
          onClose={() => setActionNode(null)}
          onRename={(node) => { setActionNode(null); setNameTarget({ mode: 'rename', node }) }}
          onMove={(node) => { setActionNode(null); setMovingNode(node) }}
          onDelete={handleDelete}
        />
      )}

      {nameTarget?.mode === 'create' && (
        <MApNodeNameDialog
          title="새 폴더"
          submitLabel="만들기"
          pending={createDirMutation.isPending}
          onSubmit={(name) => createDirMutation.mutate(name)}
          onClose={() => setNameTarget(null)}
        />
      )}
      {nameTarget?.mode === 'rename' && (
        <MApNodeNameDialog
          title="이름 바꾸기"
          initialName={nameTarget.node.name}
          keepExtension={nameTarget.node.nodeType === 'F'}
          submitLabel="수정"
          pending={renameMutation.isPending}
          onSubmit={(name) => renameMutation.mutate({ id: nameTarget.node.id, name })}
          onClose={() => setNameTarget(null)}
        />
      )}

      {movingNode && (
        <MApNodeFolderPicker
          key={movingNode.id}
          open
          movingNode={movingNode}
          pending={moveMutation.isPending}
          onPick={(targetParentId) => moveMutation.mutate({ id: movingNode.id, targetParentId })}
          onClose={() => setMovingNode(null)}
        />
      )}

      {viewId && (
        <MApNodeViewer
          nodes={viewables}
          currentId={viewId}
          onChange={(id) => setSearchParams({ view: id }, { replace: true })}
          onClose={closeViewer}
          onMore={setActionNode}
          onOpenInNewTab={openInNewTab}
        />
      )}
    </main>
  )
}
