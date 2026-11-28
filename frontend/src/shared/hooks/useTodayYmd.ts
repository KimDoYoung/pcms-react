/**
 * 목적: 현재 날짜(yyyyMMdd)를 반환하고, 자정이 지나면 자동으로 갱신되는 훅.
 *       모듈 상단에서 `new Date()`를 한 번만 계산하면 SPA 특성상 탭을 띄워둔 채
 *       날짜가 바뀌어도(재로그인 포함) 새로고침 전까지 "오늘"이 고정되는 문제가 있어 만든다.
 *       절전/백그라운드 탭에서는 타이머가 지연·정지될 수 있으므로 탭 복귀(visibilitychange)와
 *       창 포커스 시에도 재확인한다.
 *
 * 사용법:
 *   const todayYmd = useTodayYmd()
 *   const isToday = ymd === todayYmd
 *
 * props: 없음 (반환값: 오늘 날짜 yyyyMMdd 문자열)
 */
import { useEffect, useState } from 'react'
import { formatYmd } from '@/lib/utils'

function msUntilNextMidnight(): number {
  const now = new Date()
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return next.getTime() - now.getTime() + 1000
}

export function useTodayYmd(): string {
  const [todayYmd, setTodayYmd] = useState(() => formatYmd(new Date()))

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>

    const refresh = () => {
      setTodayYmd(formatYmd(new Date()))
      clearTimeout(timer)
      timer = setTimeout(refresh, msUntilNextMidnight())
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }

    timer = setTimeout(refresh, msUntilNextMidnight())
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  return todayYmd
}
