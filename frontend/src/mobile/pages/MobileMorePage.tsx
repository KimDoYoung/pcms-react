/**
 * MobileMorePage
 *
 * 목적: 모바일 하단 탭 '더보기' 화면(/m/more).
 *       - 프로필 사진 변경(사진을 누르면 시트가 열린다)
 *       - 모바일 화면(게시판, S-Note, 장비, 미디어관리, 영화감상평) 바로가기
 *       - 아직 모바일 화면이 없는 기능을 데스크톱 메뉴 그룹 그대로 보여주고, 누르면 데스크톱 화면으로 연다
 *       - 데스크톱 화면으로 전환, 로그아웃(확인 후), 버전 정보
 * 사용법: mobileRouteConfig에 path 'more' 로 등록되어 있다.
 * props: 없음
 */
import { useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera, ChevronRight, Clapperboard, Film, Image as ImageIcon, Lock, LogOut, MessageSquareText, Monitor, MonitorSmartphone, Settings, Trash2, User } from 'lucide-react'
import { useAuthStore } from '@/shared/store/authStore'
import { getMenuGroups } from '@/shared/layout/routeConfig'
import { setViewMode } from '@/mobile/viewMode'
import LogoutConfirm from '@/mobile/components/LogoutConfirm'
import BottomSheet, { SheetAction } from '@/mobile/components/BottomSheet'
import UserAvatar from '@/shared/components/UserAvatar'
import { useAppVersion } from '@/shared/hooks/useAppVersion'
import { useAvatar, useSaveAvatar } from '@/shared/hooks/useAvatar'
import { useMessage } from '@/shared/hooks/useMessage'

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

  const version = useAppVersion()
  const { showMessage } = useMessage()
  const { avatar } = useAvatar()
  const saveAvatar = useSaveAvatar()
  const [avatarSheetOpen, setAvatarSheetOpen] = useState(false)
  const [logoutOpen, setLogoutOpen] = useState(false)
  const avatarInput = useRef<HTMLInputElement>(null)

  function changeAvatar(file: File | null) {
    setAvatarSheetOpen(false)
    saveAvatar.mutate(file, {
      onSuccess: () => showMessage(file ? '프로필 사진을 바꿨습니다.' : '기본 프로필로 되돌렸습니다.', 'success'),
      onError: () => showMessage('프로필 사진을 바꾸지 못했습니다.', 'error'),
    })
  }

  function handleAvatarFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) changeAvatar(file)
  }

  function switchToDesktop() {
    setViewMode('desktop')
    navigate('/')
  }

  return (
    <main className="py-4 space-y-4">
      <section className="mx-4 bg-white rounded-2xl shadow-sm overflow-hidden divide-y divide-gray-100">
        <div className="flex items-center gap-3 px-4 py-4">
          <button type="button" onClick={() => setAvatarSheetOpen(true)} disabled={saveAvatar.isPending} aria-label="프로필 사진 바꾸기" className="relative disabled:opacity-50">
            <UserAvatar className="w-14 h-14" />
            <span className="absolute -right-1 -bottom-1 w-6 h-6 rounded-full bg-white shadow flex items-center justify-center text-gray-500">
              <Camera className="w-3.5 h-3.5" />
            </span>
          </button>
          <p className="text-base font-bold text-gray-800">{userNm}</p>
        </div>
        <MenuRow label="내 정보" icon={<User className="w-4 h-4 text-gray-400" />} onClick={() => navigate('/user-info')} />
        <MenuRow label="설정" icon={<Settings className="w-4 h-4 text-gray-400" />} onClick={() => navigate('/settings')} />
      </section>

      <section className="mx-4 bg-white rounded-2xl shadow-sm overflow-hidden divide-y divide-gray-100">
        <MenuRow label="게시판" icon={<MessageSquareText className="w-4 h-4 text-indigo-500" />} onClick={() => navigate('/m/board')} />
        <MenuRow label="S-Note" icon={<Lock className="w-4 h-4 text-rose-500" />} onClick={() => navigate('/m/snote')} />
        <MenuRow label="장비" icon={<MonitorSmartphone className="w-4 h-4 text-cyan-500" />} onClick={() => navigate('/m/jangbi')} />
        <MenuRow label="미디어관리" icon={<Film className="w-4 h-4 text-violet-500" />} onClick={() => navigate('/m/media')} />
        <MenuRow label="영화감상평" icon={<Clapperboard className="w-4 h-4 text-orange-500" />} onClick={() => navigate('/m/movie-review')} />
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
        <MenuRow label="로그아웃" icon={<LogOut className="w-4 h-4" />} onClick={() => setLogoutOpen(true)} danger />
      </section>

      {version && <p className="text-center text-xs text-gray-400">PCMS ver {version}</p>}

      <input ref={avatarInput} type="file" accept="image/*" hidden onChange={handleAvatarFile} />
      <BottomSheet open={avatarSheetOpen} onClose={() => setAvatarSheetOpen(false)} title="프로필 사진">
        <SheetAction icon={<ImageIcon />} label="사진 고르기" onClick={() => avatarInput.current?.click()} />
        {avatar && <SheetAction icon={<Trash2 />} label="기본으로 되돌리기" danger onClick={() => changeAvatar(null)} />}
      </BottomSheet>
      <LogoutConfirm open={logoutOpen} onClose={() => setLogoutOpen(false)} />
    </main>
  )
}
