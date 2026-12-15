/**
 * MSpecialDaySheet
 *
 * 목적: 모바일 달력에서 개인 일정(S: 특정 날짜 하루) 추가/수정/삭제 시트.
 *       데스크톱 SpecialDayFormDialog의 모바일판으로, 같은 API(/calendar/my)와 색상표(EVENT_COLORS)를 쓴다.
 * 사용법:
 *   <MSpecialDaySheet open={open} onClose={...} ymd="20261215" />                 // 추가
 *   <MSpecialDaySheet open={open} onClose={...} ymd="20261215" target={event} />  // 수정·삭제
 * props:
 *   - open: boolean, onClose: () => void
 *   - ymd: string - 일정 날짜 (yyyyMMdd)
 *   - target?: CalendarEvent | null - 수정할 일정. 있으면 수정 모드(삭제 버튼 표시)
 */
import { useState } from 'react'
import { Check } from 'lucide-react'
import BottomSheet from '@/mobile/components/BottomSheet'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'
import { useMessage } from '@/shared/hooks/useMessage'
import { cn, formatDate } from '@/lib/utils'
import { DEFAULT_COLOR, EVENT_COLORS } from '@/domain/calendar/component/eventColors'
import { eventNumericId, useDeleteSpecialDay, useSaveSpecialDay } from '@/domain/calendar/hooks/useCalendarQueries'
import type { CalendarEvent } from '@/domain/calendar/types/calendar'

interface Props {
  open: boolean
  onClose: () => void
  ymd: string
  target?: CalendarEvent | null
}

/** 열릴 때마다 입력값을 새로 잡도록, 시트 본문을 open일 때만 마운트한다. */
export default function MSpecialDaySheet({ open, onClose, ymd, target }: Props) {
  return (
    <BottomSheet open={open} onClose={onClose} title={`${target ? '일정 수정' : '일정 추가'} · ${formatDate(ymd)}`}>
      {open && <SpecialDayForm ymd={ymd} target={target ?? null} onDone={onClose} />}
    </BottomSheet>
  )
}

function SpecialDayForm({ ymd, target, onDone }: { ymd: string; target: CalendarEvent | null; onDone: () => void }) {
  const { showMessage } = useMessage()
  const save = useSaveSpecialDay()
  const remove = useDeleteSpecialDay()
  const [content, setContent] = useState(target?.content ?? '')
  const [color, setColor] = useState(target?.color ?? DEFAULT_COLOR)
  const [confirmDelete, setConfirmDelete] = useState(false)

  function handleSave() {
    if (!content.trim()) {
      showMessage('내용을 입력해 주세요.', 'warning')
      return
    }
    save.mutate(
      { id: target ? eventNumericId(target) : undefined, ymd, content: content.trim(), color },
      {
        onSuccess: () => { showMessage(target ? '수정했습니다.' : '추가했습니다.', 'success'); onDone() },
        onError: () => showMessage('저장하지 못했습니다.', 'error'),
      },
    )
  }

  function handleDelete() {
    if (!target) return
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    remove.mutate(eventNumericId(target), {
      onSuccess: () => { showMessage('삭제했습니다.', 'success'); onDone() },
      onError: () => showMessage('삭제하지 못했습니다.', 'error'),
    })
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); handleSave() }} className="px-4 pb-4 space-y-4">
      <Input
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="일정 내용"
        autoFocus
        enterKeyHint="done"
        className="h-12 text-base"
      />
      <div className="grid grid-cols-6 gap-3 justify-items-center">
        {EVENT_COLORS.map((c) => (
          <button
            key={c.name}
            type="button"
            onClick={() => setColor(c.name)}
            aria-label={c.name}
            className={cn('w-9 h-9 rounded-full flex items-center justify-center text-white', c.dot, color === c.name && 'ring-2 ring-offset-2 ring-gray-500')}
          >
            {color === c.name && <Check className="w-4 h-4" />}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        {target && (
          <Button type="button" variant={confirmDelete ? 'destructive' : 'outline'} className={cn('h-11', !confirmDelete && 'text-red-500')} onClick={handleDelete} disabled={remove.isPending}>
            {confirmDelete ? '정말 삭제' : '삭제'}
          </Button>
        )}
        <Button type="submit" className="h-11 flex-1" disabled={save.isPending}>{target ? '수정' : '추가'}</Button>
      </div>
    </form>
  )
}
