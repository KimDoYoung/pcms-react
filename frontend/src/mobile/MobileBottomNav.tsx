/**
 * MobileBottomNav
 *
 * 목적: 모바일 화면 하단 탭바. mobileRouteConfig에서 navTab이 지정된 라우트만 순서대로 보여준다.
 *       현재 경로가 탭 경로이거나 그 하위 경로면 해당 탭을 강조한다 (예: /m/files/123 → '파일').
 * 사용법: MobileLayout 안에서 <MobileBottomNav />
 * props: 없음
 */
import { NavLink } from 'react-router-dom'
import { MOBILE_ROUTES, toMobileUrl } from '@/mobile/mobileRouteConfig'
import { cn } from '@/lib/utils'

export default function MobileBottomNav() {
  const tabs = MOBILE_ROUTES.filter((r) => r.navTab)

  return (
    <nav className="bg-white border-t border-gray-200 pb-[env(safe-area-inset-bottom)]">
      <ul className="flex">
        {tabs.map((r) => {
          const { label, icon: Icon } = r.navTab!
          return (
            <li key={r.path} className="flex-1">
              <NavLink
                to={toMobileUrl(r.path)}
                // 홈(/m)은 모든 모바일 경로의 접두어이므로 정확히 일치할 때만 활성으로 본다.
                end={r.path === ''}
                className={({ isActive }) =>
                  cn(
                    'h-14 flex flex-col items-center justify-center gap-0.5 text-[11px]',
                    isActive ? 'text-blue-600 font-semibold' : 'text-gray-500',
                  )
                }
              >
                <Icon className="w-5 h-5" />
                {label}
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
