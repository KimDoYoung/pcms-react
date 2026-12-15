/**
 * MTodoBoard
 *
 * 목적: 모바일 홈의 할일 보드. 할일을 색깔 박스 격자로 보여주고,
 *       박스를 누르면 수정/삭제, 마지막 '+' 박스를 누르면 추가 다이얼로그(MTodoEditDialog)를 연다.
 *       글자는 짧을수록 크게 보여 박스를 채운다.
 *       화면 폭에 따라 한 줄 개수와 박스·글자 크기가 달라진다:
 *       핸드폰 2개 / 태블릿 세로(640px 이상) 3개 / 태블릿 가로(1024px 이상) 5개
 * 사용법: <MTodoBoard />
 * props: 없음
 */
import { useState } from 'react'
import { ListTodo, Plus } from 'lucide-react'
import { formatDate } from '@/lib/utils'
import { useTodos } from '@/domain/todo/hooks/useTodoQueries'
import MTodoEditDialog from '@/domain/todo/mobile/MTodoEditDialog'
import type { Todo } from '@/domain/todo/types/todo'

// 데스크톱 TodoCard와 같은 노랑/분홍 메모지 느낌을 번갈아 쓴다.
const BOX_COLORS = [
  'bg-gradient-to-br from-yellow-50 to-[#fff8c9] border-yellow-200 before:from-yellow-300 before:to-amber-400',
  'bg-gradient-to-br from-pink-50 to-[#fff0f5] border-pink-200 before:from-pink-300 before:to-rose-400',
]

function textSize(content: string) {
  if (content.length <= 12) return 'text-[28px] sm:text-[34px]'
  if (content.length <= 30) return 'text-2xl sm:text-3xl'
  if (content.length <= 60) return 'text-xl sm:text-2xl'
  return 'text-base sm:text-lg'
}

type DialogTarget = { todo?: Todo }

export default function MTodoBoard() {
  const { data: todos, isLoading, isError } = useTodos()
  const [target, setTarget] = useState<DialogTarget | null>(null)

  return (
    <section>
      <h2 className="flex items-center gap-2 text-sm font-bold text-gray-700 mb-3">
        <ListTodo className="w-4 h-4 text-gray-400" />
        할일 {todos && todos.length > 0 && <span className="text-blue-600">{todos.length}</span>}
      </h2>
      {isLoading && <p className="text-sm text-gray-400">불러오는 중...</p>}
      {isError && <p className="text-sm text-red-500">할일을 불러오지 못했습니다.</p>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
        {todos?.map((todo, i) => (
          <button
            key={todo.id}
            type="button"
            onClick={() => setTarget({ todo })}
            className={`relative overflow-hidden min-h-36 sm:min-h-44 lg:min-h-48 rounded-2xl border p-3 pt-4 flex flex-col text-left shadow-sm active:scale-95 transition-transform before:absolute before:inset-x-0 before:top-0 before:h-1.5 before:bg-gradient-to-r ${BOX_COLORS[i % BOX_COLORS.length]}`}
          >
            <span className="text-xs text-gray-500">{formatDate(todo.createdAt)}</span>
            <span className="flex-1 w-full flex items-center justify-center py-1">
              <span className={`line-clamp-5 text-center font-semibold leading-tight text-blue-800 break-keep [overflow-wrap:anywhere] ${textSize(todo.content)}`}>
                {todo.content}
              </span>
            </span>
          </button>
        ))}

        {!isLoading && !isError && (
          <button
            type="button"
            onClick={() => setTarget({})}
            className="min-h-36 sm:min-h-44 lg:min-h-48 rounded-2xl border-2 border-dashed border-gray-300 bg-white/60 flex flex-col items-center justify-center gap-2 text-gray-400 active:scale-95 transition-transform"
            aria-label="할일 추가"
          >
            <span className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
              <Plus className="w-6 h-6" />
            </span>
            <span className="text-base font-semibold">할일 추가</span>
          </button>
        )}
      </div>

      {target && <MTodoEditDialog key={target.todo?.id ?? 'new'} todo={target.todo} onClose={() => setTarget(null)} />}
    </section>
  )
}
