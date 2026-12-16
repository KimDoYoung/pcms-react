/**
 * MCalendarDayCell
 *
 * 목적: 모바일 달력의 날짜 한 칸. 화면 크기에 따라 CSS만으로 모양이 바뀐다.
 *       - 핸드폰: 날짜 + 점(일지·일정·습관) + 공휴일 이름
 *       - 탭(tablet variant, index.css): 데스크톱 달력처럼 절기·공휴일·일정·습관·일지 제목까지 칸 안에 표시
 *       칸을 한 번 누르면 그 날을 고르고 두 번 누르면 일지로 가며(판정은 부모가 한다), 탭에서 개인 일정(S)을 누르면 바로 수정할 수 있다.
 * 사용법:
 *   <MCalendarDayCell day={day} diary={diary} selected={day.ymd === selectedYmd} onTap={(time) => ...} onEditEvent={...} />
 * props:
 *   - day: CalendarDay - 날짜와 그 날의 공휴일·절기·일정·습관기록
 *   - diary?: DiaryListDto - 그 날의 일지 (없으면 표시 안 함)
 *   - selected: boolean - 고른 날인지
 *   - onTap: (time: number) => void - 칸을 눌렀을 때. time은 누른 시각(ms, event.timeStamp)
 *   - onEditEvent: (event: CalendarEvent) => void - 수정할 수 있는 일정을 눌렀을 때 (탭)
 */
import { NotebookPen } from 'lucide-react'
import { cn, formatDate } from '@/lib/utils'
import { getEventColor } from '@/domain/calendar/component/eventColors'
import { isEditableEvent } from '@/domain/calendar/hooks/useCalendarQueries'
import type { CalendarDay, CalendarEvent } from '@/domain/calendar/types/calendar'
import type { DiaryListDto } from '@/domain/diary/types/diary'

interface Props {
  day: CalendarDay
  diary?: DiaryListDto
  selected: boolean
  onTap: (time: number) => void
  onEditEvent: (event: CalendarEvent) => void
}

export default function MCalendarDayCell({ day, diary, selected, onTap, onEditEvent }: Props) {
  const red = day.isSunday || day.isHoliday
  const dots = [...day.events, ...day.dailyLogs].map((e) => getEventColor(e.color).dot).slice(0, 3)

  return (
    <div
      className={cn(
        'relative min-w-0 h-14 rounded-xl tablet:h-auto tablet:min-h-28 tablet:rounded-none tablet:bg-white',
        // 가로로 든 탭에서는 한 달이 화면 높이에 꽉 차게 한다 (14rem = 상단바 + 달 이동 + 요일 + 하단 탭).
        'tablet-wide:min-h-[max(5.5rem,calc((100dvh-14rem)/var(--weeks)))]',
        selected && 'bg-blue-50 tablet:bg-blue-50 tablet:ring-2 tablet:ring-inset tablet:ring-blue-400',
      )}
    >
      {/* 칸 안의 일정도 누를 수 있어야 해서(버튼 안에 버튼 불가) 칸 전체를 덮는 버튼을 뒤에 깐다. */}
      <button type="button" onClick={(e) => onTap(e.timeStamp)} aria-label={formatDate(day.ymd)} aria-pressed={selected} className="absolute inset-0 rounded-[inherit] touch-manipulation" />

      <div className={cn('relative pointer-events-none flex flex-col items-center gap-0.5 pt-1 tablet:items-stretch tablet:gap-1 tablet:p-1', !day.isThisMonth && 'opacity-35')}>
        <div className="flex items-center gap-1 min-w-0">
          <span
            className={cn(
              'w-7 h-7 shrink-0 flex items-center justify-center rounded-full text-sm tablet:font-bold',
              red ? 'text-red-500' : day.isSaturday ? 'text-blue-500' : 'text-gray-800',
              day.isToday && 'bg-blue-600 text-white font-bold',
              selected && !day.isToday && 'ring-2 ring-blue-400 font-semibold tablet:ring-0',
            )}
          >
            {day.day}
          </span>
          {day.seasonal[0] && <span className="hidden tablet:block truncate text-[11px] text-teal-600">{day.seasonal[0].content}</span>}
        </div>

        <span className="flex items-center gap-0.5 h-1.5 tablet:hidden">
          {diary && <span className="w-1.5 h-1.5 rounded-sm bg-emerald-500" />}
          {dots.map((dot, i) => <span key={i} className={cn('w-1.5 h-1.5 rounded-full', dot)} />)}
        </span>
        {day.holidays[0] && <span className="max-w-full px-0.5 truncate text-[9px] leading-none text-red-500 tablet:hidden">{day.holidays[0].content}</span>}

        <div className="hidden tablet:flex flex-col gap-1 text-left text-xs leading-tight">
          {day.holidays.map((h) => (
            <span key={h.id} className="rounded bg-red-100 px-1.5 py-0.5 font-semibold text-red-700 truncate">{h.content}</span>
          ))}
          {day.events.map((e) => {
            const c = getEventColor(e.color)
            const className = cn('rounded border px-1.5 py-1 text-left font-medium', c.bg, c.text, c.border)
            const text = <span className="line-clamp-2 tablet-wide:line-clamp-none break-words">{e.content}</span>
            return isEditableEvent(e) ? (
              <button key={e.id} type="button" onClick={() => onEditEvent(e)} className={cn(className, 'pointer-events-auto active:opacity-70')}>{text}</button>
            ) : (
              <span key={e.id} className={className}>{text}</span>
            )
          })}
          {day.dailyLogs.length > 0 && (
            <span className="flex flex-wrap gap-1">
              {day.dailyLogs.map((l) => {
                const c = getEventColor(l.color)
                return <span key={l.id} className={cn('max-w-full truncate rounded border px-1 py-0.5 text-[11px]', c.bg, c.text, c.border)}>{l.value} {l.title}</span>
              })}
            </span>
          )}
          {diary && (
            <span className="flex items-center gap-1 text-[11px] text-emerald-700">
              <NotebookPen className="w-3 h-3 shrink-0" />
              <span className="truncate">{diary.summary || '일지'}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
