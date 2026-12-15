/**
 * MobileHeader
 *
 * 목적: 모바일 화면 상단 헤더. 현재 경로에 맞는 제목을 mobileRouteConfig에서 찾아 보여준다.
 *       하단 탭 화면이 아니면 왼쪽에 뒤로가기 버튼을 둔다.
 *       홈에서는 제목 옆에 버전을, 모든 화면의 오른쪽에 프로필 사진(누르면 더보기)을 보여준다.
 * 사용법: MobileLayout 안에서 <MobileHeader />
 * props: 없음
 */
import { Link, useLocation } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { findMobileRoute } from '@/mobile/mobileRouteConfig'
import { useMobileBack } from '@/mobile/useMobileBack'
import { useAppVersion } from '@/shared/hooks/useAppVersion'
import UserAvatar from '@/shared/components/UserAvatar'

export default function MobileHeader() {
  const { pathname } = useLocation()
  const route = findMobileRoute(pathname)
  const showBack = !route?.navTab

  const goBack = useMobileBack()
  const version = useAppVersion()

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
        <h1 className="flex-1 text-base font-bold text-gray-800 truncate">
          {route?.title ?? 'PCMS'}
          {route?.path === '' && version && <span className="ml-1.5 text-xs font-normal text-gray-400">ver {version}</span>}
        </h1>
        <Link to="/m/more" aria-label="내 프로필" className="w-11 h-11 flex items-center justify-center">
          <UserAvatar />
        </Link>
      </div>
    </header>
  )
}
