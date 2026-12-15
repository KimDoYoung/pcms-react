/**
 * MSnoteEditPage
 *
 * 목적: 모바일 S-Note 열기/수정(/m/snote/:id). 비밀번호를 넣으면 이 기기에서 복호화해 보여주고,
 *       고치면 같은 비밀번호와 힌트로 다시 암호화해 저장한다. 내용 복사와 삭제도 된다.
 *       복호화한 내용과 비밀번호는 이 화면의 상태에만 있어서, 화면을 나가면 다시 잠긴다.
 * 사용법: mobileRouteConfig에 'snote/:id' 로 등록되어 있다.
 * props: 없음
 */
import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { Copy, List, Lock, Trash2 } from 'lucide-react'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'
import NoSavePasswordInput from '@/shared/components/NoSavePasswordInput'
import { useMessage } from '@/shared/hooks/useMessage'
import { useMobileBack } from '@/mobile/useMobileBack'
import { useLeaveGuard } from '@/mobile/useLeaveGuard'
import { useGoToList } from '@/mobile/useGoToList'
import MobileViewActions from '@/mobile/components/MobileViewActions'
import MobileConfirm from '@/mobile/components/MobileConfirm'
import { copyTextToClipboard, formatDate } from '@/lib/utils'
import { decryptNote, encryptNote, extractHint, validatePassword } from '@/domain/snote/snote_crypto'
import { useDeleteSnote, useSaveSnote, useSnote } from '@/domain/snote/hooks/useSnoteQueries'
import type { SnoteDto } from '@/domain/snote/types/snote'

export default function MSnoteEditPage() {
  const id = useParams().id ?? ''
  const { data: snote, isError } = useSnote(id)
  if (snote) return <SnoteForm key={snote.id} snote={snote} />
  return isError
    ? <p className="py-20 text-center text-sm text-red-500">노트를 불러올 수 없습니다.</p>
    : <p className="py-20 text-center text-sm text-gray-400">불러오는 중...</p>
}

function SnoteForm({ snote }: { snote: SnoteDto }) {
  const goBack = useMobileBack('/m/snote')
  const goToList = useGoToList('/m/snote')
  const { showMessage } = useMessage()
  const saveSnote = useSaveSnote()
  const deleteSnote = useDeleteSnote()
  const [password, setPassword] = useState('')
  const [unlocked, setUnlocked] = useState(false)
  const [saved, setSaved] = useState({ title: snote.title ?? '', content: '' })
  const [title, setTitle] = useState(saved.title)
  const [content, setContent] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)

  const hint = extractHint(snote.note)
  const isDirty = unlocked && (title !== saved.title || content !== saved.content)
  const guard = useLeaveGuard(isDirty)

  async function handleUnlock(e: FormEvent) {
    e.preventDefault()
    if (!password) return
    try {
      if (!(await validatePassword(snote.note, password))) {
        showMessage('비밀번호가 틀렸습니다.', 'error')
        return
      }
      const plain = await decryptNote(snote.note, password)
      setContent(plain)
      setSaved((s) => ({ ...s, content: plain }))
      setUnlocked(true)
    } catch {
      showMessage('노트를 열지 못했습니다.', 'error')
    }
  }

  async function handleSave() {
    if (!content.trim()) { showMessage('내용을 입력해 주세요.', 'warning'); return }
    const nextTitle = title.trim() || `제목없음 ${Date.now()}`
    const note = await encryptNote(content, password, hint)
    saveSnote.mutate({ id: snote.id, title: nextTitle, note }, {
      onSuccess: () => {
        setTitle(nextTitle)
        setSaved({ title: nextTitle, content })
        showMessage('저장했습니다.', 'success')
      },
      onError: () => showMessage('저장하지 못했습니다.', 'error'),
    })
  }

  async function handleCopy() {
    try {
      await copyTextToClipboard(content)
      showMessage('내용을 복사했습니다.', 'success')
    } catch {
      showMessage('복사하지 못했습니다.', 'error')
    }
  }

  function handleDelete() {
    deleteSnote.mutate(snote.id, {
      onSuccess: () => {
        showMessage('삭제했습니다.', 'success')
        guard.allowLeave()
        goBack()
      },
      onError: () => showMessage('삭제하지 못했습니다.', 'error'),
    })
  }

  return (
    <main className="px-4 pt-4 space-y-3">
      <p className="text-xs text-gray-400">{formatDate(snote.createDt, false)} 등록</p>

      {unlocked ? (
        <>
          <Input aria-label="제목" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="제목" className="h-12 text-base font-semibold bg-white" />
          <textarea
            aria-label="내용"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            autoCapitalize="none"
            className="block w-full min-h-[50dvh] px-4 py-3 rounded-xl border border-gray-200 bg-white text-base leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <div className="sticky bottom-0 -mx-4 px-4 py-3 bg-gray-50/95 backdrop-blur border-t border-gray-100 flex gap-2">
            <Button variant="outline" className="h-11 px-3" onClick={goToList}><List className="w-4 h-4" />목록</Button>
            <Button variant="outline" className="h-11 px-3 text-red-500" onClick={() => setConfirmOpen(true)}><Trash2 className="w-4 h-4" />삭제</Button>
            <Button variant="outline" className="h-11 px-3" onClick={handleCopy}><Copy className="w-4 h-4" />복사</Button>
            <Button className="h-11 flex-1" onClick={handleSave} disabled={!isDirty || saveSnote.isPending}>{saveSnote.isPending ? '저장 중...' : '수정'}</Button>
          </div>
        </>
      ) : (
        <>
          <h2 className="text-xl font-bold text-gray-800 break-words">{snote.title || '(제목없음)'}</h2>
          <form onSubmit={handleUnlock} className="bg-white rounded-2xl shadow-sm px-5 py-6 space-y-4">
            <p className="flex items-center gap-2 text-base text-gray-700"><Lock className="w-5 h-5 text-gray-400" />비밀번호를 넣으면 열립니다</p>
            {hint && <p className="text-base text-gray-500">힌트: <strong className="text-gray-800">{hint}</strong></p>}
            <div className="flex gap-2">
              <NoSavePasswordInput aria-label="비밀번호" autoFocus enterKeyHint="go" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="비밀번호" className="h-12 text-base" />
              <Button type="submit" className="h-12 px-6" disabled={!password}>열기</Button>
            </div>
          </form>
          <MobileViewActions onList={goToList} onDelete={() => setConfirmOpen(true)} />
        </>
      )}

      <MobileConfirm open={confirmOpen} title="S-Note 삭제" description={`"${snote.title || '(제목없음)'}" 노트를 삭제할까요?`} confirmLabel="삭제" pending={deleteSnote.isPending} onConfirm={handleDelete} onCancel={() => setConfirmOpen(false)} />
      <MobileConfirm {...guard.confirm} />
    </main>
  )
}
