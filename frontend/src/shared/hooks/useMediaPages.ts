import { useMemo } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'
import type { MediaPage, MediaType } from '@/lib/mediaFile'

export const MEDIA_PAGE_SIZE = 13

interface Params {
  mediaType: MediaType
  category?: string
  keyword?: string
  enabled?: boolean
}

/**
 * 목적: 미디어(/media) 목록을 MEDIA_PAGE_SIZE 개씩 서버에서 가져오고 '더보기'로 이어 붙이는 훅.
 *       미디어관리 패널, 모바일 미디어관리, 에디터 미디어 선택 모달이 같이 쓴다.
 * 사용법:
 *   const { items, total, hasNextPage, fetchNextPage, isFetchingNextPage, isLoading, isError } =
 *     useMediaPages({ mediaType: 'VIDEO', category, keyword })
 * 인자:
 *   - mediaType: 'VIDEO' | 'AUDIO'
 *   - category?: 분류 일치 필터 (비우면 전체)
 *   - keyword?: 파일명/설명 부분일치 검색 (비우면 전체)
 *   - enabled?: false 면 조회하지 않음 (기본 true)
 * 반환: items(지금까지 불러온 목록), total(전체 건수) + useInfiniteQuery 의 페이징 상태
 */
export function useMediaPages({ mediaType, category, keyword, enabled = true }: Params) {
  const query = useInfiniteQuery({
    queryKey: ['media', mediaType, category ?? '', keyword ?? ''],
    queryFn: ({ pageParam }) =>
      apiClient.get<MediaPage>('/media', {
        params: {
          mediaType,
          page: pageParam,
          size: MEDIA_PAGE_SIZE,
          ...(category ? { category } : {}),
          ...(keyword ? { keyword } : {}),
        },
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((sum, p) => sum + p.dtoList.length, 0)
      return loaded < lastPage.total ? lastPage.page + 1 : undefined
    },
    enabled,
  })

  const items = useMemo(() => query.data?.pages.flatMap((p) => p.dtoList) ?? [], [query.data])
  const total = query.data?.pages[0]?.total ?? 0

  return {
    items,
    total,
    isLoading: query.isLoading,
    isError: query.isError,
    hasNextPage: query.hasNextPage,
    fetchNextPage: query.fetchNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
  }
}
