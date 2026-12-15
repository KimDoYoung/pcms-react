/**
 * 목적: 영화감상평 조회/저장/삭제 훅.
 * 사용법:
 *   const list = useMovieReviewList({ keyword, minLvl })          // minLvl: '' 전체, '4' 4점 이상
 *   const { data } = useMovieReview(id)                           // 보기
 *   const { data } = useAdjacentMovieReview(id, { keyword, minLvl }) // 같은 검색 조건 안의 이전/다음 id
 *   const { data } = useMovieReviewForEdit(id)                    // 수정 화면용 (항상 서버에서 새로 받음)
 *   useSaveMovieReview().mutate(review)                           // id가 있으면 수정. 저장된 id를 돌려준다
 *   useDeleteMovieReview().mutate(id)
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'
import type { MovieReviewAdjacentDto, MovieReviewDto, PagedResponse } from '@/domain/movie/types/movie'

const PAGE_SIZE = 20

export interface MovieReviewFilter {
  keyword: string
  minLvl: string
}

export interface MovieReviewSavePayload {
  id?: number
  title: string
  nara: string | null
  year: string | null
  lvl: number
  ymd: string
  content: string
}

function toParams({ keyword, minLvl }: MovieReviewFilter) {
  return { ...(keyword ? { keyword } : {}), ...(minLvl ? { minLvl } : {}) }
}

export function useMovieReviewList(filter: MovieReviewFilter) {
  return useInfiniteQuery({
    queryKey: ['movie-review-list', filter],
    queryFn: ({ pageParam }) =>
      apiClient.get<PagedResponse<MovieReviewDto>>('/movie/review', {
        params: { page: pageParam, size: PAGE_SIZE, ...toParams(filter) },
      }),
    initialPageParam: 1,
    getNextPageParam: (last, _pages, page) => (page * PAGE_SIZE < last.total ? page + 1 : undefined),
  })
}

export function useMovieReview(id: string) {
  return useQuery({ queryKey: ['movie-review', id], queryFn: () => apiClient.get<MovieReviewDto>(`/movie/review/${id}`) })
}

export function useAdjacentMovieReview(id: string, filter: MovieReviewFilter) {
  return useQuery({
    queryKey: ['movie-review', id, 'adjacent', filter],
    queryFn: () => apiClient.get<MovieReviewAdjacentDto>(`/movie/review/${id}/adjacent`, { params: toParams(filter) }),
  })
}

export function useMovieReviewForEdit(id: string | undefined) {
  return useQuery({
    queryKey: ['movie-review-edit', id],
    queryFn: () => apiClient.get<MovieReviewDto>(`/movie/review/${id}`),
    enabled: !!id,
    // 다른 기기에서 고친 내용을 오래된 캐시로 덮어쓰지 않도록, 열 때마다 새로 받고 쓰는 동안에는 다시 받지 않는다.
    gcTime: 0,
    staleTime: Infinity,
  })
}

export function useSaveMovieReview() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (review: MovieReviewSavePayload) => {
      if (review.id) {
        await apiClient.put(`/movie/review/${review.id}`, review)
        return review.id
      }
      return (await apiClient.post<{ id: number }>('/movie/review', review)).id
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['movie-review-list'] }),
        queryClient.invalidateQueries({ queryKey: ['movie-review'] }),
      ]),
  })
}

export function useDeleteMovieReview() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => apiClient.delete(`/movie/review/${id}`),
    onSuccess: () => {
      // 아직 떠 있는 보기 화면이 방금 지운 글을 다시 조회하지 않도록, 낡았다는 표시만 한다(이전/다음이 바뀌므로).
      queryClient.invalidateQueries({ queryKey: ['movie-review'], refetchType: 'none' })
      return queryClient.invalidateQueries({ queryKey: ['movie-review-list'] })
    },
  })
}
