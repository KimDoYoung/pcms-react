/**
 * MApNodeUploadSheet
 *
 * 목적: 모바일 파일관리에서 고른 파일 목록을 보여주고 올리는 바텀시트.
 *       파일별 썸네일/크기/진행률/실패 사유를 보여주고, 실패한 것만 다시 올릴 수 있다.
 *       올리는 중에는 닫히지 않는다.
 * 사용법:
 *   const queue = useFileUploadQueue({ upload: ... })
 *   <MApNodeUploadSheet open={open} folderName="여행" queue={queue} onClose={() => { queue.clear(); setOpen(false) }} />
 * props:
 *   - open: boolean
 *   - folderName: string - 올릴 폴더 이름 (안내용)
 *   - queue: ReturnType<typeof useFileUploadQueue> - 업로드 큐
 *   - onClose: () => void - 닫기 (올리는 중에는 호출되지 않음)
 */
import { CheckCircle2, File as FileIcon, Loader2, AlertCircle, X } from 'lucide-react'
import BottomSheet from '@/mobile/components/BottomSheet'
import { Button } from '@/shared/components/ui/button'
import { formatFileSize } from '@/lib/utils'
import type { UploadItem, useFileUploadQueue } from '@/shared/upload/useFileUploadQueue'

interface Props {
  open: boolean
  folderName: string
  queue: ReturnType<typeof useFileUploadQueue>
  onClose: () => void
}

function UploadRow({ item, onRemove }: { item: UploadItem; onRemove?: () => void }) {
  return (
    <li className="flex items-center gap-3 px-4 py-2">
      <div className="w-12 h-12 shrink-0 rounded-lg bg-gray-100 overflow-hidden flex items-center justify-center">
        {item.previewUrl ? (
          // HEIC처럼 브라우저가 못 그리는 이미지는 숨기고 바탕의 아이콘 자리만 남긴다.
          <img src={item.previewUrl} alt="" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none' }} />
        ) : (
          <FileIcon className="w-5 h-5 text-gray-400" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-gray-800 truncate">{item.file.name}</p>
        {item.status === 'uploading' ? (
          <div className="mt-1.5 h-1.5 rounded-full bg-gray-100 overflow-hidden">
            <div className="h-full bg-blue-500 transition-[width]" style={{ width: `${item.progress}%` }} />
          </div>
        ) : (
          <p className={`text-xs ${item.status === 'error' ? 'text-red-500' : 'text-gray-400'}`}>
            {item.status === 'error' ? item.error : formatFileSize(item.file.size)}
          </p>
        )}
      </div>
      <div className="w-8 flex justify-center">
        {item.status === 'uploading' && <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />}
        {item.status === 'done' && <CheckCircle2 className="w-5 h-5 text-green-500" />}
        {item.status === 'error' && <AlertCircle className="w-5 h-5 text-red-500" />}
        {item.status === 'pending' && onRemove && (
          <button type="button" onClick={onRemove} className="w-8 h-8 flex items-center justify-center rounded-full text-gray-400 active:bg-gray-100" aria-label="빼기">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </li>
  )
}

export default function MApNodeUploadSheet({ open, folderName, queue, onClose }: Props) {
  const { items, isUploading } = queue
  const pending = items.filter((it) => it.status === 'pending').length
  const failed = items.filter((it) => it.status === 'error').length
  const done = items.filter((it) => it.status === 'done').length
  const finished = !isUploading && pending === 0 && items.length > 0

  let footer
  if (isUploading) {
    footer = <Button className="w-full h-11" disabled><Loader2 className="w-4 h-4 mr-2 animate-spin" />올리는 중... ({done}/{items.length})</Button>
  } else if (pending > 0) {
    footer = <Button className="w-full h-11" onClick={queue.start}>{pending}개 올리기</Button>
  } else if (failed > 0) {
    footer = (
      <div className="flex gap-2">
        <Button variant="outline" className="h-11 flex-1" onClick={onClose}>닫기</Button>
        <Button className="h-11 flex-1" onClick={queue.start}>실패한 {failed}개 다시 올리기</Button>
      </div>
    )
  } else {
    footer = <Button variant="outline" className="w-full h-11" onClick={onClose}>닫기</Button>
  }

  return (
    <BottomSheet
      open={open}
      onClose={() => { if (!isUploading) onClose() }}
      title={
        <span className="flex flex-col">
          <span>{finished && failed === 0 ? '올리기 완료' : '파일 올리기'}</span>
          <span className="text-xs font-normal text-gray-400 truncate">'{folderName}' 폴더에 올립니다</span>
        </span>
      }
      footer={footer}
    >
      <ul>
        {items.map((it) => (
          <UploadRow key={it.id} item={it} onRemove={isUploading ? undefined : () => queue.remove(it.id)} />
        ))}
      </ul>
    </BottomSheet>
  )
}
