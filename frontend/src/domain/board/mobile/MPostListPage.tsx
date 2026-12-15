/**
 * MPostListPage
 *
 * 목적: 모바일 게시글 목록(/m/board/:boardId). 제목 검색(?q=), '더보기', 글쓰기 버튼.
 * 사용법: mobileRouteConfig에 'board/:boardId' 로 등록되어 있다.
 * props: 없음
 */
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Paperclip, PenLine } from 'lucide-react'
import LoadMoreButton from '@/shared/components/LoadMoreButton'
import Fab from '@/mobile/components/Fab'
import MobileSearchBar from '@/mobile/components/MobileSearchBar'
import { formatDate } from '@/lib/utils'
import { useBoardPosts, useBoards } from '@/domain/board/hooks/useBoardQueries'
import { MobileList, MobileListItem } from '@/mobile/components/MobileList'

export default function MPostListPage() {
  const navigate = useNavigate()
  const boardId = Number(useParams().boardId)
  const [searchParams, setSearchParams] = useSearchParams()
  const keyword = searchParams.get('q') ?? ''
  const { data: boards = [] } = useBoards()
  const board = boards.find((b) => b.id === boardId)
  const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = useBoardPosts(boardId, keyword)
  const items = data?.pages.flatMap((p) => p.dtoList) ?? []

  return (
    <main className="px-4 py-3 pb-24 space-y-3">
      <h2 className="text-lg font-bold text-gray-800">{board?.boardNameKor ?? ' '}</h2>
      <MobileSearchBar
        key={keyword}
        keyword={keyword}
        placeholder="제목 검색"
        onSearch={(q) => setSearchParams(q ? { q } : {}, { replace: true })}
      />

      {isLoading && <p className="py-10 text-center text-sm text-gray-400">불러오는 중...</p>}
      {isError && <p className="py-10 text-center text-sm text-red-500">게시글을 불러오지 못했습니다.</p>}
      {data && items.length === 0 && (
        <p className="py-16 text-center text-sm text-gray-400">{keyword ? `'${keyword}' 검색 결과가 없습니다.` : '아직 글이 없습니다.'}</p>
      )}

      {items.length > 0 && (
        <>
          <MobileList>
            {items.map((p) => (
              <MobileListItem key={p.id}>
                <button type="button" onClick={() => navigate(`/m/board/${boardId}/${p.id}`)} className="w-full px-4 py-3 text-left">
                  <span className="block text-[15px] font-medium text-gray-800 line-clamp-2 break-words">{p.title}</span>
                  <span className="mt-1 flex items-center gap-2 text-xs text-gray-400">
                    {formatDate(p.baseYmd, false)}
                    <span>조회 {p.viewCount}</span>
                    {p.attachmentCount > 0 && <span className="flex items-center gap-0.5"><Paperclip className="w-3 h-3" />{p.attachmentCount}</span>}
                  </span>
                </button>
              </MobileListItem>
            ))}
          </MobileList>
          <LoadMoreButton loaded={items.length} total={data?.pages[0]?.total ?? 0} hasMore={!!hasNextPage} loading={isFetchingNextPage} onClick={() => fetchNextPage()} />
        </>
      )}

      <Fab label="글쓰기" onClick={() => navigate(`/m/board/${boardId}/write`)}>
        <PenLine />
      </Fab>
    </main>
  )
}
