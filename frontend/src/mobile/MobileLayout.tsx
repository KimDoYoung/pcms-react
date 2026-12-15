/**
 * MobileLayout
 *
 * 목적: 모바일 화면(/m/*) 전체 틀. 상단 MobileHeader + 본문(<Outlet/>) + 하단 MobileBottomNav로 구성한다.
 *       데스크톱 SimpleTabLayout과 달리 탭 보존 없이 브라우저 히스토리로 화면을 이동한다.
 *       - 로그인하지 않았으면 /login으로 보낸다
 *       - 진입하면 화면 모드를 'mobile'로 기억해 로그인 후 /m으로 돌아오게 한다
 *       - 알림 메시지를 화면 위쪽에 띄운다 (아래쪽은 하단 탭/바텀시트 버튼을 가리므로). 나가면 원래 위치로 되돌린다
 * 사용법: App.tsx 라우터에서 { path: '/m', element: <MobileLayout />, children: [...] }
 * props: 없음
 */
import { useEffect } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '@/shared/store/authStore'
import { useMessageStore } from '@/shared/store/messageStore'
import { setViewMode } from '@/mobile/viewMode'
import MobileHeader from '@/mobile/MobileHeader'
import MobileBottomNav from '@/mobile/MobileBottomNav'

export default function MobileLayout() {
  const accessToken = useAuthStore((s) => s.accessToken)

  useEffect(() => {
    setViewMode('mobile')
    const { position, setPosition } = useMessageStore.getState()
    setPosition('top-center')
    return () => setPosition(position)
  }, [])

  if (!accessToken) return <Navigate to="/login" replace />

  return (
    <div className="flex flex-col h-dvh bg-gray-50">
      <MobileHeader />
      <div className="flex-1 overflow-y-auto">
        <Outlet />
      </div>
      <MobileBottomNav />
    </div>
  )
}
