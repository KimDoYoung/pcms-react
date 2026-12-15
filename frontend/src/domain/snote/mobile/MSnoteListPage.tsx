/**
 * MSnoteListPage
 *
 * 목적: 모바일 S-Note(암호화 메모) 목록(/m/snote). 제목 검색(?q=), '더보기', 새 노트 버튼. 내용은 열어서 비밀번호를 넣어야 보인다.
 * 사용법: mobileRouteConfig에 'snote' 로 등록되어 있다.
 * props: 없음
 */
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronRight, Lock, Plus } from 'lucide-react'
import LoadMoreButton from '@/shared/components/LoadMoreButton'
import Fab from '@/mobile/components/Fab'
import MobileSearchBar from '@/mobile/components/MobileSearchBar'
import { formatDate } from '@/lib/utils'
import { useSnoteList } from '@/domain/snote/hooks/useSnoteQueries'
import { MobileList, MobileListItem } from '@/mobile/components/MobileList'

export default function MSnoteListPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const keyword = searchParams.get('q') ?? ''
  const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = useSnoteList(keyword)
  const items = data?.pages.flatMap((p) => p.dtoList) ?? []

  return (
    <main className="px-4 py-3 pb-24 space-y-3">
      <MobileSearchBar key={keyword} keyword={keyword} placeholder="제목 검색" onSearch={(q) => setSearchParams(q ? { q } : {}, { replace: true })} />

      {isLoading && <p className="py-10 text-center text-sm text-gray-400">불러오는 중...</p>}
      {isError && <p className="py-10 text-center text-sm text-red-500">S-Note를 불러오지 못했습니다.</p>}
      {data && items.length === 0 && (
        <p className="py-16 text-center text-sm text-gray-400">{keyword ? `'${keyword}' 검색 결과가 없습니다.` : '아직 노트가 없습니다.'}</p>
      )}

      {items.length > 0 && (
        <>
          <MobileList>
            {items.map((n) => (
              <MobileListItem key={n.id}>
                <button type="button" onClick={() => navigate(`/m/snote/${n.id}`)} className="w-full min-h-16 flex items-center gap-3 px-4 py-3 text-left">
                  <Lock className="w-5 h-5 text-gray-300 shrink-0" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-base font-medium text-gray-800 truncate">{n.title || '(제목없음)'}</span>
                    <span className="block text-xs text-gray-400">{formatDate(n.createDt, false)}</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
                </button>
              </MobileListItem>
            ))}
          </MobileList>
          <LoadMoreButton loaded={items.length} total={data?.pages[0]?.total ?? 0} hasMore={!!hasNextPage} loading={isFetchingNextPage} onClick={() => fetchNextPage()} />
        </>
      )}

      <Fab label="새 노트" onClick={() => navigate('/m/snote/write')}>
        <Plus />
      </Fab>
    </main>
  )
}
