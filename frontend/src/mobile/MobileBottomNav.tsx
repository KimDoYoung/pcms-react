/**
 * MobileBottomNav
 *
 * 목적: 모바일 화면 하단 탭바. mobileRouteConfig에서 navTab이 지정된 라우트만 순서대로 보여준다.
 *       현재 경로의 탭을 강조하고, 맨 오른쪽에는 로그아웃 버튼을 둔다(잘못 누를 수 있어 확인 후 로그아웃).
 * 사용법: MobileLayout 안에서 <MobileBottomNav />
 * props: 없음
 */
import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { MOBILE_ROUTES, toMobileUrl } from '@/mobile/mobileRouteConfig'
import LogoutConfirm from '@/mobile/components/LogoutConfirm'
import { cn } from '@/lib/utils'

const TAB_CLASS = 'w-full h-14 flex flex-col items-center justify-center gap-0.5 text-[11px]'

export default function MobileBottomNav() {
  const tabs = MOBILE_ROUTES.filter((r) => r.navTab)
  const [confirmOpen, setConfirmOpen] = useState(false)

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
                    TAB_CLASS,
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
        <li className="flex-1">
          <button type="button" onClick={() => setConfirmOpen(true)} className={cn(TAB_CLASS, 'text-gray-500')}>
            <LogOut className="w-5 h-5" />
            로그아웃
          </button>
        </li>
      </ul>
      <LogoutConfirm open={confirmOpen} onClose={() => setConfirmOpen(false)} />
    </nav>
  )
}
