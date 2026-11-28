import { useTabStore } from '@/shared/layout/tabStore'

/**
 * useTabReturnPath
 *
 * 목적: 인-탭 네비게이션(상세보기 등) 후 목록으로 돌아갈 때,
 *       목록 페이지의 search params(검색 조건)까지 포함한 경로를 반환한다.
 *
 * 사용법:
 *   const returnPath = useTabReturnPath('/posts')
 *   <Button onClick={() => navigate(returnPath)}>← 목록</Button>
 *
 * 인수:
 *   - fallbackPath?: string - 활성 탭 정보가 없거나 비정상일 때 사용할 기본 복귀 경로
 */
export function useTabReturnPath(fallbackPath?: string): string {
  const { tabs, activeTabId } = useTabStore()
  const activeTab = tabs.find((t) => t.id === activeTabId)

  if (!activeTab || activeTabId === '/') {
    return fallbackPath ?? '/'
  }

  if (fallbackPath) {
    const baseFallback = fallbackPath.split('?')[0]
    if (activeTabId === baseFallback) {
      return activeTabId + (activeTab.search ?? (fallbackPath.includes('?') ? fallbackPath.slice(fallbackPath.indexOf('?')) : ''))
    }
    if (activeTabId.includes(':') || activeTabId.split('/').length > baseFallback.split('/').length) {
      return fallbackPath
    }
  }

  return activeTabId + (activeTab.search ?? '')
}
