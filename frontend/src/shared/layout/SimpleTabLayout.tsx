/**
 * SimpleTabLayout
 *
 * 목적: Toolbar + SimpleTabBar + 탭 콘텐츠로 구성되는 전체 워크벤치 레이아웃.
 *       - TabContext.Provider로 콘텐츠 영역을 감싸 각 페이지의 Toolbar를 비활성화
 *       - 탭 콘텐츠는 display:none으로 숨겨 상태(검색 필터 등) 보존
 *       - location.pathname 변화 감지 → 내부 navigate() 호출 시 자동 탭 오픈
 *       - 동적 경로(/diary/:id 등)는 matchPath로 처리, params를 Context로 전달
 *       - 이미지편집기의 원본 덮어쓰기 알림(subscribeImageReplaced)을 받아 화면의 같은 이미지를 새로 고침
 *       - TabActiveContext로 각 탭의 활성 여부 전달 (useHotkey 등 전역 단축키가 숨은 탭에서 동작하지 않도록)
 */
import { TabContext, TabRouteParamsContext, TabActiveContext } from '@/shared/layout/TabContext'
import { useTabStore } from '@/shared/layout/tabStore'
import { SimpleTabBar } from '@/shared/layout/SimpleTabBar'
import Toolbar from '@/shared/layout/Toolbar'
import { useTabSync } from '@/shared/layout/useTabSync'
import { findRoute } from '@/shared/layout/routeConfig'
import { useEffect } from 'react'
import { refreshImagesInDocument, subscribeImageReplaced } from '@/lib/editorImage'

export function SimpleTabLayout() {
  const tabs = useTabStore(state => state.tabs)
  const activeTabId = useTabStore(state => state.activeTabId)

  // URL ↔ 탭 동기화 로직 추출
  useTabSync()

  // 이미지편집기가 에디터 이미지 원본을 덮어쓰면, 다른 탭(에디터·보기)에 떠 있는 같은 이미지를 바로 새로 그린다
  useEffect(() => subscribeImageReplaced((url) => { void refreshImagesInDocument(url) }), [])

  return (
    <div className="flex flex-col h-screen">
      <Toolbar />
      <SimpleTabBar />
      <div className="flex-1 overflow-auto bg-gray-50">
        <TabContext.Provider value={{ isInsideTab: true }}>
          {tabs.map((tab) => {
            const found = findRoute(tab.path)
            if (!found) return null
            const { Component } = found
            return (
              <TabRouteParamsContext.Provider key={tab.id} value={found.params}>
                <TabActiveContext.Provider value={activeTabId === tab.id}>
                  <div className="h-full" style={{ display: activeTabId === tab.id ? 'block' : 'none' }}>
                    <Component />
                  </div>
                </TabActiveContext.Provider>
              </TabRouteParamsContext.Provider>
            )
          })}
        </TabContext.Provider>
      </div>
    </div>
  )
}
