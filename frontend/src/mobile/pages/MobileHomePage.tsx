/**
 * MobileHomePage
 *
 * 목적: 모바일 첫 화면(/m). 오늘 날짜, 자주 쓰는 기능 바로가기, 할일 보드(추가/수정/삭제)를 보여준다.
 * 사용법: mobileRouteConfig에 path '' 로 등록되어 있다.
 * props: 없음
 */
import { useNavigate } from 'react-router-dom'
import { CalendarDays, FolderOpen, NotebookPen, type LucideIcon } from 'lucide-react'
import { formatDate } from '@/lib/utils'
import { useAuthStore } from '@/shared/store/authStore'
import { MOBILE_BASE_PATH } from '@/mobile/viewMode'
import MTodoBoard from '@/domain/todo/mobile/MTodoBoard'
import { getLastUploadFolderId, mApNodePath } from '@/domain/apnode/mobile/mApNodePrefs'

// '사진 올리기'는 마지막으로 사진을 올린 폴더를 연다. 화면에 들어올 때마다 다시 읽도록 함수로 둔다.
const QUICK_ACTIONS: { label: string; to: () => string; icon: LucideIcon; color: string }[] = [
  { label: '사진 올리기', to: () => mApNodePath(getLastUploadFolderId()), icon: FolderOpen, color: 'bg-blue-50 text-blue-600' },
  { label: '일지 쓰기', to: () => `${MOBILE_BASE_PATH}/diary/write`, icon: NotebookPen, color: 'bg-emerald-50 text-emerald-600' },
  { label: '달력', to: () => `${MOBILE_BASE_PATH}/calendar`, icon: CalendarDays, color: 'bg-amber-50 text-amber-600' },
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

      <section className="grid grid-cols-3 gap-3">
        {QUICK_ACTIONS.map(({ label, to, icon: Icon, color }) => (
          <button
            key={label}
            type="button"
            onClick={() => navigate(to())}
            className="flex flex-col items-center justify-center gap-2 h-24 rounded-2xl bg-white shadow-sm active:scale-95 transition-transform"
          >
            <span className={`w-10 h-10 rounded-full flex items-center justify-center ${color}`}>
              <Icon className="w-5 h-5" />
            </span>
            <span className="text-sm font-medium text-gray-700">{label}</span>
          </button>
        ))}
      </section>

      <MTodoBoard />
    </main>
  )
}
