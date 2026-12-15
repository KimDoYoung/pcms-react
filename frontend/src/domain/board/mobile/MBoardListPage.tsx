/**
 * MBoardListPage
 *
 * 목적: 모바일 게시판 첫 화면(/m/board). 게시판 목록을 보여주고, 검색하면(?q=) 전체 게시판 통합검색 결과를 보여준다.
 * 사용법: mobileRouteConfig에 'board' 로 등록되어 있다.
 * props: 없음
 */
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronRight, Lock, Paperclip } from 'lucide-react'
import LoadMoreButton from '@/shared/components/LoadMoreButton'
import MobileSearchBar from '@/mobile/components/MobileSearchBar'
import { formatDate } from '@/lib/utils'
import { useBoards, usePostSearch } from '@/domain/board/hooks/useBoardQueries'
import { MobileList, MobileListItem } from '@/mobile/components/MobileList'

export default function MBoardListPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const keyword = searchParams.get('q') ?? ''

  return (
    <main className="px-4 py-3 space-y-3">
      <MobileSearchBar
        key={keyword}
        keyword={keyword}
        placeholder="전체 게시판 검색"
        onSearch={(q) => setSearchParams(q ? { q } : {}, { replace: true })}
      />
      {keyword ? <SearchResults keyword={keyword} /> : <BoardList />}
    </main>
  )
}

function BoardList() {
  const navigate = useNavigate()
  const { data: boards = [], isLoading, isError } = useBoards()

  if (isLoading) return <p className="py-10 text-center text-sm text-gray-400">불러오는 중...</p>
  if (isError) return <p className="py-10 text-center text-sm text-red-500">게시판을 불러오지 못했습니다.</p>
  if (boards.length === 0) return <p className="py-16 text-center text-sm text-gray-400">게시판이 없습니다.</p>

  return (
    <MobileList>
      {boards.map((b) => (
        <MobileListItem key={b.id}>
          <button type="button" onClick={() => navigate(`/m/board/${b.id}`)} className="w-full min-h-14 flex items-center gap-3 px-4 py-3 text-left">
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-semibold text-gray-800 truncate">{b.boardNameKor}</span>
              {b.description && <span className="block text-xs text-gray-500 truncate">{b.description}</span>}
            </span>
            <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
          </button>
        </MobileListItem>
      ))}
    </MobileList>
  )
}

function SearchResults({ keyword }: { keyword: string }) {
  const navigate = useNavigate()
  const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = usePostSearch(keyword)
  const items = data?.pages.flatMap((p) => p.dtoList) ?? []

  if (isLoading) return <p className="py-10 text-center text-sm text-gray-400">검색 중...</p>
  if (isError) return <p className="py-10 text-center text-sm text-red-500">검색하지 못했습니다.</p>
  if (items.length === 0) return <p className="py-16 text-center text-sm text-gray-400">{`'${keyword}' 검색 결과가 없습니다.`}</p>

  return (
    <>
      <ul className="space-y-2">
        {items.map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => navigate(`/m/board/${r.boardId}/${r.id}`)} className="w-full text-left bg-white rounded-2xl shadow-sm px-4 py-3 active:bg-gray-50">
              <span className="flex items-center gap-2 text-xs text-gray-400">
                <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">{r.boardNameKor}</span>
                {formatDate(r.baseYmd, false)}
                {!r.isPublic && <Lock className="w-3 h-3" aria-label="비공개" />}
                {r.attachmentCount > 0 && <Paperclip className="w-3 h-3" aria-label="첨부 있음" />}
              </span>
              <span className="block mt-1 text-[15px] font-semibold text-gray-800 line-clamp-2 break-words">{r.title}</span>
              {r.snippet && <span className="block mt-1 text-sm text-gray-500 line-clamp-2 break-words">{r.snippet}</span>}
            </button>
          </li>
        ))}
      </ul>
      <LoadMoreButton loaded={items.length} total={data?.pages[0]?.total ?? 0} hasMore={!!hasNextPage} loading={isFetchingNextPage} onClick={() => fetchNextPage()} />
    </>
  )
}
