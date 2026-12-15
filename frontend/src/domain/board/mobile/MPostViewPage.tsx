/**
 * MPostViewPage
 *
 * 목적: 모바일 게시글 보기(/m/board/:boardId/:postId). 게시판 형식(html/markdown/text)에 맞춰 본문을 보여주고
 *       첨부파일, 수정, 삭제, 공개 글의 링크 복사를 제공한다.
 * 사용법: mobileRouteConfig에 'board/:boardId/:postId' 로 등록되어 있다.
 * props: 없음
 */
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Link2 } from 'lucide-react'
import AttachmentsView from '@/shared/components/AttachmentsView'
import { useMessage } from '@/shared/hooks/useMessage'
import { useMobileBack } from '@/mobile/useMobileBack'
import { useGoToList } from '@/mobile/useGoToList'
import MobileViewActions from '@/mobile/components/MobileViewActions'
import MobileConfirm from '@/mobile/components/MobileConfirm'
import { copyTextToClipboard, formatDate } from '@/lib/utils'
import MarkdownViewer from '@/domain/board/components/MarkdownViewer'
import { useBoards, useDeletePost, usePost } from '@/domain/board/hooks/useBoardQueries'

export default function MPostViewPage() {
  const params = useParams()
  const boardId = Number(params.boardId)
  const postId = params.postId ?? ''
  const navigate = useNavigate()
  const goBack = useMobileBack(`/m/board/${boardId}`)
  const goToList = useGoToList(`/m/board/${boardId}`, ['/m/board'])
  const { showMessage } = useMessage()
  const { data: post, isError: postError } = usePost(boardId, postId)
  const { data: boards, isError: boardsError } = useBoards()
  const deletePost = useDeletePost()
  const [confirmOpen, setConfirmOpen] = useState(false)

  // 형식을 모른 채 그리면 markdown 원문이 HTML로 잠깐 보이므로 게시판 정보까지 기다린다.
  if (!post || !boards) {
    return postError || boardsError
      ? <p className="py-20 text-center text-sm text-red-500">게시글을 불러올 수 없습니다.</p>
      : <p className="py-20 text-center text-sm text-gray-400">불러오는 중...</p>
  }

  const board = boards.find((b) => b.id === post.boardId)
  const contentType = board?.contentType ?? 'html'

  async function handleCopyUrl() {
    const base = window.location.origin + (import.meta.env.PROD ? '/pcms' : '')
    try {
      await copyTextToClipboard(`${base}/posts/${contentType}/${postId}`)
      showMessage('게시글 URL을 복사했습니다.', 'success')
    } catch {
      showMessage('URL을 복사하지 못했습니다.', 'error')
    }
  }

  function handleDelete() {
    deletePost.mutate({ boardId: post!.boardId, postId: post!.id }, {
      onSuccess: () => {
        showMessage('삭제했습니다.', 'success')
        goBack()
      },
      onError: () => showMessage('삭제하지 못했습니다.', 'error'),
    })
  }

  return (
    <main className="px-4 pt-4 space-y-4">
      <header className="space-y-1">
        <p className="text-sm text-indigo-600 font-medium">{board?.boardNameKor}</p>
        <h2 className="text-xl font-bold text-gray-800 break-words">{post.title}</h2>
        <p className="flex flex-wrap gap-x-3 text-xs text-gray-500">
          <span>{post.author || '관리자'}</span>
          <span>{formatDate(post.baseYmd)}</span>
          <span>조회 {post.viewCount ?? 0}</span>
          <span>{post.isPublic ? '🌐 공개' : '🔒 비공개'}</span>
        </p>
        {post.isPublic && (
          <button type="button" onClick={handleCopyUrl} className="h-10 -ml-2 px-2 flex items-center gap-1 rounded-lg text-sm text-blue-600 active:bg-blue-50">
            <Link2 className="w-4 h-4" /> 링크 복사
          </button>
        )}
      </header>

      <section className="bg-white rounded-2xl shadow-sm px-4 py-4 overflow-x-auto break-words">
        {!post.content ? (
          <p className="text-sm text-gray-300 italic">내용 없음</p>
        ) : contentType === 'html' ? (
          <div className="markdown-body max-w-none" dangerouslySetInnerHTML={{ __html: post.content }} />
        ) : contentType === 'markdown' ? (
          <MarkdownViewer content={post.content} />
        ) : (
          <pre className="whitespace-pre-wrap break-words text-sm text-gray-700 font-mono">{post.content}</pre>
        )}
      </section>

      {post.attachments?.length > 0 && <AttachmentsView attachments={post.attachments} />}

      <MobileViewActions onList={goToList} onEdit={() => navigate(`/m/board/${post.boardId}/${post.id}/edit`)} onDelete={() => setConfirmOpen(true)} />

      <MobileConfirm open={confirmOpen} title="게시글 삭제" description={`"${post.title}" 글을 삭제할까요?`} confirmLabel="삭제" pending={deletePost.isPending} onConfirm={handleDelete} onCancel={() => setConfirmOpen(false)} />
    </main>
  )
}
