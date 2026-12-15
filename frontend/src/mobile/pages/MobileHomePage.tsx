/**
 * MobileHomePage
 *
 * 목적: 모바일 첫 화면(/m). 오늘 날짜, 자주 쓰는 기능 바로가기, 할일 보드(추가/수정/삭제)를 보여준다.
 * 사용법: mobileRouteConfig에 path '' 로 등록되어 있다.
 * props: 없음
 */
import { useNavigate } from 'react-router-dom'
import { CalendarDays, Clapperboard, Film, FolderOpen, Lock, MessageSquareText, MonitorSmartphone, NotebookPen, type LucideIcon } from 'lucide-react'
import { formatDate } from '@/lib/utils'
import { useAuthStore } from '@/shared/store/authStore'
import { MOBILE_BASE_PATH } from '@/mobile/viewMode'
import QuickMenu from '@/mobile/components/QuickMenu'
import MTodoBoard from '@/domain/todo/mobile/MTodoBoard'
import { getLastUploadFolderId, mApNodePath } from '@/domain/apnode/mobile/mApNodePrefs'

// '파일 관리'는 마지막으로 사진을 올린 폴더를 연다. 화면에 들어올 때마다 다시 읽도록 함수로 둔다.
const QUICK_ACTIONS: { label: string; to: () => string; icon: LucideIcon; color: string }[] = [
  { label: '파일 관리', to: () => mApNodePath(getLastUploadFolderId()), icon: FolderOpen, color: 'bg-blue-50 text-blue-600' },
  { label: '일지 쓰기', to: () => `${MOBILE_BASE_PATH}/diary/write`, icon: NotebookPen, color: 'bg-emerald-50 text-emerald-600' },
  { label: '달력', to: () => `${MOBILE_BASE_PATH}/calendar`, icon: CalendarDays, color: 'bg-amber-50 text-amber-600' },
  { label: '게시판', to: () => `${MOBILE_BASE_PATH}/board`, icon: MessageSquareText, color: 'bg-indigo-50 text-indigo-600' },
  { label: 'S-Note', to: () => `${MOBILE_BASE_PATH}/snote`, icon: Lock, color: 'bg-rose-50 text-rose-600' },
  { label: '장비', to: () => `${MOBILE_BASE_PATH}/jangbi`, icon: MonitorSmartphone, color: 'bg-cyan-50 text-cyan-600' },
  { label: '미디어관리', to: () => `${MOBILE_BASE_PATH}/media`, icon: Film, color: 'bg-violet-50 text-violet-600' },
  { label: '영화감상평', to: () => `${MOBILE_BASE_PATH}/movie-review`, icon: Clapperboard, color: 'bg-orange-50 text-orange-600' },
]

export default function MobileHomePage() {
  const navigate = useNavigate()
  const userNm = useAuthStore((s) => s.userNm)

  return (
    <main className="px-4 py-4 space-y-5">
      <section>
        <p className="text-sm text-gray-500">{formatDate(new Date(), true, false)}</p>
        <p className="text-lg font-bold text-gray-800">{userNm}님, 안녕하세요</p>
      </section>

      <QuickMenu items={QUICK_ACTIONS.map(({ to, ...item }) => ({ ...item, onClick: () => navigate(to()) }))} />

      <MTodoBoard />
    </main>
  )
}
