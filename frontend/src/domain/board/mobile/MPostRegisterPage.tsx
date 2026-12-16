/**
 * MPostRegisterPage
 *
 * 목적: 모바일 게시글 쓰기(/m/board/:boardId/write)와 수정(/m/board/:boardId/:postId/edit).
 *       본문 입력은 게시판 형식에 따라 다르다: html은 ContentEditor, markdown은 입력/미리보기 전환, 그 외는 일반 입력칸.
 *       (데스크톱의 좌우 분할 마크다운 에디터는 폰 폭에 맞지 않아 쓰지 않는다)
 *       저장하지 않고 나가려 하면 한 번 확인한다.
 * 사용법: mobileRouteConfig에 두 경로로 등록되어 있다. postId가 있으면 수정 모드.
 * props: 없음
 */
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import ContentEditor from '@/shared/components/editor/ContentEditor'
import AttachmentUploader from '@/shared/components/AttachmentUploader'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'
import { useMessage } from '@/shared/hooks/useMessage'
import { useEditorUploadGuard } from '@/shared/hooks/useEditorUploadGuard'
import { useAuthStore } from '@/shared/store/authStore'
import { useMobileBack } from '@/mobile/useMobileBack'
import { useLeaveGuard } from '@/mobile/useLeaveGuard'
import MobileConfirm from '@/mobile/components/MobileConfirm'
import { cn, formatDate, formatYmd } from '@/lib/utils'
import MarkdownViewer from '@/domain/board/components/MarkdownViewer'
import { useBoards, usePostForEdit, useSavePost } from '@/domain/board/hooks/useBoardQueries'
import type { BoardDetailDto, PostDto } from '@/domain/board/types/board'

export default function MPostRegisterPage() {
  const params = useParams()
  const boardId = Number(params.boardId)
  const postId = params.postId
  const { data: boards, isError: boardsError } = useBoards()
  const { data: post, isError: postError } = usePostForEdit(boardId, postId)
  const board = boards?.find((b) => b.id === (post?.boardId ?? boardId))

  if (board && (!postId || post)) return <PostForm key={postId ?? 'new'} board={board} post={post ?? null} />
  if (boardsError || postError || (boards && !board)) {
    return <p className="py-20 text-center text-sm text-red-500">게시판 또는 글을 불러올 수 없습니다.</p>
  }
  return <p className="py-20 text-center text-sm text-gray-400">불러오는 중...</p>
}

function PostForm({ board, post }: { board: BoardDetailDto; post: PostDto | null }) {
  const navigate = useNavigate()
  const goBack = useMobileBack(`/m/board/${board.id}`)
  const { showMessage } = useMessage()
  const { uploading, blockIfUploading } = useEditorUploadGuard()
  const userNm = useAuthStore((s) => s.userNm)
  const savePost = useSavePost()

  const [initial] = useState({
    title: post?.title ?? '',
    baseYmd: post ? formatDate(post.baseYmd, false) : formatDate(new Date(), false),
    content: post?.content ?? '',
    isPublic: post?.isPublic ?? false,
  })
  const [form, setForm] = useState(initial)
  const [preview, setPreview] = useState(false)
  const [newFiles, setNewFiles] = useState<File[]>([])
  const [deletedIds, setDeletedIds] = useState<number[]>([])

  const attachments = (post?.attachments ?? []).filter((a) => !deletedIds.includes(a.fileId))
  const isDirty =
    form.title !== initial.title || form.baseYmd !== initial.baseYmd || form.content !== initial.content ||
    form.isPublic !== initial.isPublic || newFiles.length > 0 || deletedIds.length > 0

  const guard = useLeaveGuard(isDirty)

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  function handleSave() {
    if (blockIfUploading()) return
    if (!form.title.trim()) { showMessage('제목을 입력해 주세요.', 'warning'); return }
    if (!form.baseYmd) { showMessage('기준일을 입력해 주세요.', 'warning'); return }
    savePost.mutate(
      {
        post: {
          id: post?.id,
          boardId: board.id,
          title: form.title.trim(),
          author: post ? post.author : userNm,
          baseYmd: formatYmd(form.baseYmd),
          content: form.content || null,
          isPublic: form.isPublic,
          deletedAttachmentIds: deletedIds,
        },
        newFiles,
      },
      {
        onSuccess: (res) => {
          showMessage('저장했습니다.', 'success')
          guard.allowLeave()
          // 수정은 보기 화면에서 들어오므로 뒤로 가야 보기 화면이 히스토리에 두 번 쌓이지 않는다.
          if (post) goBack()
          else navigate(`/m/board/${board.id}/${res.id}`, { replace: true })
        },
        onError: () => showMessage('저장하지 못했습니다.', 'error'),
      },
    )
  }

  return (
    <main className="px-4 pt-4 space-y-3">
      <p className="text-sm text-indigo-600 font-medium">{board.boardNameKor}</p>
      <Input
        value={form.title}
        onChange={(e) => set('title', e.target.value)}
        placeholder="제목"
        maxLength={500}
        enterKeyHint="next"
        className="h-12 text-base font-semibold bg-white"
      />
      <div className="flex items-center gap-4">
        <Input type="date" aria-label="기준일" value={form.baseYmd} onChange={(e) => set('baseYmd', e.target.value)} className="h-11 w-40 text-base bg-white" />
        <label className="h-11 flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={form.isPublic} onChange={(e) => set('isPublic', e.target.checked)} className="w-5 h-5 accent-indigo-600" />
          공개 <span className="text-xs text-gray-400">(링크로 누구나)</span>
        </label>
      </div>

      {board.contentType === 'html' ? (
        <ContentEditor value={form.content} onChange={(html) => set('content', html)} minHeight="40dvh" placeholder="내용을 입력하세요..." />
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {board.contentType === 'markdown' && (
            <div className="flex border-b border-gray-100" role="tablist">
              {[{ label: '쓰기', on: false }, { label: '미리보기', on: true }].map((t) => (
                <button
                  key={t.label}
                  type="button"
                  role="tab"
                  aria-selected={preview === t.on}
                  onClick={() => setPreview(t.on)}
                  className={cn('flex-1 h-11 text-sm', preview === t.on ? 'font-semibold text-blue-600 border-b-2 border-blue-600' : 'text-gray-500')}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
          {preview ? (
            <div className="min-h-[40dvh] px-4 py-3 overflow-x-auto"><MarkdownViewer content={form.content} /></div>
          ) : (
            <textarea
              value={form.content}
              onChange={(e) => set('content', e.target.value)}
              placeholder="내용을 입력하세요..."
              className="block w-full min-h-[40dvh] px-4 py-3 text-base leading-relaxed resize-y focus:outline-none"
            />
          )}
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 p-3">
        <AttachmentUploader
          attachments={attachments}
          newFiles={newFiles}
          onRemoveAttachment={(fileId) => setDeletedIds((ids) => [...ids, fileId])}
          onAddFiles={(files) => setNewFiles((prev) => [...prev, ...files])}
          onRemoveNewFile={(index) => setNewFiles((prev) => prev.filter((_, i) => i !== index))}
          inputId="m-post-attach"
        />
      </div>

      <div className="sticky bottom-0 -mx-4 px-4 py-3 bg-gray-50/95 backdrop-blur border-t border-gray-100 flex gap-2">
        <Button variant="outline" className="h-11 flex-1" onClick={goBack}>취소</Button>
        <Button className="h-11 flex-[2]" onClick={handleSave} disabled={savePost.isPending || uploading}>
          {savePost.isPending ? '저장 중...' : uploading ? '이미지 업로드 중...' : post ? '수정' : '저장'}
        </Button>
      </div>

      <MobileConfirm {...guard.confirm} />
    </main>
  )
}
