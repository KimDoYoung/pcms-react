/**
 * 목적: 여러 파일을 동시에 몇 개씩 나눠 올리고, 파일별 진행률/성공/실패를 관리하는 범용 업로드 큐 훅.
 *       실제 업로드 방법(upload 함수)은 호출부가 넘기므로 ApNode, 첨부파일 등 어디서나 쓸 수 있다.
 * 사용법:
 *   const queue = useFileUploadQueue({
 *     upload: (file, onProgress) => uploadApNodeFile(file, folderId, onProgress),
 *     onFinished: ({ done, failed }) => showMessage(`${done}개 완료`),
 *   })
 *   queue.add(files); queue.start()        // 실패한 것만 다시: queue.start() 를 다시 호출
 * 인자:
 *   - upload: (file, onProgress(0~100)) => Promise<unknown> - 파일 하나를 올리는 함수
 *   - concurrency?: number - 동시에 올릴 개수 (기본 2)
 *   - onFinished?: ({ done, failed }) => void - 한 번의 start()가 끝났을 때 호출
 * 반환: items, isUploading, add, remove, clear, start
 *   - 이미지 파일은 item.previewUrl(object URL)을 만들어 두고, remove/clear 때 해제한다
 */
import { useCallback, useRef, useState } from 'react'
import { getUploadErrorMessage } from '@/shared/upload/uploadFile'

export type UploadStatus = 'pending' | 'uploading' | 'done' | 'error'

export interface UploadItem {
  id: string
  file: File
  status: UploadStatus
  progress: number
  error?: string
  previewUrl?: string
}

interface Options {
  upload: (file: File, onProgress: (percent: number) => void) => Promise<unknown>
  concurrency?: number
  onFinished?: (result: { done: number; failed: number }) => void
}

let seq = 0

export function useFileUploadQueue({ upload, concurrency = 2, onFinished }: Options) {
  const [items, setItems] = useState<UploadItem[]>([])
  const [isUploading, setIsUploading] = useState(false)
  // 비동기 작업자들이 항상 최신 목록을 보도록 ref를 원본으로 두고, 바뀔 때마다 state로 복사해 화면을 갱신한다.
  const itemsRef = useRef<UploadItem[]>([])

  const commit = useCallback((next: UploadItem[]) => {
    itemsRef.current = next
    setItems(next)
  }, [])

  const patch = useCallback((id: string, changes: Partial<UploadItem>) => {
    commit(itemsRef.current.map((it) => (it.id === id ? { ...it, ...changes } : it)))
  }, [commit])

  const add = useCallback((files: File[]) => {
    const added = files.map((file) => ({
      id: `u${++seq}`,
      file,
      status: 'pending' as const,
      progress: 0,
      previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
    }))
    commit([...itemsRef.current, ...added])
  }, [commit])

  const remove = useCallback((id: string) => {
    const target = itemsRef.current.find((it) => it.id === id)
    if (!target || target.status === 'uploading') return
    if (target.previewUrl) URL.revokeObjectURL(target.previewUrl)
    commit(itemsRef.current.filter((it) => it.id !== id))
  }, [commit])

  const clear = useCallback(() => {
    itemsRef.current.forEach((it) => it.previewUrl && URL.revokeObjectURL(it.previewUrl))
    commit([])
  }, [commit])

  const start = useCallback(async () => {
    const targets = itemsRef.current.filter((it) => it.status === 'pending' || it.status === 'error')
    if (targets.length === 0) return
    targets.forEach((it) => patch(it.id, { status: 'pending', progress: 0, error: undefined }))
    setIsUploading(true)

    const waiting = [...targets]
    let done = 0
    let failed = 0
    const worker = async () => {
      for (let it = waiting.shift(); it; it = waiting.shift()) {
        const id = it.id
        patch(id, { status: 'uploading' })
        try {
          await upload(it.file, (percent) => patch(id, { progress: percent }))
          patch(id, { status: 'done', progress: 100 })
          done++
        } catch (err) {
          patch(id, { status: 'error', error: getUploadErrorMessage(err) })
          failed++
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, worker))

    setIsUploading(false)
    onFinished?.({ done, failed })
  }, [patch, upload, concurrency, onFinished])

  return { items, isUploading, add, remove, clear, start }
}
