/**
 * MMediaFormSheet
 *
 * 목적: 모바일 미디어 업로드/수정 바텀시트. 업로드는 파일을 고르고, 수정은 파일명을 고친다(확장자는 고정). 분류와 설명은 공통.
 *       업로드하는 동안에는 진행률을 보여주고 시트가 닫히지 않는다.
 * 사용법:
 *   {formOpen && <MMediaFormSheet mediaType="VIDEO" item={null} onClose={() => setFormOpen(false)} />}
 *   열 때마다 마운트해야 입력값이 초기화된다.
 * props:
 *   - mediaType: MediaType - 업로드할 종류
 *   - item: MediaItem | null - 수정할 미디어. null이면 업로드
 *   - onClose: () => void - 취소하거나 저장에 성공했을 때
 */
import { useId, useRef, useState, type ChangeEvent } from 'react'
import { FileUp } from 'lucide-react'
import BottomSheet from '@/mobile/components/BottomSheet'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Textarea } from '@/shared/components/ui/textarea'
import { useMessage } from '@/shared/hooks/useMessage'
import { formatFileSize } from '@/lib/utils'
import { MAX_MEDIA_SIZE, MEDIA_TYPE_META, mediaErrorText, mediaLabel, type MediaItem, type MediaType } from '@/lib/mediaFile'
import { useMediaCategories, useUpdateMedia, useUploadMedia } from '@/domain/media/hooks/useMediaQueries'

export default function MMediaFormSheet({ mediaType, item, onClose }: { mediaType: MediaType; item: MediaItem | null; onClose: () => void }) {
  const { showMessage } = useMessage()
  const { data: categories = [] } = useMediaCategories(mediaType)
  const upload = useUploadMedia()
  const update = useUpdateMedia()
  const [file, setFile] = useState<File | null>(null)
  const [name, setName] = useState(item ? mediaLabel(item) : '')
  const [category, setCategory] = useState(item?.category ?? '')
  const [description, setDescription] = useState(item?.description ?? '')
  const [progress, setProgress] = useState(0)
  const fileInput = useRef<HTMLInputElement>(null)
  const categoryListId = useId()
  const { label, accept } = MEDIA_TYPE_META[mediaType]
  const pending = upload.isPending || update.isPending
  const ext = item ? item.orgFileName.slice(mediaLabel(item).length) : ''

  function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0]
    e.target.value = ''
    if (!picked) return
    if (picked.size > MAX_MEDIA_SIZE) {
      showMessage(`파일이 너무 큽니다. (${formatFileSize(picked.size)} / 최대 ${formatFileSize(MAX_MEDIA_SIZE)})`, 'error')
      return
    }
    setFile(picked)
  }

  function handleSubmit() {
    const meta = { category: category.trim(), description: description.trim() }
    if (item) {
      const orgFileName = name.trim()
      if (!orgFileName) { showMessage('파일명을 입력해 주세요.', 'warning'); return }
      if (/[\\/]|\.\./.test(orgFileName)) { showMessage('파일명에 / \\ .. 는 쓸 수 없습니다.', 'warning'); return }
      update.mutate({ id: item.id, orgFileName, ...meta }, {
        onSuccess: () => { showMessage('수정했습니다.', 'success'); onClose() },
        onError: (e) => showMessage(mediaErrorText(e, '수정하지 못했습니다.'), 'error'),
      })
      return
    }
    if (!file) { showMessage('파일을 골라 주세요.', 'warning'); return }
    setProgress(0)
    upload.mutate({ file, mediaType, ...meta, onProgress: setProgress }, {
      onSuccess: () => { showMessage('올렸습니다.', 'success'); onClose() },
      onError: (e) => showMessage(mediaErrorText(e, `올리지 못했습니다. (${accept} 파일만 가능)`), 'error'),
    })
  }

  return (
    <BottomSheet
      open
      onClose={() => { if (!pending) onClose() }}
      title={item ? '미디어 수정' : `${label} 올리기`}
      footer={
        <div className="flex gap-2">
          <Button variant="outline" className="h-11 flex-1" onClick={onClose} disabled={pending}>취소</Button>
          <Button className="h-11 flex-[2]" onClick={handleSubmit} disabled={pending || (!item && !file)}>
            {item ? (pending ? '저장 중...' : '수정') : pending ? `올리는 중... ${progress}%` : '올리기'}
          </Button>
        </div>
      }
    >
      <div className="px-5 py-2 space-y-3">
        {item ? (
          <label className="block space-y-1">
            <span className="text-sm text-gray-600">파일명</span>
            <span className="flex items-center gap-2">
              <Input value={name} onChange={(e) => setName(e.target.value)} className="h-11 text-base" />
              <span className="shrink-0 text-base text-gray-500">{ext}</span>
            </span>
          </label>
        ) : (
          <>
            <input ref={fileInput} type="file" accept={accept} hidden onChange={handleFile} />
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={pending}
              className="w-full min-h-20 px-4 py-3 rounded-xl border-2 border-dashed border-gray-300 flex items-center gap-3 text-left active:bg-gray-50 disabled:opacity-50"
            >
              <FileUp className="w-6 h-6 shrink-0 text-gray-400" />
              <span className="min-w-0">
                <span className="text-base text-gray-800 break-all line-clamp-2">{file ? file.name : '파일 고르기'}</span>
                <span className="block text-sm text-gray-500">{file ? formatFileSize(file.size) : `${accept} · 최대 ${formatFileSize(MAX_MEDIA_SIZE)}`}</span>
              </span>
            </button>
          </>
        )}
        <label className="block space-y-1">
          <span className="text-sm text-gray-600">분류</span>
          <Input list={categoryListId} value={category} onChange={(e) => setCategory(e.target.value)} maxLength={50} placeholder="예: 강의, 음악, 여행 (선택)" className="h-11 text-base" />
        </label>
        <datalist id={categoryListId}>
          {categories.map((c) => <option key={c} value={c} />)}
        </datalist>
        <label className="block space-y-1">
          <span className="text-sm text-gray-600">설명</span>
          <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="설명 (선택)" className="text-base" />
        </label>
      </div>
    </BottomSheet>
  )
}
