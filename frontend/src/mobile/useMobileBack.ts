/**
 * 목적: 모바일 화면의 '뒤로' 동작. 앱 안에서 이동해 왔으면 history 뒤로, 주소를 직접 열어 들어왔으면 fallback 경로로 보낸다.
 *       (직접 들어온 경우 navigate(-1)은 앱 밖으로 나가 버리고, 저장 안 한 글 확인(useBlocker)도 건너뛰기 때문)
 * 사용법: const goBack = useMobileBack('/m/diary');  <button onClick={goBack}>
 * 인자: fallback?: string - 돌아갈 히스토리가 없을 때 갈 경로 (기본 /m)
 */
import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { MOBILE_BASE_PATH } from '@/mobile/viewMode'

export function useMobileBack(fallback: string = MOBILE_BASE_PATH) {
  const navigate = useNavigate()
  return useCallback(() => {
    // idx는 React Router가 history.state에 기록하는 현재 위치 순번이다.
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate(fallback, { replace: true })
  }, [navigate, fallback])
}
