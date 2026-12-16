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

/**
 * 파일을 AView 새 탭으로 연다. 실패하면 새 탭을 닫고 예외를 던진다.
 * 반드시 사용자 탭/클릭 처리 안에서 바로 호출한다 (앞에 await가 있으면 팝업이 차단된다).
 */
export async function openApNodeInAView(id: string) {
  // 모바일 브라우저는 응답을 기다린 뒤의 window.open을 막으므로 빈 탭을 먼저 연다.
  const tab = window.open('', '_blank')
  if (!tab) throw new Error('popup blocked')
  tab.document.title = '문서 여는 중'
  tab.document.body.textContent = '문서를 준비하고 있습니다. 처음 여는 문서는 조금 걸릴 수 있습니다.'
  try {
    const { url } = await apiClient.get<{ url: string }>(`/apnode/${id}/view-url`)
    tab.location.replace(url)
  } catch (e) {
    tab.close()
    throw e
  }
}

/** 공개 공유를 켜거나 끈다. 켜면 publicUrl/shareKey가 채워진 노드가 돌아온다. */
export function setApNodePublic(id: string, isPublic: boolean) {
  return apiClient.patch<ApNode>(`/apnode/${id}/public`, { isPublic })
}
