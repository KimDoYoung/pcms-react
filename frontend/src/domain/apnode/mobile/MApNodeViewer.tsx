/**
 * MApNodeViewer
 *
 * 목적: 모바일 파일관리의 전체화면 미리보기. 같은 폴더의 파일들을 좌우로 밀어 넘겨 본다.
 *       이미지는 검은 배경에 꽉 차게, 그 외(동영상/텍스트 등)는 공용 FilePreview로 보여준다.
 *       PDF와 Word·Excel·PowerPoint 등은 휴대폰에서 화면 안에 못 보여주므로 새 탭으로 여는 버튼을 둔다.
 * 사용법:
 *   <MApNodeViewer nodes={files} currentId={viewId} onChange={setViewId} onClose={close} onMore={openActions} onOpenInNewTab={openInNewTab} />
 *   열기/닫기는 화면(MApNodePage)이 URL(?view=id)로 관리해 휴대폰 뒤로가기로 닫히게 한다.
 * props:
 *   - nodes: ApNode[] - 넘겨 볼 파일 목록 (폴더 제외)
 *   - currentId: string - 지금 보는 파일 id
 *   - onChange: (id: string) => void - 좌우로 넘겼을 때
 *   - onClose: () => void
 *   - onMore: (node: ApNode) => void - 오른쪽 위 ⋯ 버튼 (동작 시트 열기)
 *   - onOpenInNewTab: (node: ApNode) => void - 'PDF 보기' / 'AView로 보기' 버튼
 */
import { useRef, type TouchEvent as ReactTouchEvent } from 'react'
import { ChevronLeft, ChevronRight, ExternalLink, MoreVertical, X } from 'lucide-react'
import FilePreview from '@/shared/components/FilePreview'
import { Button } from '@/shared/components/ui/button'
import { getNodeIcon, isImage, isPdf, needsAView } from '@/domain/apnode/utils/apNodeUtils'
import type { ApNode } from '@/domain/apnode/types/apnode'

interface Props {
  nodes: ApNode[]
  currentId: string
  onChange: (id: string) => void
  onClose: () => void
  onMore: (node: ApNode) => void
  onOpenInNewTab: (node: ApNode) => void
}

// 이 거리(px) 이상 가로로 밀어야 넘긴다. 세로 스크롤이나 살짝 닿은 것은 무시한다.
const SWIPE_THRESHOLD = 60

export default function MApNodeViewer({ nodes, currentId, onChange, onClose, onMore, onOpenInNewTab }: Props) {
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const index = nodes.findIndex((n) => n.id === currentId)
  const node = nodes[index]
  if (!node) return null

  const prev = index > 0 ? nodes[index - 1] : null
  const next = index < nodes.length - 1 ? nodes[index + 1] : null
  const image = isImage(node) && !!node.fileUrl

  function onTouchStart(e: ReactTouchEvent) {
    // 두 손가락(확대)일 때는 넘기기로 보지 않는다.
    touchStart.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null
  }

  function onTouchEnd(e: ReactTouchEvent) {
    const start = touchStart.current
    touchStart.current = null
    if (!start) return
    const dx = e.changedTouches[0].clientX - start.x
    const dy = e.changedTouches[0].clientY - start.y
    if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) < Math.abs(dy)) return
    if (dx < 0 && next) onChange(next.id)
    if (dx > 0 && prev) onChange(prev.id)
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white" role="dialog" aria-label={node.name}>
      <div className="flex items-center gap-1 px-1 pt-[env(safe-area-inset-top)] bg-black/80">
        <button type="button" onClick={onClose} className="w-11 h-11 flex items-center justify-center rounded-full active:bg-white/10" aria-label="닫기">
          <X className="w-6 h-6" />
        </button>
        <div className="flex-1 min-w-0 text-center">
          <p className="text-sm font-medium truncate">{node.name}</p>
          <p className="text-[11px] text-white/50">{index + 1} / {nodes.length}</p>
        </div>
        <button type="button" onClick={() => onMore(node)} className="w-11 h-11 flex items-center justify-center rounded-full active:bg-white/10" aria-label="더보기">
          <MoreVertical className="w-5 h-5" />
        </button>
      </div>

      <div className="relative flex-1 min-h-0" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {node.fileUrl && (isPdf(node) || needsAView(node)) ? (
          <div className="h-full bg-white text-gray-600 flex flex-col items-center justify-center gap-4 px-14 text-center">
            <span className="[&>svg]:size-16">{getNodeIcon(node)}</span>
            <p className="text-sm">이 문서는 새 탭에서 볼 수 있습니다.</p>
            <Button className="h-11 px-6" onClick={() => onOpenInNewTab(node)}>
              <ExternalLink className="w-4 h-4" /> {isPdf(node) ? 'PDF 보기' : 'AView로 보기'}
            </Button>
          </div>
        ) : image ? (
          <img
            key={node.id}
            src={node.fileUrl}
            alt={node.name}
            className="w-full h-full object-contain select-none"
            // 원본이 클 수 있어 썸네일을 배경으로 먼저 보여준다.
            style={node.thumbnailUrl ? { background: `center / contain no-repeat url("${node.thumbnailUrl}")` } : undefined}
          />
        ) : node.fileUrl ? (
          <div className="h-full bg-white text-gray-800">
            <FilePreview
              key={node.id}
              url={node.fileUrl}
              name={node.originalName ?? node.name}
              contentType={node.contentType}
              thumbnailUrl={node.thumbnailUrl}
              className="h-full"
              fallback={<p className="p-6 text-center text-sm text-gray-500">미리보기를 지원하지 않는 형식입니다.<br />오른쪽 위 ⋯ 에서 다운로드하거나 다른 앱으로 보내세요.</p>}
            />
          </div>
        ) : (
          <p className="h-full flex items-center justify-center text-sm text-white/60">
            {node.brokenLink ? '원본이 삭제된 링크입니다.' : '파일 정보를 찾을 수 없습니다.'}
          </p>
        )}

        {prev && (
          <button type="button" onClick={() => onChange(prev.id)} className="absolute left-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/40 flex items-center justify-center" aria-label="이전">
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}
        {next && (
          <button type="button" onClick={() => onChange(next.id)} className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/40 flex items-center justify-center" aria-label="다음">
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>
      <div className="pb-[env(safe-area-inset-bottom)]" />
    </div>
  )
}
