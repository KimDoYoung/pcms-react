import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useImageEditRequestStore } from '@/shared/store/imageEditRequestStore'
import { MOBILE_BASE_PATH } from '@/mobile/viewMode'

/**
 * useOpenInImageEditor
 *
 * 1. 목적(용도): 이미지 주소를 이미지편집기(/image-editor 탭)로 보내 바로 편집하게 한다.
 *    에디터 이미지(/editor-images/...)면 편집기에서 '원본에 덮어쓰기'로 같은 파일에 저장할 수 있다.
 * 2. 사용법:
 *    const openInImageEditor = useOpenInImageEditor()
 *    {openInImageEditor && <button onClick={() => openInImageEditor(src)}>이미지편집기에서 편집</button>}
 * 3. 반환: (url) => void, 단 이미지편집기가 없는 모바일 화면(/m)에서는 null
 */
export function useOpenInImageEditor(): ((url: string) => void) | null {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const open = useCallback((url: string) => {
    useImageEditRequestStore.getState().request(url)
    navigate('/image-editor')
  }, [navigate])
  const isMobile = pathname === MOBILE_BASE_PATH || pathname.startsWith(`${MOBILE_BASE_PATH}/`)
  return isMobile ? null : open
}
