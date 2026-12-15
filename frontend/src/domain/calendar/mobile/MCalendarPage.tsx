/**
 * MCalendarPage
 *
 * 목적: 모바일 달력(/m/calendar?d=yyyyMMdd). 위쪽은 한 달 칸(좌우로 밀어 달 이동), 아래쪽은 고른 날의 내용.
 *       칸에는 날짜와 점(일정·습관·일지)만 보이고, 날짜를 누르면 아래에 공휴일·절기·일정·습관기록·일지가 펼쳐진다.
 *       - 개인 일정(S)은 눌러서 수정/삭제, 오른쪽 아래 버튼으로 고른 날에 추가
 *       - 일지가 있으면 보기, 없으면 그 날짜로 일지 쓰기
 *       고른 날짜를 URL에 두어, 일지를 보고 뒤로 와도 같은 날이 선택되어 있다.
 * 사용법: mobileRouteConfig에 'calendar' 로 등록되어 있다.
 * props: 없음
 */
import { useRef, useState, type TouchEvent as ReactTouchEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, NotebookPen, Plus } from 'lucide-react'
import { addMonths, format, parse } from 'date-fns'
import Fab from '@/mobile/components/Fab'
import { useTodayYmd } from '@/shared/hooks/useTodayYmd'
import { cn, formatDate } from '@/lib/utils'
import { COLOR_MAP, DEFAULT_COLOR } from '@/domain/calendar/component/eventColors'
import { isEditableEvent, useCalendarMonth, useLunarDate } from '@/domain/calendar/hooks/useCalendarQueries'
import { useDiaryRange } from '@/domain/diary/hooks/useDiaryQueries'
import MSpecialDaySheet from '@/domain/calendar/mobile/MSpecialDaySheet'
import type { CalendarDay, CalendarEvent } from '@/domain/calendar/types/calendar'

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
const SWIPE_THRESHOLD = 60

function colorOf(name?: string) {
  return COLOR_MAP[name ?? DEFAULT_COLOR] ?? COLOR_MAP[DEFAULT_COLOR]
}

export default function MCalendarPage() {
  const navigate = useNavigate()
  const todayYmd = useTodayYmd()
  const [searchParams, setSearchParams] = useSearchParams()
  const param = searchParams.get('d') ?? ''
  const selectedYmd = /^\d{8}$/.test(param) ? param : todayYmd
  const year = Number(selectedYmd.slice(0, 4))
  const month = Number(selectedYmd.slice(4, 6))

  const { days, startYmd, endYmd, isLoading, isError } = useCalendarMonth(year, month)
  const { data: diaries = [] } = useDiaryRange(startYmd, endYmd)
  const diaryByYmd = new Map(diaries.map((d) => [d.ymd, d]))
  const selectedDay = days.find((d) => d.ymd === selectedYmd)
  const selectedDiary = diaryByYmd.get(selectedYmd)
  const { data: lunar } = useLunarDate(selectedYmd)

  const [sheet, setSheet] = useState<{ open: boolean; target: CalendarEvent | null }>({ open: false, target: null })
  const touchStart = useRef<{ x: number; y: number } | null>(null)

  function select(ymd: string) {
    setSearchParams(ymd === todayYmd ? {} : { d: ymd }, { replace: true })
  }

  function moveMonth(delta: number) {
    const base = parse(selectedYmd, 'yyyyMMdd', new Date())
    // 달을 옮기면 그 달 1일을 고른다 (이번 달로 돌아오면 오늘).
    const target = addMonths(new Date(base.getFullYear(), base.getMonth(), 1), delta)
    const ymd = format(target, 'yyyyMMdd')
    select(ymd.slice(0, 6) === todayYmd.slice(0, 6) ? todayYmd : ymd)
  }

  function onTouchStart(e: ReactTouchEvent) {
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }

  function onTouchEnd(e: ReactTouchEvent) {
    const start = touchStart.current
    touchStart.current = null
    if (!start) return
    const dx = e.changedTouches[0].clientX - start.x
    const dy = e.changedTouches[0].clientY - start.y
    if (Math.abs(dx) > SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy) * 1.5) moveMonth(dx < 0 ? 1 : -1)
  }

  return (
    <main className="pb-24">
      <section className="bg-white shadow-sm pb-2" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="flex items-center justify-between px-2 py-2">
          <button type="button" onClick={() => moveMonth(-1)} className="w-11 h-11 flex items-center justify-center rounded-full text-gray-500 active:bg-gray-100" aria-label="이전 달">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-gray-800">{year}년 {month}월</h2>
            {selectedYmd !== todayYmd && (
              <button type="button" onClick={() => select(todayYmd)} className="text-xs px-2 py-1 rounded-full border border-blue-200 text-blue-600 active:bg-blue-50">오늘</button>
            )}
          </div>
          <button type="button" onClick={() => moveMonth(1)} className="w-11 h-11 flex items-center justify-center rounded-full text-gray-500 active:bg-gray-100" aria-label="다음 달">
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-7 px-1 text-center text-xs">
          {WEEKDAYS.map((w, i) => (
            <div key={w} className={cn('py-1 font-medium', i === 0 ? 'text-red-500' : i === 6 ? 'text-blue-500' : 'text-gray-500')}>{w}</div>
          ))}
          {days.map((day) => (
            <DayCell key={day.ymd} day={day} hasDiary={diaryByYmd.has(day.ymd)} selected={day.ymd === selectedYmd} onSelect={() => select(day.ymd)} />
          ))}
        </div>
        {isError && <p className="py-2 text-center text-xs text-red-500">일정을 불러오지 못했습니다.</p>}
      </section>

      <section className="px-4 py-4 space-y-3">
        <div className="flex items-baseline gap-2">
          <h3 className="text-base font-bold text-gray-800">{formatDate(selectedYmd, true, false)}</h3>
          {lunar && <span className="text-xs text-gray-400">{lunar.display}</span>}
        </div>

        {isLoading && <p className="text-sm text-gray-400">불러오는 중...</p>}

        {selectedDay && (selectedDay.holidays.length > 0 || selectedDay.seasonal.length > 0) && (
          <div className="flex flex-wrap gap-1.5">
            {selectedDay.holidays.map((h) => (
              <span key={h.id} className="px-2 py-0.5 rounded-full bg-red-50 text-red-600 text-xs font-medium">{h.content}</span>
            ))}
            {selectedDay.seasonal.map((s) => (
              <span key={s.id} className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-xs">{s.content}</span>
            ))}
          </div>
        )}

        {selectedDay?.events.length ? (
          <ul className="space-y-1.5">
            {selectedDay.events.map((ev) => {
              const c = colorOf(ev.color)
              const editable = isEditableEvent(ev)
              return (
                <li key={ev.id}>
                  <button
                    type="button"
                    disabled={!editable}
                    onClick={() => setSheet({ open: true, target: ev })}
                    className={cn('w-full flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm', c.bg, c.text, c.border, editable && 'active:opacity-70')}
                  >
                    <span className={cn('w-2 h-2 rounded-full shrink-0', c.dot)} />
                    <span className="flex-1 break-words">{ev.content}</span>
                    {!editable && <span className="text-[11px] opacity-60">{ev.gubun === 'Y' ? '매년' : ev.gubun === 'M' ? '매월' : ''}</span>}
                  </button>
                </li>
              )
            })}
          </ul>
        ) : null}

        {selectedDay?.dailyLogs.length ? (
          <div className="flex flex-wrap gap-1.5">
            {selectedDay.dailyLogs.map((l) => {
              const c = colorOf(l.color)
              return (
                <span key={l.id} className={cn('px-2 py-1 rounded-lg text-xs border', c.bg, c.text, c.border)}>
                  {l.title}{l.value ? ` · ${l.value}` : ''}
                </span>
              )
            })}
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => navigate(selectedDiary ? `/m/diary/${selectedDiary.id}` : `/m/diary/write?date=${selectedYmd}`)}
          className="w-full flex items-center gap-3 rounded-2xl bg-white shadow-sm px-4 py-3 text-left active:bg-gray-50"
        >
          <NotebookPen className={cn('w-5 h-5 shrink-0', selectedDiary ? 'text-emerald-600' : 'text-gray-300')} />
          {selectedDiary ? (
            <span className="flex-1 min-w-0">
              <span className="block text-xs text-emerald-600">일지</span>
              <span className="block text-sm font-medium text-gray-800 truncate">{selectedDiary.summary || '제목 없음'}</span>
            </span>
          ) : (
            <span className="flex-1 text-sm text-gray-500">이 날 일지 쓰기</span>
          )}
          <ChevronRight className="w-4 h-4 text-gray-300" />
        </button>
      </section>

      <Fab label="일정 추가" onClick={() => setSheet({ open: true, target: null })}>
        <Plus />
      </Fab>

      <MSpecialDaySheet open={sheet.open} onClose={() => setSheet((s) => ({ ...s, open: false }))} ymd={sheet.target?.ymd ?? selectedYmd} target={sheet.target} />
    </main>
  )
}

function DayCell({ day, hasDiary, selected, onSelect }: { day: CalendarDay; hasDiary: boolean; selected: boolean; onSelect: () => void }) {
  const red = day.isSunday || day.isHoliday
  const dots = [
    ...day.events.map((e) => colorOf(e.color).dot),
    ...day.dailyLogs.map((l) => colorOf(l.color).dot),
  ].slice(0, 3)

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={formatDate(day.ymd)}
      aria-pressed={selected}
      className={cn('h-14 flex flex-col items-center pt-1 gap-0.5 rounded-xl', !day.isThisMonth && 'opacity-35', selected && 'bg-blue-50')}
    >
      <span
        className={cn(
          'w-7 h-7 flex items-center justify-center rounded-full text-sm',
          red ? 'text-red-500' : day.isSaturday ? 'text-blue-500' : 'text-gray-800',
          day.isToday && 'bg-blue-600 text-white font-bold',
          selected && !day.isToday && 'ring-2 ring-blue-400 font-semibold',
        )}
      >
        {day.day}
      </span>
      <span className="flex items-center gap-0.5 h-1.5">
        {hasDiary && <span className="w-1.5 h-1.5 rounded-sm bg-emerald-500" />}
        {dots.map((dot, i) => <span key={i} className={cn('w-1.5 h-1.5 rounded-full', dot)} />)}
      </span>
      {day.holidays[0] && <span className="max-w-full px-0.5 truncate text-[9px] leading-none text-red-500">{day.holidays[0].content}</span>}
    </button>
  )
}
