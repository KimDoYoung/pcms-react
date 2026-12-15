/**
 * 목적: S-Note 조회/저장/삭제 훅. 서버에는 암호문만 오가며, 암호화/복호화는 화면에서 snote_crypto로 한다.
 *       데스크톱과 같은 queryKey 접두어('snote-list', 'snote')를 쓴다.
 * 사용법:
 *   const list = useSnoteList(keyword)        // 제목 검색, '더보기'로 이어 붙이기
 *   const { data } = useSnote(id)             // 항상 서버에서 새로 받음
 *   const { data } = useSnoteDefaultHint()    // 힌트/비밀번호를 비웠을 때 쓸 서버 기본값
 *   useSaveSnote().mutate({ id?, title, note })   // note는 암호문. id가 있으면 수정
 *   useDeleteSnote().mutate(id)
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'
import type { RandomHintResponse, SnoteDto, SnotePageResponse } from '@/domain/snote/types/snote'

const LIST_KEY = ['snote-list']

export function useSnoteList(keyword: string) {
  return useInfiniteQuery({
    queryKey: [...LIST_KEY, 'infinite', keyword],
    queryFn: ({ pageParam }) =>
      apiClient.get<SnotePageResponse>('/snote', { params: { page: pageParam, size: 20, ...(keyword ? { keyword } : {}) } }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.size < last.total ? last.page + 1 : undefined),
  })
}

export function useSnote(id: string) {
  return useQuery({
    queryKey: ['snote', 'edit', id],
    queryFn: () => apiClient.get<SnoteDto>(`/snote/${id}`),
    // 다른 기기에서 고친 노트를 오래된 캐시로 덮어쓰지 않도록, 열 때마다 새로 받고 쓰는 동안에는 다시 받지 않는다.
    gcTime: 0,
    staleTime: Infinity,
  })
}

export function useSnoteDefaultHint() {
  return useQuery({
    queryKey: ['snote-random-hint'],
    queryFn: () => apiClient.get<RandomHintResponse>('/snote/random-hint'),
    // 호출할 때마다 다른 값이 온다. 쓰는 도중 힌트가 바뀌지 않게 고정하고, 노트마다 새로 뽑히게 캐시는 남기지 않는다.
    gcTime: 0,
    staleTime: Infinity,
  })
}

export function useSaveSnote() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, title, note }: { id?: number; title: string; note: string }) => {
      if (id) await apiClient.put(`/snote/${id}`, { title, note })
      else await apiClient.post('/snote', { title, note })
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: LIST_KEY }),
        queryClient.invalidateQueries({ queryKey: ['snote'] }),
      ]),
  })
}

export function useDeleteSnote() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => apiClient.delete(`/snote/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LIST_KEY }),
  })
}
