/**
 * QuickMenu
 *
 * 목적: 모바일 홈의 바로가기 메뉴. 개수가 늘어도 한 줄만 차지한다.
 *       한 번에 4개가 보이고, 양쪽 화살표를 누르거나 옆으로 밀면 이전/다음 메뉴가 나온다.
 *       더 갈 곳이 있는 쪽에만 화살표가 보인다(처음이면 오른쪽만, 끝이면 왼쪽만). 4개 이하면 화살표가 없다.
 *       다른 화면에 다녀와도 보던 위치가 유지된다(새로고침하면 처음부터).
 * 사용법:
 *   <QuickMenu items={[{ label: '달력', icon: CalendarDays, color: 'bg-amber-50 text-amber-600', onClick: () => navigate('/m/calendar') }]} />
 * props:
 *   - items: QuickMenuItem[] - label, icon(lucide 아이콘), color(아이콘 배경/글자색 클래스), onClick
 */
import { useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'

const VISIBLE_COUNT = 4

// 홈을 떠나면 컴포넌트가 사라지므로 넘긴 위치를 밖에 둔다.
let lastScrollLeft = 0

export interface QuickMenuItem {
  label: string
  icon: LucideIcon
  color: string
  onClick: () => void
}

export default function QuickMenu({ items }: { items: QuickMenuItem[] }) {
  const listRef = useRef<HTMLDivElement>(null)
  const [canMove, setCanMove] = useState({ prev: false, next: false })
  const hasArrows = items.length > VISIBLE_COUNT

  function updateCanMove() {
    const el = listRef.current
    if (!el) return
    // 화면 배율에 따라 scrollLeft가 소수라서 끝에서도 1px쯤 모자랄 수 있다.
    const prev = el.scrollLeft > 2
    const next = el.scrollLeft + el.clientWidth < el.scrollWidth - 2
    setCanMove((c) => (c.prev === prev && c.next === next ? c : { prev, next }))
  }

  // 그려지기 전에 되돌려야 첫 페이지가 잠깐 보였다 넘어가지 않는다.
  useLayoutEffect(() => {
    if (listRef.current) listRef.current.scrollLeft = lastScrollLeft
    updateCanMove()
    window.addEventListener('resize', updateCanMove)
    return () => window.removeEventListener('resize', updateCanMove)
  }, [items.length])

  function movePage(direction: 1 | -1) {
    const el = listRef.current
    el?.scrollBy({ left: direction * el.clientWidth, behavior: 'smooth' })
  }

  return (
    <section className="flex items-stretch bg-white rounded-2xl shadow-sm overflow-hidden">
      {hasArrows && <Arrow label="이전 메뉴" icon={ChevronLeft} visible={canMove.prev} onClick={() => movePage(-1)} />}
      <div
        ref={listRef}
        onScroll={(e) => {
          lastScrollLeft = e.currentTarget.scrollLeft
          updateCanMove()
        }}
        className="flex-1 min-w-0 flex overflow-x-auto overscroll-x-contain snap-x snap-mandatory py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map(({ label, icon: Icon, color, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            className="basis-1/4 shrink-0 snap-start flex flex-col items-center justify-center gap-1.5 py-2 rounded-xl active:bg-gray-100 transition-colors"
          >
            <span className={`w-12 h-12 rounded-2xl flex items-center justify-center ${color}`}>
              <Icon className="w-6 h-6" />
            </span>
            <span className="text-sm font-medium text-gray-700 whitespace-nowrap">{label}</span>
          </button>
        ))}
      </div>
      {hasArrows && <Arrow label="다음 메뉴" icon={ChevronRight} visible={canMove.next} onClick={() => movePage(1)} />}
    </section>
  )
}

/** 숨길 때도 자리는 남긴다. 자리가 사라지면 목록 폭이 바뀌어 넘기는 도중 아이콘이 흔들린다. */
function Arrow({ label, icon: Icon, visible, onClick }: { label: string; icon: LucideIcon; visible: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn('w-8 shrink-0 flex items-center justify-center text-gray-500 active:bg-gray-100', !visible && 'invisible')}
    >
      <Icon className="w-6 h-6" />
    </button>
  )
}
