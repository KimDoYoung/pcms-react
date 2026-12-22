/**
 * 1. 목적(용도):
 *    이미지 에디터에서 이미지 주소(URL)를 입력받아 그 이미지로 편집을 시작하기 위한 다이얼로그.
 *    PCMS 에디터 이미지(/editor-images/...)를 열면 편집 후 '원본에 덮어쓰기'로 같은 파일에 저장할 수 있다.
 *
 * 2. 사용법:
 *    <ImageUrlDialog
 *      open={urlOpen}
 *      onClose={() => setUrlOpen(false)}
 *      onOpen={async (url) => { await openImageUrl(url) }}
 *    />
 *
 * 3. props:
 *    - open: boolean - 다이얼로그 표시 여부
 *    - onClose: () => void - 닫기 콜백 (열기 성공 후에도 호출됨)
 *    - onOpen: (url: string) => Promise<boolean> - 입력한 URL로 이미지 열기. 성공 시 true (실패 메시지는 호출 측이 표시)
 */
import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'

interface Props {
  open: boolean
  onClose: () => void
  onOpen: (url: string) => Promise<boolean>
}

export default function ImageUrlDialog({ open, onClose, onOpen }: Props) {
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const trimmed = url.trim()
  const valid = /^(https?:\/\/|data:image\/)/.test(trimmed)

  async function handleOpen() {
    if (!valid || loading) return
    setLoading(true)
    try {
      if (await onOpen(trimmed)) {
        setUrl('')
        onClose()
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>URL로 이미지 열기</DialogTitle>
        </DialogHeader>
        <div className="space-y-2 py-1 text-sm">
          <Input
            autoFocus
            placeholder="https://.../image.png"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && handleOpen()}
          />
          <p className="text-xs text-gray-400 leading-relaxed">
            일지·게시판 등에 올린 이미지 주소를 열면, 편집 후 <b>원본에 덮어쓰기</b>로 같은 파일명에 저장되어 글 속 이미지가 바로 바뀝니다.
            외부 사이트 이미지는 새 이미지로 열립니다.
          </p>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={loading}>취소</Button>
          <Button size="sm" onClick={handleOpen} disabled={!valid || loading}>
            {loading && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />} 열기
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
