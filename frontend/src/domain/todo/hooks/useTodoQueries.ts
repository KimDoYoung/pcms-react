/**
 * 목적: 할일(todo) 조회/추가/수정/삭제 훅. 데스크톱과 모바일 화면이 함께 쓴다.
 *       queryKey는 todoKeys로만 만들어, 어느 화면에서 바꿔도 같은 캐시가 갱신되게 한다.
 * 사용법:
 *   const { data: todos } = useTodos()
 *   const addTodos = useAddTodos();       addTodos.mutate(['할일1', '할일2'])
 *   const updateTodo = useUpdateTodo();   updateTodo.mutate({ id, content })
 *   const deleteTodo = useDeleteTodo();   deleteTodo.mutate(id)
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'
import type { Todo } from '@/domain/todo/types/todo'

// 데스크톱 HomePage/TodoAddModal이 쓰는 ['todos']와 같은 키를 유지한다.
export const todoKeys = {
  all: ['todos'] as const,
}

export const TODO_MAX_LENGTH = 300

export function useTodos() {
  return useQuery<Todo[]>({
    queryKey: todoKeys.all,
    queryFn: () => apiClient.get<Todo[]>('/todo'),
  })
}

function useInvalidateTodos() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: todoKeys.all })
}

export function useAddTodos() {
  const invalidate = useInvalidateTodos()
  return useMutation({
    mutationFn: (contents: string[]) => apiClient.post<Todo[]>('/todo', { contents }),
    onSuccess: invalidate,
  })
}

export function useUpdateTodo() {
  const invalidate = useInvalidateTodos()
  return useMutation({
    mutationFn: ({ id, content }: { id: number; content: string }) => apiClient.put<Todo>(`/todo/${id}`, { content }),
    onSuccess: invalidate,
  })
}

export function useDeleteTodo() {
  const invalidate = useInvalidateTodos()
  return useMutation({
    mutationFn: (id: number) => apiClient.delete(`/todo/${id}`),
    onSuccess: invalidate,
  })
}
