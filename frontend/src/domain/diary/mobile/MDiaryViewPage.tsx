/**
 * MDiaryViewPage
 *
 * 목적: 모바일 일지 보기(/m/diary/:id). 날짜, 제목, 본문(HTML), 첨부파일을 보여준다.
 *       아래쪽에서 이전/다음 일지(일지가 있는 가장 가까운 날)로 넘기고, 수정/삭제한다.
 * 사용법: mobileRouteConfig에 'diary/:id' 로 등록되어 있다.
 * props: 없음
 */
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog'
import AttachmentsView from '@/shared/components/AttachmentsView'
import { useMessage } from '@/shared/hooks/useMessage'
import { formatDate } from '@/lib/utils'
import { useDeleteDiary, useDiary, useDiaryNeighbors } from '@/domain/diary/hooks/useDiaryQueries'

export default function MDiaryViewPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { showMessage } = useMessage()
  const { data: diary, isLoading, isError } = useDiary(Number(id))
  const { prev, next } = useDiaryNeighbors(diary?.ymd)
  const deleteDiary = useDeleteDiary()
  const [confirmOpen, setConfirmOpen] = useState(false)

  if (isLoading) return <p className="py-20 text-center text-sm text-gray-400">불러오는 중...</p>
  if (isError || !diary) return <p className="py-20 text-center text-sm text-red-500">일지를 불러올 수 없습니다.</p>

  function handleDelete() {
    deleteDiary.mutate(diary!.id, {
      onSuccess: () => {
        showMessage('삭제했습니다.', 'success')
        navigate('/m/diary', { replace: true })
      },
      onError: () => showMessage('삭제하지 못했습니다.', 'error'),
    })
  }

  return (
    <main className="px-4 py-4 space-y-4">
      <header>
        <p className="text-sm text-blue-500 font-medium">{formatDate(diary.ymd, true, false)}</p>
        <h2 className="text-xl font-bold text-gray-800 break-words">{diary.summary || '제목 없음'}</h2>
      </header>

      <section className="bg-white rounded-2xl shadow-sm px-4 py-4 overflow-hidden">
        {diary.content ? (
          <div className="markdown-body max-w-none overflow-x-auto text-[15px]" dangerouslySetInnerHTML={{ __html: diary.content }} />
        ) : (
          <p className="text-sm text-gray-300 italic">내용 없음</p>
        )}
      </section>

      {diary.attachments?.length > 0 && <AttachmentsView attachments={diary.attachments} />}

      <div className="flex gap-2">
        <Button variant="outline" className="h-11 flex-1" onClick={() => navigate(`/m/diary/write?date=${diary.ymd}`)}>
          <Pencil className="w-4 h-4 mr-1" /> 수정
        </Button>
        <Button variant="outline" className="h-11 text-red-500" onClick={() => setConfirmOpen(true)}>
          <Trash2 className="w-4 h-4 mr-1" /> 삭제
        </Button>
      </div>

      <nav className="flex gap-2 pb-4">
        <Button variant="ghost" className="h-11 flex-1 justify-start min-w-0" disabled={!prev} onClick={() => prev && navigate(`/m/diary/${prev.id}`, { replace: true })}>
          <ChevronLeft className="w-4 h-4 shrink-0" />
          <span className="truncate">{prev ? formatDate(prev.ymd, false) : '이전 없음'}</span>
        </Button>
        <Button variant="ghost" className="h-11 flex-1 justify-end min-w-0" disabled={!next} onClick={() => next && navigate(`/m/diary/${next.id}`, { replace: true })}>
          <span className="truncate">{next ? formatDate(next.ymd, false) : '다음 없음'}</span>
          <ChevronRight className="w-4 h-4 shrink-0" />
        </Button>
      </nav>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl">
          <DialogHeader className="text-left">
            <DialogTitle>일지 삭제</DialogTitle>
            <DialogDescription>{formatDate(diary.ymd)} 일지를 삭제할까요?</DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Button variant="outline" className="h-11 flex-1" onClick={() => setConfirmOpen(false)}>취소</Button>
            <Button variant="destructive" className="h-11 flex-1" onClick={handleDelete} disabled={deleteDiary.isPending}>삭제</Button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  )
}
