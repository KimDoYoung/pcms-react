import { useState, useMemo, useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Pencil, Plus, X } from 'lucide-react'
import { format, parse, startOfWeek, endOfWeek, addDays } from 'date-fns'

import { apiClient } from '@/lib/apiClient'
import { formatYmd } from '@/lib/utils'
import { useTodayYmd } from '@/shared/hooks/useTodayYmd'
import Toolbar from '@/shared/layout/Toolbar'
import { Button } from '@/shared/components/ui/button'
import AnniversaryFormDialog from '@/domain/calendar/component/AnniversaryFormDialog'
import SpecialDayFormDialog from '@/domain/calendar/component/SpecialDayFormDialog'
import DailyLogCrudDialog from '@/domain/calendar/component/DailyLogCrudDialog'
import DailyLogQuickAddDialog from '@/domain/calendar/component/DailyLogQuickAddDialog'
import { COLOR_MAP, DEFAULT_COLOR } from '@/domain/calendar/component/eventColors'
import type { CalendarEvent, CalendarDay, LunarDateDto } from '@/domain/calendar/types/calendar'
import type { DailyLogDto } from '@/domain/dailyLog/types/dailyLog'

function getStartEndYmd(year: number, month: number): [string, string] {
  const firstDate = new Date(year, month - 1, 1)
  const lastDate = new Date(year, month, 0)
  const startDate = startOfWeek(firstDate, { weekStartsOn: 0 })
  const endDate = endOfWeek(lastDate, { weekStartsOn: 0 })
  return [format(startDate, 'yyyyMMdd'), format(endDate, 'yyyyMMdd')]
}

function Calendar1Page() {
  const queryClient = useQueryClient()
  const todayYmd = useTodayYmd()
  const [currentYear, setCurrentYear] = useState(() => new Date().getFullYear())
  const [currentMonth, setCurrentMonth] = useState(() => new Date().getMonth() + 1)
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [selectedYmd, setSelectedYmd] = useState('')
  const [editTarget, setEditTarget] = useState<CalendarEvent | null>(null)

  function openAddDialog(ymd: string) {
    setSelectedYmd(ymd)
    setEditTarget(null)
    setAddDialogOpen(true)
  }

  function openEditDialog(e: CalendarEvent) {
    setSelectedYmd(e.ymd)
    setEditTarget(e)
    setAddDialogOpen(true)
  }

  // 헤더 추가 버튼 - 전체 폼 (Y/M/S)
  const [fullDialogOpen, setFullDialogOpen] = useState(false)
  // 헤더 "습관등록" 버튼 - 새 습관 등록 + 기록 관리 모달
  const [dailyLogModalOpen, setDailyLogModalOpen] = useState(false)
  // day cell 호버 "습관추가" 버튼 - 기존 습관을 그 날짜에 빠르게 기록하는 모달
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [quickAddYmd, setQuickAddYmd] = useState('')

  function openQuickAddDialog(ymd: string) {
    setQuickAddYmd(ymd)
    setQuickAddOpen(true)
  }

  const [startYmd, endYmd] = useMemo(() => getStartEndYmd(currentYear, currentMonth), [currentYear, currentMonth])

  // 해당 월 표시될 때 공휴일 자동 Fetch
  useEffect(() => {
    const fetchHolidays = async () => {
      try {
        await apiClient.post(`/calendar/fetch-public-holiday/${currentYear}/${currentMonth}`)
        // 데이터가 새로 들어왔을 수 있으므로 쿼리 무효화
        queryClient.invalidateQueries({ queryKey: ['calendar-events'] })
      } catch (error) {
        console.error('Auto holiday fetch failed:', error)
      }
    }
    fetchHolidays()
  }, [currentYear, currentMonth, queryClient])

  const { data: events = [] } = useQuery<CalendarEvent[]>({
    queryKey: ['calendar-events', startYmd, endYmd],
    queryFn: () => apiClient.get<CalendarEvent[]>(`/calendar/${startYmd}/${endYmd}`),
  })

  const { data: dailyLogs = [] } = useQuery<DailyLogDto[]>({
    queryKey: ['daily-logs-range', startYmd, endYmd],
    queryFn: () => apiClient.get<DailyLogDto[]>(`/daily-logs/range/${startYmd}/${endYmd}`),
  })

  const days = useMemo(() => {
    const result: CalendarDay[] = []
    let currentDate = parse(startYmd, 'yyyyMMdd', new Date())
    const endDt = parse(endYmd, 'yyyyMMdd', new Date())

    const thisYm = format(new Date(currentYear, currentMonth - 1), 'yyyyMM')

    let index = 0
    while (currentDate <= endDt) {
      const ymd = formatYmd(currentDate)
      
      const dayEvents = events.filter(e => e.ymd === ymd)
      const holidays = dayEvents.filter(e => e.type === 'HOLIDAY')
      const seasonal = dayEvents.filter(e => e.type === 'SEASONAL')
      const normalEvents = dayEvents.filter(e => e.type !== 'HOLIDAY' && e.type !== 'SEASONAL')
      const dayLogs = dailyLogs.filter(l => l.ymd === ymd)

      const isHoliday = holidays.length > 0
      const isSunday = index % 7 === 0
      const isSaturday = index % 7 === 6
      const isThisMonth = ymd.startsWith(thisYm)
      const isToday = ymd === todayYmd

      result.push({
        ymd,
        day: currentDate.getDate(),
        isToday,
        isThisMonth,
        isHoliday,
        isSunday,
        isSaturday,
        holidays,
        seasonal,
        events: normalEvents,
        dailyLogs: dayLogs
      })

      currentDate = addDays(currentDate, 1)
      index++
    }
    return result
  }, [currentYear, currentMonth, startYmd, endYmd, events, dailyLogs, todayYmd])

  // 음력 표시용 3개 날짜 선택:
  // 1~5 중 랜덤 offset → days[offset], days[offset+7], days[offset+16]
  // 월 변경 시에만 재추첨 (useRef로 startYmd 변경 감지)
  const lunarOffsetRef = useRef(Math.floor(Math.random() * 5) + 1)
  const prevStartYmdRef = useRef(startYmd)
  if (prevStartYmdRef.current !== startYmd) {
    prevStartYmdRef.current = startYmd
    lunarOffsetRef.current = Math.floor(Math.random() * 5) + 1
  }

  const selectedLunarDates = useMemo(() => {
    if (days.length === 0) return []
    const offset = lunarOffsetRef.current
    return [offset, offset + 7, offset + 16, offset + 22]
      .map(i => days[i]?.ymd)
      .filter((ymd): ymd is string => !!ymd)
  }, [days])

  const { data: lunarList = [] } = useQuery<LunarDateDto[]>({
    queryKey: ['lunar-dates', selectedLunarDates],
    queryFn: () => {
      const params = selectedLunarDates.map(s => `S=${s}`).join('&')
      return apiClient.get<LunarDateDto[]>(`/calendar/toLunar?${params}`)
    },
    enabled: selectedLunarDates.length > 0,
  })
  const lunarMap = useMemo(
    () => Object.fromEntries(lunarList.map(l => [l.solar, l])),
    [lunarList]
  )

  const prevMonth = () => {
    if (currentMonth === 1) {
      setCurrentYear(v => v - 1)
      setCurrentMonth(12)
    } else {
      setCurrentMonth(v => v - 1)
    }
  }

  const nextMonth = () => {
    if (currentMonth === 12) {
      setCurrentYear(v => v + 1)
      setCurrentMonth(1)
    } else {
      setCurrentMonth(v => v + 1)
    }
  }

  const prevYear = () => setCurrentYear(v => v - 1)
  const nextYear = () => setCurrentYear(v => v + 1)

  const goToday = () => {
    const today = new Date()
    setCurrentYear(today.getFullYear())
    setCurrentMonth(today.getMonth() + 1)
  }

  async function deleteEvent(id: string, content: string) {
    if (!confirm(`'${content}' 일정을 삭제하시겠습니까?`)) return
    const numericId = id.replace(/^C_/, '')
    await apiClient.delete(`/calendar/my/${numericId}`)
    queryClient.invalidateQueries({ queryKey: ['calendar-events'] })
  }

  return (
    <>
    <div className="min-h-screen bg-gray-50 pb-10">
      <Toolbar />
      <main className="container mx-auto px-4 mt-6">
        <div className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden">
          {/* Header - 연/월 부분 높이와 폰트 크기 확대 */}
          <div className="bg-gradient-to-r from-indigo-400 to-blue-400 p-4 text-white">
            <div className="flex justify-center items-center gap-6">
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={prevYear}
                  className="text-white hover:bg-white/20 rounded-full h-9 w-9"
                  title="이전 해"
                >
                  <ChevronsLeft className="w-6 h-6" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={prevMonth}
                  className="text-white hover:bg-white/20 rounded-full h-9 w-9"
                  title="이전 달"
                >
                  <ChevronLeft className="w-6 h-6" />
                </Button>
              </div>

              <h1 className="text-2xl font-bold tracking-tight min-w-[160px] text-center">
                {currentYear}년 {currentMonth}월
              </h1>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={nextMonth}
                    className="text-white hover:bg-white/20 rounded-full h-9 w-9"
                    title="다음 달"
                  >
                    <ChevronRight className="w-6 h-6" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={nextYear}
                    className="text-white hover:bg-white/20 rounded-full h-9 w-9"
                    title="다음 해"
                  >
                    <ChevronsRight className="w-6 h-6" />
                  </Button>
                </div>

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={goToday}
                  className="bg-white/20 border-white/30 text-white hover:bg-white/40 px-4 py-1.5 h-8 text-sm font-bold shadow-inner"
                >
                  오늘
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setFullDialogOpen(true)}
                  className="bg-white/20 border-white/30 text-white hover:bg-white/40 px-3 py-1.5 h-8 text-sm font-bold shadow-inner"
                >
                  <Plus className="w-4 h-4 mr-1" />스케줄추가
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setDailyLogModalOpen(true)}
                  className="bg-white/20 border-white/30 text-white hover:bg-white/40 px-3 py-1.5 h-8 text-sm font-bold shadow-inner"
                >
                  <Plus className="w-4 h-4 mr-1" />습관등록
                </Button>
              </div>
            </div>
          </div>

          <div className="p-0">
            {/* Week Header - 요일 부분 높이 추가 확대 (py-2 -> py-3.5) */}
            <div className="grid grid-cols-7 border-b border-gray-200">
              {['일', '월', '화', '수', '목', '금', '토'].map((w, i) => (
                <div 
                  key={w} 
                  className={`py-3.5 text-center font-bold text-sm bg-gray-50 border-r border-gray-100 last:border-0
                    ${i === 0 ? 'text-red-500' : i === 6 ? 'text-blue-500' : 'text-gray-600'}`}
                >
                  {w}
                </div>
              ))}
            </div>

            {/* Grid Body - 최소 높이 소폭 확대 (min-h-[105px] -> min-h-[125px]) */}
            <div className="grid grid-cols-7 gap-px bg-gray-200 border-x border-b border-gray-200">
              {days.map((day) => (
                <div 
                  key={day.ymd} 
                  className={`min-h-[125px] bg-white p-2 transition-all duration-200 hover:bg-indigo-50/30 group relative
                    ${day.isToday ? 'bg-yellow-50/50' : ''}`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-1">
                      <span className={`text-sm font-bold w-7 h-7 flex items-center justify-center rounded-full transition-colors
                        ${!day.isThisMonth ? (day.isSunday || day.isHoliday ? 'text-red-200' : day.isSaturday ? 'text-blue-200' : 'text-gray-300') :
                          (day.isSunday || day.isHoliday ? 'text-red-500' : day.isSaturday ? 'text-blue-500' : 'text-gray-700')}
                        ${day.isToday ? 'bg-indigo-600 text-white shadow-md' : ''}`}
                      >
                        {day.day}
                      </span>
                      {(() => {
                        const l = lunarMap[day.ymd]
                        if (!l || !l.lunar) return null
                        const lm = parseInt(l.lunar.substring(4, 6))
                        const ld = parseInt(l.lunar.substring(6, 8))
                        return (
                          <span className="text-[10px] text-gray-400 italic leading-none">
                            ({lm}/{ld})
                          </span>
                        )
                      })()}
                      {day.seasonal.length > 0 && (
                        <span className="text-[10px] text-teal-600 italic leading-none">
                          {day.seasonal[0].content}
                        </span>
                      )}
                    </div>
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                      <button
                        onClick={() => openAddDialog(day.ymd)}
                        className="w-5 h-5 rounded-full bg-rose-200 hover:bg-rose-300 flex items-center justify-center"
                        title="일정 추가"
                      >
                        <Plus className="w-3 h-3 text-rose-500" />
                      </button>
                      <button
                        onClick={() => openQuickAddDialog(day.ymd)}
                        className="w-5 h-5 rounded-full bg-emerald-200 hover:bg-emerald-300 flex items-center justify-center"
                        title="습관추가"
                      >
                        <Plus className="w-3 h-3 text-emerald-600" />
                      </button>
                    </div>
                  </div>

                  {/* Holidays */}
                  <div className="space-y-1">
                    {day.holidays.map(h => (
                      <div key={h.id} className="text-[12px] font-semibold bg-red-100 text-red-700 px-1.5 py-0.5 rounded truncate leading-tight">
                        {h.content}
                      </div>
                    ))}
                  </div>

                  {/* Events */}
                  <div className="space-y-1 mt-1.5">
                    {day.events.map(e => {
                      const c = COLOR_MAP[e.color ?? DEFAULT_COLOR] ?? COLOR_MAP[DEFAULT_COLOR]
                      return (
                        <div key={e.id} className={`text-[12px] font-medium px-1.5 py-0.5 rounded border leading-tight flex items-center gap-0.5 ${c.bg} ${c.text} ${c.border}`}>
                          <span className="truncate flex-1">{e.content}</span>
                          {e.gubun === 'S' && (
                            <>
                              <button
                                onClick={ev => { ev.stopPropagation(); openEditDialog(e) }}
                                className="flex-shrink-0 opacity-60 hover:opacity-100"
                                title="수정"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                onClick={ev => { ev.stopPropagation(); deleteEvent(e.id, e.content) }}
                                className="flex-shrink-0 opacity-60 hover:opacity-100"
                                title="삭제"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </>
                          )}
                        </div>
                      )
                    })}
                  </div>

                  {/* Daily Logs (습관기록) - 스케줄 다음에 표시 */}
                  {day.dailyLogs.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {day.dailyLogs.map(l => {
                        const c = COLOR_MAP[l.color ?? DEFAULT_COLOR] ?? COLOR_MAP[DEFAULT_COLOR]
                        return (
                          <span key={l.id} className={`text-[10px] font-medium px-1 py-0.5 rounded border leading-none whitespace-nowrap ${c.bg} ${c.text} ${c.border}`}>
                            {l.value} {l.title}
                          </span>
                        )
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>

      <SpecialDayFormDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        selectedYmd={selectedYmd}
        editTarget={editTarget}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['calendar-events'] })}
      />

      <AnniversaryFormDialog
        open={fullDialogOpen}
        onOpenChange={setFullDialogOpen}
        editTarget={null}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['calendar-events'] })}
      />

      <DailyLogCrudDialog
        open={dailyLogModalOpen}
        onOpenChange={setDailyLogModalOpen}
        startYmd={startYmd}
        endYmd={endYmd}
      />

      <DailyLogQuickAddDialog
        open={quickAddOpen}
        onOpenChange={setQuickAddOpen}
        ymd={quickAddYmd}
      />
    </>
  )
}

export default Calendar1Page
