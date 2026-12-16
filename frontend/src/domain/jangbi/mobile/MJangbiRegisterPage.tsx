/**
 * MJangbiRegisterPage
 *
 * 목적: 모바일 장비 등록(/m/jangbi/write)과 수정(/m/jangbi/:id/edit).
 *       사진은 첨부파일로 붙인다. 저장하지 않고 나가려 하면 한 번 확인한다.
 * 사용법: mobileRouteConfig에 두 경로로 등록되어 있다. id가 있으면 수정 모드.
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
import { useMobileBack } from '@/mobile/useMobileBack'
import { useLeaveGuard } from '@/mobile/useLeaveGuard'
import MobileConfirm from '@/mobile/components/MobileConfirm'
import { cn, formatCost, formatDate, formatYmd } from '@/lib/utils'
import { JANGBI_LEVELS, useJangbiForEdit, useSaveJangbi } from '@/domain/jangbi/hooks/useJangbiQueries'
import type { JangbiDto } from '@/domain/jangbi/types/jangbi'

// DB 컬럼이 INTEGER라 이보다 큰 값은 서버에서 오류가 난다.
const MAX_COST = 2_147_483_647

export default function MJangbiRegisterPage() {
  const { id } = useParams()
  const { data: jangbi, isError } = useJangbiForEdit(id)
  if (!id || jangbi) return <JangbiForm key={id ?? 'new'} jangbi={jangbi ?? null} />
  return isError
    ? <p className="py-20 text-center text-sm text-red-500">장비 정보를 불러올 수 없습니다.</p>
    : <p className="py-20 text-center text-sm text-gray-400">불러오는 중...</p>
}

function JangbiForm({ jangbi }: { jangbi: JangbiDto | null }) {
  const navigate = useNavigate()
  const goBack = useMobileBack('/m/jangbi')
  const { showMessage } = useMessage()
  const { uploading, blockIfUploading } = useEditorUploadGuard()
  const saveJangbi = useSaveJangbi()
  const [initial] = useState({
    ymd: jangbi ? formatDate(jangbi.ymd, false) : formatDate(new Date(), false),
    item: jangbi?.item ?? '',
    location: jangbi?.location ?? '',
    cost: jangbi?.cost != null ? String(jangbi.cost) : '',
    lvl: jangbi?.lvl ?? '2',
    spec: jangbi?.spec ?? '',
  })
  const [form, setForm] = useState(initial)
  const [newFiles, setNewFiles] = useState<File[]>([])
  const [deletedIds, setDeletedIds] = useState<number[]>([])
  const attachments = (jangbi?.attachments ?? []).filter((a) => !deletedIds.includes(a.fileId))
  const guard = useLeaveGuard(JSON.stringify(form) !== JSON.stringify(initial) || newFiles.length > 0 || deletedIds.length > 0)

  function set(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  function handleSave() {
    if (blockIfUploading()) return
    if (!form.item.trim()) { showMessage('품목을 입력해 주세요.', 'warning'); return }
    if (!form.ymd) { showMessage('구입일을 입력해 주세요.', 'warning'); return }
    if (Number(form.cost) > MAX_COST) { showMessage('가격이 너무 큽니다.', 'warning'); return }
    saveJangbi.mutate(
      {
        jangbi: {
          id: jangbi?.id,
          ymd: formatYmd(form.ymd),
          item: form.item.trim(),
          location: form.location.trim() || null,
          cost: form.cost ? Number(form.cost) : null,
          spec: form.spec || null,
          lvl: form.lvl,
          deletedAttachmentIds: deletedIds,
        },
        newFiles,
      },
      {
        onSuccess: (id) => {
          showMessage('저장했습니다.', 'success')
          guard.allowLeave()
          if (jangbi) goBack()
          else navigate(`/m/jangbi/${id}`, { replace: true })
        },
        onError: () => showMessage('저장하지 못했습니다.', 'error'),
      },
    )
  }

  return (
    <main className="px-4 pt-4 space-y-3">
      <Input aria-label="품목" value={form.item} onChange={(e) => set('item', e.target.value)} placeholder="품목" maxLength={100} enterKeyHint="next" className="h-12 text-base font-semibold bg-white" />
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="text-sm text-gray-600">구입일</span>
          <Input type="date" value={form.ymd} onChange={(e) => set('ymd', e.target.value)} className="h-11 text-base bg-white" />
        </label>
        <label className="space-y-1">
          <span className="text-sm text-gray-600">가격(원)</span>
          <Input
            inputMode="numeric"
            value={form.cost ? formatCost(Number(form.cost)) : ''}
            onChange={(e) => set('cost', e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="0"
            className="h-11 text-base text-right bg-white"
          />
        </label>
      </div>
      <label className="block space-y-1">
        <span className="text-sm text-gray-600">위치</span>
        <Input value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="예: 거실, 2층 창고" maxLength={200} className="h-11 text-base bg-white" />
      </label>
      <div className="space-y-1">
        <span className="text-sm text-gray-600">만족도</span>
        <div className="grid grid-cols-3 gap-2">
          {JANGBI_LEVELS.map((l) => (
            <button
              key={l.value}
              type="button"
              aria-pressed={form.lvl === l.value}
              onClick={() => set('lvl', l.value)}
              className={cn('h-11 rounded-xl border text-base', form.lvl === l.value ? 'bg-blue-600 border-blue-600 text-white font-semibold' : 'bg-white border-gray-200 text-gray-600')}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>
      <ContentEditor value={form.spec} onChange={(html) => set('spec', html)} minHeight="25dvh" placeholder="스펙이나 특징" />
      <div className="bg-white rounded-xl border border-gray-200 p-3">
        <AttachmentUploader
          attachments={attachments}
          newFiles={newFiles}
          onRemoveAttachment={(fileId) => setDeletedIds((ids) => [...ids, fileId])}
          onAddFiles={(files) => setNewFiles((prev) => [...prev, ...files])}
          onRemoveNewFile={(index) => setNewFiles((prev) => prev.filter((_, i) => i !== index))}
          inputId="m-jangbi-attach"
        />
      </div>
      <div className="sticky bottom-0 -mx-4 px-4 py-3 bg-gray-50/95 backdrop-blur border-t border-gray-100 flex gap-2">
        <Button variant="outline" className="h-11 flex-1" onClick={goBack}>취소</Button>
        <Button className="h-11 flex-[2]" onClick={handleSave} disabled={saveJangbi.isPending || uploading}>{saveJangbi.isPending ? '저장 중...' : uploading ? '이미지 업로드 중...' : jangbi ? '수정' : '저장'}</Button>
      </div>
      <MobileConfirm {...guard.confirm} />
    </main>
  )
}
