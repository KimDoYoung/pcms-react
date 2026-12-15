/**
 * 목적: 일지(diary) 조회/저장/삭제 훅. 모바일 화면이 먼저 쓰고, 데스크톱 화면도 차차 옮겨 온다.
 *       queryKey는 데스크톱이 쓰는 키('diary-list', 'diary-summary', 'diary')와 같은 접두어를 써서,
 *       어느 화면에서 저장해도 양쪽 캐시가 함께 갱신되게 한다.
 *       일지는 하루(ymd)에 하나이며, 같은 날짜로 저장하면 서버가 기존 일지를 수정한다.
 * 사용법:
 *   const list = useDiaryInfiniteList(keyword)       // 최신순, '더보기'로 이어 붙이기
 *   const { data } = useDiary(id)                    // 상세 (첨부 포함)
 *   const { data } = useDiaryByYmd('20261215')        // 그 날짜 일지, 없으면 null
 *   const { prev, next } = useDiaryNeighbors(ymd)     // 가장 가까운 이전/다음 일지
 *   const { data } = useDiaryRange(start, end)        // 달력 표시용
 *   useSaveDiary().mutate({ diary, newFiles })        useDeleteDiary().mutate(id)
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'
import { addYmd } from '@/lib/utils'
import type { DiaryDto, DiaryListDto, DiaryPageResponse } from '@/domain/diary/types/diary'

export const diaryKeys = {
  list: ['diary-list'] as const,
  summary: ['diary-summary'] as const,
  detail: (id: number) => ['diary', id] as const,
  byYmd: (ymd: string) => ['diary', 'ymd', ymd] as const,
  neighbors: (ymd: string) => ['diary', 'neighbors', ymd] as const,
  range: (startYmd: string, endYmd: string) => ['diary-list', 'range', startYmd, endYmd] as const,
}

export const DIARY_PAGE_SIZE = 20

export interface DiarySavePayload {
  id?: number | null
  ymd: string
  summary: string
  content: string
  deletedAttachmentIds?: number[]
}

export function useDiaryInfiniteList(keyword: string) {
  return useInfiniteQuery({
    queryKey: [...diaryKeys.list, 'infinite', { keyword }],
    queryFn: ({ pageParam }) =>
      apiClient.get<DiaryPageResponse>('/diary', {
        params: { page: pageParam, size: DIARY_PAGE_SIZE, sort: 'desc', ...(keyword ? { keyword } : {}) },
      }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.size < last.total ? last.page + 1 : undefined),
  })
}

export function useDiary(id: number) {
  return useQuery({
    queryKey: diaryKeys.detail(id),
    queryFn: () => apiClient.get<DiaryDto>(`/diary/${id}`),
    enabled: Number.isFinite(id),
  })
}

/** 쓰기/수정 화면용. 다른 기기에서 고친 일지를 오래된 캐시로 덮어쓰지 않도록, 열 때마다 새로 받고 쓰는 동안에는 다시 받지 않는다. */
export function useDiaryByYmd(ymd: string) {
  return useQuery({
    queryKey: diaryKeys.byYmd(ymd),
    // 일지가 없으면 서버가 204(빈 본문)를 주므로 null로 바꾼다.
    queryFn: async () => {
      const res = await apiClient.get<DiaryDto | ''>(`/diary/date/${ymd}`)
      return res && typeof res === 'object' ? res : null
    },
    enabled: /^\d{8}$/.test(ymd),
    gcTime: 0,
    staleTime: Infinity,
  })
}

/** 바로 앞/뒤 날짜가 아니라, 일지가 있는 가장 가까운 이전/다음 날짜를 찾는다. */
export function useDiaryNeighbors(ymd: string | undefined) {
  const { data } = useQuery({
    queryKey: diaryKeys.neighbors(ymd ?? ''),
    queryFn: async () => {
      const [prev, next] = await Promise.all([
        apiClient.get<DiaryPageResponse>('/diary', { params: { endYmd: addYmd(ymd!, -1), size: 1, page: 1, sort: 'desc' } }),
        apiClient.get<DiaryPageResponse>('/diary', { params: { startYmd: addYmd(ymd!, 1), size: 1, page: 1, sort: 'asc' } }),
      ])
      return { prev: prev.dtoList[0] ?? null, next: next.dtoList[0] ?? null }
    },
    enabled: !!ymd,
  })
  return { prev: data?.prev ?? null, next: data?.next ?? null }
}

export function useDiaryRange(startYmd: string, endYmd: string) {
  return useQuery({
    queryKey: diaryKeys.range(startYmd, endYmd),
    queryFn: async () => {
      // 한 달 화면(최대 42일)이면 한 번에 다 받는다.
      const res = await apiClient.get<DiaryPageResponse>('/diary', { params: { startYmd, endYmd, size: 50, page: 1, sort: 'asc' } })
      return res.dtoList as DiaryListDto[]
    },
  })
}

function useInvalidateDiary() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: diaryKeys.list }),
      queryClient.invalidateQueries({ queryKey: diaryKeys.summary }),
      queryClient.invalidateQueries({ queryKey: ['diary'] }),
      queryClient.invalidateQueries({ queryKey: ['diary-adj'] }),
    ])
}

export function useSaveDiary() {
  const invalidate = useInvalidateDiary()
  return useMutation({
    mutationFn: ({ diary, newFiles = [] }: { diary: DiarySavePayload; newFiles?: File[] }) => {
      const fd = new FormData()
      fd.append('diary', new Blob([JSON.stringify(diary)], { type: 'application/json' }))
      newFiles.forEach((f) => fd.append('files', f))
      return apiClient.post<{ id: number }>('/diary', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
    },
    onSuccess: invalidate,
  })
}

export function useDeleteDiary() {
  const invalidate = useInvalidateDiary()
  return useMutation({
    mutationFn: (id: number) => apiClient.delete(`/diary/${id}`),
    onSuccess: invalidate,
  })
}

/** 데스크톱 DiaryRegisterPage와 같은 임시저장 키. 같은 기기에서는 PC/모바일 화면이 임시저장을 공유한다. */
export function diaryDraftKey(ymd: string) {
  return `diary-autosave-${ymd}`
}

/** 목록 미리보기용: HTML 본문에서 글자만 뽑아 앞부분만 돌려준다. */
export function diaryPlainText(html: string | null | undefined, max = 120): string {
  if (!html) return ''
  const text = new DOMParser().parseFromString(html, 'text/html').body.textContent ?? ''
  const compact = text.replace(/\s+/g, ' ').trim()
  return compact.length > max ? compact.slice(0, max) + '…' : compact
}
