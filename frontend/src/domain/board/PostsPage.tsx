/**
 * 1. 목적(용도):
 *    선택된 게시판의 게시글 목록을 조회하고, 제목 검색, 페이징, 게시글 등록/수정/삭제 진입을 제공하는 페이지.
 *    목록 조회 상태(게시판 선택, 검색어, 현재 페이지)를 URL 파라미터 및 세션 스토리지와 동기화하여 상세글 조회 후 복귀 시에도 유지한다.
 *    다중 게시글 선택을 통해 선택된 글들을 1개의 HTML 또는 1개의 PDF로 일괄 내보내기하거나 일괄 삭제하는 기능을 제공한다.
 *
 * 2. 사용법:
 *    React Router 라우트로 연결:
 *    <Route path="/posts" element={<PostsPage />} />
 *
 * 3. props:
 *    없음 (라우트 페이지 컴포넌트)
 */
import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Plus,
  Paperclip,
  Trash2,
  Pencil,
  Search,
  ChevronDown,
  FileCode,
  FileDown,
  Loader2,
  X,
} from 'lucide-react'
import { apiClient } from '@/lib/apiClient'
import Toolbar from '@/shared/layout/Toolbar'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { formatDate } from '@/lib/utils'
import { exportPostsToHtml, exportPostsToPdf } from '@/lib/pdfExporter'
import type { BoardWithCodeDto, PostDto, PostListDto, PostsPageResponse } from '@/domain/board/types/board'
import { useMessage } from '@/shared/hooks/useMessage'

const PAGE_SIZE = 10

export default function PostsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const { showMessage } = useMessage()
  const [searchParams, setSearchParams] = useSearchParams()
  const boardId = searchParams.get('boardId') ? Number(searchParams.get('boardId')) : null

  const page = Number(searchParams.get('page') ?? 1)
  const searchKeyword = searchParams.get('keyword') ?? ''
  const [keyword, setKeyword] = useState(searchKeyword)
  const [showBoardDropdown, setShowBoardDropdown] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [isExportingHtml, setIsExportingHtml] = useState(false)
  const [isExportingPdf, setIsExportingPdf] = useState(false)
  const [isDeletingBatch, setIsDeletingBatch] = useState(false)

  // URL 검색어 변경 시 입력창 상태 동기화 (뒤로가기/앞으로가기 대응)
  useEffect(() => {
    setKeyword(searchKeyword)
  }, [searchKeyword])

  // 게시판, 페이지, 검색어가 변경되면 선택 상태 초기화
  useEffect(() => {
    setSelectedIds(new Set())
  }, [boardId, page, searchKeyword])

  const { data: boards = [] } = useQuery<BoardWithCodeDto[]>({
    queryKey: ['boards'],
    queryFn: () => apiClient.get<BoardWithCodeDto[]>('/boards'),
  })

  // boardId 변경 시 세션에 저장, 파라미터 없을 시 마지막 선택 게시판(또는 첫 번째) 자동 복원
  useEffect(() => {
    if (boardId) {
      sessionStorage.setItem('pcms_last_board_id', String(boardId))
    } else if (boards.length > 0) {
      const savedId = sessionStorage.getItem('pcms_last_board_id')
      const targetBoard = boards.find((b) => String(b.id) === savedId) ?? boards[0]
      if (targetBoard) {
        setSearchParams({ boardId: String(targetBoard.id) }, { replace: true })
      }
    }
  }, [boardId, boards, setSearchParams])

  const currentBoard = boards.find((b) => b.id === boardId)

  const { data, isLoading } = useQuery<PostsPageResponse>({
    queryKey: ['posts', boardId, searchKeyword, page],
    queryFn: () => {
      const params: Record<string, string | number> = { page, size: PAGE_SIZE }
      if (searchKeyword) params.keyword = searchKeyword
      return apiClient.get<PostsPageResponse>(`/boards/${boardId}/posts`, { params })
    },
    enabled: !!boardId,
  })

  const totalPages = data ? Math.ceil(data.total / PAGE_SIZE) : 0

  function handleSearch() {
    setSearchParams((p) => { p.set('keyword', keyword); p.set('page', '1'); return p })
  }

  function handleReset() {
    setKeyword('')
    setSearchParams((p) => { p.delete('keyword'); p.set('page', '1'); return p })
  }

  function selectBoard(id: number) {
    setSearchParams({ boardId: String(id) })
    setKeyword('')
    setShowBoardDropdown(false)
  }

  async function handleDelete(post: PostListDto) {
    if (!confirm(`"${post.title}"을(를) 삭제하시겠습니까?`)) return
    try {
      await apiClient.delete(`/boards/${post.boardId}/posts/${post.id}`)
      queryClient.invalidateQueries({ queryKey: ['posts'] })
    } catch {
      showMessage('삭제 중 오류가 발생했습니다.', 'error')
    }
  }

  const currentPostList = data?.dtoList ?? []
  const currentPostIds = currentPostList.map((p) => p.id)
  const isAllSelected = currentPostIds.length > 0 && currentPostIds.every((id) => selectedIds.has(id))
  const isSomeSelected = currentPostIds.some((id) => selectedIds.has(id))

  function toggleSelect(id: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  function toggleSelectAll() {
    if (isAllSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev)
        for (const id of currentPostIds) {
          next.delete(id)
        }
        return next
      })
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev)
        for (const id of currentPostIds) {
          next.add(id)
        }
        return next
      })
    }
  }

  async function fetchSelectedFullPosts(): Promise<PostDto[]> {
    if (!boardId || selectedIds.size === 0) return []
    // 목록 표시 순서대로 정렬 유지
    const orderedIds: number[] = []
    for (const post of currentPostList) {
      if (selectedIds.has(post.id)) {
        orderedIds.push(post.id)
      }
    }
    for (const id of selectedIds) {
      if (!orderedIds.includes(id)) {
        orderedIds.push(id)
      }
    }

    const posts = await Promise.all(
      orderedIds.map((id) => apiClient.get<PostDto>(`/boards/${boardId}/posts/${id}`))
    )
    return posts
  }

  async function handleExportSelectedHtml() {
    if (selectedIds.size === 0) return
    setIsExportingHtml(true)
    try {
      const posts = await fetchSelectedFullPosts()
      exportPostsToHtml(posts, currentBoard?.boardNameKor, currentBoard?.contentType)
      showMessage(`${posts.length}편의 글을 HTML 파일로 다운로드했습니다.`, 'info')
    } catch (error) {
      console.error('HTML 내보내기 실패:', error)
      showMessage('HTML 생성 중 오류가 발생했습니다.', 'error')
    } finally {
      setIsExportingHtml(false)
    }
  }

  async function handleExportSelectedPdf() {
    if (selectedIds.size === 0) return
    setIsExportingPdf(true)
    try {
      const posts = await fetchSelectedFullPosts()
      await exportPostsToPdf(posts, currentBoard?.boardNameKor, currentBoard?.contentType)
      showMessage(`${posts.length}편의 글을 PDF 파일로 다운로드했습니다.`, 'info')
    } catch (error) {
      console.error('PDF 변환 실패:', error)
      showMessage('PDF 변환 중 오류가 발생했습니다.', 'error')
    } finally {
      setIsExportingPdf(false)
    }
  }

  async function handleDeleteSelected() {
    if (selectedIds.size === 0) return
    if (!confirm(`선택한 ${selectedIds.size}개의 글을 삭제하시겠습니까?`)) return

    setIsDeletingBatch(true)
    try {
      const ids = Array.from(selectedIds)
      await Promise.all(ids.map((id) => apiClient.delete(`/boards/${boardId}/posts/${id}`)))
      showMessage(`${ids.length}개의 글이 삭제되었습니다.`, 'info')
      setSelectedIds(new Set())
      queryClient.invalidateQueries({ queryKey: ['posts'] })
    } catch (error) {
      console.error('일괄 삭제 실패:', error)
      showMessage('삭제 중 오류가 발생했습니다.', 'error')
    } finally {
      setIsDeletingBatch(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Toolbar />
      <main className="container mx-auto px-6 py-6">

        {/* 헤더 */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/boards')}
              className="p-1.5 rounded-full hover:bg-gray-200 text-gray-400 hover:text-gray-600 transition-colors"
              title="게시판 목록"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            {/* 게시판명 + 드롭다운 */}
            <div className="relative">
              <button
                onClick={() => setShowBoardDropdown((v) => !v)}
                className="flex items-center gap-1.5 text-xl font-bold text-gray-800 hover:text-blue-600 transition-colors"
              >
                <span>{currentBoard?.boardNameKor ?? '게시판 선택'}</span>
                <ChevronDown className="w-5 h-5 text-gray-400" />
              </button>

              {showBoardDropdown && (
                <div className="absolute left-0 mt-2 w-60 bg-white rounded-xl shadow-xl border border-gray-100 z-20 py-2">
                  <p className="px-4 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider border-b border-gray-50">게시판 목록</p>
                  <div className="max-h-60 overflow-y-auto">
                    {boards.map((b) => (
                      <button
                        key={b.id}
                        onClick={() => selectBoard(b.id)}
                        className={`w-full text-left px-4 py-2.5 hover:bg-blue-50 transition-colors ${b.id === boardId ? 'bg-blue-50/60 text-blue-700' : 'text-gray-700'}`}
                      >
                        <p className="text-sm font-medium">{b.boardNameKor}</p>
                        <p className="text-xs text-gray-400">{b.boardCode}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {boardId && (
            <Button variant="navy" size="sm" onClick={() => navigate(`/posts/new?boardId=${boardId}`, { state: { boardId, backSearch: location.search } })}>
              <Plus  className="w-4 h-4 mr-1" /> 새 글 쓰기
            </Button>
          )}
        </div>

        {/* 검색 */}
        {boardId && (
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm px-4 py-3 mb-4 flex gap-3 items-center">
            <Input
              placeholder="제목 검색"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="text-sm"
            />
            <Button variant="navy" onClick={handleSearch} className="shrink-0">
              <Search className="w-4 h-4 mr-1" /> 찾기
            </Button>
            <Button variant="outline" onClick={handleReset} className="shrink-0">
              초기화
            </Button>
          </div>
        )}

        {/* 게시판 미선택 */}
        {!boardId && (
          <div className="text-center py-20 text-gray-400">
            <p>게시판을 선택해주세요.</p>
          </div>
        )}

        {/* 목록 */}
        {boardId && (
          isLoading ? (
            <p className="text-center py-10 text-gray-400 text-sm">불러오는 중...</p>
          ) : (
            <>
              <div className="flex items-center justify-between mb-2 px-1 min-h-[32px]">
                <div className="flex items-center gap-2">
                  <p className="text-xs text-gray-400">총 {data?.total ?? 0}건</p>
                  {selectedIds.size > 0 && (
                    <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                      {selectedIds.size}개 선택됨
                    </span>
                  )}
                </div>

                {selectedIds.size > 0 && (
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleExportSelectedHtml}
                      disabled={isExportingHtml || isExportingPdf || isDeletingBatch}
                      className="h-8 px-2.5 text-xs text-gray-700 hover:text-blue-600 hover:border-blue-300"
                    >
                      {isExportingHtml ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <FileCode className="w-3.5 h-3.5 mr-1 text-orange-500" />}
                      HTML로 만들기
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleExportSelectedPdf}
                      disabled={isExportingHtml || isExportingPdf || isDeletingBatch}
                      className="h-8 px-2.5 text-xs text-gray-700 hover:text-red-600 hover:border-red-300"
                    >
                      {isExportingPdf ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <FileDown className="w-3.5 h-3.5 mr-1 text-red-500" />}
                      PDF로 만들기
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleDeleteSelected}
                      disabled={isExportingHtml || isExportingPdf || isDeletingBatch}
                      className="h-8 px-2.5 text-xs text-red-600 hover:bg-red-50 hover:border-red-200"
                    >
                      {isDeletingBatch ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Trash2 className="w-3.5 h-3.5 mr-1" />}
                      선택 삭제
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setSelectedIds(new Set())}
                      className="h-8 px-2 text-xs text-gray-400 hover:text-gray-600"
                      title="선택 해제"
                    >
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                )}
              </div>

              <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-xs text-gray-500">
                      <th className="px-3 py-3 text-center font-medium w-10">
                        <input
                          type="checkbox"
                          checked={isAllSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = isSomeSelected && !isAllSelected
                          }}
                          onChange={toggleSelectAll}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer h-4 w-4 align-middle"
                          aria-label="전체 선택"
                        />
                      </th>
                      <th className="px-4 py-3 text-center font-medium w-14">No</th>
                      <th className="px-4 py-3 text-left font-medium">제목</th>
                      <th className="px-4 py-3 text-center font-medium w-24">작성자</th>
                      <th className="px-4 py-3 text-center font-medium w-16">조회</th>
                      <th className="px-4 py-3 text-center font-medium w-28">작성일</th>
                      <th className="px-4 py-3 text-center font-medium w-20"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {(!data?.dtoList || data.dtoList.length === 0) && (
                      <tr>
                        <td colSpan={7} className="text-center py-14 text-gray-400">게시글이 없습니다.</td>
                      </tr>
                    )}
                    {data?.dtoList?.map((post, idx) => {
                      const no = (data.total) - ((page - 1) * PAGE_SIZE) - idx
                      const isSelected = selectedIds.has(post.id)
                      return (
                        <tr
                          key={post.id}
                          className={`border-b border-gray-100 hover:bg-blue-50/40 transition-colors cursor-pointer group ${isSelected ? 'bg-blue-50/50' : ''}`}
                          onClick={() => navigate(`/posts/${post.id}`, { state: { boardId, backSearch: location.search } })}
                        >
                          <td className="px-3 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelect(post.id)}
                              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer h-4 w-4 align-middle"
                              aria-label={`선택: ${post.title}`}
                            />
                          </td>
                          <td className="px-4 py-3 text-center text-xs text-gray-400">{no}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-gray-800 group-hover:text-blue-600 transition-colors">{post.title}</span>
                              {post.attachmentCount > 0 && <Paperclip className="w-3.5 h-3.5 text-gray-400 shrink-0" />}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center text-gray-500">{post.author || '관리자'}</td>
                          <td className="px-4 py-3 text-center text-gray-400 text-xs">{post.viewCount}</td>
                          <td className="px-4 py-3 text-center text-gray-400 text-xs">{formatDate(post.createdAt ?? undefined, false)}</td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); navigate(`/posts/${post.id}/edit`, { state: { boardId: post.boardId, backSearch: location.search } }) }}
                                className="p-1.5 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded transition-colors"
                                title="수정"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleDelete(post) }}
                                className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
                                title="삭제"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* 페이징 */}
              {totalPages > 1 && (
                <div className="flex justify-center gap-1 mt-6">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setSearchParams((p) => { p.set('page', String(page - 1)); return p })}>이전</Button>
                  <span className="px-3 py-1 text-sm text-gray-600 flex items-center">{page} / {totalPages}</span>
                  <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setSearchParams((p) => { p.set('page', String(page + 1)); return p })}>다음</Button>
                </div>
              )}
            </>
          )
        )}
      </main>
    </div>
  )
}
