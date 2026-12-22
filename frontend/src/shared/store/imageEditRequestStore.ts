import { create } from 'zustand'

/**
 * imageEditRequestStore
 *
 * 1. 목적(용도):
 *    에디터(HTML/Markdown) 우클릭 메뉴의 '이미지편집기에서 편집'이 이미지편집기 탭에 열 이미지 주소를 넘기는 통로.
 *    이미지편집기 탭은 이미 마운트되어 있을 수도(숨은 탭) 새로 열릴 수도 있으므로 URL 파라미터 대신 스토어로 전달한다.
 *
 * 2. 사용법:
 *    요청:  useImageEditRequestStore.getState().request(url); navigate('/image-editor')
 *    처리:  const req = useImageEditRequestStore((s) => s.pending)
 *           useEffect(() => { if (req) { open(req.url); useImageEditRequestStore.getState().clear() } }, [req])
 */
interface ImageEditRequestStore {
  pending: { url: string; at: number } | null
  request: (url: string) => void
  clear: () => void
}

export const useImageEditRequestStore = create<ImageEditRequestStore>((set) => ({
  pending: null,
  request: (url) => set({ pending: { url, at: Date.now() } }),
  clear: () => set({ pending: null }),
}))
