/**
 * LogoutConfirm
 *
 * 목적: 모바일 로그아웃 확인창. 잘못 눌러 바로 로그아웃되지 않게 한 번 묻고, 확인하면 로그아웃한다.
 *       로그아웃 후 로그인 화면 이동은 MobileLayout이 한다(인증 상태가 지워지면 /login으로 보냄).
 * 사용법: MobileLayout 안의 화면에서 <LogoutConfirm open={open} onClose={() => setOpen(false)} />
 * props:
 *   - open: boolean
 *   - onClose: () => void - 취소했을 때
 */
import { useState } from 'react'
import { logout } from '@/shared/store/logout'
import MobileConfirm from '@/mobile/components/MobileConfirm'

export default function LogoutConfirm({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [pending, setPending] = useState(false)

  async function handleLogout() {
    setPending(true)
    await logout()
  }

  return (
    <MobileConfirm
      open={open}
      title="로그아웃"
      description="로그아웃할까요? 저장하지 않은 내용은 사라집니다."
      confirmLabel="로그아웃"
      pending={pending}
      onConfirm={handleLogout}
      onCancel={onClose}
    />
  )
}
