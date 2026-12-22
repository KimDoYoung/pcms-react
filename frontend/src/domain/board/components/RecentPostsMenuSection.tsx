/**
 * 1. 목적(용도):
 *    상단 '📝 게시판' 메뉴 아래에 최근 수정한 게시글 N개를 바로가기로 보여준다.
 *    메뉴를 열 때 마운트되어 서버(updated_at 기준)에서 새로 가져오므로 PC·모바일·다른 브라우저에서 같은 목록이 보인다.
 *    queryKey가 ['posts', ...] 이므로 게시글 등록/수정 시 ['posts'] invalidate로 함께 갱신된다.
 *
 * 2. 사용법:
 *    <RecentPostsMenuSection onNavigate={() => closeMenu()} />
 *
 * 3. props:
 *    - onNavigate?: () => void - 항목을 눌러 이동한 뒤 호출 (드롭다운/드로어 닫기용)
 *    - limit?: number - 보여줄 개수 (기본 5)
 */
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { apiClient } from '@/lib/apiClient'
import { formatRelativeTime } from '@/lib/utils'
import type { PostSearchResultDto } from '@/domain/board/types/board'

interface Props {
  onNavigate?: () => void
  limit?: number
}

export default function RecentPostsMenuSection({ onNavigate, limit = 5 }: Props) {
  const navigate = useNavigate()
  const { data, isLoading } = useQuery<PostSearchResultDto[]>({
    queryKey: ['posts', 'recent', limit],
    queryFn: () => apiClient.get<PostSearchResultDto[]>('/boards/posts/recent', { params: { limit } }),
    staleTime: 0,
  })

  return (
    <div className="border-t border-gray-100 py-1.5">
      <p className="px-4 pt-1 pb-1 text-[11px] font-semibold text-gray-400">🕘 최근 수정</p>
      {isLoading && <p className="px-4 py-2 text-xs text-gray-400">불러오는 중...</p>}
      {!isLoading && (data?.length ?? 0) === 0 && <p className="px-4 py-2 text-xs text-gray-400">없음</p>}
      {data?.map((p, i) => (
        <button
          key={p.id}
          onClick={() => {
            navigate(`/posts/${p.id}`, { state: { boardId: p.boardId } })
            onNavigate?.()
          }}
          className="flex w-full items-baseline gap-2 text-left px-4 py-2 text-sm text-gray-600 hover:bg-gray-50 hover:text-blue-600 transition-colors"
          title={`[${p.boardNameKor}] ${p.title}`}
        >
          <span className="shrink-0 w-4 text-xs text-gray-400">{i + 1}</span>
          <span className="min-w-0 flex-1 truncate">{p.title}</span>
          <span className="shrink-0 text-[10px] text-gray-400">{formatRelativeTime(p.updatedAt ?? p.createdAt ?? '')}</span>
        </button>
      ))}
    </div>
  )
}
