/**
 * MTodoEditDialog
 *
 * 목적: 모바일 할일 추가/수정/삭제 다이얼로그.
 *       - 추가: todo 없이 열면 입력창 하나. 한 줄에 하나씩 쓰면 여러 개를 한 번에 추가한다
 *       - 수정/삭제: todo를 넘기면 내용을 고치거나 지운다. 삭제는 한 번 더 확인한다
 * 사용법:
 *   {target && (
 *     <MTodoEditDialog key={target.todo?.id ?? 'new'} todo={target.todo} onClose={() => setTarget(null)} />
 *   )}
 *   열 때마다 key를 바꿔 마운트해야 입력값이 todo 기준으로 초기화된다.
 * props:
 *   - todo?: Todo - 수정할 할일. 없으면 추가 모드
 *   - onClose: () => void - 닫기 콜백 (저장/삭제 성공 시에도 호출)
 */
import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog'
import { Textarea } from '@/shared/components/ui/textarea'
import { Button } from '@/shared/components/ui/button'
import { useMessage } from '@/shared/hooks/useMessage'
import { formatDate } from '@/lib/utils'
import { TODO_MAX_LENGTH, useAddTodos, useDeleteTodo, useUpdateTodo } from '@/domain/todo/hooks/useTodoQueries'
import type { Todo } from '@/domain/todo/types/todo'

interface Props {
  todo?: Todo
  onClose: () => void
}

export default function MTodoEditDialog({ todo, onClose }: Props) {
  const isEdit = !!todo
  const [content, setContent] = useState(todo?.content ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const { showMessage } = useMessage()
  const addTodos = useAddTodos()
  const updateTodo = useUpdateTodo()
  const deleteTodo = useDeleteTodo()
  const isPending = addTodos.isPending || updateTodo.isPending || deleteTodo.isPending

  const lines = content.split('\n').map((v) => v.trim()).filter(Boolean)
  const tooLong = isEdit ? content.trim().length > TODO_MAX_LENGTH : lines.some((v) => v.length > TODO_MAX_LENGTH)

  function handleSave() {
    if (lines.length === 0 || tooLong) return
    if (isEdit) {
      updateTodo.mutate(
        { id: todo.id, content: content.trim() },
        {
          onSuccess: () => { showMessage('수정했습니다.', 'success'); onClose() },
          onError: () => showMessage('수정하지 못했습니다.', 'error'),
        },
      )
    } else {
      addTodos.mutate(lines, {
        onSuccess: () => { showMessage(`${lines.length}개를 추가했습니다.`, 'success'); onClose() },
        onError: () => showMessage('추가하지 못했습니다.', 'error'),
      })
    }
  }

  function handleDelete() {
    if (!todo) return
    deleteTodo.mutate(todo.id, {
      onSuccess: () => { showMessage('삭제했습니다.', 'success'); onClose() },
      onError: () => showMessage('삭제하지 못했습니다.', 'error'),
    })
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle>{isEdit ? '할일 수정' : '할일 추가'}</DialogTitle>
          <DialogDescription>
            {isEdit ? formatDate(todo.createdAt) : '한 줄에 하나씩 쓰면 여러 개가 추가됩니다.'}
          </DialogDescription>
        </DialogHeader>

        <Textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={5}
          autoFocus
          // iOS는 16px 미만 입력창에 포커스하면 화면을 확대하므로 text-base를 유지한다.
          className="text-base"
          placeholder={isEdit ? '' : '우유 사기\n은행 가기'}
        />
        {tooLong && <p className="text-xs text-red-500">한 항목은 {TODO_MAX_LENGTH}자 이내로 입력해 주세요.</p>}

        {confirmDelete ? (
          <div className="flex items-center gap-2">
            <p className="flex-1 text-sm text-red-600">삭제할까요?</p>
            <Button variant="outline" className="h-11" onClick={() => setConfirmDelete(false)} disabled={isPending}>
              취소
            </Button>
            <Button variant="destructive" className="h-11" onClick={handleDelete} disabled={isPending}>
              삭제
            </Button>
          </div>
        ) : (
          <div className="flex gap-2">
            {isEdit && (
              <Button variant="outline" className="h-11 text-red-500" onClick={() => setConfirmDelete(true)} disabled={isPending}>
                삭제
              </Button>
            )}
            <Button variant="outline" className="h-11 flex-1" onClick={onClose} disabled={isPending}>
              취소
            </Button>
            <Button className="h-11 flex-1" onClick={handleSave} disabled={isPending || lines.length === 0 || tooLong}>
              {isEdit ? '수정' : '추가'}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
