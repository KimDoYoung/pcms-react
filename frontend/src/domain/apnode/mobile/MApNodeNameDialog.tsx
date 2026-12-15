/**
 * MApNodeNameDialog
 *
 * 목적: 모바일 파일관리에서 이름을 입력받는 다이얼로그 (새 폴더, 이름 바꾸기).
 *       파일 이름을 바꿀 때는 데스크톱과 같이 확장자를 오른쪽에 고정하고 앞부분만 고치게 한다.
 * 사용법:
 *   <MApNodeNameDialog title="이름 바꾸기" initialName={node.name} keepExtension submitLabel="수정"
 *     pending={renameMutation.isPending} onSubmit={(name) => ...} onClose={() => ...} />
 *   열 때마다 마운트해야 입력값이 initialName으로 초기화된다.
 * props:
 *   - title: string - 다이얼로그 제목
 *   - initialName?: string - 처음 입력값 (기본 '')
 *   - keepExtension?: boolean - true면 확장자를 떼어 고정 표시하고, 제출 시 다시 붙인다
 *   - submitLabel: string - 확인 버튼 이름
 *   - pending?: boolean - 저장 중이면 버튼 비활성
 *   - onSubmit: (name: string) => void - 확장자를 포함한 최종 이름
 *   - onClose: () => void
 */
import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/shared/components/ui/dialog'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'

interface Props {
  title: string
  initialName?: string
  keepExtension?: boolean
  submitLabel: string
  pending?: boolean
  onSubmit: (name: string) => void
  onClose: () => void
}

function splitExtension(name: string): [string, string] {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, '']
}

export default function MApNodeNameDialog({ title, initialName = '', keepExtension, submitLabel, pending, onSubmit, onClose }: Props) {
  const [base, ext] = keepExtension ? splitExtension(initialName) : [initialName, '']
  const [value, setValue] = useState(base)
  const trimmed = value.trim()
  const invalid = !trimmed || /[\\/]/.test(trimmed)

  function submit() {
    if (invalid || pending) return
    onSubmit(trimmed + ext)
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">이름을 입력하세요</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => { e.preventDefault(); submit() }}
          className="flex items-center gap-2"
        >
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            autoFocus
            enterKeyHint="done"
            // iOS는 16px 미만 입력창에 포커스하면 화면을 확대하므로 text-base를 유지한다.
            className="h-11 text-base"
          />
          {ext && <span className="text-base text-gray-500 shrink-0">{ext}</span>}
        </form>
        {/[\\/]/.test(trimmed) && <p className="text-xs text-red-500">이름에 / 와 \ 는 쓸 수 없습니다.</p>}
        <div className="flex gap-2">
          <Button variant="outline" className="h-11 flex-1" onClick={onClose} disabled={pending}>취소</Button>
          <Button className="h-11 flex-1" onClick={submit} disabled={invalid || pending}>{submitLabel}</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
