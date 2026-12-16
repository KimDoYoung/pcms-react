/**
 * MDiaryRegisterPage
 *
 * 목적: 모바일 일지 쓰기/수정(/m/diary/write?date=yyyyMMdd). 날짜가 없으면 오늘.
 *       일지는 하루에 하나라서, 그 날짜에 일지가 있으면 불러와 수정하고 없으면 새로 쓴다.
 *       - 본문은 데스크톱과 같은 ContentEditor(TipTap HTML)를 쓴다
 *       - 2초마다 임시저장(localStorage, 데스크톱과 같은 키)하고, 다시 열면 불러올지 묻는다
 *       - 저장하지 않고 나가려 하면 한 번 확인한다
 * 사용법: mobileRouteConfig에 'diary/write' 로 등록되어 있다.
 * props: 없음
 */
import { useEffect, useRef, useState } from 'react'
import { useBlocker, useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarDays, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import ContentEditor from '@/shared/components/editor/ContentEditor'
import AttachmentUploader from '@/shared/components/AttachmentUploader'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog'
import { useMessage } from '@/shared/hooks/useMessage'
import { useEditorUploadGuard } from '@/shared/hooks/useEditorUploadGuard'
import { useMobileBack } from '@/mobile/useMobileBack'
import { useTodayYmd } from '@/shared/hooks/useTodayYmd'
import { addYmd, formatDate, formatYmd } from '@/lib/utils'
import { diaryDraftKey, useDiaryByYmd, useSaveDiary } from '@/domain/diary/hooks/useDiaryQueries'
import type { DiaryDto } from '@/domain/diary/types/diary'

interface Draft { title: string; content: string }

function readDraft(ymd: string): Draft | null {
  try {
    const raw = localStorage.getItem(diaryDraftKey(ymd))
    return raw ? (JSON.parse(raw) as Draft) : null
  } catch {
    return null
  }
}

/** 날짜 하나에 대한 편집 폼. 날짜가 바뀌면 key로 다시 마운트해 상태를 초기화한다. */
function DiaryForm({ ymd, diary }: { ymd: string; diary: DiaryDto | null }) {
  const navigate = useNavigate()
  const { showMessage } = useMessage()
  const { uploading, blockIfUploading } = useEditorUploadGuard()
  const saveDiary = useSaveDiary()
  const goBack = useMobileBack('/m/diary')

  const [saved, setSaved] = useState<Draft>({ title: diary?.summary ?? '', content: diary?.content ?? '' })
  const [title, setTitle] = useState(saved.title)
  const [content, setContent] = useState(saved.content)
  // ContentEditor는 처음 받은 value만 반영하므로, 임시저장을 불러올 때는 key를 바꿔 다시 마운트한다.
  const [editorKey, setEditorKey] = useState(0)
  const [newFiles, setNewFiles] = useState<File[]>([])
  const [deletedIds, setDeletedIds] = useState<number[]>([])
  const [draft, setDraft] = useState<Draft | null>(() => {
    const d = readDraft(ymd)
    return d && (d.title !== saved.title || d.content !== saved.content) ? d : null
  })
  const leavingAfterSave = useRef(false)

  const attachments = (diary?.attachments ?? []).filter((a) => !deletedIds.includes(a.fileId))
  const isDirty = title !== saved.title || content !== saved.content || newFiles.length > 0 || deletedIds.length > 0

  useEffect(() => {
    if (!isDirty) return
    const timer = setTimeout(() => {
      localStorage.setItem(diaryDraftKey(ymd), JSON.stringify({ title, content, updatedAt: new Date().toISOString() }))
    }, 2000)
    return () => clearTimeout(timer)
  }, [ymd, title, content, isDirty])

  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    isDirty && !leavingAfterSave.current && currentLocation.pathname + currentLocation.search !== nextLocation.pathname + nextLocation.search,
  )

  function restoreDraft() {
    if (!draft) return
    setTitle(draft.title)
    setContent(draft.content)
    setEditorKey((k) => k + 1)
    setDraft(null)
  }

  function discardDraft() {
    localStorage.removeItem(diaryDraftKey(ymd))
    setDraft(null)
  }

  function handleSave() {
    if (blockIfUploading()) return
    if (!title.trim()) {
      showMessage('제목을 입력해 주세요.', 'warning')
      return
    }
    saveDiary.mutate(
      { diary: { id: diary?.id ?? null, ymd, summary: title.trim(), content, deletedAttachmentIds: deletedIds }, newFiles },
      {
        onSuccess: (res) => {
          localStorage.removeItem(diaryDraftKey(ymd))
          setSaved({ title, content })
          showMessage('저장했습니다.', 'success')
          leavingAfterSave.current = true
          navigate(`/m/diary/${res.id}`, { replace: true })
        },
        onError: () => showMessage('저장하지 못했습니다. 임시저장은 남아 있습니다.', 'error'),
      },
    )
  }

  return (
    <>
      {draft && (
        <div className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800">
          <RotateCcw className="w-4 h-4 shrink-0" />
          <span className="flex-1">저장하지 않은 임시 글이 있습니다.</span>
          <button type="button" onClick={restoreDraft} className="font-semibold px-2 py-1">불러오기</button>
          <button type="button" onClick={discardDraft} className="text-amber-600 px-2 py-1">버리기</button>
        </div>
      )}

      <Input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="제목"
        enterKeyHint="next"
        className="h-12 text-base font-semibold bg-white"
      />

      <ContentEditor key={editorKey} value={content} onChange={setContent} minHeight="45dvh" placeholder="오늘 있었던 일을 적어 보세요." />

      <div className="bg-white rounded-xl border border-gray-200 p-3">
        <AttachmentUploader
          attachments={attachments}
          newFiles={newFiles}
          onRemoveAttachment={(fileId) => setDeletedIds((ids) => [...ids, fileId])}
          onAddFiles={(files) => setNewFiles((prev) => [...prev, ...files])}
          onRemoveNewFile={(index) => setNewFiles((prev) => prev.filter((_, i) => i !== index))}
          inputId="m-diary-attach"
        />
      </div>

      {/* 하단 탭바 위에 붙는 저장 버튼 */}
      <div className="sticky bottom-0 -mx-4 px-4 py-3 bg-gray-50/95 backdrop-blur border-t border-gray-100 flex gap-2">
        <Button variant="outline" className="h-11 flex-1" onClick={goBack}>취소</Button>
        <Button className="h-11 flex-[2]" onClick={handleSave} disabled={saveDiary.isPending || uploading}>
          {saveDiary.isPending ? '저장 중...' : uploading ? '이미지 업로드 중...' : diary ? '수정' : '저장'}
        </Button>
      </div>

      <Dialog open={blocker.state === 'blocked'} onOpenChange={(v) => !v && blocker.reset?.()}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl">
          <DialogHeader className="text-left">
            <DialogTitle>저장하지 않고 나갈까요?</DialogTitle>
            <DialogDescription>쓰던 내용은 임시저장되어 다음에 다시 불러올 수 있습니다.</DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Button variant="outline" className="h-11 flex-1" onClick={() => blocker.reset?.()}>계속 쓰기</Button>
            <Button className="h-11 flex-1" onClick={() => {
              localStorage.setItem(diaryDraftKey(ymd), JSON.stringify({ title, content, updatedAt: new Date().toISOString() }))
              blocker.proceed?.()
            }}>나가기</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

export default function MDiaryRegisterPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const todayYmd = useTodayYmd()
  const param = searchParams.get('date') ?? ''
  const ymd = /^\d{8}$/.test(param) ? param : todayYmd
  const { data: diary, isLoading, isError } = useDiaryByYmd(ymd)
  const dateInput = useRef<HTMLInputElement>(null)

  function moveTo(next: string) {
    if (next) setSearchParams({ date: next }, { replace: true })
  }

  return (
    <main className="px-4 pt-3 space-y-3">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => moveTo(addYmd(ymd, -1))} className="w-11 h-11 flex items-center justify-center rounded-full text-gray-500 active:bg-gray-100" aria-label="전날">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button type="button" onClick={() => dateInput.current?.showPicker?.()} className="relative flex items-center gap-2 px-3 py-2 rounded-lg text-base font-semibold text-gray-800 active:bg-gray-100">
          <CalendarDays className="w-4 h-4 text-blue-500" />
          {formatDate(ymd, true, false)}
          {ymd === todayYmd && <span className="text-xs font-normal text-blue-500">오늘</span>}
          {/* 기기 기본 날짜 선택기를 쓰기 위한 숨은 입력. 버튼 위에 겹쳐 두어 showPicker 미지원 브라우저도 탭으로 열린다. */}
          <input
            ref={dateInput}
            type="date"
            value={formatDate(ymd, false)}
            onChange={(e) => moveTo(formatYmd(e.target.value))}
            className="absolute inset-0 opacity-0"
            aria-label="날짜 선택"
          />
        </button>
        <button type="button" onClick={() => moveTo(addYmd(ymd, 1))} className="w-11 h-11 flex items-center justify-center rounded-full text-gray-500 active:bg-gray-100" aria-label="다음날">
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {isLoading && <p className="py-10 text-center text-sm text-gray-400">불러오는 중...</p>}
      {isError && diary === undefined && <p className="py-10 text-center text-sm text-red-500">일지를 불러오지 못했습니다.</p>}
      {diary !== undefined && <DiaryForm key={ymd} ymd={ymd} diary={diary} />}
    </main>
  )
}
