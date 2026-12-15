/**
 * 목적: 게시판/게시글 조회·저장·삭제 훅. 모바일 화면이 먼저 쓰고, 데스크톱과 같은 queryKey 접두어
 *       ('boards', 'posts', 'post')를 써서 어느 화면에서 바꿔도 캐시가 함께 갱신된다.
 * 사용법:
 *   const { data: boards } = useBoards()
 *   const list = useBoardPosts(boardId, keyword)       // '더보기'로 이어 붙이기
 *   const found = usePostSearch(keyword)               // 전체 게시판 통합검색
 *   const { data: post } = usePost(boardId, postId)    // 보기
 *   const { data: post } = usePostForEdit(boardId, postId)  // 수정 화면용 (항상 서버에서 새로 받음)
 *   useSavePost().mutate({ post, newFiles })           // post.id가 있으면 수정
 *   useDeletePost().mutate({ boardId, postId })
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'
import type { BoardDetailDto, PostDto, PostSearchPageResponse, PostsPageResponse } from '@/domain/board/types/board'

const PAGE_SIZE = 20

export interface PostSavePayload {
  id?: number
  boardId: number
  title: string
  author: string | null
  baseYmd: string
  content: string | null
  isPublic: boolean
  deletedAttachmentIds?: number[]
}

function nextPage(last: { page: number; size: number; total: number }) {
  return last.page * last.size < last.total ? last.page + 1 : undefined
}

export function useBoards() {
  return useQuery({ queryKey: ['boards'], queryFn: () => apiClient.get<BoardDetailDto[]>('/boards') })
}

export function useBoardPosts(boardId: number, keyword: string) {
  return useInfiniteQuery({
    queryKey: ['posts', 'infinite', boardId, keyword],
    queryFn: ({ pageParam }) =>
      apiClient.get<PostsPageResponse>(`/boards/${boardId}/posts`, {
        params: { page: pageParam, size: PAGE_SIZE, ...(keyword ? { keyword } : {}) },
      }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    enabled: Number.isFinite(boardId),
  })
}

export function usePostSearch(keyword: string) {
  return useInfiniteQuery({
    queryKey: ['posts', 'search', 'infinite', keyword],
    queryFn: ({ pageParam }) =>
      apiClient.get<PostSearchPageResponse>('/boards/posts/search', {
        params: { keyword, target: 'all', page: pageParam, size: PAGE_SIZE },
      }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    enabled: !!keyword,
  })
}

export function usePost(boardId: number, postId: string) {
  return useQuery({
    queryKey: ['post', postId],
    queryFn: () => apiClient.get<PostDto>(`/boards/${boardId}/posts/${postId}`),
  })
}

export function usePostForEdit(boardId: number, postId: string | undefined) {
  return useQuery({
    queryKey: ['post-edit', postId],
    queryFn: () => apiClient.get<PostDto>(`/boards/${boardId}/posts/${postId}`),
    enabled: !!postId,
    // 다른 기기에서 고친 글을 오래된 캐시로 덮어쓰지 않도록, 열 때마다 새로 받고 쓰는 동안에는 다시 받지 않는다.
    gcTime: 0,
    staleTime: Infinity,
  })
}

export function useSavePost() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ post, newFiles }: { post: PostSavePayload; newFiles: File[] }) => {
      const fd = new FormData()
      fd.append('post', new Blob([JSON.stringify(post)], { type: 'application/json' }))
      newFiles.forEach((f) => fd.append('files', f))
      const config = { headers: { 'Content-Type': 'multipart/form-data' } }
      return post.id
        ? apiClient.put<{ id: number }>(`/boards/${post.boardId}/posts/${post.id}`, fd, config)
        : apiClient.post<{ id: number }>(`/boards/${post.boardId}/posts`, fd, config)
    },
    onSuccess: (res) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['posts'] }),
        queryClient.invalidateQueries({ queryKey: ['post', String(res.id)] }),
      ]),
  })
}

export function useDeletePost() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ boardId, postId }: { boardId: number; postId: number }) => apiClient.delete(`/boards/${boardId}/posts/${postId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['posts'] }),
  })
}
