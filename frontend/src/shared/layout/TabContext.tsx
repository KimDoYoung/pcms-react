import { createContext, useContext } from 'react'

interface TabContextValue {
  isInsideTab: boolean
}

export const TabContext = createContext<TabContextValue>({ isInsideTab: false })

export function useTabContext() {
  return useContext(TabContext)
}

// 동적 경로 파라미터를 탭에서 전달하기 위한 Context
// useParams() 대신 useTabParams() 훅을 통해 사용
export const TabRouteParamsContext = createContext<Record<string, string | undefined>>({})


// 탭 콘텐츠는 display:none 으로 숨긴 채 마운트가 유지되므로, 전역 키 단축키는 활성 탭에서만 동작해야 한다.
// 탭 밖(모바일·단독 페이지)에서는 기본값 true 로 항상 활성으로 본다.
export const TabActiveContext = createContext<boolean>(true)

export function useIsActiveTab() {
  return useContext(TabActiveContext)
}
