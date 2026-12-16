import { apiClient } from '@/lib/apiClient'
import { useEditorUploadStore } from '@/shared/store/editorUploadStore'

// 연결이 멈춘 업로드 때문에 저장이 계속 막히지 않도록 제한 시간을 둔다.
const UPLOAD_TIMEOUT_MS = 120_000

export const IMAGE_UPLOAD_ERROR_MESSAGE = '이미지를 업로드하지 못했습니다. 다시 시도해 주세요.'

/**
 * 에디터 본문용 이미지를 서버에 업로드하고 URL을 반환한다.
 * 본문에 base64를 넣으면 행이 수 MB로 커져 목록 조회가 느려지므로 항상 URL만 넣는다.
 * 진행 상태는 editorUploadStore에 기록되며, 저장 화면은 useEditorUploadGuard로 확인한다.
 */
export async function uploadEditorImage(file: File): Promise<string> {
  const { begin, end } = useEditorUploadStore.getState()
  const formData = new FormData()
  formData.append('file', file)
  begin()
  try {
    const { url } = await apiClient.post<{ url: string }>('/files/editor-image', formData, { timeout: UPLOAD_TIMEOUT_MS })
    return url
  } finally {
    end()
  }
}
