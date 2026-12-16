/**
 * 1. 목적(용도):
 *    기존 게시글의 제목, 작성자, 기준일, 공개여부, 본문, 첨부파일을 수정하고 저장/삭제하는 편집 페이지.
 *    이전 조회/목록 경로 상태(backSearch, backPath)를 유지하여 저장 완료 또는 취소 시 이전 상태로 복귀한다.
 *
 * 2. 사용법:
 *    React Router 라우트로 연결:
 *    <Route path="/posts/:id/edit" element={<PostEditPage />} />
 *
 * 3. props:
 *    없음 (라우트 페이지 컴포넌트)
 */
import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useTabParams } from '@/shared/layout/useTabParams'
import { useTabReturnPath } from '@/shared/layout/useTabReturnPath'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { apiClient } from '@/lib/apiClient'
import Toolbar from '@/shared/layout/Toolbar'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import ButtonsOfEdit from '@/shared/components/ButtonsOfEdit'
import ContentEditor from '@/shared/components/editor/ContentEditor'
import MdSplitEditor from '@/shared/components/editor/MdSplitEditor'
import AttachmentUploader from '@/shared/components/AttachmentUploader'
import { formatYmd } from '@/lib/utils'
import type { AttachmentDto, BoardDto, PostDto } from '@/domain/board/types/board'
import { useMessage } from '@/shared/hooks/useMessage'
import { useEditorUploadGuard } from '@/shared/hooks/useEditorUploadGuard'

export default function PostEditPage() {
  const { id } = useTabParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const { showMessage } = useMessage()
  const { uploading, blockIfUploading } = useEditorUploadGuard()

  // backPath: /posts 이외의 화면(예: 통합검색 /boards/search?...)에서 들어온 경우 돌아갈 전체 경로
  const locationState = location.state as { boardId?: number; backSearch?: string; backPath?: string } | null
  const stateboardId = locationState?.boardId
  const backSearch = locationState?.backSearch
  const backPath = locationState?.backPath
  const paramBoardId = new URLSearchParams(location.search).get('boardId')
  const boardIdHint = stateboardId ?? (paramBoardId ? Number(paramBoardId) : null)

  const [form, setForm] = useState({ title: '', author: '', baseYmd: '', content: '' })
  const [isPublic, setIsPublic] = useState(false)
  const [attachments, setAttachments] = useState<AttachmentDto[]>([])
  const [deletedIds, setDeletedIds] = useState<number[]>([])
  const [newFiles, setNewFiles] = useState<File[]>([])
  const [saving, setSaving] = useState(false)
  const [formReady, setFormReady] = useState(false)

  const { data: post, isLoading } = useQuery<PostDto>({
    queryKey: ['post', id],
    queryFn: () => apiClient.get<PostDto>(`/boards/${boardIdHint ?? 0}/posts/${id}`),
    enabled: !!id && id !== 'undefined',
  })

  const boardId = post?.boardId ?? boardIdHint
  const tabReturnPath = useTabReturnPath(boardId ? `/posts?boardId=${boardId}` : '/posts')
  const listPath = backPath
    ? backPath
    : backSearch
    ? `/posts${backSearch}`
    : tabReturnPath && tabReturnPath !== '/posts'
    ? tabReturnPath
    : boardId
    ? `/posts?boardId=${boardId}`
    : '/posts'

  const { data: board } = useQuery<BoardDto>({
    queryKey: ['board', boardId],
    queryFn: () => apiClient.get<BoardDto>(`/boards/${boardId}`),
    enabled: !!boardId,
  })

  useEffect(() => {
    if (!post) return
    const ymd = post.baseYmd
    setForm({
      title: post.title,
      author: post.author ?? '',
      baseYmd: ymd.length === 8 ? `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}` : ymd,
      content: post.content ?? '',
    })
    setAttachments(post.attachments ?? [])
    setIsPublic(post.isPublic ?? false)
    setFormReady(true)
  }, [post])

  function set(field: string, value: string) {
    setForm((f) => ({ ...f, [field]: value }))
  }

  function removeAttachment(fileId: number) {
    setAttachments((prev) => prev.filter((a) => a.fileId !== fileId))
    setDeletedIds((prev) => [...prev, fileId])
  }

  const isHtml = board?.contentType === 'html'
  const isMarkdown = board?.contentType === 'markdown'

  async function handleSubmit(stay = false) {
    if (blockIfUploading()) return
    if (!form.title.trim()) { showMessage('제목을 입력하세요.', 'error'); return }
    if (!post || !boardId) return

    setSaving(true)
    try {
      const payload = {
        id: post.id,
        boardId,
        title: form.title,
        author: form.author || null,
        baseYmd: formatYmd(form.baseYmd),
        content: form.content || null,
        isPublic,
        deletedAttachmentIds: deletedIds,
      }
      const formData = new FormData()
      formData.append('post', new Blob([JSON.stringify(payload)], { type: 'application/json' }))
      newFiles.forEach((f) => formData.append('files', f))

      await apiClient.put(
        `/boards/${boardId}/posts/${post.id}`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      )
      queryClient.invalidateQueries({ queryKey: ['post', id] })
      queryClient.invalidateQueries({ queryKey: ['posts'] })
      if (!stay) navigate(`/posts/${post.id}`, { state: { boardId, backSearch, backPath } })
    } catch {
      showMessage('저장 중 오류가 발생했습니다.', 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!post || !boardId) return
    if (!confirm(`"${post.title}"을(를) 삭제하시겠습니까?`)) return
    try {
      await apiClient.delete(`/boards/${boardId}/posts/${post.id}`)
      queryClient.invalidateQueries({ queryKey: ['posts'] })
      navigate(listPath)
    } catch {
      showMessage('삭제 중 오류가 발생했습니다.', 'error')
    }
  }

  if (isLoading) {
    return <div className="min-h-screen bg-gray-50"><Toolbar /><p className="text-center py-20 text-gray-400">불러오는 중...</p></div>
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Toolbar />
      <main className="px-[30px] py-3">

        {/* 헤더 */}
        <div className="flex items-center gap-3 mb-2">
          <h1 className="text-xl font-bold text-gray-800">
            ✏️ {board?.boardNameKor} - 글 수정
          </h1>
          <div className="ml-auto flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-sm text-gray-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="w-4 h-4 accent-indigo-600"
              />
              공개 (URL로 누구나 조회 가능)
            </label>
            <Button variant="cancel" size="pill" onClick={() => navigate(`/posts/${id}`, { state: { boardId, backSearch, backPath } })}>
              <ArrowLeft className="w-4 h-4 mr-1" /> 목록으로
            </Button>
            <Button variant="action" size="pill" onClick={() => handleSubmit(false)} disabled={saving || uploading || !form.title.trim()}>
              {saving ? '저장 중...' : uploading ? '이미지 업로드 중...' : '저장'}
            </Button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm divide-y divide-gray-100">

          {/* 기본 정보 */}
          <div className="px-6 py-3 flex flex-col md:flex-row gap-4">

            {/* 제목 */}
            <div className="flex flex-col gap-1.5 flex-1">
              <label className="text-sm font-medium text-gray-700">제목 <span className="text-red-500">*</span></label>
              <Input
                placeholder="게시글 제목"
                maxLength={500}
                value={form.title}
                onChange={(e) => set('title', e.target.value)}
              />
            </div>

            {/* 작성자 */}
            <div className="flex flex-col gap-1.5 w-full md:w-36">
              <label className="text-sm font-medium text-gray-700">작성자</label>
              <Input
                placeholder="지정안함"
                value={form.author}
                onChange={(e) => set('author', e.target.value)}
              />
            </div>

            {/* 기준일 */}
            <div className="flex flex-col gap-1.5 w-full md:w-40">
              <label className="text-sm font-medium text-gray-700">기준일 <span className="text-red-500">*</span></label>
              <Input
                type="date"
                value={form.baseYmd}
                onChange={(e) => set('baseYmd', e.target.value)}
              />
            </div>
          </div>

          {/* 내용 */}
          <div className="px-6 py-2 flex flex-col gap-2">
            <label className="text-sm font-medium text-gray-700">
              내용
              {board && <span className="ml-2 text-xs text-gray-400">({board.contentType})</span>}
            </label>
            {isHtml ? (
              formReady && (
                <ContentEditor
                  value={form.content}
                  onChange={(html) => set('content', html)}
                  placeholder="내용을 입력하세요..."
                  onSave={() => handleSubmit(true)}
                />
              )
            ) : isMarkdown ? (
              <MdSplitEditor
                value={form.content}
                onChange={(v) => set('content', v)}
                onSave={() => handleSubmit(true)}
              />
            ) : (
              <textarea
                rows={16}
                placeholder="내용을 입력하세요..."
                value={form.content}
                onChange={(e) => set('content', e.target.value)}
                className="border border-gray-200 rounded-lg px-4 py-3 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
            )}
          </div>

          {/* 첨부파일 */}
          <div className="px-6 py-5">
            <AttachmentUploader
              attachments={attachments}
              newFiles={newFiles}
              onRemoveAttachment={removeAttachment}
              onAddFiles={(files) => setNewFiles((prev) => [...prev, ...files])}
              onRemoveNewFile={(idx) => setNewFiles((p) => p.filter((_, i) => i !== idx))}
              inputId="post-edit-file"
            />
          </div>
        </div>

        {/* 버튼 */}
        <ButtonsOfEdit
          onDelete={handleDelete}
          onCancel={() => navigate(`/posts/${id}`, { state: { boardId, backSearch, backPath } })}
          onSave={() => handleSubmit(false)}
          saving={saving}
          saveDisabled={uploading || !form.title.trim()}
        />
      </main>
    </div>
  )
}
