import type { ShortcutGroup } from '@/shared/components/ShortcutHelpDialog'

/**
 * 파일관리(ApNode) 키보드 단축키 정의 — 도움말(? 키) 표시용.
 * 실제 동작은 ApNodePage(검색/도움말), ApNodeFileArea(목록), ApNodeQuickLook(미리보기)에 있으므로
 * 단축키를 바꾸면 이 목록도 함께 고친다.
 */
export const APNODE_SHORTCUTS: ShortcutGroup[] = [
  {
    title: '목록 이동',
    items: [
      { keys: ['←', '→', 'h', 'l'], desc: '이전 / 다음 항목' },
      { keys: ['↑', '↓', 'k', 'j'], desc: '위 / 아래 (썸네일은 한 줄)' },
      { keys: ['Home', 'End'], desc: '처음 / 마지막 항목' },
      { keys: ['Enter'], desc: '폴더 열기 / 파일 미리보기' },
      { keys: ['Backspace'], desc: '상위 폴더 (있던 폴더에 커서)' },
    ],
  },
  {
    title: '항목 (마우스 올린 항목, 없으면 커서 항목)',
    items: [
      { keys: ['Space'], desc: 'Quick Look 미리보기' },
      { keys: ['x'], desc: '선택 / 해제' },
      { keys: ['r'], desc: '이름 변경' },
      { keys: ['v'], desc: 'AView 로 보기' },
      { keys: ['d'], desc: '다운로드' },
      { keys: ['Delete'], desc: '삭제' },
    ],
  },
  {
    title: 'Quick Look 미리보기 창',
    items: [
      { keys: ['←', '→'], desc: '이전 / 다음 항목' },
      { keys: ['Space', 'Esc'], desc: '닫기' },
      { keys: ['Enter'], desc: '폴더면 열기' },
      { keys: ['F2', 'r'], desc: '이름 변경 (Enter 저장 / Esc 취소)' },
    ],
  },
  {
    title: '검색 / 기타',
    items: [
      { keys: ['/', 'Ctrl+K'], desc: '검색창으로 이동' },
      { keys: ['Enter'], desc: '(전체 범위) 검색 / 결과 열기' },
      { keys: ['↑', '↓'], desc: '검색 결과 이동' },
      { keys: ['Esc'], desc: '검색 지우기' },
      { keys: ['?'], desc: '이 도움말' },
    ],
  },
]
