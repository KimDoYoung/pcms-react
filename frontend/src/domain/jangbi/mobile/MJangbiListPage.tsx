/**
 * MJangbiListPage
 *
 * 목적: 모바일 장비 목록(/m/jangbi). 품목/위치/스펙 검색(?q=), 만족도 거르기(?lvl=), '더보기', 등록 버튼.
 * 사용법: mobileRouteConfig에 'jangbi' 로 등록되어 있다.
 * props: 없음
 */
import { useNavigate, useSearchParams } from 'react-router-dom'
import { MapPin, Paperclip, Plus } from 'lucide-react'
import LoadMoreButton from '@/shared/components/LoadMoreButton'
import StarRating from '@/shared/components/StarRating'
import Fab from '@/mobile/components/Fab'
import MobileSearchBar from '@/mobile/components/MobileSearchBar'
import { cn, formatCost, formatDate } from '@/lib/utils'
import { JANGBI_LEVELS, useJangbiList } from '@/domain/jangbi/hooks/useJangbiQueries'

export default function MJangbiListPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const keyword = searchParams.get('q') ?? ''
  const lvl = searchParams.get('lvl') ?? ''
  const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = useJangbiList({ keyword, lvl })
  const items = data?.pages.flatMap((p) => p.dtoList) ?? []

  function applyFilter(q: string, level: string) {
    setSearchParams({ ...(q ? { q } : {}), ...(level ? { lvl: level } : {}) }, { replace: true })
  }

  return (
    <main className="px-4 py-3 pb-24 space-y-3">
      <MobileSearchBar key={keyword} keyword={keyword} placeholder="품목, 위치 검색" onSearch={(q) => applyFilter(q, q ? lvl : '')} />
      <div className="flex gap-2">
        {[{ value: '', label: '전체' }, ...JANGBI_LEVELS].map((l) => (
          <button
            key={l.value}
            type="button"
            aria-pressed={lvl === l.value}
            onClick={() => applyFilter(keyword, l.value)}
            className={cn('h-10 px-4 rounded-full text-sm border', lvl === l.value ? 'bg-blue-600 border-blue-600 text-white font-semibold' : 'bg-white border-gray-200 text-gray-600')}
          >
            {l.label}
          </button>
        ))}
      </div>

      {isLoading && <p className="py-10 text-center text-sm text-gray-400">불러오는 중...</p>}
      {isError && <p className="py-10 text-center text-sm text-red-500">장비를 불러오지 못했습니다.</p>}
      {data && items.length === 0 && (
        <p className="py-16 text-center text-sm text-gray-400">{keyword || lvl ? '조건에 맞는 장비가 없습니다.' : '아직 등록한 장비가 없습니다.'}</p>
      )}

      {items.length > 0 && (
        <>
          <ul className="space-y-2">
            {items.map((j) => (
              <li key={j.id}>
                <button type="button" onClick={() => navigate(`/m/jangbi/${j.id}`)} className="w-full text-left bg-white rounded-2xl shadow-sm px-4 py-3 active:bg-gray-50">
                  <span className="flex items-start gap-2">
                    <span className="flex-1 text-base font-semibold text-gray-800 break-words line-clamp-2">{j.item}</span>
                    <StarRating value={Number(j.lvl)} max={3} />
                  </span>
                  <span className="mt-1 flex items-center gap-3 text-sm text-gray-500">
                    <span>{formatDate(j.ymd, false)}</span>
                    {j.cost != null && <span className="font-medium text-gray-700">{formatCost(j.cost)}원</span>}
                    {j.attachmentCount > 0 && <span className="flex items-center gap-0.5"><Paperclip className="w-3.5 h-3.5" />{j.attachmentCount}</span>}
                  </span>
                  {j.location && <span className="mt-1 flex items-center gap-1 text-sm text-gray-500"><MapPin className="w-3.5 h-3.5 shrink-0" /><span className="truncate">{j.location}</span></span>}
                </button>
              </li>
            ))}
          </ul>
          <LoadMoreButton loaded={items.length} total={data?.pages[0]?.total ?? 0} hasMore={!!hasNextPage} loading={isFetchingNextPage} onClick={() => fetchNextPage()} />
        </>
      )}

      <Fab label="장비 등록" onClick={() => navigate('/m/jangbi/write')}>
        <Plus />
      </Fab>
    </main>
  )
}
