/**
 * 목적: 에디터에 이모지/특수문자/상용구/템플릿을 삽입하기 위한 선택 팝업.
 *       cms.assets 테이블(atype=EMOJI|SYMBOL|PHRASE|TEMPLATE)에서 목록을 조회해 보여준다.
 *       - EMOJI/SYMBOL: 10열 그리드 표시 (방향키 상하좌우 탐색 및 Enter로 개별 삽입).
 *       - PHRASE/TEMPLATE: 뱃지 형태 flex 배치 (좌우/상하 화살표 탐색 및 Enter로 전체 삽입).
 *       - 키보드 화살표 선택 시 자동 스크롤(scrollIntoView) 및 명확한 고대비 하이라이트 제공.
 *       - EMOJI: 하단에 '이모지 검색' 버튼을 제공하여 외부/내부 이모지 검색 모달과 연동.
 *
 * 사용법:
 *   <AssetPickerPopup
 *     atype="PHRASE"
 *     position={{ x: 100, y: 200 }}
 *     onSelect={(v) => insert(v)}
 *     onClose={() => setOpen(false)}
 *     onOpenSearchModal={() => setEmojiModalOpen(true)}
 *   />
 *
 * props:
 *   - atype: 'EMOJI' | 'SYMBOL' | 'PHRASE' | 'TEMPLATE' - 조회할 자산 타입
 *   - position: { x: number; y: number } - 팝업이 뜰 viewport 좌표
 *   - onSelect: (value: string) => void - 항목 선택 시 콜백
 *   - onClose: () => void - 팝업 닫기 요청 (Escape, 바깥 클릭)
 *   - onOpenSearchModal?: () => void - 이모지 찾기 모달 오픈 콜백
 */
import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'
import { isElementVisible } from '@/lib/utils'
import type { AssetDto, AssetType } from '@/domain/asset/types/asset'
import { Search } from 'lucide-react'

interface Props {
  atype: AssetType
  position: { x: number; y: number }
  onSelect: (value: string) => void
  onClose: () => void
  onOpenSearchModal?: () => void
}

export default function AssetPickerPopup({ atype, position, onSelect, onClose, onOpenSearchModal }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const [adjusted, setAdjusted] = useState(position)
  const COLS = 10

  const isListMode = atype === 'PHRASE' || atype === 'TEMPLATE'

  const { data = [], isLoading } = useQuery<AssetDto[]>({
    queryKey: ['assets', atype],
    queryFn: () => apiClient.get<AssetDto[]>('/assets', { params: { atype } }),
  })

  // EMOJI/SYMBOL: 콤마 분할 그리드 아이템
  const gridItems = isListMode
    ? []
    : data.flatMap((a) =>
        a.value.split(',').map((v) => v.trim()).filter(Boolean).map((v) => ({ label: a.name, value: v })),
      )

  // PHRASE/TEMPLATE: 각 자산이 하나의 목록 아이템 (value 전체 삽입)
  const listItems = isListMode ? data.map((a) => ({ label: a.name, value: a.value })) : []

  const items = isListMode ? listItems : gridItems

  // refs for stale-closure free keydown handling
  const itemsRef = useRef(items)
  itemsRef.current = items
  const activeIndexRef = useRef(activeIndex)
  activeIndexRef.current = activeIndex

  // 타입 변경 시 activeIndex 초기화
  useEffect(() => {
    setActiveIndex(0)
  }, [atype])

  // activeIndex 변경 시 해당 버튼으로 자동 스크롤
  useEffect(() => {
    itemRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  // 화면 밖으로 나가지 않도록 좌표 보정
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    let x = position.x
    let y = position.y
    if (x + rect.width > window.innerWidth) x = Math.max(8, window.innerWidth - rect.width - 8)
    if (y + rect.height > window.innerHeight) y = Math.max(8, window.innerHeight - rect.height - 8)
    setAdjusted({ x, y })
  }, [position])

  useEffect(() => {
    function onMouseDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose()
      }
    }

    function onKeyDown(e: KeyboardEvent) {
      if (!isElementVisible(containerRef.current)) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
        return
      }

      const currentItems = itemsRef.current
      const curIdx = activeIndexRef.current
      const total = currentItems.length

      if (e.key === 'Enter') {
        e.preventDefault()
        e.stopPropagation()
        if (total > 0 && currentItems[curIdx]) {
          onSelect(currentItems[curIdx].value)
        }
        return
      }

      if (total === 0) return

      if (isListMode) {
        // 상용구/템플릿 뱃지 목록 탐색 (좌우/상하 화살표 및 Tab 지원)
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey)) {
          e.preventDefault()
          e.stopPropagation()
          setActiveIndex((prev) => (prev + 1) % total)
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey)) {
          e.preventDefault()
          e.stopPropagation()
          setActiveIndex((prev) => (prev - 1 + total) % total)
        } else if (e.key === 'Home') {
          e.preventDefault()
          e.stopPropagation()
          setActiveIndex(0)
        } else if (e.key === 'End') {
          e.preventDefault()
          e.stopPropagation()
          setActiveIndex(total - 1)
        }
      } else {
        // 이모지/특수문자 그리드 탐색
        if (e.key === 'ArrowRight') {
          e.preventDefault()
          e.stopPropagation()
          setActiveIndex((prev) => (prev + 1) % total)
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault()
          e.stopPropagation()
          setActiveIndex((prev) => (prev - 1 + total) % total)
        } else if (e.key === 'ArrowDown') {
          e.preventDefault()
          e.stopPropagation()
          setActiveIndex((prev) => Math.min(prev + COLS, total - 1))
        } else if (e.key === 'ArrowUp') {
          e.preventDefault()
          e.stopPropagation()
          setActiveIndex((prev) => Math.max(prev - COLS, 0))
        }
      }
    }

    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [onSelect, onClose, isListMode])

  const popupTitle =
    atype === 'PHRASE'
      ? '상용구 삽입'
      : atype === 'TEMPLATE'
      ? '템플릿 삽입'
      : atype === 'EMOJI'
      ? '이모지 삽입'
      : '특수문자 삽입'

  return (
    <div
      ref={containerRef}
      style={{ position: 'fixed', left: adjusted.x, top: adjusted.y, zIndex: 50 }}
      className={`bg-white rounded-lg shadow-2xl border border-gray-200 p-2.5 ${
        isListMode ? 'w-80 sm:w-96 max-h-72' : 'w-96 max-h-80'
      } overflow-hidden flex flex-col`}
    >
      {/* 팝업 상단 헤더 및 단축키 안내 */}
      <div className="px-1.5 pb-2 mb-1.5 border-b border-gray-100 flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5 font-bold text-gray-800">
          <span>{popupTitle}</span>
          <span className="text-[11px] font-normal text-gray-400">({items.length})</span>
        </div>
        <span className="text-[10px] text-gray-400 font-mono">
          {isListMode ? '[←→] 선택 · [Enter] 삽입 · [Esc] 닫기' : '[방향키] 선택 · [Enter] 삽입 · [Esc] 닫기'}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <p className="w-full text-center text-xs text-gray-400 py-6">불러오는 중...</p>
        ) : isListMode ? (
          // PHRASE / TEMPLATE: 뱃지 형태 flex 배치
          <div className="flex flex-wrap gap-1.5 p-1">
            {items.map((item, idx) => {
              const isSelected = idx === activeIndex
              return (
                <button
                  ref={(el) => {
                    itemRefs.current[idx] = el
                  }}
                  key={`${item.label}-${idx}`}
                  type="button"
                  title={item.value}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => onSelect(item.value)}
                  className={`px-2.5 py-1 border rounded-md text-xs font-medium cursor-pointer transition-colors max-w-[160px] truncate ${
                    isSelected
                      ? atype === 'PHRASE'
                        ? 'bg-purple-600 text-white border-purple-600 shadow-xs ring-2 ring-purple-300 font-semibold'
                        : 'bg-indigo-600 text-white border-indigo-600 shadow-xs ring-2 ring-indigo-300 font-semibold'
                      : atype === 'PHRASE'
                      ? 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100'
                      : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                  }`}
                >
                  {item.label}
                </button>
              )
            })}
            {items.length === 0 && (
              <p className="w-full text-center text-xs text-gray-400 py-6">
                등록된 항목이 없습니다.<br />
                자산 관리에서 추가해 주세요.
              </p>
            )}
          </div>
        ) : (
          // EMOJI / SYMBOL: 10열 그리드 뷰
          <div className="grid grid-cols-10 gap-1 p-0.5">
            {items.map((item, idx) => {
              const isSelected = idx === activeIndex
              return (
                <button
                  ref={(el) => {
                    itemRefs.current[idx] = el
                  }}
                  key={`${item.value}-${idx}`}
                  type="button"
                  title={item.label}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => onSelect(item.value)}
                  className={`flex items-center justify-center h-8 w-8 text-lg rounded transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-600 text-white font-bold shadow-xs ring-2 ring-blue-300'
                      : 'hover:bg-gray-100 text-gray-800'
                  }`}
                >
                  {item.value}
                </button>
              )
            })}
            {items.length === 0 && (
              <p className="col-span-10 text-center text-xs text-gray-400 py-6">
                등록된 항목이 없습니다.<br />
                자산 관리에서 추가해 주세요.
              </p>
            )}
          </div>
        )}
      </div>

      {/* 이모지 팝업일 때 하단 검색 모달 오픈 버튼 제공 */}
      {atype === 'EMOJI' && onOpenSearchModal && (
        <div className="mt-2 pt-2 border-t border-gray-100 flex items-center justify-between">
          <span className="text-[11px] text-gray-400 pl-1">자산 이모지</span>
          <button
            type="button"
            onClick={() => {
              onClose()
              onOpenSearchModal()
            }}
            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium px-2 py-1 rounded-md hover:bg-blue-50 transition-colors cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span>이모지 찾기</span>
          </button>
        </div>
      )}
    </div>
  )
}

