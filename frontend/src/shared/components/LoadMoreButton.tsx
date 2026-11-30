import { Button } from '@/shared/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * LoadMoreButton 컴포넌트
 * 용도: 서버 페이징 목록 하단의 '더보기...' 버튼 + "불러온 수 / 전체 수" 표시.
 *       다음 페이지가 없으면 버튼은 숨기고 건수만 보여준다. useInfiniteQuery 와 함께 쓴다.
 * 사용법:
 *   <LoadMoreButton loaded={items.length} total={total} hasMore={hasNextPage}
 *     loading={isFetchingNextPage} onClick={() => fetchNextPage()} />
 * props:
 *   - loaded: number - 지금까지 불러온 건수
 *   - total: number - 전체 건수
 *   - hasMore: boolean - 다음 페이지 존재 여부
 *   - loading?: boolean - 다음 페이지 불러오는 중 (버튼 비활성 + '불러오는 중...')
 *   - onClick: () => void - 다음 페이지 요청
 *   - className?: string - 바깥 컨테이너 추가 클래스
 */
interface LoadMoreButtonProps {
  loaded: number
  total: number
  hasMore: boolean
  loading?: boolean
  onClick: () => void
  className?: string
}

export default function LoadMoreButton({ loaded, total, hasMore, loading = false, onClick, className }: LoadMoreButtonProps) {
  return (
    <div className={cn('flex flex-col items-center gap-1.5 pt-2', className)}>
      {hasMore && (
        <Button variant="outline" size="sm" disabled={loading} onClick={onClick} className="min-w-40">
          {loading ? '불러오는 중...' : '더보기...'}
        </Button>
      )}
      <span className="text-xs text-gray-400">
        {loaded} / {total}개
      </span>
    </div>
  )
}
