/**
 * 목적: 보기 화면의 '목록' 동작. 바로 앞 화면이 그 목록이면 뒤로 가서 검색어와 스크롤 위치를 살리고,
 *       다른 곳(달력, 홈, 직접 연 주소)에서 왔으면 목록 화면을 새로 연다.
 * 사용법:
 *   const goToList = useGoToList('/m/diary')
 *   const goToList = useGoToList('/m/board/3', ['/m/board'])   // 통합검색에서 왔으면 검색 결과로
 * 인자:
 *   - listPath: string - 목록 경로
 *   - alsoList?: string[] - 앞 화면이면 목록으로 볼 다른 경로
 * useTrackHistory는 앞 화면의 경로를 기록하는 훅으로, MobileLayout에서 한 번만 부른다.
 */
import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

// 히스토리 순번 → 경로. 새로고침하면 비워지는데, 그때는 목록을 새로 여는 쪽으로 동작한다.
const visited = new Map<number, string>()

// idx는 React Router가 history.state에 기록하는 현재 위치 순번이다.
function currentIdx() {
  return (window.history.state as { idx?: number } | null)?.idx ?? 0
}

export function useTrackHistory() {
  const { key, pathname } = useLocation()
  useEffect(() => { visited.set(currentIdx(), pathname) }, [key, pathname])
}

export function useGoToList(listPath: string, alsoList: string[] = []) {
  const navigate = useNavigate()
  return () => {
    const prev = visited.get(currentIdx() - 1)
    if (prev && [listPath, ...alsoList].includes(prev)) navigate(-1)
    else navigate(listPath)
  }
}
