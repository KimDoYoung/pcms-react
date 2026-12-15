/**
 * 목적: 사용자가 마지막으로 고른 화면 모드(데스크톱 / 모바일)를 기기별로 기억한다.
 *       로그인 후 이동할 첫 화면, 모바일 ↔ 데스크톱 전환에 사용한다.
 * 사용법:
 *   setViewMode('mobile')            // MobileLayout 진입 시
 *   navigate(getHomePath())          // 로그인 성공 후
 */
export type ViewMode = 'desktop' | 'mobile'

const STORAGE_KEY = 'viewMode'

export const MOBILE_BASE_PATH = '/m'

export function getViewMode(): ViewMode {
  return localStorage.getItem(STORAGE_KEY) === 'mobile' ? 'mobile' : 'desktop'
}

export function setViewMode(mode: ViewMode) {
  localStorage.setItem(STORAGE_KEY, mode)
}

export function getHomePath(): string {
  return getViewMode() === 'mobile' ? MOBILE_BASE_PATH : '/'
}
