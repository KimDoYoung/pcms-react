/**
 * MDiaryListPage
 *
 * 목적: 모바일 일지 목록(/m/diary). 최신순 카드 목록, 제목/본문 검색, '더보기'로 이어 붙이기.
 *       카드를 누르면 일지 보기, 오른쪽 아래 버튼으로 오늘 일지 쓰기.
 *       검색어는 URL(?q=)에 두어 보기 화면에서 뒤로 와도 유지된다.
 * 사용법: mobileRouteConfig에 'diary' 로 등록되어 있다.
 * props: 없음
 */
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Paperclip, PenLine, Search } from 'lucide-react'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'
import LoadMoreButton from '@/shared/components/LoadMoreButton'
import Fab from '@/mobile/components/Fab'
import { formatDate } from '@/lib/utils'
import { diaryPlainText, useDiaryInfiniteList } from '@/domain/diary/hooks/useDiaryQueries'

export default function MDiaryListPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const keyword = searchParams.get('q') ?? ''
  const [input, setInput] = useState(keyword)
  const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = useDiaryInfiniteList(keyword)

  const items = data?.pages.flatMap((p) => p.dtoList) ?? []
  const total = data?.pages[0]?.total ?? 0

  function search() {
    const q = input.trim()
    setSearchParams(q ? { q } : {}, { replace: true })
  }

  function reset() {
    setInput('')
    setSearchParams({}, { replace: true })
  }

  return (
    <main className="px-4 py-3 pb-24 space-y-3">
      <form onSubmit={(e) => { e.preventDefault(); search() }} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-3.5 text-gray-400" />
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="제목, 내용 검색"
            enterKeyHint="search"
            className="h-11 pl-9 text-base bg-white"
          />
        </div>
        <Button type="submit" className="h-11">찾기</Button>
        <Button type="button" variant="outline" className="h-11" onClick={reset}>초기화</Button>
      </form>

      {isLoading && <p className="py-10 text-center text-sm text-gray-400">불러오는 중...</p>}
      {isError && <p className="py-10 text-center text-sm text-red-500">일지를 불러오지 못했습니다.</p>}
      {!isLoading && !isError && items.length === 0 && (
        <p className="py-16 text-center text-sm text-gray-400">{keyword ? `'${keyword}' 검색 결과가 없습니다.` : '아직 일지가 없습니다.'}</p>
      )}

      <ul className="space-y-2">
        {items.map((d) => (
          <li key={d.id}>
            <button
              type="button"
              onClick={() => navigate(`/m/diary/${d.id}`)}
              className="w-full text-left bg-white rounded-2xl shadow-sm px-4 py-3 active:bg-gray-50"
            >
              <div className="flex items-center gap-2 text-xs text-blue-500 font-medium">
                {formatDate(d.ymd)}
                {d.attachmentCount > 0 && (
                  <span className="flex items-center gap-0.5 text-gray-400"><Paperclip className="w-3 h-3" />{d.attachmentCount}</span>
                )}
              </div>
              <p className="mt-0.5 text-[15px] font-semibold text-gray-800 truncate">{d.summary || '제목 없음'}</p>
              <p className="mt-1 text-sm text-gray-500 line-clamp-2">{diaryPlainText(d.content)}</p>
            </button>
          </li>
        ))}
      </ul>

      {items.length > 0 && (
        <LoadMoreButton loaded={items.length} total={total} hasMore={!!hasNextPage} loading={isFetchingNextPage} onClick={() => fetchNextPage()} />
      )}

      <Fab label="오늘 일지 쓰기" onClick={() => navigate('/m/diary/write')}>
        <PenLine />
      </Fab>
    </main>
  )
}
