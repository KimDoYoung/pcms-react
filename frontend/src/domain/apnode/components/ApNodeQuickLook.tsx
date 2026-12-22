/**
 * 목적: 파일관리(ApNode)의 Quick Look 미리보기 창 (macOS Finder 방식).
 *       목록 위에 큰 창으로 파일 내용을 바로 보여주고, 창을 띄운 채로 이전/다음 항목으로 넘길 수 있다.
 *       내용 렌더는 범용 FilePreview 에 맡기고, 여기서는 메타정보와 AView/다운로드/폴더 열기 버튼을 담당한다.
 *
 * 사용법:
 *   <ApNodeQuickLook node={quickLookNode} items={displayItems}
 *     onChange={(n) => setQuickLookId(n.id)} onClose={() => setQuickLookId(null)}
 *     onOpenAView={handleView} onDownload={handleDownload} onOpenFolder={(n) => navigate(n.id)} />
 *
 * 단축키 (창이 열려 있을 때):
 *   - Space / Esc: 닫기
 *   - ← ↑ / → ↓: 이전 / 다음 항목 (동영상·오디오 컨트롤에 포커스가 있으면 해당 컨트롤이 우선)
 *   - Enter: 폴더면 그 폴더로 이동
 *   - F2 또는 r: 이름 변경 (헤더의 이름이 입력칸으로 바뀜. 파일은 확장자 고정, Enter 저장 / Esc 취소)
 *   (PDF 화면을 클릭하면 키 입력이 PDF 뷰어로 가므로, 창의 빈 곳을 클릭한 뒤 사용)
 *
 * props:
 *   - node: ApNode | null - 미리보기할 항목 (null 이면 닫힘)
 *   - items: ApNode[] - 이전/다음 이동 대상 목록 (현재 화면에 보이는 순서)
 *   - onChange: (node) => void - 이전/다음으로 항목이 바뀔 때
 *   - onClose: () => void - 닫기
 *   - onOpenAView: (node) => void - 'AView로 열기'
 *   - onDownload: (node) => void - '다운로드'
 *   - onOpenFolder: (node) => void - 폴더 '열기'
 *   - onRename?: (node, newName) => void - 이름 변경 저장 (미전달 시 이름 변경 기능 숨김). newName은 확장자 포함 전체 이름
 *   - isRenaming?: boolean - 이름 변경 요청 진행 중 여부
 */
import { useEffect, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Download, ExternalLink, FolderOpen, Globe, Loader2, Pencil, X } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@/shared/components/ui/dialog'
import { Button } from '@/shared/components/ui/button'
import FilePreview from '@/shared/components/FilePreview'
import { formatDate, formatFileSize } from '@/lib/utils'
import type { ApNode } from '@/domain/apnode/types/apnode'
import { getNodeIcon } from '@/domain/apnode/utils/apNodeUtils'

interface Props {
  node: ApNode | null
  items: ApNode[]
  onChange: (node: ApNode) => void
  onClose: () => void
  onOpenAView: (node: ApNode) => void
  onDownload: (node: ApNode) => void
  onOpenFolder: (node: ApNode) => void
  onRename?: (node: ApNode, newName: string) => void
  isRenaming?: boolean
}

// 파일은 확장자를 고정하고 이름 부분만 편집하게 해서 실수로 확장자가 사라지는 것을 막는다 (ApNodePage 이름 변경과 동일 규칙)
function splitName(node: ApNode): { base: string; ext: string } {
  const dot = node.nodeType === 'D' ? -1 : node.name.lastIndexOf('.')
  const hasExt = dot > 0 && dot < node.name.length - 1
  return hasExt ? { base: node.name.slice(0, dot), ext: node.name.slice(dot) } : { base: node.name, ext: '' }
}

// 이 요소들에 포커스가 있으면 Space/방향키를 그 요소의 기본 동작(재생, 탐색, 버튼 클릭)에 양보한다.
const KEY_OWNER_TAGS = new Set(['VIDEO', 'AUDIO', 'INPUT', 'TEXTAREA', 'BUTTON', 'SELECT'])

export default function ApNodeQuickLook({ node, items, onChange, onClose, onOpenAView, onDownload, onOpenFolder, onRename, isRenaming = false }: Props) {
  const contentRef = useRef<HTMLDivElement>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const nodeId = node?.id
  const nodeName = node?.name

  // 다른 항목으로 넘기거나, 저장이 끝나 이름이 바뀌면 편집 상태를 닫는다
  useEffect(() => {
    setEditing(false)
  }, [nodeId, nodeName])

  function startRename() {
    if (!node || !onRename) return
    setDraft(splitName(node).base)
    setEditing(true)
  }

  function cancelRename() {
    setEditing(false)
    contentRef.current?.focus()
  }

  function commitRename() {
    if (!node || !onRename) return
    const { ext } = splitName(node)
    const base = draft.trim()
    if (!base) return
    const name = ext && !base.toLowerCase().endsWith(ext.toLowerCase()) ? base + ext : base
    if (name === node.name) { cancelRename(); return }
    onRename(node, name)
    contentRef.current?.focus()
  }
  const index = node ? items.findIndex((n) => n.id === node.id) : -1
  const isFolder = node?.nodeType === 'D' || (node?.nodeType === 'L' && !node.fileUrl)

  function move(delta: number) {
    if (index < 0 || items.length === 0) return
    const next = items[(index + delta + items.length) % items.length]
    onChange(next)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (!node) return
    const target = e.target as HTMLElement
    if (KEY_OWNER_TAGS.has(target.tagName)) return
    // 창 밖(파일목록)의 window 단축키가 같은 키를 다시 처리하지 않도록 전파를 막는다.
    if (e.key === ' ') {
      e.preventDefault(); e.stopPropagation(); onClose()
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault(); e.stopPropagation(); move(-1)
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault(); e.stopPropagation(); move(1)
    } else if (e.key === 'Enter' && isFolder) {
      e.preventDefault(); e.stopPropagation(); onOpenFolder(node)
    } else if ((e.key === 'F2' || e.key === 'r' || e.code === 'KeyR') && onRename && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault(); e.stopPropagation(); startRename()
    }
  }

  return (
    <Dialog open={!!node} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent
        ref={contentRef}
        showCloseButton={false}
        aria-describedby={undefined}
        onKeyDown={handleKeyDown}
        // 이름 입력 중 Esc는 창 닫기가 아니라 편집 취소로 쓴다 (Radix는 document 캡처 단계에서 Esc를 처리하므로 여기서 막아야 함)
        onEscapeKeyDown={(e) => { if (editing) { e.preventDefault(); cancelRename() } }}
        // 첫 버튼(AView)에 자동 포커스되면 Space 가 버튼 클릭이 되므로 창 자체에 포커스를 둔다.
        onOpenAutoFocus={(e) => { e.preventDefault(); contentRef.current?.focus() }}
        className="w-[92vw] max-w-[92vw] sm:max-w-[92vw] h-[88vh] p-0 gap-0 flex flex-col overflow-hidden"
      >
        {node && (
          <>
            {/* 헤더 */}
            <div className="flex items-center gap-2 px-4 py-2.5 border-b border-gray-100 shrink-0">
              <span className="shrink-0 [&_svg]:w-5 [&_svg]:h-5">{getNodeIcon(node)}</span>
              {editing ? (
                <div className="flex items-center gap-1 min-w-0 flex-1 max-w-xl">
                  <DialogTitle className="sr-only">{node.name}</DialogTitle>
                  <input
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onFocus={(e) => e.target.select()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); commitRename() }
                    }}
                    disabled={isRenaming}
                    className="min-w-0 flex-1 h-7 px-2 text-sm border border-blue-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-200"
                  />
                  {splitName(node).ext && <span className="text-sm text-gray-400 shrink-0">{splitName(node).ext}</span>}
                  <Button size="sm" variant="ghost" onClick={commitRename} disabled={isRenaming || !draft.trim()} title="저장 (Enter)">
                    {isRenaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4 text-blue-600" />}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={cancelRename} disabled={isRenaming} title="취소 (Esc)">
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ) : (
                <>
                  <DialogTitle className="text-sm font-semibold text-gray-800 truncate">{node.name}</DialogTitle>
                  {onRename && (
                    <Button size="sm" variant="ghost" className="shrink-0 h-7 px-1.5" onClick={startRename} title="이름 변경 (F2 / R)">
                      <Pencil className="w-3.5 h-3.5 text-gray-500" />
                    </Button>
                  )}
                </>
              )}
              {index >= 0 && <span className="text-xs text-gray-400 shrink-0">{index + 1} / {items.length}</span>}
              <div className="ml-auto flex items-center gap-1.5 shrink-0">
                <Button size="sm" variant="ghost" onClick={() => move(-1)} title="이전 (←)">
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => move(1)} title="다음 (→)">
                  <ChevronRight className="w-4 h-4" />
                </Button>
                {isFolder ? (
                  <Button size="sm" variant="outline" onClick={() => onOpenFolder(node)}>
                    <FolderOpen className="w-4 h-4" /> 열기
                  </Button>
                ) : (
                  <>
                    <Button size="sm" variant="outline" onClick={() => onOpenAView(node)} title="AView 로 새 창에서 보기">
                      <ExternalLink className="w-4 h-4" /> AView로 열기
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => onDownload(node)}>
                      <Download className="w-4 h-4" /> 다운로드
                    </Button>
                  </>
                )}
                <Button size="sm" variant="ghost" onClick={onClose} title="닫기 (Space / Esc)">
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* 본문 */}
            <div className="flex-1 min-h-0 bg-gray-50">
              {isFolder ? (
                <FolderSummary node={node} />
              ) : node.fileUrl ? (
                <FilePreview
                  url={node.fileUrl}
                  name={node.originalName ?? node.name}
                  contentType={node.contentType}
                  thumbnailUrl={node.thumbnailUrl}
                  fallback={<Unsupported node={node} onOpenAView={onOpenAView} onDownload={onDownload} />}
                />
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-gray-400">
                  {node.brokenLink ? '원본이 삭제된 링크입니다.' : '파일 정보를 찾을 수 없습니다.'}
                </div>
              )}
            </div>

            {/* 메타정보 */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 border-t border-gray-100 text-xs text-gray-500 shrink-0">
              {!isFolder && node.fileSize != null && <span>{formatFileSize(node.fileSize)}</span>}
              {!isFolder && node.contentType && <span>{node.contentType}</span>}
              {node.width && node.height ? <span>{node.width} × {node.height}</span> : null}
              {node.modifyDt && <span>수정 {formatDate(node.modifyDt, false, true, false, true)}</span>}
              {node.isPublic && (
                <span className="inline-flex items-center gap-1 text-green-600">
                  <Globe className="w-3 h-3" /> 공개
                </span>
              )}
              <span className="ml-auto text-gray-400">Space/Esc 닫기 · ←→ 이전/다음{onRename ? ' · F2/R 이름 변경' : ''}</span>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function FolderSummary({ node }: { node: ApNode }) {
  return (
    <div className="h-full flex flex-col items-center justify-center gap-3 text-gray-500">
      <span className="[&_svg]:w-16 [&_svg]:h-16">{getNodeIcon(node)}</span>
      <p className="text-sm">
        하위 항목 {node.childCount ?? 0}개 · {formatFileSize(node.totalSize ?? 0)}
      </p>
      <p className="text-xs text-gray-400">Enter 또는 '열기'로 폴더로 이동</p>
    </div>
  )
}

function Unsupported({ node, onOpenAView, onDownload }: { node: ApNode; onOpenAView: (n: ApNode) => void; onDownload: (n: ApNode) => void }) {
  return (
    <div className="flex flex-col items-center gap-3 text-gray-500">
      <span className="[&_svg]:w-16 [&_svg]:h-16">{getNodeIcon(node)}</span>
      <p className="text-sm">이 형식은 미리보기를 지원하지 않습니다.</p>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => onOpenAView(node)}>
          <ExternalLink className="w-4 h-4" /> AView로 열기
        </Button>
        <Button size="sm" variant="outline" onClick={() => onDownload(node)}>
          <Download className="w-4 h-4" /> 다운로드
        </Button>
      </div>
    </div>
  )
}
