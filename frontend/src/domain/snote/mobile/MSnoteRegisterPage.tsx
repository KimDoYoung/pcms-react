/**
 * MSnoteRegisterPage
 *
 * 목적: 모바일 S-Note 쓰기(/m/snote/write). 내용을 이 기기에서 암호화한 뒤 서버에 저장한다.
 *       데스크톱과 같이 힌트/비밀번호를 비우면 서버 기본값(passhint.txt)을 쓴다.
 * 사용법: mobileRouteConfig에 'snote/write' 로 등록되어 있다.
 * props: 없음
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'
import NoSavePasswordInput from '@/shared/components/NoSavePasswordInput'
import { useMessage } from '@/shared/hooks/useMessage'
import { useMobileBack } from '@/mobile/useMobileBack'
import { useLeaveGuard } from '@/mobile/useLeaveGuard'
import MobileConfirm from '@/mobile/components/MobileConfirm'
import { encryptNote } from '@/domain/snote/snote_crypto'
import { useSaveSnote, useSnoteDefaultHint } from '@/domain/snote/hooks/useSnoteQueries'

export default function MSnoteRegisterPage() {
  const navigate = useNavigate()
  const goBack = useMobileBack('/m/snote')
  const { showMessage } = useMessage()
  const { data: defaults } = useSnoteDefaultHint()
  const saveSnote = useSaveSnote()
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [hint, setHint] = useState('')
  const [password, setPassword] = useState('')
  const guard = useLeaveGuard(!!(title || content || hint || password))

  async function handleSave() {
    if (!content.trim()) { showMessage('내용을 입력해 주세요.', 'warning'); return }
    // 힌트와 비밀번호가 서로 다른 출처에서 섞이면 나중에 열 수 없으므로, 둘 다 비웠을 때만 기본값을 쓴다.
    const typedPassword = password.trim()
    if (!typedPassword && hint.trim()) { showMessage('힌트를 쓰려면 비밀번호도 입력해 주세요.', 'warning'); return }
    const usePassword = typedPassword || defaults?.password
    if (!usePassword) { showMessage('비밀번호를 입력해 주세요.', 'warning'); return }
    const useHint = typedPassword ? hint.trim() : defaults?.hint ?? ''

    let note: string
    try {
      note = await encryptNote(content, usePassword, useHint)
    } catch (e) {
      showMessage(e instanceof Error ? e.message : '암호화하지 못했습니다.', 'error')
      return
    }
    saveSnote.mutate({ title: title.trim() || `제목없음 ${Date.now()}`, note }, {
      onSuccess: () => {
        showMessage('저장했습니다.', 'success')
        guard.allowLeave()
        navigate('/m/snote', { replace: true })
      },
      onError: () => showMessage('저장하지 못했습니다.', 'error'),
    })
  }

  return (
    <main className="px-4 pt-4 space-y-3">
      <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="제목" enterKeyHint="next" className="h-12 text-base font-semibold bg-white" />
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="암호화해서 저장할 내용"
        autoCapitalize="none"
        className="block w-full min-h-[40dvh] px-4 py-3 rounded-xl border border-gray-200 bg-white text-base leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
      <div className="grid grid-cols-2 gap-2">
        <NoSavePasswordInput aria-label="비밀번호" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="비밀번호" className="h-11 text-base bg-white" />
        <Input aria-label="힌트" value={hint} onChange={(e) => setHint(e.target.value)} placeholder="비밀번호 힌트" className="h-11 text-base bg-white" />
      </div>
      {!password && !hint && defaults && (
        <p className="text-sm text-gray-500">둘 다 비우면 기본 비밀번호를 씁니다. 힌트: <strong>{defaults.hint}</strong></p>
      )}
      <div className="sticky bottom-0 -mx-4 px-4 py-3 bg-gray-50/95 backdrop-blur border-t border-gray-100 flex gap-2">
        <Button variant="outline" className="h-11 flex-1" onClick={goBack}>취소</Button>
        <Button className="h-11 flex-[2]" onClick={handleSave} disabled={saveSnote.isPending}>{saveSnote.isPending ? '저장 중...' : '저장'}</Button>
      </div>
      <MobileConfirm {...guard.confirm} />
    </main>
  )
}
