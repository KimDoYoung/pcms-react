/**
 * MobileViewActions
 *
 * 목적: 모바일 보기 화면 아래에 붙어 있는 '목록' / '수정' / '삭제' 버튼 줄. 글이 길어도 스크롤 없이 누를 수 있다.
 *       좌우 여백이 px-4인 <main>의 마지막 요소로 둔다.
 * 사용법: <MobileViewActions onList={goToList} onEdit={() => navigate('edit')} onDelete={() => setConfirmOpen(true)} />
 * props:
 *   - onList: () => void, onDelete: () => void
 *   - onEdit?: () => void - 없으면 '수정' 버튼을 숨긴다
 */
import { List, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'

export default function MobileViewActions({ onList, onEdit, onDelete }: { onList: () => void; onEdit?: () => void; onDelete: () => void }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 px-4 py-3 bg-gray-50/95 backdrop-blur border-t border-gray-100 flex gap-2">
      <Button variant="outline" className="h-11 flex-1" onClick={onList}><List className="w-4 h-4 mr-1" />목록</Button>
      {onEdit && <Button variant="outline" className="h-11 flex-1" onClick={onEdit}><Pencil className="w-4 h-4 mr-1" />수정</Button>}
      <Button variant="outline" className="h-11 flex-1 text-red-500" onClick={onDelete}><Trash2 className="w-4 h-4 mr-1" />삭제</Button>
    </div>
  )
}
