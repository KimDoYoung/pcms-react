/**
 * MobileConfirm
 *
 * 목적: 모바일 화면의 예/아니오 확인창(삭제 확인, 저장 안 한 글 나가기 확인 등).
 * 사용법:
 *   <MobileConfirm open={open} title="게시글 삭제" description="삭제할까요?" confirmLabel="삭제"
 *     onConfirm={handleDelete} onCancel={() => setOpen(false)} />
 *   나가기 확인은 useLeaveGuard가 주는 값을 그대로 넘긴다: <MobileConfirm {...guard.confirm} />
 * props:
 *   - open: boolean, title: string, description: string
 *   - confirmLabel: string - 실행 버튼(빨간색), cancelLabel?: string - 기본 '취소'
 *   - pending?: boolean - 처리 중이면 실행 버튼 비활성
 *   - onConfirm: () => void, onCancel: () => void
 */
import { Button } from '@/shared/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog'

export interface MobileConfirmProps {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  pending?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export default function MobileConfirm({ open, title, description, confirmLabel, cancelLabel = '취소', pending, onConfirm, onCancel }: MobileConfirmProps) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onCancel()}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="break-words">{description}</DialogDescription>
        </DialogHeader>
        <div className="flex gap-2">
          <Button variant="outline" className="h-11 flex-1" onClick={onCancel}>{cancelLabel}</Button>
          <Button variant="destructive" className="h-11 flex-1" onClick={onConfirm} disabled={pending}>{confirmLabel}</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
