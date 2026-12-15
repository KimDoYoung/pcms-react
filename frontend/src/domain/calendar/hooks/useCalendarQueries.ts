/**
 * 목적: 달력 한 달 화면에 필요한 데이터(공휴일·절기·일정·습관기록)를 받아 날짜 칸(CalendarDay[])으로 묶는 훅과
 *       개인 일정(S: 특정 날짜) 저장/삭제 훅. 모바일 달력이 먼저 쓰고, 데스크톱 Calendar1Page도 같은 queryKey를 써서
 *       어느 화면에서 바꿔도 캐시가 함께 갱신된다.
 * 사용법:
 *   const { days, isLoading } = useCalendarMonth(2026, 12)   // 일요일 시작, 앞뒤 달 날짜 포함 (35~42칸)
 *   const { data } = useLunarDate('20261215')                // { display: '음 11.7' ... }
 *   useSaveSpecialDay().mutate({ id?, ymd, content, color })   // id 있으면 수정
 *   useDeleteSpecialDay().mutate(id)
 */
import { useEffect, useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { addDays, endOfWeek, format, parse, startOfWeek } from 'date-fns'
import { apiClient } from '@/lib/apiClient'
import { formatYmd } from '@/lib/utils'
import { useTodayYmd } from '@/shared/hooks/useTodayYmd'
import type { CalendarDay, CalendarEvent, LunarDateDto } from '@/domain/calendar/types/calendar'
import type { DailyLogDto } from '@/domain/dailyLog/types/dailyLog'

export const calendarKeys = {
  events: ['calendar-events'] as const,
  dailyLogs: ['daily-logs-range'] as const,
  myList: ['calendar-my-list'] as const,
}

export function getMonthRange(year: number, month: number): [string, string] {
  const start = startOfWeek(new Date(year, month - 1, 1), { weekStartsOn: 0 })
  const end = endOfWeek(new Date(year, month, 0), { weekStartsOn: 0 })
  return [format(start, 'yyyyMMdd'), format(end, 'yyyyMMdd')]
}

/** 일정 id는 'C_12'처럼 접두어가 붙어 온다. 개인 일정(S)만 수정/삭제할 수 있다. */
export function isEditableEvent(e: CalendarEvent) {
  return e.type === 'EVENT' && e.gubun === 'S' && /^C_\d+$/.test(e.id)
}

export function eventNumericId(e: CalendarEvent) {
  return Number(e.id.replace(/^C_/, ''))
}

export function useCalendarMonth(year: number, month: number) {
  const queryClient = useQueryClient()
  const todayYmd = useTodayYmd()
  const [startYmd, endYmd] = useMemo(() => getMonthRange(year, month), [year, month])

  // 데스크톱과 같이, 달을 열 때마다 공공데이터 공휴일을 서버에 받아 두게 한다 (서버가 이미 있으면 건너뜀).
  useEffect(() => {
    apiClient
      .post(`/calendar/fetch-public-holiday/${year}/${month}`)
      .then(() => queryClient.invalidateQueries({ queryKey: calendarKeys.events }))
      .catch(() => { /* 공휴일을 못 받아도 달력은 보여준다 */ })
  }, [year, month, queryClient])

  const eventsQuery = useQuery({
    queryKey: [...calendarKeys.events, startYmd, endYmd],
    queryFn: () => apiClient.get<CalendarEvent[]>(`/calendar/${startYmd}/${endYmd}`),
  })
  const logsQuery = useQuery({
    queryKey: [...calendarKeys.dailyLogs, startYmd, endYmd],
    queryFn: () => apiClient.get<DailyLogDto[]>(`/daily-logs/range/${startYmd}/${endYmd}`),
  })

  const days = useMemo(() => {
    const events = eventsQuery.data ?? []
    const logs = logsQuery.data ?? []
    const thisYm = `${year}${String(month).padStart(2, '0')}`
    const result: CalendarDay[] = []
    let cur = parse(startYmd, 'yyyyMMdd', new Date())
    const end = parse(endYmd, 'yyyyMMdd', new Date())
    for (let i = 0; cur <= end; i++, cur = addDays(cur, 1)) {
      const ymd = formatYmd(cur)
      const dayEvents = events.filter((e) => e.ymd === ymd)
      const holidays = dayEvents.filter((e) => e.type === 'HOLIDAY')
      result.push({
        ymd,
        day: cur.getDate(),
        isToday: ymd === todayYmd,
        isThisMonth: ymd.startsWith(thisYm),
        isHoliday: holidays.length > 0,
        isSunday: i % 7 === 0,
        isSaturday: i % 7 === 6,
        holidays,
        seasonal: dayEvents.filter((e) => e.type === 'SEASONAL'),
        events: dayEvents.filter((e) => e.type !== 'HOLIDAY' && e.type !== 'SEASONAL'),
        dailyLogs: logs.filter((l) => l.ymd === ymd),
      })
    }
    return result
  }, [eventsQuery.data, logsQuery.data, year, month, startYmd, endYmd, todayYmd])

  return { days, startYmd, endYmd, isLoading: eventsQuery.isLoading, isError: eventsQuery.isError }
}

export function useLunarDate(ymd: string) {
  return useQuery({
    queryKey: ['calendar-lunar', ymd],
    queryFn: async () => (await apiClient.get<LunarDateDto[]>('/calendar/toLunar', { params: { S: ymd } }))[0] ?? null,
    enabled: /^\d{8}$/.test(ymd),
    staleTime: Infinity,
  })
}

function useInvalidateEvents() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: calendarKeys.events }),
      queryClient.invalidateQueries({ queryKey: calendarKeys.myList }),
    ])
}

export interface SpecialDayPayload {
  id?: number
  ymd: string
  content: string
  color: string
}

export function useSaveSpecialDay() {
  const invalidate = useInvalidateEvents()
  return useMutation({
    mutationFn: ({ id, ymd, content, color }: SpecialDayPayload) => {
      const body = { gubun: 'S', sorl: 'S', ymd, content, color }
      return id ? apiClient.put(`/calendar/my/${id}`, body) : apiClient.post('/calendar/my', body)
    },
    onSuccess: invalidate,
  })
}

export function useDeleteSpecialDay() {
  const invalidate = useInvalidateEvents()
  return useMutation({
    mutationFn: (id: number) => apiClient.delete(`/calendar/my/${id}`),
    onSuccess: invalidate,
  })
}
