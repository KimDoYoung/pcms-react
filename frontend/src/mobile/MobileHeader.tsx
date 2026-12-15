/**
 * MobileHeader
 *
 * 목적: 모바일 화면 상단 헤더. 현재 경로에 맞는 제목을 mobileRouteConfig에서 찾아 보여준다.
 *       하단 탭 화면이 아니면 왼쪽에 뒤로가기 버튼을 둔다.
 * 사용법: MobileLayout 안에서 <MobileHeader />
 * props: 없음
 */
import { useLocation } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { findMobileRoute } from '@/mobile/mobileRouteConfig'
import { useMobileBack } from '@/mobile/useMobileBack'

export default function MobileHeader() {
  const { pathname } = useLocation()
  const route = findMobileRoute(pathname)
  const showBack = !route?.navTab

  const goBack = useMobileBack()

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-gray-100 pt-[env(safe-area-inset-top)]">
      <div className="h-12 flex items-center px-2">
        {showBack ? (
          <button
            type="button"
            onClick={goBack}
            className="w-11 h-11 flex items-center justify-center rounded-full text-gray-600 active:bg-gray-100"
            aria-label="뒤로가기"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        ) : (
          <div className="w-3" />
        )}
        <h1 className="flex-1 text-base font-bold text-gray-800 truncate">{route?.title ?? 'PCMS'}</h1>
      </div>
    </header>
  )
}
