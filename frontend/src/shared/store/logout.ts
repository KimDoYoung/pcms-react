import { apiClient } from '@/lib/apiClient'
import { useAuthStore } from '@/shared/store/authStore'

/**
 * 서버에 로그아웃(Redis 토큰 무효화)을 요청하고 클라이언트 인증 상태를 지운다.
 * 데스크톱 Toolbar와 모바일 더보기 화면이 함께 쓴다.
 */
export async function logout() {
  try {
    await apiClient.post('/auth/logout')
  } catch {
    // 서버 요청이 실패해도 클라이언트 상태는 초기화
  }
  useAuthStore.getState().clearAuth()
}
