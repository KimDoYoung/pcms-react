/**
 * 1. 목적(용도):
 *    게시판 목록에서 선택된 다중 게시글을 1개의 HTML 또는 PDF 파일로 묶어서 다운로드하기 전에,
 *    문서(표지)의 제목을 입력하고 글의 순서(목차 및 본문 순서)를 직접 확인/재정렬(오래된 순, 최신 순, 개별 이동)할 수 있는 모달 다이얼로그.
 *
 * 2. 사용법:
 *    <PostExportModal
 *      open={isExportModalOpen}
 *      onClose={() => setIsExportModalOpen(false)}
 *      boardId={boardId}
 *      boardName={currentBoard?.boardNameKor}
 *      contentType={currentBoard?.contentType}
 *      selectedPosts={selectedPostList}
 *      onRemovePost={(id) => ...}
 *    />
 *
 * 3. props:
 *    - open: 모달 표시 여부
 *    - onClose: 모달 닫기 콜백
 *    - boardId: 대상 게시판 ID
 *    - boardName: 게시판 한글명 (기본 표지 제목으로 사용)
 *    - contentType: 본문 포맷 ('html' | 'markdown' 등)
 *    - selectedPosts: 선택된 게시글 목록 (PostListDto[])
 *    - onRemovePost: 모달 내에서 특정 글을 목록에서 제외했을 때 호출되는 콜백
 */
import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/shared/components/ui/dialog'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { ChevronUp, ChevronDown, X, FileCode, FileDown, Loader2, ArrowUpDown } from 'lucide-react'
import { apiClient } from '@/lib/apiClient'
import { formatDate } from '@/lib/utils'
import { exportPostsToHtml, exportPostsToPdf } from '@/lib/pdfExporter'
import { useMessage } from '@/shared/hooks/useMessage'
import type { PostDto, PostListDto } from '@/domain/board/types/board'

export interface PostExportModalProps {
  open: boolean
  onClose: () => void
  boardId: number | null
  boardName?: string
  contentType?: string
  selectedPosts: PostListDto[]
  onRemovePost?: (postId: number) => void
  initialExportType?: 'html' | 'pdf'
}

export default function PostExportModal({
  open,
  onClose,
  boardId,
  boardName,
  contentType,
  selectedPosts,
  onRemovePost,
  initialExportType = 'pdf',
}: PostExportModalProps) {
  const { showMessage } = useMessage()
  const [items, setItems] = useState<PostListDto[]>([])
  const [docTitle, setDocTitle] = useState('')
  const [isExportingHtml, setIsExportingHtml] = useState(false)
  const [isExportingPdf, setIsExportingPdf] = useState(false)

  // 모달 열릴 때 초기 데이터 설정
  useEffect(() => {
    if (open) {
      setItems([...selectedPosts])
      setDocTitle(boardName ? `${boardName} 모음` : '게시글 모음')
    }
  }, [open, selectedPosts, boardName])

  // 오래된 순 (1화 → 완결) 정렬: 작성일시 오름차순
  function handleSortOldest() {
    setItems((prev) =>
      [...prev].sort((a, b) => {
        const dateA = a.createdAt || a.baseYmd || ''
        const dateB = b.createdAt || b.baseYmd || ''
        const cmp = dateA.localeCompare(dateB)
        return cmp !== 0 ? cmp : a.id - b.id
      }),
    )
  }

  // 최신 순 정렬: 작성일시 내림차순
  function handleSortNewest() {
    setItems((prev) =>
      [...prev].sort((a, b) => {
        const dateA = a.createdAt || a.baseYmd || ''
        const dateB = b.createdAt || b.baseYmd || ''
        const cmp = dateB.localeCompare(dateA)
        return cmp !== 0 ? cmp : b.id - a.id
      }),
    )
  }

  // 원래 화면 목록 순서로 복원
  function handleResetOrder() {
    setItems([...selectedPosts])
  }

  // 1칸 위로 이동
  function handleMoveUp(index: number) {
    if (index <= 0) return
    setItems((prev) => {
      const next = [...prev]
      const temp = next[index]
      next[index] = next[index - 1]
      next[index - 1] = temp
      return next
    })
  }

  // 1칸 아래로 이동
  function handleMoveDown(index: number) {
    if (index >= items.length - 1) return
    setItems((prev) => {
      const next = [...prev]
      const temp = next[index]
      next[index] = next[index + 1]
      next[index + 1] = temp
      return next
    })
  }

  // 내보내기 목록에서 제외
  function handleRemoveItem(index: number) {
    const target = items[index]
    if (target && onRemovePost) {
      onRemovePost(target.id)
    }
    setItems((prev) => prev.filter((_, i) => i !== index))
  }

  // 내보내기 실행 (HTML 또는 PDF)
  async function handleExport(type: 'html' | 'pdf') {
    if (!boardId || items.length === 0) return

    if (type === 'html') {
      setIsExportingHtml(true)
    } else {
      setIsExportingPdf(true)
    }

    try {
      // 지정된 순서대로 각 게시글 상세 데이터 병렬 조회
      const posts = await Promise.all(
        items.map((item) => apiClient.get<PostDto>(`/boards/${boardId}/posts/${item.id}`)),
      )

      if (type === 'html') {
        exportPostsToHtml(posts, boardName, contentType, docTitle)
        showMessage(`${posts.length}편의 글을 HTML 파일로 다운로드했습니다.`, 'info')
      } else {
        await exportPostsToPdf(posts, boardName, contentType, docTitle)
        showMessage(`${posts.length}편의 글을 PDF 파일로 다운로드했습니다.`, 'info')
      }

      onClose()
    } catch (error) {
      console.error('내보내기 실패:', error)
      showMessage(`${type.toUpperCase()} 생성 중 오류가 발생했습니다.`, 'error')
    } finally {
      if (type === 'html') {
        setIsExportingHtml(false)
      } else {
        setIsExportingPdf(false)
      }
    }
  }

  const isBusy = isExportingHtml || isExportingPdf

  return (
    <Dialog open={open} onOpenChange={(v) => !v && !isBusy && onClose()}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] flex flex-col p-6">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <ArrowUpDown className="w-5 h-5 text-blue-600" />
            게시글 묶음 내보내기 (순서 설정)
          </DialogTitle>
          <p className="text-xs text-gray-500 mt-1">
            목차 및 본문 순서를 조정한 후 HTML 또는 PDF 문서로 다운로드합니다.
          </p>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 my-2 pr-1">
          {/* 문서 표지 제목 */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              문서(표지) 제목
            </label>
            <Input
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="문서 제목을 입력하세요"
              className="text-sm"
              disabled={isBusy}
            />
          </div>

          {/* 순서 정렬 도구 모음 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-gray-700">
                글 순서 (총 <strong className="text-blue-600">{items.length}</strong>편)
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSortOldest}
                  disabled={isBusy || items.length <= 1}
                  className="h-7 px-2 text-xs text-gray-600 hover:text-blue-600 hover:border-blue-300"
                  title="과거순 (1화부터 완결 순서)"
                >
                  오래된 순 (1화→)
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSortNewest}
                  disabled={isBusy || items.length <= 1}
                  className="h-7 px-2 text-xs text-gray-600 hover:text-blue-600 hover:border-blue-300"
                  title="최신순"
                >
                  최신 순
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetOrder}
                  disabled={isBusy || items.length <= 1}
                  className="h-7 px-2 text-xs text-gray-400 hover:text-gray-700"
                  title="화면 목록 순서대로 복원"
                >
                  원래대로
                </Button>
              </div>
            </div>

            {/* 글 목록 리스트 */}
            <div className="border border-gray-200 rounded-lg max-h-72 overflow-y-auto p-2 space-y-1.5 bg-gray-50/60">
              {items.length === 0 ? (
                <p className="text-center py-8 text-xs text-gray-400">선택된 글이 없습니다.</p>
              ) : (
                items.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between bg-white border border-gray-200 rounded-lg px-3 py-2 shadow-xs hover:border-blue-300 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1 mr-2">
                      <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-gray-800 truncate" title={item.title}>
                          {item.title}
                        </p>
                        <p className="text-xs text-gray-400 truncate">
                          {item.author || '관리자'} · {formatDate(item.createdAt ?? item.baseYmd, false)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMoveUp(idx)}
                        disabled={isBusy || idx === 0}
                        className="p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded disabled:opacity-20 transition-colors"
                        title="위로 이동"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveDown(idx)}
                        disabled={isBusy || idx === items.length - 1}
                        className="p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded disabled:opacity-20 transition-colors"
                        title="아래로 이동"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        disabled={isBusy || items.length <= 1}
                        className="p-1 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded disabled:opacity-20 transition-colors ml-1"
                        title="목록에서 제외"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <DialogFooter className="pt-2 border-t border-gray-100 flex items-center justify-between sm:justify-between w-full">
          <p className="text-xs text-gray-400">
            총 <strong className="text-gray-700">{items.length}</strong>편이 위 순서대로 묶입니다.
          </p>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isBusy}
            >
              취소
            </Button>
            <Button
              type="button"
              variant={initialExportType === 'html' ? 'navy' : 'outline'}
              size="sm"
              onClick={() => handleExport('html')}
              disabled={isBusy || items.length === 0}
              className={initialExportType === 'html' ? '' : 'text-gray-700 hover:text-blue-600 hover:border-blue-300'}
            >
              {isExportingHtml ? (
                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
              ) : (
                <FileCode className={`w-3.5 h-3.5 mr-1 ${initialExportType === 'html' ? 'text-white' : 'text-orange-500'}`} />
              )}
              HTML 다운로드
            </Button>
            <Button
              type="button"
              variant={initialExportType === 'pdf' ? 'navy' : 'outline'}
              size="sm"
              onClick={() => handleExport('pdf')}
              disabled={isBusy || items.length === 0}
              className={initialExportType === 'pdf' ? '' : 'text-gray-700 hover:text-red-600 hover:border-red-300'}
            >
              {isExportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
              ) : (
                <FileDown className={`w-3.5 h-3.5 mr-1 ${initialExportType === 'pdf' ? 'text-white' : 'text-red-500'}`} />
              )}
              PDF 다운로드
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
