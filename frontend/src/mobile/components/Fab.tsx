/**
 * Fab
 *
 * 목적: 모바일 화면 오른쪽 아래에 떠 있는 주 동작 버튼(Floating Action Button). 하단 탭바 위에 놓인다.
 * 사용법: <Fab label="올리기" onClick={() => setSheetOpen(true)}><Plus /></Fab>
 * props:
 *   - label: string - 화면읽기용 이름(aria-label)
 *   - onClick: () => void
 *   - children: ReactNode - 아이콘
 */
import type { ReactNode } from 'react'

export default function Fab({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      // 하단 탭바(h-14) + 안전영역 위에 띄운다.
      className="fixed right-4 bottom-[calc(3.5rem+env(safe-area-inset-bottom)+1rem)] z-30 w-14 h-14 rounded-full bg-blue-600 text-white shadow-lg flex items-center justify-center active:scale-95 transition-transform [&_svg]:w-7 [&_svg]:h-7"
    >
      {children}
    </button>
  )
}
