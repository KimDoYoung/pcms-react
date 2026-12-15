/**
 * BottomSheet / SheetAction
 *
 * 목적: 모바일 화면 아래에서 올라오는 시트. 동작 목록, 업로드 진행 상황, 폴더 고르기 등에 쓴다.
 *       Radix Dialog 위에 만들어 포커스 가두기, 바깥 탭/뒤로가기(Esc)로 닫기가 그대로 동작한다.
 * 사용법:
 *   <BottomSheet open={open} onClose={() => setOpen(false)} title="사진 올리기">
 *     <SheetAction icon={<Camera />} label="사진 찍기" onClick={...} />
 *     <SheetAction icon={<Trash2 />} label="삭제" danger onClick={...} />
 *   </BottomSheet>
 * props (BottomSheet):
 *   - open: boolean - 열림 여부
 *   - onClose: () => void - 닫기 콜백
 *   - title?: ReactNode - 상단 제목 (없으면 숨김, 화면읽기용 제목은 'sheet')
 *   - footer?: ReactNode - 하단 고정 영역 (버튼 등). 본문만 스크롤된다
 *   - children: ReactNode - 본문
 * props (SheetAction):
 *   - icon?: ReactNode, label: string, onClick: () => void
 *   - danger?: boolean - 빨간색(삭제 등), disabled?: boolean
 */
import type { ReactNode } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

interface Props {
  open: boolean
  onClose: () => void
  title?: ReactNode
  footer?: ReactNode
  children: ReactNode
}

export default function BottomSheet({ open, onClose, title, footer, children }: Props) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] flex flex-col rounded-t-2xl bg-white shadow-xl outline-none pb-[env(safe-area-inset-bottom)] data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom duration-200"
        >
          <div className="mx-auto mt-2 mb-1 h-1.5 w-10 rounded-full bg-gray-300" />
          <DialogPrimitive.Title className={cn('px-5 pt-1 pb-2 text-base font-bold text-gray-800 truncate', !title && 'sr-only')}>
            {title ?? 'sheet'}
          </DialogPrimitive.Title>
          <div className="flex-1 overflow-y-auto pb-2">{children}</div>
          {footer && <div className="border-t border-gray-100 px-4 py-3">{footer}</div>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

export function SheetAction({ icon, label, onClick, danger, disabled }: {
  icon?: ReactNode
  label: string
  onClick: () => void
  danger?: boolean
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'w-full min-h-12 flex items-center gap-4 px-5 text-left text-[15px] active:bg-gray-100 disabled:opacity-40 [&_svg]:w-5 [&_svg]:h-5',
        danger ? 'text-red-500' : 'text-gray-700 [&_svg]:text-gray-500',
      )}
    >
      {icon}
      <span className="flex-1 truncate">{label}</span>
    </button>
  )
}
