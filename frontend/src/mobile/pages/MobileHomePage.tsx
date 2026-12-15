/**
 * MobileHomePage
 *
 * 목적: 모바일 첫 화면(/m). 오늘 날짜, 자주 쓰는 기능 바로가기, 할일 요약을 보여준다.
 * 사용법: mobileRouteConfig에 path '' 로 등록되어 있다.
 * props: 없음
 */
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, FolderOpen, NotebookPen, ListTodo, type LucideIcon } from 'lucide-react'
import { apiClient } from '@/lib/apiClient'
import { formatDate } from '@/lib/utils'
import { useAuthStore } from '@/shared/store/authStore'
import { MOBILE_BASE_PATH } from '@/mobile/viewMode'
import type { Todo } from '@/domain/todo/types/todo'

const QUICK_ACTIONS: { label: string; to: string; icon: LucideIcon; color: string }[] = [
  { label: '사진 올리기', to: `${MOBILE_BASE_PATH}/files`, icon: FolderOpen, color: 'bg-blue-50 text-blue-600' },
  { label: '일지 쓰기', to: `${MOBILE_BASE_PATH}/diary`, icon: NotebookPen, color: 'bg-emerald-50 text-emerald-600' },
  { label: '달력', to: `${MOBILE_BASE_PATH}/calendar`, icon: CalendarDays, color: 'bg-amber-50 text-amber-600' },
]

const TODO_PREVIEW_COUNT = 5

export default function MobileHomePage() {
  const navigate = useNavigate()
  const userNm = useAuthStore((s) => s.userNm)

  // 데스크톱 HomePage와 같은 queryKey를 써서 캐시를 공유한다.
  const { data: todos, isLoading } = useQuery<Todo[]>({
    queryKey: ['todos'],
    queryFn: () => apiClient.get<Todo[]>('/todo'),
  })

  return (
    <main className="px-4 py-4 space-y-5">
      <section>
        <p className="text-sm text-gray-500">{formatDate(new Date(), true, false)}</p>
        <p className="text-lg font-bold text-gray-800">{userNm}님, 안녕하세요</p>
      </section>

      <section className="grid grid-cols-3 gap-3">
        {QUICK_ACTIONS.map(({ label, to, icon: Icon, color }) => (
          <button
            key={to}
            type="button"
            onClick={() => navigate(to)}
            className="flex flex-col items-center justify-center gap-2 h-24 rounded-2xl bg-white shadow-sm active:scale-95 transition-transform"
          >
            <span className={`w-10 h-10 rounded-full flex items-center justify-center ${color}`}>
              <Icon className="w-5 h-5" />
            </span>
            <span className="text-sm font-medium text-gray-700">{label}</span>
          </button>
        ))}
      </section>

      <section className="bg-white rounded-2xl shadow-sm p-4">
        <h2 className="flex items-center gap-2 text-sm font-bold text-gray-700 mb-3">
          <ListTodo className="w-4 h-4 text-gray-400" />
          할일 {todos && todos.length > 0 && <span className="text-blue-600">{todos.length}</span>}
        </h2>
        {isLoading && <p className="text-sm text-gray-400">불러오는 중...</p>}
        {!isLoading && (!todos || todos.length === 0) && <p className="text-sm text-gray-400">할일이 없습니다.</p>}
        <ul className="space-y-2">
          {todos?.slice(0, TODO_PREVIEW_COUNT).map((todo) => (
            <li key={todo.id} className="text-sm text-gray-700 line-clamp-2 border-l-2 border-blue-200 pl-2">
              {todo.content}
            </li>
          ))}
        </ul>
        {todos && todos.length > TODO_PREVIEW_COUNT && (
          <p className="text-xs text-gray-400 mt-2">외 {todos.length - TODO_PREVIEW_COUNT}개</p>
        )}
      </section>
    </main>
  )
}
