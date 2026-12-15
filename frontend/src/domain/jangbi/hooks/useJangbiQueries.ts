/**
 * 목적: 장비 조회/저장/삭제 훅. 데스크톱과 같은 queryKey 접두어('jangbi-list', 'jangbi')를 써서 캐시가 함께 갱신된다.
 * 사용법:
 *   const list = useJangbiList({ keyword, lvl })      // lvl: '' 전체, '3' 만족, '2' 보통, '1' 실망
 *   const { data } = useJangbi(id)                    // 보기
 *   const { data } = useJangbiForEdit(id)             // 수정 화면용 (항상 서버에서 새로 받음)
 *   useSaveJangbi().mutate({ jangbi, newFiles })      // jangbi.id가 있으면 수정. 저장된 id를 돌려준다
 *   useDeleteJangbi().mutate(id)
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'
import type { JangbiDto, JangbiPageResponse } from '@/domain/jangbi/types/jangbi'

export const JANGBI_LEVELS = [
  { value: '3', label: '만족' },
  { value: '2', label: '보통' },
  { value: '1', label: '실망' },
]

export interface JangbiSavePayload {
  id?: number
  ymd: string
  item: string
  location: string | null
  cost: number | null
  spec: string | null
  lvl: string
  deletedAttachmentIds?: number[]
}

export function useJangbiList({ keyword, lvl }: { keyword: string; lvl: string }) {
  return useInfiniteQuery({
    queryKey: ['jangbi-list', 'infinite', { keyword, lvl }],
    queryFn: ({ pageParam }) =>
      apiClient.get<JangbiPageResponse>('/jangbi', {
        params: { page: pageParam, size: 20, ...(keyword ? { keyword } : {}), ...(lvl ? { lvl } : {}) },
      }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.size < last.total ? last.page + 1 : undefined),
  })
}

export function useJangbi(id: string) {
  return useQuery({ queryKey: ['jangbi', id], queryFn: () => apiClient.get<JangbiDto>(`/jangbi/${id}`) })
}

export function useJangbiForEdit(id: string | undefined) {
  return useQuery({
    queryKey: ['jangbi-edit', id],
    queryFn: () => apiClient.get<JangbiDto>(`/jangbi/${id}`),
    enabled: !!id,
    // 다른 기기에서 고친 내용을 오래된 캐시로 덮어쓰지 않도록, 열 때마다 새로 받고 쓰는 동안에는 다시 받지 않는다.
    gcTime: 0,
    staleTime: Infinity,
  })
}

export function useSaveJangbi() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ jangbi, newFiles }: { jangbi: JangbiSavePayload; newFiles: File[] }) => {
      const fd = new FormData()
      fd.append('jangbi', new Blob([JSON.stringify(jangbi)], { type: 'application/json' }))
      newFiles.forEach((f) => fd.append('files', f))
      const config = { headers: { 'Content-Type': 'multipart/form-data' } }
      if (jangbi.id) {
        await apiClient.put('/jangbi', fd, config)
        return jangbi.id
      }
      return (await apiClient.post<{ id: number }>('/jangbi', fd, config)).id
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['jangbi-list'] }),
        queryClient.invalidateQueries({ queryKey: ['jangbi'] }),
      ]),
  })
}

export function useDeleteJangbi() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => apiClient.delete(`/jangbi/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['jangbi-list'] }),
  })
}
