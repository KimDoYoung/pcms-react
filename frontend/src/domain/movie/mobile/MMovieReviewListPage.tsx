/**
 * MMovieReviewListPage
 *
 * 목적: 모바일 영화감상평 목록(/m/movie-review). 제목/내용 검색(?q=), 평점 거르기(?lvl=, 이상), '더보기', 등록 버튼.
 * 사용법: mobileRouteConfig에 'movie-review' 로 등록되어 있다.
 *         보기 화면의 이전/다음이 같은 조건을 따르도록 검색 파라미터를 그대로 넘긴다.
 * props: 없음
 */
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import LoadMoreButton from '@/shared/components/LoadMoreButton'
import StarRating from '@/shared/components/StarRating'
import { COUNTRY_EMOJI_MAP } from '@/shared/data/countries'
import Fab from '@/mobile/components/Fab'
import MobileSearchBar from '@/mobile/components/MobileSearchBar'
import { cn, formatDate } from '@/lib/utils'
import { useMovieReviewList } from '@/domain/movie/hooks/useMovieReviewQueries'

const LEVEL_FILTERS = [
  { value: '', label: '전체' },
  { value: '5', label: '★ 5' },
  { value: '4', label: '★ 4 이상' },
  { value: '3', label: '★ 3 이상' },
]

export default function MMovieReviewListPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const keyword = searchParams.get('q') ?? ''
  const minLvl = searchParams.get('lvl') ?? ''
  const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = useMovieReviewList({ keyword, minLvl })
  const items = data?.pages.flatMap((p) => p.dtoList) ?? []

  function applyFilter(q: string, lvl: string) {
    setSearchParams({ ...(q ? { q } : {}), ...(lvl ? { lvl } : {}) }, { replace: true })
  }

  return (
    <main className="px-4 py-3 pb-24 space-y-3">
      <MobileSearchBar key={keyword} keyword={keyword} placeholder="제목, 내용 검색" onSearch={(q) => applyFilter(q, q ? minLvl : '')} />
      <div className="flex gap-2">
        {LEVEL_FILTERS.map((l) => (
          <button
            key={l.value}
            type="button"
            aria-pressed={minLvl === l.value}
            onClick={() => applyFilter(keyword, l.value)}
            className={cn('h-10 px-3 rounded-full text-sm border whitespace-nowrap', minLvl === l.value ? 'bg-blue-600 border-blue-600 text-white font-semibold' : 'bg-white border-gray-200 text-gray-600')}
          >
            {l.label}
          </button>
        ))}
      </div>

      {isLoading && <p className="py-10 text-center text-sm text-gray-400">불러오는 중...</p>}
      {isError && <p className="py-10 text-center text-sm text-red-500">감상평을 불러오지 못했습니다.</p>}
      {data && items.length === 0 && (
        <p className="py-16 text-center text-sm text-gray-400">{keyword || minLvl ? '조건에 맞는 감상평이 없습니다.' : '아직 등록한 감상평이 없습니다.'}</p>
      )}

      {items.length > 0 && (
        <>
          <ul className="space-y-2">
            {items.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => navigate({ pathname: `/m/movie-review/${r.id}`, search: searchParams.toString() })}
                  className="w-full text-left bg-white rounded-2xl shadow-sm px-4 py-3 active:bg-gray-50"
                >
                  <span className="text-base font-semibold text-gray-800 break-words line-clamp-2">{r.title}</span>
                  <span className="mt-1 flex items-center gap-3 text-sm text-gray-500">
                    <StarRating value={r.lvl ?? 0} max={5} size="sm" />
                    {r.ymd && <span className="shrink-0">{formatDate(r.ymd, false)}</span>}
                    <span className="truncate">{[r.nara && (COUNTRY_EMOJI_MAP.get(r.nara) ?? r.nara), r.year?.trim()].filter(Boolean).join(' ')}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <LoadMoreButton loaded={items.length} total={data?.pages[0]?.total ?? 0} hasMore={!!hasNextPage} loading={isFetchingNextPage} onClick={() => fetchNextPage()} />
        </>
      )}

      <Fab label="영화감상평 등록" onClick={() => navigate('/m/movie-review/write')}>
        <Plus />
      </Fab>
    </main>
  )
}
