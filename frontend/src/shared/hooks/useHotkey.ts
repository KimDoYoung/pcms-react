import { useEffect, useRef } from 'react'
import { useIsActiveTab } from '@/shared/layout/TabContext'

/**
 * useHotkey
 *
 * 1. 목적(용도):
 *    수식키 없는 단일 키(예: 보기 화면의 'e' → 수정) 단축키를 window에 등록한다.
 *    - 입력칸(input/textarea/select)·contentEditable(에디터)에 포커스가 있으면 무시 → 글자 입력을 가로채지 않는다.
 *    - Ctrl/Alt/Meta가 눌린 조합은 무시 (브라우저·다른 단축키와 충돌 방지)
 *    - 열린 모달(role="dialog")이 있으면 무시
 *    - 탭 워크벤치에서는 활성 탭의 페이지만 반응 (숨은 탭은 마운트가 유지되므로)
 *
 * 2. 사용법:
 *    useHotkey('e', () => navigate(`/posts/${id}/edit`), { enabled: !!post })
 *
 * 3. 인수:
 *    - key: string - 비교할 키 (대소문자 무시, 한글 자판에서도 동작하도록 e.code도 비교: 'e' ↔ 'KeyE')
 *    - handler: () => void - 키 입력 시 실행할 함수 (매 렌더 최신 함수가 호출됨)
 *    - options.enabled?: boolean - false면 등록하지 않음 (기본 true)
 */
export function useHotkey(key: string, handler: () => void, options: { enabled?: boolean } = {}) {
  const { enabled = true } = options
  const isActiveTab = useIsActiveTab()
  const handlerRef = useRef(handler)

  useEffect(() => {
    handlerRef.current = handler
  })

  useEffect(() => {
    if (!enabled || !isActiveTab) return
    const lower = key.toLowerCase()
    const code = /^[a-z]$/.test(lower) ? `Key${lower.toUpperCase()}` : null

    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || e.isComposing) return
      if (e.key.toLowerCase() !== lower && (!code || e.code !== code)) return
      const target = e.target as HTMLElement | null
      if (target) {
        const tag = target.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return
      }
      if (document.querySelector('[role="dialog"]')) return
      e.preventDefault()
      handlerRef.current()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [key, enabled, isActiveTab])
}
