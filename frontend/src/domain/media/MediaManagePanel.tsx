/**
 * 목적: 마크다운/HTML 에디터에 삽입할 수 있는 비디오/오디오(cms.media)를 관리하는 패널.
 *       업로드 시 분류/설명을 함께 등록하고, 목록은 비디오/오디오 탭 + 분류 필터 + 검색어(파일명/설명, '찾기')로 좁힌다.
 *       목록은 서버에서 13개씩 가져오며 '더보기...'로 다음 13개를 이어 붙인다(필터·검색도 서버에서 처리).
 *       마크다운 삽입 태그(`![이름](url)`) 복사, 수정(파일명/분류/설명), 미리보기, 다운로드, 삭제를 지원한다.
 *       분류는 자유입력이며 기존 분류를 자동완성으로 제안한다.
 *
 * 사용법:
 *   <MediaManagePanel />
 *   MediaManagePage(/videos, 메뉴 '미디어관리') 에서 사용한다.
 *
 * props: 없음
 */
import { useId, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AgGridReact } from 'ag-grid-react'
import { AllCommunityModule, ModuleRegistry, type ColDef, type ICellRendererParams } from 'ag-grid-community'
import { Upload, Trash2, Copy, Video, Music, Pencil, Play, Download, RotateCcw, Search } from 'lucide-react'
import { apiClient } from '@/lib/apiClient'
import { formatDate, formatFileSize, copyTextToClipboard } from '@/lib/utils'
import { type MediaItem, type MediaType, mediaDownloadUrl, mediaLabel } from '@/lib/mediaFile'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Textarea } from '@/shared/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { useMessage } from '@/shared/hooks/useMessage'
import { useMediaPages } from '@/shared/hooks/useMediaPages'
import LoadMoreButton from '@/shared/components/LoadMoreButton'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'

ModuleRegistry.registerModules([AllCommunityModule])

const MAX_UPLOAD_SIZE = 300 * 1024 * 1024 // 백엔드 spring.servlet.multipart.max-file-size와 동일
const ALL_CATEGORY = '__ALL__' // Radix Select는 빈 문자열 value를 허용하지 않는다

const TYPE_META: Record<MediaType, { label: string; accept: string }> = {
  VIDEO: { label: '비디오', accept: '.mp4,.webm,.ogg' },
  AUDIO: { label: '오디오', accept: '.mp3,.wav,.m4a,.ogg' },
}

function getExt(filename: string): string {
  const idx = filename.lastIndexOf('.')
  return idx > 0 ? filename.slice(idx) : ''
}

function errorText(e: unknown, fallback: string): string {
  const data = (e as { response?: { data?: unknown } })?.response?.data
  return typeof data === 'string' && data ? data : fallback
}

interface MetaForm {
  name: string
  category: string
  description: string
}

const EMPTY_FORM: MetaForm = { name: '', category: '', description: '' }

export default function MediaManagePanel() {
  const [mediaType, setMediaType] = useState<MediaType>('VIDEO')
  const [category, setCategory] = useState(ALL_CATEGORY)
  const [keywordInput, setKeywordInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [previewItem, setPreviewItem] = useState<MediaItem | null>(null)

  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)

  const [editItem, setEditItem] = useState<MediaItem | null>(null)
  const [form, setForm] = useState<MetaForm>(EMPTY_FORM)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const categoryListId = useId()
  const queryClient = useQueryClient()
  const { showMessage } = useMessage()

  const typeLabel = TYPE_META[mediaType].label

  const { items, total, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = useMediaPages({
    mediaType,
    category: category !== ALL_CATEGORY ? category : undefined,
    keyword,
  })

  const { data: categories = [] } = useQuery<string[]>({
    queryKey: ['media-categories', mediaType],
    queryFn: () => apiClient.get<string[]>('/media/categories', { params: { mediaType } }),
  })

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ['media'] })
    queryClient.invalidateQueries({ queryKey: ['media-categories'] })
  }

  function changeMediaType(next: MediaType) {
    setMediaType(next)
    setCategory(ALL_CATEGORY)
  }

  function search() {
    setKeyword(keywordInput.trim())
  }

  function resetFilter() {
    setCategory(ALL_CATEGORY)
    setKeywordInput('')
    setKeyword('')
  }

  function openUpload() {
    setUploadFile(null)
    setForm(EMPTY_FORM)
    setUploadOpen(true)
  }

  function pickFile(file: File) {
    if (file.size > MAX_UPLOAD_SIZE) {
      showMessage(`파일 크기가 너무 큽니다. (${formatFileSize(file.size)} / 최대 ${formatFileSize(MAX_UPLOAD_SIZE)})`, 'error')
      return
    }
    setUploadFile(file)
  }

  async function handleUpload() {
    if (!uploadFile) return
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', uploadFile)
      formData.append('mediaType', mediaType)
      formData.append('category', form.category.trim())
      formData.append('description', form.description.trim())
      await apiClient.post('/media', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      refresh()
      showMessage('업로드되었습니다.', 'success')
      setUploadOpen(false)
    } catch (e) {
      showMessage(errorText(e, '업로드 중 오류가 발생했습니다. (mp4/webm/ogg 또는 mp3/wav/m4a 파일만 가능)'), 'error')
    } finally {
      setUploading(false)
    }
  }

  function openEdit(item: MediaItem) {
    const ext = getExt(item.orgFileName)
    setEditItem(item)
    setForm({
      name: item.orgFileName.slice(0, item.orgFileName.length - ext.length),
      category: item.category ?? '',
      description: item.description ?? '',
    })
  }

  async function handleEdit() {
    if (!editItem) return
    const name = form.name.trim()
    if (!name) {
      showMessage('파일명을 입력해 주세요.', 'error')
      return
    }
    if (name.includes('..') || name.includes('/') || name.includes('\\')) {
      showMessage('파일명에 사용할 수 없는 문자가 포함되어 있습니다.', 'error')
      return
    }
    try {
      await apiClient.put(`/media/${editItem.id}`, {
        orgFileName: name,
        category: form.category.trim(),
        description: form.description.trim(),
      })
      refresh()
      showMessage('수정되었습니다.', 'success')
      setEditItem(null)
    } catch (e) {
      showMessage(errorText(e, '수정 중 오류가 발생했습니다.'), 'error')
    }
  }

  async function handleDelete(item: MediaItem) {
    if (!confirm(`"${item.orgFileName}"을(를) 삭제하시겠습니까?\n에디터 본문에 삽입된 곳에서는 재생되지 않게 됩니다.`)) return
    try {
      await apiClient.delete(`/media/${item.id}`)
      refresh()
      showMessage('삭제되었습니다.', 'success')
      if (previewItem?.id === item.id) setPreviewItem(null)
    } catch {
      showMessage('삭제 중 오류가 발생했습니다.', 'error')
    }
  }

  async function handleCopyTag(item: MediaItem) {
    const tag = `![${mediaLabel(item)}](${mediaDownloadUrl(item)})`
    try {
      await copyTextToClipboard(tag)
      showMessage('마크다운 태그가 복사되었습니다.', 'success')
    } catch {
      showMessage('복사에 실패했습니다.', 'error')
    }
  }

  async function handleDownload(item: MediaItem) {
    try {
      const res = await fetch(mediaDownloadUrl(item))
      if (!res.ok) throw new Error('download failed')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = item.orgFileName
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      showMessage('다운로드 중 오류가 발생했습니다.', 'error')
    }
  }

  const columnDefs: ColDef<MediaItem>[] = [
    {
      headerName: '재생',
      width: 70,
      sortable: false,
      filter: false,
      cellRenderer: (params: ICellRendererParams<MediaItem>) => (
        <button
          type="button"
          onClick={() => params.data && setPreviewItem(params.data)}
          className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
          title="즉시 재생"
        >
          <Play className="w-4 h-4" />
        </button>
      ),
    },
    {
      field: 'category',
      headerName: '분류',
      width: 130,
      cellRenderer: (params: ICellRendererParams<MediaItem>) =>
        params.value ? (
          <span className="text-[11px] font-medium text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
            {params.value as string}
          </span>
        ) : null,
    },
    {
      field: 'orgFileName',
      headerName: '파일명',
      flex: 2,
      minWidth: 200,
      cellClass: 'font-mono text-gray-700 text-[13px]',
    },
    {
      field: 'description',
      headerName: '설명',
      flex: 2,
      minWidth: 200,
      cellClass: 'text-gray-600 text-[13px]',
      tooltipField: 'description',
    },
    {
      field: 'fileSize',
      headerName: '크기',
      width: 100,
      cellClass: 'text-gray-500 text-[13px]',
      valueFormatter: (params) => formatFileSize(params.value as number),
    },
    {
      field: 'createdAt',
      headerName: '등록일',
      width: 120,
      cellClass: 'text-gray-500 text-[13px]',
      valueFormatter: (params) => (params.value ? formatDate(params.value as string, false) : ''),
    },
    {
      headerName: '액션',
      width: 230,
      sortable: false,
      filter: false,
      cellRenderer: (params: ICellRendererParams<MediaItem>) => {
        const item = params.data
        if (!item) return null
        return (
          <div className="flex items-center gap-1 h-full">
            <button
              type="button"
              onClick={() => handleCopyTag(item)}
              className="px-2 py-1 bg-white hover:bg-gray-100 border border-gray-200 text-gray-700 rounded text-[11px] font-bold inline-flex items-center gap-1"
              title="마크다운 태그 복사"
            >
              <Copy className="w-3 h-3" /> 태그복사
            </button>
            <button
              type="button"
              onClick={() => openEdit(item)}
              className="px-2 py-1 bg-white hover:bg-gray-100 border border-gray-200 text-amber-600 rounded text-[11px] font-bold inline-flex items-center gap-1"
              title="파일명/분류/설명 수정"
            >
              <Pencil className="w-3 h-3" /> 수정
            </button>
            <button
              type="button"
              onClick={() => handleDownload(item)}
              className="px-2 py-1 bg-white hover:bg-gray-100 border border-gray-200 text-indigo-600 rounded text-[11px] font-bold inline-flex items-center gap-1"
              title="다운로드"
            >
              <Download className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => handleDelete(item)}
              className="px-2 py-1 bg-red-50 hover:bg-red-100 border border-red-100 text-red-600 rounded text-[11px] font-bold inline-flex items-center gap-1"
              title="삭제"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )
      },
    },
  ]

  // 업로드/수정 다이얼로그 공용 분류·설명 입력 영역
  const metaFields = (
    <>
      <div className="space-y-1.5">
        <Label className="text-xs text-gray-500">분류</Label>
        <Input
          list={categoryListId}
          value={form.category}
          maxLength={50}
          onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
          placeholder="예: 강의, 음악, 여행 (선택)"
        />
        <datalist id={categoryListId}>
          {categories.map((c) => <option key={c} value={c} />)}
        </datalist>
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs text-gray-500">설명</Label>
        <Textarea
          rows={3}
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          placeholder="설명 (선택)"
        />
      </div>
    </>
  )

  return (
    <div className="p-6 bg-white rounded-xl border border-gray-200">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-800">미디어 관리 (비디오 · 오디오)</h3>
          <p className="text-sm text-gray-500">마크다운 에디터에 삽입할 수 있는 비디오/오디오 파일을 관리합니다.</p>
        </div>
        <Button size="sm" onClick={openUpload} variant="navy">
          <Upload className="w-4 h-4 mr-1" /> 업로드
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex gap-2 p-0.5 bg-gray-100 rounded-md border border-gray-200 text-xs w-fit">
          {(['VIDEO', 'AUDIO'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => changeMediaType(t)}
              className={`px-3 py-1.5 rounded flex items-center gap-1.5 font-medium transition-colors ${
                mediaType === t ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              {t === 'VIDEO' ? <Video className="w-3.5 h-3.5" /> : <Music className="w-3.5 h-3.5" />}
              {TYPE_META[t].label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="분류" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_CATEGORY}>전체 분류</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            placeholder="파일명/설명"
            value={keywordInput}
            onChange={(e) => setKeywordInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') search() }}
            className="w-56"
          />
          <Button variant="navy" size="sm" onClick={search}>
            <Search className="w-4 h-4" /> 찾기
          </Button>
          <Button variant="outline" size="sm" onClick={resetFilter}>
            <RotateCcw className="w-4 h-4" /> 초기화
          </Button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-center py-10 text-gray-400 text-sm">불러오는 중...</p>
      ) : (
        <div className="ag-theme-alpine w-full">
          <AgGridReact
            theme="legacy"
            rowData={items}
            getRowId={(params) => String(params.data.id)}
            columnDefs={columnDefs}
            rowHeight={48}
            domLayout="autoHeight"
            tooltipShowDelay={300}
            defaultColDef={{ resizable: true, sortable: true }}
            overlayNoRowsTemplate={keyword || category !== ALL_CATEGORY ? '조건에 맞는 파일이 없습니다.' : `업로드된 ${typeLabel} 파일이 없습니다.`}
          />
        </div>
      )}

      {!isLoading && items.length > 0 && (
        <LoadMoreButton
          loaded={items.length}
          total={total}
          hasMore={hasNextPage}
          loading={isFetchingNextPage}
          onClick={() => fetchNextPage()}
        />
      )}

      {/* 미디어 미리보기 모달 */}
      <Dialog open={!!previewItem} onOpenChange={(open) => { if (!open) setPreviewItem(null) }}>
        <DialogContent className="max-w-2xl" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {previewItem?.mediaType === 'AUDIO'
                ? <Music className="w-4 h-4 text-indigo-500" />
                : <Video className="w-4 h-4 text-indigo-500" />}
              <span className="truncate">{previewItem?.orgFileName}</span>
            </DialogTitle>
          </DialogHeader>
          {previewItem && (
            <>
              <div className="bg-black rounded-lg flex items-center justify-center p-4">
                {previewItem.mediaType === 'AUDIO' ? (
                  <audio src={mediaDownloadUrl(previewItem)} controls autoPlay className="w-full" />
                ) : (
                  <video src={mediaDownloadUrl(previewItem)} controls autoPlay className="max-w-full max-h-[440px] rounded" />
                )}
              </div>
              {previewItem.description && (
                <p className="text-sm text-gray-600 whitespace-pre-wrap">{previewItem.description}</p>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* 업로드 모달 */}
      <Dialog open={uploadOpen} onOpenChange={(open) => { if (!open && !uploading) setUploadOpen(false) }}>
        <DialogContent className="max-w-md" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{typeLabel} 업로드</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs text-gray-500">파일</Label>
              <input
                ref={fileInputRef}
                type="file"
                accept={TYPE_META[mediaType].accept}
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) pickFile(file)
                  e.target.value = ''
                }}
              />
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                  파일 선택
                </Button>
                <span className="text-xs text-gray-600 truncate">
                  {uploadFile ? `${uploadFile.name} (${formatFileSize(uploadFile.size)})` : `${TYPE_META[mediaType].accept} 파일`}
                </span>
              </div>
            </div>
            {metaFields}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUploadOpen(false)} disabled={uploading}>취소</Button>
            <Button variant="navy" onClick={handleUpload} disabled={!uploadFile || uploading}>
              {uploading ? '업로드 중...' : '업로드'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 수정 모달 */}
      <Dialog open={!!editItem} onOpenChange={(open) => { if (!open) setEditItem(null) }}>
        <DialogContent className="max-w-md" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>미디어 수정</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs text-gray-500">파일명</Label>
              <div className="flex items-center gap-1">
                <Input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="확장자 제외한 이름"
                  className="flex-1"
                />
                {editItem && (
                  <span className="text-sm text-gray-500 font-mono shrink-0">{getExt(editItem.orgFileName)}</span>
                )}
              </div>
            </div>
            {metaFields}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditItem(null)}>취소</Button>
            <Button variant="navy" onClick={handleEdit}>수정</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
