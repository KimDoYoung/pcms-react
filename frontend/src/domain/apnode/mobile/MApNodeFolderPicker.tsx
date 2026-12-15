/**
 * MApNodeFolderPicker
 *
 * 목적: 파일/폴더를 옮길 대상 폴더를 고르는 바텀시트. 시트 안에서 폴더를 타고 들어가며 고른다.
 *       옮기는 대상이 폴더면 그 폴더(와 그 안)로는 들어갈 수 없게 막는다.
 * 사용법:
 *   <MApNodeFolderPicker open={!!moving} movingNode={moving} pending={moveMutation.isPending}
 *     onPick={(targetId) => moveMutation.mutate({ id: moving.id, targetParentId: targetId })}
 *     onClose={() => setMoving(null)} />
 * props:
 *   - open: boolean
 *   - movingNode: ApNode | null - 옮길 노드
 *   - pending?: boolean - 이동 요청 중이면 버튼 비활성
 *   - onPick: (targetParentId: string | null) => void - null이면 최상위
 *   - onClose: () => void
 */
import { useState } from 'react'
import { ChevronLeft, ChevronRight, Folder } from 'lucide-react'
import { useApNodeData } from '@/domain/apnode/hooks/useApNodeData'
import BottomSheet from '@/mobile/components/BottomSheet'
import { Button } from '@/shared/components/ui/button'
import type { ApNode } from '@/domain/apnode/types/apnode'

interface Props {
  open: boolean
  movingNode: ApNode | null
  pending?: boolean
  onPick: (targetParentId: string | null) => void
  onClose: () => void
}

export default function MApNodeFolderPicker({ open, movingNode, pending, onPick, onClose }: Props) {
  const [folderId, setFolderId] = useState<string | null>(movingNode?.parentId ?? null)
  const { currentItems, breadcrumb, isLoading } = useApNodeData(folderId)
  const folders = currentItems.filter((n) => n.nodeType === 'D' && n.id !== movingNode?.id)
  const currentName = breadcrumb.length > 0 ? breadcrumb[breadcrumb.length - 1].name : '최상위'
  const parentId = breadcrumb.length > 1 ? breadcrumb[breadcrumb.length - 2].id : null
  const isSameFolder = folderId === (movingNode?.parentId ?? null)

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={`'${movingNode?.name ?? ''}' 옮기기`}
      footer={
        <Button className="w-full h-11" disabled={pending || isSameFolder} onClick={() => onPick(folderId)}>
          {isSameFolder ? '지금 있는 폴더입니다' : `'${currentName}'(으)로 옮기기`}
        </Button>
      }
    >
      <div className="px-3 pb-2 flex items-center gap-1 text-sm text-gray-500">
        {folderId && (
          <button type="button" onClick={() => setFolderId(parentId)} className="w-9 h-9 flex items-center justify-center rounded-full active:bg-gray-100" aria-label="상위 폴더">
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
        <span className="font-semibold text-gray-700 truncate px-2">{currentName}</span>
      </div>
      {isLoading && <p className="px-5 py-3 text-sm text-gray-400">불러오는 중...</p>}
      {!isLoading && folders.length === 0 && <p className="px-5 py-3 text-sm text-gray-400">하위 폴더가 없습니다.</p>}
      {folders.map((f) => (
        <button
          key={f.id}
          type="button"
          onClick={() => setFolderId(f.id)}
          className="w-full min-h-12 flex items-center gap-3 px-5 text-left text-[15px] text-gray-700 active:bg-gray-100"
        >
          <Folder className="w-5 h-5 text-yellow-400" />
          <span className="flex-1 truncate">{f.name}</span>
          <ChevronRight className="w-4 h-4 text-gray-300" />
        </button>
      ))}
    </BottomSheet>
  )
}
