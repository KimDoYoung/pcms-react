/**
 * 목적: ApNode 파일의 공개(Public) 공유 상태를 설정하고, 외부 공유용 고유 URL을 복사/재발급하는 모달 컴포넌트.
 *       이미지, PDF 등 웹 열람 가능 파일의 공개 링크 생성 및 비공개 전환, 조회수 확인, 브라우저 미리보기를 지원한다.
 *
 * 사용법:
 *   <ApNodePublicShareModal
 *     node={targetNode}
 *     onClose={() => setTargetNode(null)}
 *     onNodeUpdated={(updated) => updateNodeInList(updated)}
 *   />
 *
 * props:
 *   - node: ApNode | null - 공개 공유 대상 노드 (null이면 모달 닫힘)
 *   - onClose: () => void - 모달 닫기 콜백
 *   - onNodeUpdated?: (updated: ApNode) => void - 공개 상태 변경 시 부모 컴포넌트 노드 갱신 콜백
 */
import { useState, useEffect } from 'react'
import {
  Globe,
  Copy,
  ExternalLink,
  RefreshCw,
  Eye,
  Lock,
  Check,
  Code,
  Loader2,
} from 'lucide-react'
import { apiClient, getApiFullBaseUrl } from '@/lib/apiClient'
import { copyTextToClipboard, formatFileSize } from '@/lib/utils'
import { useMessage } from '@/shared/hooks/useMessage'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import type { ApNode } from '../types/apnode'
import { getNodeIcon, getPublicFileUrl, isImage } from '../utils/apNodeUtils'

interface Props {
  node: ApNode | null
  onClose: () => void
  onNodeUpdated?: (updated: ApNode) => void
}

export default function ApNodePublicShareModal({ node, onClose, onNodeUpdated }: Props) {
  const [currentNode, setCurrentNode] = useState<ApNode | null>(node)
  const [isLoading, setIsLoading] = useState(false)
  const { showMessage } = useMessage()

  useEffect(() => {
    setCurrentNode(node)
  }, [node])

  if (!currentNode) return null

  const isPublic = !!currentNode.isPublic

  // 백엔드 제공 publicUrl 우선 사용, 없을 경우 현재 도메인 기반 조립
  const publicUrl = getPublicFileUrl(currentNode)

  async function handleTogglePublic(nextPublicState: boolean) {
    if (!currentNode) return
    setIsLoading(true)
    try {
      const updated = await apiClient.patch<ApNode>(`/apnode/${currentNode.id}/public`, {
        isPublic: nextPublicState,
      })
      setCurrentNode(updated)
      onNodeUpdated?.(updated)
      if (nextPublicState) {
        showMessage('공개 공유가 활성화되었습니다. 링크가 발급되었습니다.', 'success')
      } else {
        showMessage('비공개로 전환되었습니다. 기존 링크는 즉시 차단됩니다.', 'info')
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '공개 상태 변경에 실패했습니다.'
      showMessage(msg, 'error')
    } finally {
      setIsLoading(false)
    }
  }

  async function handleRegenerateKey() {
    if (!currentNode) return
    if (!confirm('새 링크를 발급하시겠습니까? 이전에 공유했던 기존 링크는 즉시 무효화됩니다.')) {
      return
    }
    setIsLoading(true)
    try {
      const updated = await apiClient.post<ApNode>(`/apnode/${currentNode.id}/regenerate-share-key`, {})
      setCurrentNode(updated)
      onNodeUpdated?.(updated)
      showMessage('새로운 링크가 발급되었습니다. 이전 링크는 사용할 수 없습니다.', 'success')
    } catch (err) {
      const msg = err instanceof Error ? err.message : '링크 재발급에 실패했습니다.'
      showMessage(msg, 'error')
    } finally {
      setIsLoading(false)
    }
  }

  async function handleCopyUrl() {
    if (!publicUrl) return
    try {
      await copyTextToClipboard(publicUrl)
      showMessage('공개 링크 URL이 클립보드에 복사되었습니다.', 'success')
    } catch {
      showMessage('클립보드 복사에 실패했습니다.', 'error')
    }
  }

  async function handleCopyHtmlSnippet() {
    if (!publicUrl || !currentNode) return
    const snippet = isImage(currentNode)
      ? `<img src="${publicUrl}" alt="${currentNode.name}" />`
      : `<a href="${publicUrl}" target="_blank" rel="noopener noreferrer">${currentNode.name}</a>`
    try {
      await copyTextToClipboard(snippet)
      showMessage('HTML 삽입 태그가 복사되었습니다.', 'success')
    } catch {
      showMessage('클립보드 복사에 실패했습니다.', 'error')
    }
  }

  function handleOpenInNewTab() {
    if (!publicUrl) return
    window.open(publicUrl, '_blank', 'noopener,noreferrer')
  }

  return (
    <Dialog open={!!node} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-gray-900">
            <Globe className="w-5 h-5 text-emerald-600" />
            공개 링크 공유 설정
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          {/* 대상 파일 정보 카드 */}
          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100">
            <div className="shrink-0">{getNodeIcon(currentNode)}</div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-gray-900 truncate" title={currentNode.name}>
                {currentNode.name}
              </p>
              <div className="flex items-center gap-3 text-xs text-gray-500 mt-0.5">
                <span>크기: {formatFileSize(currentNode.fileSize || currentNode.totalSize || 0)}</span>
                {currentNode.contentType && <span>형식: {currentNode.contentType}</span>}
              </div>
            </div>
          </div>

          {/* 공개 여부 상태 제어 바 */}
          <div className="flex items-center justify-between p-3.5 rounded-lg border border-gray-200 bg-white">
            <div className="flex items-center gap-2.5">
              <div
                className={`p-2 rounded-full ${
                  isPublic ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'
                }`}
              >
                {isPublic ? <Globe className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-800">
                  {isPublic ? '공개 중 (외부 링크 열람 가능)' : '비공개 (접근 차단)'}
                </p>
                <p className="text-xs text-gray-500">
                  {isPublic
                    ? '링크를 가진 사람은 누구나 브라우저에서 열람하거나 다운로드할 수 있습니다.'
                    : '공개 스위치를 켜면 외부 사람에게 전달할 수 있는 전용 URL이 발급됩니다.'}
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant={isPublic ? 'destructive' : 'default'}
              size="sm"
              disabled={isLoading}
              onClick={() => handleTogglePublic(!isPublic)}
              className={
                isPublic
                  ? 'h-8 text-xs bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 shadow-none'
                  : 'h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white'
              }
            >
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
              ) : isPublic ? (
                <Lock className="w-3.5 h-3.5 mr-1" />
              ) : (
                <Globe className="w-3.5 h-3.5 mr-1" />
              )}
              {isPublic ? '비공개로 전환' : '공개로 전환'}
            </Button>
          </div>

          {/* 공개 활성화 시 URL 복사 및 제어 영역 */}
          {isPublic ? (
            <div className="flex flex-col gap-3 p-3.5 bg-emerald-50/50 rounded-lg border border-emerald-200 animate-in fade-in duration-150">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-emerald-900 flex items-center gap-1">
                  <Check className="w-3.5 h-3.5 text-emerald-600" /> 발급된 공개 URL
                </span>
                <span className="text-emerald-700 flex items-center gap-1 font-medium">
                  <Eye className="w-3.5 h-3.5" /> 누적 조회: {currentNode.publicViewCount ?? 0}회
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <Input
                  readOnly
                  value={publicUrl}
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                  className="h-8 text-xs bg-white font-mono text-gray-700 select-all"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={handleCopyUrl}
                  className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
                  title="URL 복사"
                >
                  <Copy className="w-3.5 h-3.5 mr-1" />
                  URL 복사
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleOpenInNewTab}
                  className="h-8 text-xs border-emerald-300 text-emerald-800 bg-white hover:bg-emerald-50 shrink-0"
                  title="새 탭에서 미리보기 열기"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </Button>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-emerald-200/60 text-xs">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleCopyHtmlSnippet}
                  className="h-7 text-xs text-emerald-800 hover:text-emerald-950 hover:bg-emerald-100/50 p-1.5 flex items-center gap-1"
                >
                  <Code className="w-3.5 h-3.5" />
                  {isImage(currentNode) ? 'HTML <img> 태그 복사' : 'HTML <a> 링크 복사'}
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isLoading}
                  onClick={handleRegenerateKey}
                  className="h-7 text-xs text-gray-500 hover:text-red-600 hover:bg-red-50 p-1.5 flex items-center gap-1"
                  title="새로운 공유 키를 생성하여 기존 링크 무효화"
                >
                  <RefreshCw className="w-3 h-3" />
                  링크 재발급
                </Button>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-gray-50 rounded-lg border border-dashed border-gray-300 text-center text-xs text-gray-500 flex flex-col items-center gap-1.5">
              <Lock className="w-6 h-6 text-gray-400 stroke-1" />
              <p className="font-medium text-gray-700">현재 비공개 상태입니다.</p>
              <p className="text-gray-400">위의 '공개로 전환' 버튼을 클릭하면 외부에 보낼 수 있는 링크가 즉시 생성됩니다.</p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            닫기
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
