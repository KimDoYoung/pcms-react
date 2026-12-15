import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * 목적: 모바일에서 행이 붙어 있는 한 덩어리 목록. 짝수 행에 옅은 배경(얼룩말)을 넣어 행을 구분한다.
 *       카드가 서로 떨어진 목록(일지, 장비 등)에는 쓰지 않는다.
 * 사용법:
 *   <MobileList>
 *     {items.map((n) => <MobileListItem key={n.id}><button ...>...</button></MobileListItem>)}
 *   </MobileList>
 *   행 배경과 눌림 색은 MobileListItem이 담당하므로 안쪽 버튼에는 bg 클래스를 주지 않는다.
 * props:
 *   MobileList     - children: MobileListItem 목록, flush: true면 둥근 모서리·그림자 없이 화면 폭에 붙인다(기본 false)
 *   MobileListItem - children: 행 내용, className: li에 추가할 클래스
 */
export function MobileList({ children, flush = false }: { children: ReactNode; flush?: boolean }) {
  return (
    <ul className={cn('bg-white divide-y divide-gray-100', !flush && 'rounded-2xl shadow-sm overflow-hidden')}>
      {children}
    </ul>
  )
}

export function MobileListItem({ children, className }: { children: ReactNode; className?: string }) {
  // 짝수 행 배경 위에서도 눌림이 보이도록 active 색을 얼룩말 색보다 확실히 진하게 둔다
  return <li className={cn('even:bg-slate-100 active:bg-gray-200', className)}>{children}</li>
}
