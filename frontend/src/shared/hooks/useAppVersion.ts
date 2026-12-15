/**
 * 목적: 서버가 알려주는 PCMS 버전. 데스크톱 Toolbar와 같은 queryKey('health')라 요청은 한 번만 간다.
 * 사용법: const version = useAppVersion()   // '0.4.1', 아직 모르면 undefined
 */
import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'

export function useAppVersion(): string | undefined {
  const { data } = useQuery<{ version: string }>({
    queryKey: ['health'],
    queryFn: () => apiClient.get('/health'),
    staleTime: Infinity,
  })
  return data?.version
}
