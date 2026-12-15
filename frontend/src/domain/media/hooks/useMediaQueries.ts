/**
 * 목적: 미디어(/media) 분류 조회와 업로드/수정/삭제 훅. 목록은 shared/hooks/useMediaPages를 쓴다.
 *       같은 queryKey 접두어('media', 'media-categories')를 써서 데스크톱 화면과 캐시가 함께 갱신된다.
 * 사용법:
 *   const { data: categories = [] } = useMediaCategories('VIDEO')
 *   useUploadMedia().mutate({ file, mediaType, category, description, onProgress: (percent) => ... })
 *   useUpdateMedia().mutate({ id, orgFileName, category, description })  // orgFileName은 확장자를 뺀 이름
 *   useDeleteMedia().mutate(id)
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'
import type { MediaType } from '@/lib/mediaFile'

export function useMediaCategories(mediaType: MediaType) {
  return useQuery({
    queryKey: ['media-categories', mediaType],
    queryFn: () => apiClient.get<string[]>('/media/categories', { params: { mediaType } }),
  })
}

function useRefreshMedia() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['media'] }),
      queryClient.invalidateQueries({ queryKey: ['media-categories'] }),
    ])
}

interface UploadArgs {
  file: File
  mediaType: MediaType
  category: string
  description: string
  onProgress?: (percent: number) => void
}

export function useUploadMedia() {
  const refresh = useRefreshMedia()
  return useMutation({
    mutationFn: ({ file, mediaType, category, description, onProgress }: UploadArgs) => {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('mediaType', mediaType)
      fd.append('category', category)
      fd.append('description', description)
      return apiClient.post('/media', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e: { loaded: number; total?: number }) => {
          if (e.total) onProgress?.(Math.round((e.loaded / e.total) * 100))
        },
      })
    },
    onSuccess: refresh,
  })
}

export function useUpdateMedia() {
  const refresh = useRefreshMedia()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number; orgFileName: string; category: string; description: string }) =>
      apiClient.put(`/media/${id}`, body),
    onSuccess: refresh,
  })
}

export function useDeleteMedia() {
  const refresh = useRefreshMedia()
  return useMutation({
    mutationFn: (id: number) => apiClient.delete(`/media/${id}`),
    onSuccess: refresh,
  })
}
