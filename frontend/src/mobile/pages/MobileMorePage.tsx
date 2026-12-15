/**
 * MobileMorePage
 *
 * 목적: 모바일 하단 탭 '더보기' 화면(/m/more).
 *       - 아직 모바일 화면이 없는 기능을 데스크톱 메뉴 그룹 그대로 보여주고, 누르면 데스크톱 화면으로 연다
 *       - 데스크톱 화면으로 전환, 로그아웃, 버전 정보
 * 사용법: mobileRouteConfig에 path 'more' 로 등록되어 있다.
 * props: 없음
 */
import { useMemo, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, LogOut, Monitor, Settings, User } from 'lucide-react'
import { apiClient } from '@/lib/apiClient'
import { useAuthStore } from '@/shared/store/authStore'
import { getMenuGroups } from '@/shared/layout/routeConfig'
import { logout } from '@/shared/store/logout'
import { setViewMode } from '@/mobile/viewMode'

function MenuRow({ label, icon, onClick, danger }: {
  label: string
  icon?: ReactNode
  onClick: () => void
  danger?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full min-h-12 flex items-center gap-3 px-4 text-left text-sm active:bg-gray-50 ${danger ? 'text-red-500' : 'text-gray-700'}`}
    >
      {icon}
      <span className="flex-1">{label}</span>
      {!danger && <ChevronRight className="w-4 h-4 text-gray-300" />}
    </button>
  )
}

export default function MobileMorePage() {
  const navigate = useNavigate()
  const userNm = useAuthStore((s) => s.userNm)
  const menuGroups = useMemo(() => getMenuGroups(), [])

  // Toolbar와 같은 queryKey를 써서 캐시를 공유한다.
  const { data: health } = useQuery<{ version: string }>({
    queryKey: ['health'],
    queryFn: () => apiClient.get('/health'),
    staleTime: Infinity,
  })

  function switchToDesktop() {
    setViewMode('desktop')
    navigate('/')
  }

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  return (
    <main className="py-4 space-y-4">
      <section className="mx-4 bg-white rounded-2xl shadow-sm overflow-hidden divide-y divide-gray-100">
        <div className="flex items-center gap-3 px-4 py-4">
          <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold">
            {userNm?.charAt(0)}
          </div>
          <p className="text-base font-bold text-gray-800">{userNm}</p>
        </div>
        <MenuRow label="내 정보" icon={<User className="w-4 h-4 text-gray-400" />} onClick={() => navigate('/user-info')} />
        <MenuRow label="설정" icon={<Settings className="w-4 h-4 text-gray-400" />} onClick={() => navigate('/settings')} />
      </section>

      <p className="px-5 text-xs text-gray-400">아래 기능은 데스크톱 화면으로 열립니다.</p>
      {menuGroups.map((group) => (
        <section key={group.key} className="mx-4 bg-white rounded-2xl shadow-sm overflow-hidden">
          <h2 className="px-4 pt-3 pb-1 text-xs font-semibold text-gray-500">{group.label}</h2>
          <div className="divide-y divide-gray-100">
            {group.items.map((item) => (
              <MenuRow key={item.to} label={item.label} onClick={() => navigate(item.to)} />
            ))}
          </div>
        </section>
      ))}

      <section className="mx-4 bg-white rounded-2xl shadow-sm overflow-hidden divide-y divide-gray-100">
        <MenuRow label="데스크톱 화면으로 보기" icon={<Monitor className="w-4 h-4 text-gray-400" />} onClick={switchToDesktop} />
        <MenuRow label="로그아웃" icon={<LogOut className="w-4 h-4" />} onClick={handleLogout} danger />
      </section>

      {health?.version && <p className="text-center text-xs text-gray-400">PCMS ver {health.version}</p>}
    </main>
  )
}
