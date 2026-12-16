import { create } from 'zustand'

interface EditorUploadStore {
  /** 진행 중인 에디터 본문 이미지 업로드 수 */
  pendingCount: number
  begin: () => void
  end: () => void
}

export const useEditorUploadStore = create<EditorUploadStore>((set) => ({
  pendingCount: 0,
  begin: () => set((state) => ({ pendingCount: state.pendingCount + 1 })),
  end: () => set((state) => ({ pendingCount: Math.max(0, state.pendingCount - 1) })),
}))
