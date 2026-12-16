import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTabParams } from '@/shared/layout/useTabParams'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'
import Toolbar from '@/shared/layout/Toolbar'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'
import { CalendarRange, List, Save } from 'lucide-react'
import { format } from 'date-fns'
import { formatDate, formatYmd } from '@/lib/utils'
import { DateRangeSetter } from '@/shared/components/DateRangeSetter'
import ButtonsOfEdit from '@/shared/components/ButtonsOfEdit'
import ContentEditor from '@/shared/components/editor/ContentEditor'
import AttachmentUploader from '@/shared/components/AttachmentUploader'
import type { AttachmentDto, JangbiDto } from '@/domain/jangbi/types/jangbi'
import { useMessage } from '@/shared/hooks/useMessage'
import { useEditorUploadGuard } from '@/shared/hooks/useEditorUploadGuard'

export default function JangbiEditPage() {
  const { id } = useTabParams<{ id: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { showMessage } = useMessage()
  const { uploading, blockIfUploading } = useEditorUploadGuard()

  const { data: jangbi, isLoading } = useQuery<JangbiDto>({
    queryKey: ['jangbi', id],
    queryFn: () => apiClient.get<JangbiDto>(`/jangbi/${id}`),
    enabled: !!id,
  })

  const [form, setForm] = useState({
    ymd: '',
    item: '',
    location: '',
    cost: '',
    lvl: '2',
    spec: '',
  })
  const [attachments, setAttachments] = useState<AttachmentDto[]>([])
  const [deletedIds, setDeletedIds] = useState<number[]>([])
  const [newFiles, setNewFiles] = useState<File[]>([])
  const [saving, setSaving] = useState(false)
  const [formReady, setFormReady] = useState(false)
  const [showPicker, setShowPicker] = useState(false)

  // 데이터 로드 후 폼 세팅
  useEffect(() => {
    if (!jangbi) return
    setForm({
      ymd: formatDate(jangbi.ymd, false),
      item: jangbi.item,
      location: jangbi.location ?? '',
      cost: jangbi.cost != null ? String(jangbi.cost) : '',
      lvl: jangbi.lvl,
      spec: jangbi.spec ?? '',
    })
    setAttachments(jangbi.attachments ?? [])
    setFormReady(true)
  }, [jangbi])

  function set(field: string, value: string) {
    setForm((f) => ({ ...f, [field]: value }))
  }

  function removeAttachment(fileId: number) {
    setAttachments((prev) => prev.filter((a) => a.fileId !== fileId))
    setDeletedIds((prev) => [...prev, fileId])
  }

  const handleSubmit = useCallback(async () => {
    if (blockIfUploading()) return
    if (!form.ymd) { showMessage('구입일을 입력하세요.', 'error'); return }
    if (!form.item.trim()) { showMessage('품목을 입력하세요.', 'error'); return }
    if (!jangbi) return

    setSaving(true)
    try {
      const payload = {
        id: jangbi.id,
        ymd: formatYmd(form.ymd),
        item: form.item,
        location: form.location || null,
        cost: form.cost ? Number(form.cost) : null,
        spec: form.spec || null,
        lvl: form.lvl,
        deletedAttachmentIds: deletedIds,
      }
      const formData = new FormData()
      formData.append('jangbi', new Blob([JSON.stringify(payload)], { type: 'application/json' }))
      newFiles.forEach((f) => formData.append('files', f))

      await apiClient.put('/jangbi', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      queryClient.invalidateQueries({ queryKey: ['jangbi', id] })
      queryClient.invalidateQueries({ queryKey: ['jangbi-list'] })
      navigate(`/jangbi/${id}`)
    } catch {
      showMessage('저장 중 오류가 발생했습니다.', 'error')
    } finally {
      setSaving(false)
    }
  }, [form, jangbi, deletedIds, newFiles, id, navigate, queryClient, showMessage, blockIfUploading])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey && e.key === 's') {
        e.preventDefault()
        handleSubmit()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleSubmit])

  async function handleDelete() {
    if (!jangbi) return
    if (!confirm(`"${jangbi.item}"을(를) 삭제하시겠습니까?`)) return
    try {
      await apiClient.delete(`/jangbi/${id}`)
      queryClient.invalidateQueries({ queryKey: ['jangbi-list'] })
      navigate('/jangbi')
    } catch {
      showMessage('삭제 중 오류가 발생했습니다.', 'error')
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Toolbar />
        <p className="text-center py-20 text-gray-400">불러오는 중...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Toolbar />
      <main className="container mx-auto px-6 py-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-bold text-gray-800">✏️ 장비 수정</h1>
          <div className="flex gap-2 shrink-0">
            <Button variant="cancel" onClick={() => navigate('/jangbi')}>
              <List /> 목록으로
            </Button>
            <Button variant="action" onClick={handleSubmit} disabled={saving || uploading || !form.item.trim()}>
              <Save />
              {saving ? '저장 중...' : uploading ? '이미지 업로드 중...' : '저장'}
            </Button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm divide-y divide-gray-100">

          {/* 기본 정보 */}
          <div className="px-6 py-5 grid grid-cols-1 sm:grid-cols-6 gap-5">

            {/* 구입일 */}
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label className="text-sm font-medium text-gray-700">
                구입일 <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center gap-1.5">
                <Input
                  type="date"
                  value={form.ymd}
                  onChange={(e) => set('ymd', e.target.value)}
                />
                <div className="relative">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setShowPicker((v) => !v)}
                    title="날짜 빠른 선택"
                  >
                    <CalendarRange className="w-4 h-4" />
                  </Button>
                  {showPicker && (
                    <DateRangeSetter
                      onRangeChange={(start) => set('ymd', format(start, 'yyyy-MM-dd'))}
                      onClose={() => setShowPicker(false)}
                    />
                  )}
                </div>
              </div>
            </div>

            {/* 만족도 */}
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label className="text-sm font-medium text-gray-700">
                만족도 <span className="text-red-500">*</span>
              </label>
              <select
                value={form.lvl}
                onChange={(e) => set('lvl', e.target.value)}
                className="h-9 border border-gray-200 rounded-md px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="3">만족</option>
                <option value="2">보통</option>
                <option value="1">실망</option>
              </select>
            </div>

            {/* 가격 */}
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label className="text-sm font-medium text-gray-700">가격 (원)</label>
              <Input
                type="number"
                placeholder="숫자만 입력"
                min={0}
                value={form.cost}
                onChange={(e) => set('cost', e.target.value)}
              />
            </div>

            {/* 품목 */}
            <div className="flex flex-col gap-1.5 sm:col-span-3">
              <label className="text-sm font-medium text-gray-700">
                품목 <span className="text-red-500">*</span>
              </label>
              <Input
                placeholder="장비명이나 품목명"
                maxLength={100}
                value={form.item}
                onChange={(e) => set('item', e.target.value)}
              />
            </div>

            {/* 위치 */}
            <div className="flex flex-col gap-1.5 sm:col-span-3">
              <label className="text-sm font-medium text-gray-700">위치</label>
              <Input
                placeholder="예: 거실, 2층 창고"
                maxLength={200}
                value={form.location}
                onChange={(e) => set('location', e.target.value)}
              />
            </div>
          </div>

          {/* 스펙/특징 */}
          <div className="px-6 py-5 flex flex-col gap-2">
            <label className="text-sm font-medium text-gray-700">스펙 / 특징</label>
            {formReady && (
              <ContentEditor
                value={form.spec}
                onChange={(html) => set('spec', html)}
                placeholder="장비 스펙이나 특징을 입력하세요..."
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
              onRemoveNewFile={(idx) => setNewFiles((prev) => prev.filter((_, i) => i !== idx))}
              inputId="jangbi-edit-file"
            />
          </div>

        </div>

        {/* 버튼 */}
        <ButtonsOfEdit
          onDelete={handleDelete}
          onCancel={() => navigate(`/jangbi/${id}`)}
          onSave={handleSubmit}
          saving={saving}
          saveDisabled={uploading || !form.item.trim()}
        />
      </main>
    </div>
  )
}
