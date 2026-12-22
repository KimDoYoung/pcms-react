/**
 * 1. 목적(용도):
 *    특정 게시글의 상세 정보(제목, 작성자, 작성일, 조회수, 공개여부, 본문, 첨부파일)를 조회하고,
 *    수정, 삭제, PDF 저장, 링크 복사 및 이전 검색 조건이 보존된 목록 복귀 기능을 제공하는 페이지.
 *    'e' 키를 누르면 수정 화면으로 이동한다.
 *    navigation state의 backPath가 있으면(예: 통합검색에서 진입) '목록' 복귀 시 그 경로로 돌아간다.
 *
 * 2. 사용법:
 *    React Router 라우트로 연결:
 *    <Route path="/posts/:id" element={<PostViewPage />} />
 *
 * 3. props:
 *    없음 (라우트 페이지 컴포넌트)
 */
import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useTabParams } from '@/shared/layout/useTabParams'
import { useTabReturnPath } from '@/shared/layout/useTabReturnPath'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'
import Toolbar from '@/shared/layout/Toolbar'
import AttachmentsView from '@/shared/components/AttachmentsView'
import ButtonsOfView from '@/shared/components/ButtonsOfView'
import type { BoardDto, PostDto } from '@/domain/board/types/board'
import { formatDate, copyTextToClipboard } from '@/lib/utils'
import MarkdownViewer from '@/domain/board/components/MarkdownViewer'
import { useMessage } from '@/shared/hooks/useMessage'
import { Button } from '@/shared/components/ui/button'
import { Link2 } from 'lucide-react'
import { exportPostToPdf } from '@/lib/pdfExporter'
import { useHotkey } from '@/shared/hooks/useHotkey'

export default function PostViewPage() {
  const { id } = useTabParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const { showMessage } = useMessage()
  const [isExportingPdf, setIsExportingPdf] = useState(false)

  // boardId 및 이전 검색 조건(backSearch)은 list → view 내비게이션 state 또는 query param에서 읽음
  // backPath: /posts 이외의 화면(예: 통합검색 /boards/search?...)에서 들어온 경우 돌아갈 전체 경로
  const locationState = location.state as { boardId?: number; backSearch?: string; backPath?: string } | null
  const stateboardId = locationState?.boardId
  const stateBackSearch = locationState?.backSearch
  const stateBackPath = locationState?.backPath
  const paramBoardId = new URLSearchParams(location.search).get('boardId')
  const boardIdHint = stateboardId ?? (paramBoardId ? Number(paramBoardId) : null)

  const { data: post, isLoading, isError } = useQuery<PostDto>({
    queryKey: ['post', id],
    queryFn: async () => {
      const bId = boardIdHint ?? 0
      return apiClient.get<PostDto>(`/boards/${bId}/posts/${id}`)
    },
    enabled: !!id && id !== 'undefined',
  })

  // 실제 boardId는 포스트 로드 후 post.boardId 사용
  const boardId = post?.boardId ?? boardIdHint
  const tabReturnPath = useTabReturnPath(boardId ? `/posts?boardId=${boardId}` : '/posts')
  const listPath = stateBackPath
    ? stateBackPath
    : stateBackSearch
    ? `/posts${stateBackSearch}`
    : tabReturnPath && tabReturnPath !== '/posts'
    ? tabReturnPath
    : boardId
    ? `/posts?boardId=${boardId}`
    : '/posts'

  const { data: board } = useQuery<BoardDto>({
    queryKey: ['board', boardId],
    queryFn: () => apiClient.get<BoardDto>(`/boards/${boardId}`),
    enabled: !!boardId,
  })

  async function handleCopyPostUrl() {
    if (!post) return
    const contentType = board?.contentType ?? 'html'
    const origin = window.location.origin + (import.meta.env.PROD ? '/pcms' : '')
    const url = `${origin}/posts/${contentType}/${post.id}`
    try {
      await copyTextToClipboard(url)
      showMessage('게시글 URL이 복사되었습니다.', 'success')
    } catch {
      showMessage('URL 복사에 실패했습니다.', 'error')
    }
  }

  async function handleExportPdf() {
    if (!post) return
    setIsExportingPdf(true)
    try {
      await exportPostToPdf(post, board?.boardNameKor, board?.contentType)
      showMessage('PDF 저장이 완료되었습니다.', 'success')
    } catch (err) {
      console.error('PDF 저장 오류:', err)
      showMessage('PDF 저장 중 오류가 발생했습니다.', 'error')
    } finally {
      setIsExportingPdf(false)
    }
  }

  async function handleDelete() {
    if (!post || !boardId) return
    if (!confirm(`"${post.title}"을(를) 삭제하시겠습니까?`)) return
    try {
      await apiClient.delete(`/boards/${boardId}/posts/${post.id}`)
      queryClient.invalidateQueries({ queryKey: ['posts'] })
      navigate(listPath)
    } catch {
      showMessage('삭제 중 오류가 발생했습니다.', 'error')
    }
  }

  const editState = {
    boardId,
    backSearch: stateBackSearch ?? (listPath.includes('?') ? listPath.slice(listPath.indexOf('?')) : undefined),
    backPath: stateBackPath,
  }
  const goEdit = () => { if (post) navigate(`/posts/${post.id}/edit`, { state: editState }) }
  useHotkey('e', goEdit, { enabled: !!post })

  if (isLoading) {
    return <div className="min-h-screen bg-gray-50"><Toolbar /><p className="text-center py-20 text-gray-400">불러오는 중...</p></div>
  }
  if (isError || !post) {
    return <div className="min-h-screen bg-gray-50"><Toolbar /><p className="text-center py-20 text-red-400">게시글을 불러올 수 없습니다.</p></div>
  }

  const contentType = board?.contentType ?? 'html'

  return (
    <div className="min-h-screen bg-gray-50">
      <Toolbar />
      <main className="container mx-auto px-6 py-6">

        {/* 헤더 */}
        <div className="border-b border-gray-200 pb-4 mb-4">
          <h1 className="text-2xl font-extrabold text-gray-900 mb-3 leading-tight">{post.title}</h1>

          <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500">
            <span className="flex items-center gap-1.5 bg-gray-50 px-3 py-1.5 rounded-full">
              👤 <span className="font-medium text-gray-700">{post.author || '관리자'}</span>
            </span>
            <span className="flex items-center gap-1.5 bg-gray-50 px-3 py-1.5 rounded-full">
              📌 {formatDate(post.baseYmd, false)}
            </span>
            <span className="flex items-center gap-1.5 bg-gray-50 px-3 py-1.5 rounded-full">
              👁️ {post.viewCount}
            </span>
            <span className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full ${
              post.isPublic ? 'bg-blue-50 text-blue-600' : 'bg-gray-100 text-gray-500'
            }`}>
              {post.isPublic ? '🌐 공개' : '🔒 비공개'}
            </span>

            <div className="flex-1" />

            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyPostUrl}
              disabled={!post.isPublic}
              title={post.isPublic ? undefined : '수정에서 공개로 설정해야 링크가 열람 가능합니다.'}
            >
              <Link2 className="w-3.5 h-3.5 mr-1" /> 링크 복사
            </Button>
            <ButtonsOfView
              onPdf={handleExportPdf}
              pdfLoading={isExportingPdf}
              onEdit={goEdit}
              onDelete={handleDelete}
              onList={() => navigate(listPath)}
            />
          </div>
        </div>

        {/* 내용 */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm px-6 py-5 mb-4 min-h-[200px]">
          {contentType === 'html' ? (
            <div className="markdown-body max-w-none" dangerouslySetInnerHTML={{ __html: post.content ?? '' }} />
          ) : contentType === 'markdown' ? (
            <MarkdownViewer content={post.content ?? ''} />
          ) : (
            <pre className="whitespace-pre-wrap text-sm text-gray-700 font-mono">{post.content ?? ''}</pre>
          )}
        </div>

        {/* 첨부파일 */}
        <AttachmentsView attachments={post.attachments ?? []} className="mb-6" />
        <ButtonsOfView
          onPdf={handleExportPdf}
          pdfLoading={isExportingPdf}
          onEdit={goEdit}
          onDelete={handleDelete}
          onList={() => navigate(listPath)}
        />
      </main>
    </div>
  )
}
