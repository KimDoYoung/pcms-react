/**
 * 1. 목적(용도):
 *    전체 게시판의 게시글을 한 번에 찾는 통합검색 페이지.
 *    검색어(공백으로 나눈 단어가 모두 포함된 글), 검색 대상(전체/제목/내용), 게시판(다중 선택), 기준일자 범위로 조회하고,
 *    결과를 누르면 해당 게시판의 게시글 보기로 이동한다. 검색 조건은 URL 파라미터에 보존되어
 *    게시글 보기에서 '목록'을 누르면 같은 검색 결과로 돌아온다(navigation state의 backPath 사용).
 *
 * 2. 사용법:
 *    React Router 라우트로 연결:
 *    <Route path="/boards/search" element={<PostSearchListPage />} />
 *    URL 예: /boards/search?keyword=docker%20설치&target=all&boardIds=1,3&start=20250101&end=20251231&page=1
 *
 * 3. props:
 *    없음 (라우트 페이지 컴포넌트)
 */
import { useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Lock, Paperclip, Search } from 'lucide-react'
import { apiClient } from '@/lib/apiClient'
import { formatDate } from '@/lib/utils'
import Toolbar from '@/shared/layout/Toolbar'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { GroupRadioButton } from '@/shared/components/GroupRadioButton'
import { DateRangePicker } from '@/shared/components/DateRangePicker'
import { useMessage } from '@/shared/hooks/useMessage'
import type { BoardWithCodeDto, PostSearchPageResponse } from '@/domain/board/types/board'

const PAGE_SIZE = 20

type SearchTarget = 'all' | 'title' | 'content'

const TARGET_OPTIONS = [
  { label: '전체', value: 'all' },
  { label: '제목', value: 'title' },
  { label: '내용', value: 'content' },
]

interface SearchForm {
  keyword: string
  target: SearchTarget
  boardIds: number[]
  startYmd: string
  endYmd: string
}

const EMPTY_FORM: SearchForm = { keyword: '', target: 'all', boardIds: [], startYmd: '', endYmd: '' }

function formFromParams(params: URLSearchParams): SearchForm {
  const target = params.get('target')
  return {
    keyword: params.get('keyword') ?? '',
    target: target === 'title' || target === 'content' ? target : 'all',
    boardIds: (params.get('boardIds') ?? '')
      .split(',')
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0),
    startYmd: params.get('start') ?? '',
    endYmd: params.get('end') ?? '',
  }
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// 검색어(여러 단어)를 대소문자 구분 없이 <mark>로 강조한다.
function highlight(text: string, tokens: string[]): ReactNode {
  if (!text || tokens.length === 0) return text
  const re = new RegExp(`(${tokens.map(escapeRegExp).join('|')})`, 'gi')
  const lowerTokens = tokens.map((t) => t.toLowerCase())
  return text.split(re).map((part, i) =>
    lowerTokens.includes(part.toLowerCase()) ? (
      <mark key={i} className="bg-yellow-200 text-inherit rounded-sm px-0.5">{part}</mark>
    ) : (
      part
    ),
  )
}

export default function PostSearchListPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { showMessage } = useMessage()
  const [searchParams, setSearchParams] = useSearchParams()

  const applied = formFromParams(searchParams)
  const page = Math.max(1, Number(searchParams.get('page') ?? 1) || 1)
  const appliedKey = searchParams.toString()

  const [form, setForm] = useState<SearchForm>(applied)
  // 뒤로가기/목록 복귀로 URL이 바뀌면 입력 폼도 URL 조건으로 맞춘다 (렌더 중 상태 조정).
  const [prevKey, setPrevKey] = useState(appliedKey)
  if (prevKey !== appliedKey) {
    setPrevKey(appliedKey)
    setForm(applied)
  }

  const { data: boards = [] } = useQuery<BoardWithCodeDto[]>({
    queryKey: ['boards'],
    queryFn: () => apiClient.get<BoardWithCodeDto[]>('/boards'),
  })

  const tokens = applied.keyword.trim().split(/\s+/).filter(Boolean)

  // queryKey를 'posts'로 시작시켜 게시글 수정/삭제 시의 invalidateQueries(['posts'])에 함께 갱신되게 한다.
  const { data, isFetching, isError, error } = useQuery<PostSearchPageResponse>({
    queryKey: ['posts', 'search', appliedKey],
    queryFn: () => {
      const params: Record<string, string | number> = {
        keyword: applied.keyword,
        target: applied.target,
        page,
        size: PAGE_SIZE,
      }
      if (applied.boardIds.length > 0) params.boardIds = applied.boardIds.join(',')
      if (applied.startYmd) params.startBaseYmd = applied.startYmd
      if (applied.endYmd) params.endBaseYmd = applied.endYmd
      return apiClient.get<PostSearchPageResponse>('/boards/posts/search', { params })
    },
    enabled: tokens.length > 0,
  })

  const totalPages = data ? Math.ceil(data.total / PAGE_SIZE) : 0

  function handleSearch() {
    if (!form.keyword.trim()) {
      showMessage('검색어를 입력해 주세요.', 'info')
      return
    }
    const p = new URLSearchParams()
    p.set('keyword', form.keyword.trim())
    p.set('target', form.target)
    if (form.boardIds.length > 0) p.set('boardIds', form.boardIds.join(','))
    if (form.startYmd) p.set('start', form.startYmd)
    if (form.endYmd) p.set('end', form.endYmd)
    p.set('page', '1')
    setSearchParams(p)
  }

  function handleReset() {
    setForm(EMPTY_FORM)
    setSearchParams(new URLSearchParams())
  }

  function toggleBoard(id: number) {
    setForm((f) => ({
      ...f,
      boardIds: f.boardIds.includes(id) ? f.boardIds.filter((b) => b !== id) : [...f.boardIds, id],
    }))
  }

  function goPage(next: number) {
    setSearchParams((p) => {
      p.set('page', String(next))
      return p
    })
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Toolbar />
      <main className="container mx-auto px-4 py-6">
        {/* 헤더 */}
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={() => navigate('/boards')}
            className="p-1.5 rounded-full hover:bg-gray-200 text-gray-400 hover:text-gray-600 transition-colors"
            title="게시판 관리"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-xl font-bold text-gray-800">🔎 게시판 통합검색</h1>
        </div>

        {/* 검색 조건 */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm px-4 py-4 mb-4 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
            <GroupRadioButton
              options={TARGET_OPTIONS}
              value={form.target}
              onValueChange={(v) => setForm((f) => ({ ...f, target: v as SearchTarget }))}
            />
            <Input
              placeholder="검색어 (띄어쓰기로 여러 단어 입력 시 모두 포함된 글)"
              value={form.keyword}
              onChange={(e) => setForm((f) => ({ ...f, keyword: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="text-sm flex-1"
            />
            <div className="flex gap-2 shrink-0">
              <Button variant="navy" onClick={handleSearch}>
                <Search className="w-4 h-4 mr-1" /> 찾기
              </Button>
              <Button variant="outline" onClick={handleReset}>
                초기화
              </Button>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
            <DateRangePicker
              layout="row"
              title="기준일자"
              returnFormat="yyyyMMdd"
              startDate={form.startYmd}
              endDate={form.endYmd}
              onChange={(s, e) => setForm((f) => ({ ...f, startYmd: s, endYmd: e }))}
            />
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-gray-500 font-medium mr-1">게시판:</span>
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, boardIds: [] }))}
                className={`px-2.5 py-1 rounded-full transition-colors ${
                  form.boardIds.length === 0
                    ? 'bg-gray-800 text-white font-medium'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                전체
              </button>
              {boards.map((b) => {
                const checked = form.boardIds.includes(b.id)
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => toggleBoard(b.id)}
                    className={`px-2.5 py-1 rounded-full transition-colors ${
                      checked
                        ? 'bg-blue-600 text-white font-medium'
                        : 'bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100'
                    }`}
                  >
                    {b.boardNameKor}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* 결과 */}
        {tokens.length === 0 ? (
          <p className="text-center py-20 text-gray-400">검색어를 입력하고 '찾기'를 눌러 주세요.</p>
        ) : isError ? (
          <p className="text-center py-20 text-red-500">
            검색 중 오류가 발생했습니다: {(error as Error)?.message ?? '알 수 없는 오류'}
          </p>
        ) : isFetching && !data ? (
          <p className="text-center py-20 text-gray-400">검색 중...</p>
        ) : !data || data.dtoList.length === 0 ? (
          <p className="text-center py-20 text-gray-400">검색 결과가 없습니다.</p>
        ) : (
          <>
            <p className="text-sm text-gray-500 mb-2">
              검색 결과 <strong className="text-gray-800">{data.total}</strong>건
            </p>
            <ul className="bg-white rounded-xl border border-gray-200 shadow-sm divide-y divide-gray-100">
              {data.dtoList.map((r) => (
                <li
                  key={r.id}
                  onClick={() =>
                    navigate(`/posts/${r.id}`, {
                      state: { boardId: r.boardId, backPath: `${location.pathname}${location.search}` },
                    })
                  }
                  className="px-4 py-3 hover:bg-blue-50/40 cursor-pointer group transition-colors"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="shrink-0 px-2 py-0.5 rounded text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
                      {r.boardNameKor}
                    </span>
                    <span className="font-medium text-gray-800 group-hover:text-blue-600 transition-colors truncate">
                      {highlight(r.title, tokens)}
                    </span>
                    {!r.isPublic && <Lock className="w-3.5 h-3.5 text-gray-300 shrink-0" aria-label="비공개" />}
                    {r.attachmentCount > 0 && <Paperclip className="w-3.5 h-3.5 text-gray-400 shrink-0" />}
                    <span className="ml-auto shrink-0 text-xs text-gray-400">
                      {formatDate(r.baseYmd, false)}
                    </span>
                  </div>
                  {r.snippet && (
                    <p className="text-xs text-gray-500 leading-relaxed line-clamp-2">{highlight(r.snippet, tokens)}</p>
                  )}
                </li>
              ))}
            </ul>

            {totalPages > 1 && (
              <div className="flex justify-center gap-1 mt-6">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => goPage(page - 1)}>이전</Button>
                <span className="px-3 py-1 text-sm text-gray-600 flex items-center">{page} / {totalPages}</span>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => goPage(page + 1)}>다음</Button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
