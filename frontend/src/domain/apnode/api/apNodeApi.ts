/**
 * 목적: 파일관리(ApNode) API 호출 함수. 모바일 화면에서 먼저 쓰고, 데스크톱 ApNodePage도 차차 옮겨 온다.
 *       (조회/폴더생성/이름변경/이동/삭제는 hooks/useApNodeData, hooks/useApNodeMutations 사용)
 * 사용법:
 *   await uploadApNodeFile(file, folderId, (p) => setProgress(p))
 *   const blob = await downloadApNodeBlob(node.id)
 *   const updated = await setApNodePublic(node.id, true)
 */
import type { AxiosProgressEvent } from 'axios'
import { apiClient } from '@/lib/apiClient'
import type { ApNode } from '@/domain/apnode/types/apnode'

/** 파일 하나를 폴더에 올린다. parentId가 null이면 최상위. 같은 이름이 있으면 서버가 이름을 바꿔 저장한다. */
export function uploadApNodeFile(file: File, parentId: string | null, onProgress?: (percent: number) => void) {
  const fd = new FormData()
  fd.append('file', file)
  if (parentId) fd.append('parentId', parentId)
  return apiClient.post<ApNode>('/apnode/files', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e: AxiosProgressEvent) => {
      if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100))
    },
  })
}

/** 파일 원본을 Blob으로 받는다 (인증 필요 다운로드). */
export function downloadApNodeBlob(id: string) {
  return apiClient.get<Blob>(`/apnode/${id}/download`, { responseType: 'blob' })
}

/** 공개 공유를 켜거나 끈다. 켜면 publicUrl/shareKey가 채워진 노드가 돌아온다. */
export function setApNodePublic(id: string, isPublic: boolean) {
  return apiClient.patch<ApNode>(`/apnode/${id}/public`, { isPublic })
}
