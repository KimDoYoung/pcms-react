import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'
import type { ApNode } from '../types/apnode'

/** 서버가 한 번에 돌려주는 최대 검색 결과 수 (ApNodeMapper.searchByName의 LIMIT) */
export const APNODE_SEARCH_LIMIT = 100

/**
 * 파일/폴더 이름 찾기. folderId 아래를 하위 폴더까지 모두 찾고, null이면 전체에서 찾는다.
 * keyword가 비어 있으면 요청하지 않는다.
 *
 *   const { data, isLoading, isError } = useApNodeSearch(keyword, currentFolderId)
 */
export function useApNodeSearch(keyword: string, folderId: string | null) {
  return useQuery<ApNode[]>({
    queryKey: ['apnode-search', keyword, folderId],
    queryFn: () => apiClient.get<ApNode[]>('/apnode/search', { params: { q: keyword, folderId: folderId ?? undefined } }),
    enabled: keyword !== '',
  })
}
