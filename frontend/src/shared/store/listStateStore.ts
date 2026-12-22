import { create } from 'zustand'

/**
 * listStateStore
 *
 * 1. 목적(용도):
 *    목록 화면의 검색조건·페이지 번호를 화면 키별로 메모리에 보관한다.
 *    탭 안에서 목록 → 보기/수정으로 이동하면 목록 컴포넌트가 언마운트되어 상태가 사라지므로,
 *    다시 목록으로 돌아왔을 때(어느 버튼으로 돌아오든) 이 값으로 복원한다. 새로고침하면 초기화된다.
 *
 * 2. 사용법:
 *    const saved = useListStateStore.getState().get<MyState>('movie-review')
 *    useListStateStore.getState().set('movie-review', { search, page: 3, pageSize: 10 })
 *
 * 3. API:
 *    - get<T>(key): 저장된 상태 (없으면 undefined)
 *    - set<T>(key, value): 상태 저장 (덮어쓰기)
 *    - patch<T>(key, partial): 기존 상태에 일부만 병합
 */
interface ListStateStore {
  states: Record<string, unknown>
  get: <T>(key: string) => T | undefined
  set: <T>(key: string, value: T) => void
  patch: <T extends object>(key: string, partial: Partial<T>) => void
}

export const useListStateStore = create<ListStateStore>((set, get) => ({
  states: {},
  get: <T,>(key: string) => get().states[key] as T | undefined,
  set: (key, value) => set((s) => ({ states: { ...s.states, [key]: value } })),
  patch: (key, partial) =>
    set((s) => ({ states: { ...s.states, [key]: { ...(s.states[key] as object | undefined), ...partial } } })),
}))
