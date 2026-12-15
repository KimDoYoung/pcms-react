/**
 * UserAvatar
 *
 * 목적: 로그인 사용자의 프로필 사진을 동그랗게 표시한다. 따로 정한 사진이 없으면 기본 이미지(wizard.png)를 보여준다.
 * 사용법: <UserAvatar className="w-14 h-14" />
 * props:
 *   - className?: string - 크기 (기본 w-8 h-8)
 */
import wizardImg from '@/assets/wizard.png'
import { useAvatar } from '@/shared/hooks/useAvatar'
import { cn } from '@/lib/utils'

export default function UserAvatar({ className }: { className?: string }) {
  const { avatar } = useAvatar()
  return (
    <img src={avatar ?? wizardImg} alt="프로필 사진" className={cn('w-8 h-8 shrink-0 rounded-full object-cover bg-gray-100', className)} />
  )
}
