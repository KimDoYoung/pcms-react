/**
 * MMediaPlayerSheet
 *
 * 목적: 모바일 미디어관리에서 항목을 누르면 열리는 바텀시트. 바로 재생하고 다운로드/태그 복사/수정/삭제를 고른다.
 * 사용법:
 *   {selected && <MMediaPlayerSheet item={selected} onClose={...} onEdit={...} onDelete={...} />}
 * props:
 *   - item: MediaItem
 *   - onClose: () => void
 *   - onEdit: () => void, onDelete: () => void - 수정 시트/삭제 확인은 화면(MMediaListPage)이 연다
 */
import { Copy, Download, Pencil, Trash2 } from 'lucide-react'
import BottomSheet, { SheetAction } from '@/mobile/components/BottomSheet'
import { useMessage } from '@/shared/hooks/useMessage'
import { copyTextToClipboard } from '@/lib/utils'
import { mediaDownloadUrl, mediaLabel, type MediaItem } from '@/lib/mediaFile'

export default function MMediaPlayerSheet({ item, onClose, onEdit, onDelete }: {
  item: MediaItem
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const { showMessage } = useMessage()
  const url = mediaDownloadUrl(item)

  // 수백 MB를 메모리에 올리지 않도록 blob으로 받지 않고 브라우저 다운로드에 맡긴다.
  // 개발 환경은 API 주소가 달라 download 속성이 무시되므로 새 탭으로 열린다.
  function handleDownload() {
    const a = document.createElement('a')
    a.href = url
    a.download = item.orgFileName
    a.target = '_blank'
    a.rel = 'noopener'
    a.click()
  }

  async function handleCopyTag() {
    try {
      await copyTextToClipboard(`![${mediaLabel(item)}](${url})`)
      showMessage('마크다운 태그를 복사했습니다.', 'success')
    } catch {
      showMessage('복사하지 못했습니다.', 'error')
    }
  }

  return (
    <BottomSheet open onClose={onClose} title={item.orgFileName}>
      <div className="px-4 pb-2 space-y-2">
        {item.mediaType === 'AUDIO'
          ? <audio src={url} controls autoPlay className="w-full" />
          : <video src={url} controls autoPlay playsInline className="w-full max-h-[45dvh] rounded-xl bg-black" />}
        {item.description && <p className="text-sm text-gray-600 whitespace-pre-wrap break-words">{item.description}</p>}
      </div>
      <SheetAction icon={<Download />} label="다운로드" onClick={handleDownload} />
      <SheetAction icon={<Copy />} label="마크다운 태그 복사" onClick={handleCopyTag} />
      <SheetAction icon={<Pencil />} label="수정" onClick={onEdit} />
      <SheetAction icon={<Trash2 />} label="삭제" danger onClick={onDelete} />
    </BottomSheet>
  )
}
