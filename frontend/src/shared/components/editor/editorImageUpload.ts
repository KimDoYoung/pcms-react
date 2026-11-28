import { apiClient } from '@/lib/apiClient'

/**
 * 에디터 본문용 이미지를 서버에 업로드하고 URL을 반환한다.
 * 본문에 base64를 넣으면 행이 수 MB로 커져 목록 조회가 느려지므로 항상 URL만 넣는다.
 */
export async function uploadEditorImage(file: File): Promise<string> {
  const formData = new FormData()
  formData.append('file', file)
  const { url } = await apiClient.post<{ url: string }>('/files/editor-image', formData)
  return url
}
