/**
 * 목적: 로그인 사용자의 프로필 사진 조회/변경/삭제.
 *       사진은 가운데를 정사각형으로 잘라 256px JPEG(수십 KB)로 줄인 뒤, 범용 개인설정(user_settings)에
 *       data URL로 저장한다. 그래서 별도 테이블이나 파일 업로드 없이 모든 기기에서 같은 사진이 보인다.
 * 사용법:
 *   const { avatar } = useAvatar()                // data URL, 없으면 null
 *   useSaveAvatar().mutate(file)                  // 사진 변경
 *   useSaveAvatar().mutate(null)                  // 기본 이미지로 되돌리기
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'
import { useAuthStore } from '@/shared/store/authStore'

const SETTING_KEY = 'profile.avatar'
const AVATAR_SIZE = 256

async function toAvatarDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const side = Math.min(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = AVATAR_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas not supported')
  // JPEG에는 투명이 없어 투명 PNG의 배경이 검게 되므로 흰색을 먼저 깐다.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE)
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.85)
}

export function useAvatar() {
  const userId = useAuthStore((s) => s.userId)
  const { data } = useQuery({
    queryKey: ['avatar', userId],
    queryFn: async () => (await apiClient.get<{ value: string | null }>(`/admin/user-settings/${SETTING_KEY}`)).value ?? null,
    staleTime: 5 * 60 * 1000,
  })
  return { avatar: data ?? null }
}

export function useSaveAvatar() {
  const queryClient = useQueryClient()
  const userId = useAuthStore((s) => s.userId)
  return useMutation({
    mutationFn: async (file: File | null) => {
      if (!file) {
        await apiClient.delete(`/admin/user-settings/${SETTING_KEY}`)
        return null
      }
      const value = await toAvatarDataUrl(file)
      await apiClient.post('/admin/user-settings', { key: SETTING_KEY, value })
      return value
    },
    onSuccess: (value) => queryClient.setQueryData(['avatar', userId], value),
  })
}
