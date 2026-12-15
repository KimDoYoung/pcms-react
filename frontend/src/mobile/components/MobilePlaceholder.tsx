/**
 * MobilePlaceholder
 *
 * 목적: 아직 모바일 화면이 없는 기능에 보여주는 "준비 중" 화면.
 *       같은 기능의 데스크톱 화면으로 이동하는 버튼을 함께 준다.
 * 사용법: <MobilePlaceholder title="파일관리" desktopPath="/apnode" />
 *         (mobileRouteConfig에서 Component가 없는 라우트는 MobileRouteElement가 자동으로 이 화면을 쓴다)
 * props:
 *   - title: string - 기능 이름
 *   - desktopPath?: string - 데스크톱 화면 경로. 없으면 버튼을 숨긴다
 */
import { useNavigate } from 'react-router-dom'
import { Construction, Monitor } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'

interface Props {
  title: string
  desktopPath?: string
}

export default function MobilePlaceholder({ title, desktopPath }: Props) {
  const navigate = useNavigate()

  return (
    <main className="px-4 py-16 flex flex-col items-center text-center gap-3">
      <Construction className="w-12 h-12 text-gray-300" />
      <p className="text-base font-semibold text-gray-700">{title} 모바일 화면은 준비 중입니다.</p>
      {desktopPath && (
        <Button variant="outline" className="h-11 mt-2" onClick={() => navigate(desktopPath)}>
          <Monitor className="w-4 h-4 mr-2" />
          데스크톱 화면으로 보기
        </Button>
      )}
    </main>
  )
}
