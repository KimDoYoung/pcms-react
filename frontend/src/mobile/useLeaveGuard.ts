/**
 * 목적: 저장하지 않은 내용이 있을 때 화면을 나가려 하면(뒤로가기, 하단 탭 등) 막고 확인창을 띄운다.
 * 사용법:
 *   const guard = useLeaveGuard(isDirty)
 *   // 저장에 성공해 이동하기 직전: guard.allowLeave()
 *   <MobileConfirm {...guard.confirm} />
 * 인자: isDirty: boolean - 저장하지 않은 변경이 있는지
 */
import { useCallback, useRef } from 'react'
import { useBlocker } from 'react-router-dom'
import type { MobileConfirmProps } from '@/mobile/components/MobileConfirm'

export function useLeaveGuard(isDirty: boolean) {
  const allowed = useRef(false)
  const blocker = useBlocker(() => isDirty && !allowed.current)
  const allowLeave = useCallback(() => { allowed.current = true }, [])

  const confirm: MobileConfirmProps = {
    open: blocker.state === 'blocked',
    title: '저장하지 않고 나갈까요?',
    description: '쓰던 내용은 사라집니다.',
    confirmLabel: '나가기',
    cancelLabel: '계속 쓰기',
    onConfirm: () => blocker.proceed?.(),
    onCancel: () => blocker.reset?.(),
  }
  return { allowLeave, confirm }
}
