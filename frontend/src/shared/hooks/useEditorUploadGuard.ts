import { useCallback } from 'react'
import { useMessage } from '@/shared/hooks/useMessage'
import { useEditorUploadStore } from '@/shared/store/editorUploadStore'

/**
 * 목적: 에디터 본문 이미지가 업로드되는 동안 저장을 막는다.
 *       업로드가 끝나야 URL이 본문에 들어가므로, 그 전에 저장하면 이미지가 빠진다.
 *
 * 사용법:
 *   const { uploading, blockIfUploading } = useEditorUploadGuard()
 *   function handleSave() {
 *     if (blockIfUploading()) return
 *     ...
 *   }
 *   <Button onClick={handleSave} disabled={saving || uploading}>
 *
 * 반환값:
 *   - uploading        : 업로드 진행 중 여부 (버튼 비활성화/문구용)
 *   - blockIfUploading : 업로드 중이면 안내 메시지를 띄우고 true를 반환. Ctrl+S처럼 버튼을 거치지 않는 저장도 막는다.
 */
export function useEditorUploadGuard() {
  const { showMessage } = useMessage()
  const uploading = useEditorUploadStore((state) => state.pendingCount > 0)

  const blockIfUploading = useCallback(() => {
    if (useEditorUploadStore.getState().pendingCount === 0) return false
    showMessage('이미지를 업로드하고 있습니다. 끝난 뒤 다시 시도해 주세요.', 'warning')
    return true
  }, [showMessage])

  return { uploading, blockIfUploading }
}
