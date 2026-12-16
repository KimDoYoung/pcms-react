/**
 * MApNodeActionSheet
 *
 * 목적: 모바일 파일관리에서 파일/폴더 하나에 대한 동작 목록 바텀시트.
 *       - 이름 바꾸기 / 옮기기 / 삭제: 화면(MApNodePage)이 처리하도록 콜백으로 넘긴다 (삭제는 시트 안에서 한 번 더 확인)
 *       - 다른 앱으로 보내기, 다운로드, 공개 링크 만들기/복사/해제: 시트 안에서 처리한다
 * 사용법:
 *   {actionNode && (
 *     <MApNodeActionSheet key={actionNode.id} node={actionNode} onClose={() => setActionNode(null)}
 *       onRename={...} onMove={...} onDelete={...} />
 *   )}
 * props:
 *   - node: ApNode - 대상
 *   - onClose: () => void
 *   - onRename: (node) => void, onMove: (node) => void, onDelete: (node) => void
 */
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Download, FolderInput, Globe, Link2, Lock, Pencil, Send, Trash2 } from 'lucide-react'
import BottomSheet, { SheetAction } from '@/mobile/components/BottomSheet'
import { useMessage } from '@/shared/hooks/useMessage'
import { copyTextToClipboard, formatFileSize } from '@/lib/utils'
import { downloadApNodeBlob, setApNodePublic } from '@/domain/apnode/api/apNodeApi'
import { getPublicFileUrl } from '@/domain/apnode/utils/apNodeUtils'
import type { ApNode } from '@/domain/apnode/types/apnode'

interface Props {
  node: ApNode
  onClose: () => void
  onRename: (node: ApNode) => void
  onMove: (node: ApNode) => void
  onDelete: (node: ApNode) => void
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export default function MApNodeActionSheet({ node: initialNode, onClose, onRename, onMove, onDelete }: Props) {
  const [node, setNode] = useState(initialNode)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const { showMessage } = useMessage()
  const queryClient = useQueryClient()
  const isFile = node.nodeType === 'F'
  const publicUrl = getPublicFileUrl(node)

  async function withBusy(task: () => Promise<void>) {
    setBusy(true)
    try { await task() } finally { setBusy(false) }
  }

  // 휴대폰의 공유 시트(카카오톡, 메일 등)로 파일 자체를 보낸다. 지원하지 않는 브라우저는 다운로드로 대신한다.
  function handleSend() {
    return withBusy(async () => {
      try {
        const blob = await downloadApNodeBlob(node.id)
        const file = new File([blob], node.name, { type: node.contentType || blob.type })
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: node.name })
        } else {
          saveBlob(blob, node.name)
        }
        onClose()
      } catch (e) {
        // 사용자가 공유 시트를 닫은 경우(AbortError)는 오류가 아니다.
        if ((e as Error)?.name !== 'AbortError') showMessage('보내지 못했습니다.', 'error')
      }
    })
  }

  function handleDownload() {
    return withBusy(async () => {
      try {
        saveBlob(await downloadApNodeBlob(node.id), node.name)
        onClose()
      } catch {
        showMessage('다운로드에 실패했습니다.', 'error')
      }
    })
  }

  function handleTogglePublic(next: boolean) {
    return withBusy(async () => {
      try {
        const updated = await setApNodePublic(node.id, next)
        setNode(updated)
        queryClient.invalidateQueries({ queryKey: ['apnode-children'] })
        queryClient.invalidateQueries({ queryKey: ['apnode-roots'] })
        queryClient.invalidateQueries({ queryKey: ['apnode-search'] })
        // 링크 복사는 사용자 탭 직후에만 허용되는 브라우저가 많아, 공개 전환 후에는 '공개 링크 복사'를 한 번 더 누르게 한다.
        showMessage(next ? '공개 링크를 만들었습니다. 링크를 복사하거나 공유하세요.' : '비공개로 바꿨습니다. 기존 링크는 막힙니다.', 'success')
      } catch {
        showMessage('공개 설정을 바꾸지 못했습니다.', 'error')
      }
    })
  }

  async function handleCopyLink() {
    try {
      if (navigator.share) {
        await navigator.share({ url: publicUrl, title: node.name })
      } else {
        await copyTextToClipboard(publicUrl)
        showMessage('공개 링크를 복사했습니다.', 'success')
      }
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') showMessage('링크를 공유하지 못했습니다.', 'error')
    }
  }

  const subtitle = isFile && node.fileSize != null ? formatFileSize(node.fileSize) : node.nodeType === 'D' ? `항목 ${node.childCount}개` : ''

  return (
    <BottomSheet
      open
      onClose={onClose}
      title={
        <span className="flex flex-col">
          <span className="truncate">{node.name}</span>
          {subtitle && <span className="text-xs font-normal text-gray-400">{subtitle}</span>}
        </span>
      }
    >
      {isFile && <SheetAction icon={<Send />} label="다른 앱으로 보내기" onClick={handleSend} disabled={busy} />}
      {isFile && <SheetAction icon={<Download />} label="다운로드" onClick={handleDownload} disabled={busy} />}
      {isFile && !node.isPublic && <SheetAction icon={<Globe />} label="공개 링크 만들기" onClick={() => handleTogglePublic(true)} disabled={busy} />}
      {isFile && node.isPublic && publicUrl && <SheetAction icon={<Link2 />} label="공개 링크 공유" onClick={handleCopyLink} disabled={busy} />}
      {isFile && node.isPublic && <SheetAction icon={<Lock />} label="비공개로 바꾸기" onClick={() => handleTogglePublic(false)} disabled={busy} />}
      <SheetAction icon={<Pencil />} label="이름 바꾸기" onClick={() => onRename(node)} disabled={busy} />
      <SheetAction icon={<FolderInput />} label="옮기기" onClick={() => onMove(node)} disabled={busy} />
      {confirmDelete ? (
        <SheetAction icon={<Trash2 />} label={node.nodeType === 'D' ? '폴더 안의 내용까지 삭제합니다. 삭제할까요?' : '삭제할까요? 한 번 더 누르면 삭제됩니다'} danger onClick={() => onDelete(node)} disabled={busy} />
      ) : (
        <SheetAction icon={<Trash2 />} label="삭제" danger onClick={() => setConfirmDelete(true)} disabled={busy} />
      )}
    </BottomSheet>
  )
}
