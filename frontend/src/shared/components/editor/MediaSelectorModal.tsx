/**
 * 목적: 비디오/오디오/유튜브/스티커를 삽입하기 위한 선택 모달. 마크다운 에디터(MdSplitEditor)와
 *       HTML 에디터(TipTapMenuBar) 양쪽에서 공용으로 쓴다. 열릴 때마다 '스티커' 탭이 기본 선택되고,
 *       스티커 검색창에 포커스가 가서 바로 검색어를 입력할 수 있다.
 *       비디오/오디오는 이미 업로드된 목록에서 고르고(업로드는 '미디어관리' 메뉴에서), 유튜브 링크를 붙여넣을 수 있다.
 *       비디오/오디오 목록(/media)은 분류 배지와 설명을 함께 보여주며, 13개씩 불러와 '더보기...'로 이어 붙이고
 *       파일명/설명 검색('찾기')을 서버에서 처리한다.
 *       스티커는 키워드 + '태그' 패널(다중 선택 후 '확인' 시 조회, 하나라도 일치하면 포함)로 검색하며,
 *       스티커 업로드는 스티커 관리 화면이나 '웹 스티커 찾기'에서 한다.
 *       스티커 탭의 '삽입'은 드롭다운으로 기본(인라인)/좌측 감싸기/우측 감싸기 중 하나를 골라 바로 삽입한다.
 *       (더블클릭 삽입과 웹 스티커 삽입은 기본(인라인))
 *       선택 결과는 구조화된 데이터(MediaSelectPayload)로 전달되며, 실제 삽입 포맷(마크다운
 *       문자열 vs TipTap 노드)은 호출부가 생성한다.
 *
 * 사용법:
 *   <MediaSelectorModal open={mediaOpen} onClose={() => setMediaOpen(false)}
 *     onSelect={(payload) => { ... 포맷 변환은 호출부 책임 ... }} />
 *
 * props:
 *   - open: boolean - 모달 표시 여부
 *   - onClose: () => void - 닫기 콜백
 *   - onSelect: (payload: MediaSelectPayload) => void - 선택 결과와 함께 호출 (모달은 호출부에서 닫아야 함)
 */
import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Video, Music, Youtube, AlertCircle, Sparkles, Search, Tags, Check, ChevronDown } from 'lucide-react'
import { apiClient } from '@/lib/apiClient'
import { formatFileSize } from '@/lib/utils'
import { extractYouTubeId } from '@/lib/youtube'
import {
  type MediaItem,
  type StickerFile,
  mediaDownloadUrl,
  mediaLabel,
  parseTags,
} from '@/lib/mediaFile'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/components/ui/popover'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu'
import StickerSearchModal from '@/shared/components/editor/StickerSearchModal'
import LoadMoreButton from '@/shared/components/LoadMoreButton'
import { useMediaPages } from '@/shared/hooks/useMediaPages'

export type WrapMode = 'none' | 'left' | 'right'

export interface MediaSelectPayload {
  type: 'video' | 'audio' | 'youtube' | 'sticker'
  url: string
  label: string
  ytId?: string
  wrap?: WrapMode
}

interface Props {
  open: boolean
  onClose: () => void
  onSelect: (payload: MediaSelectPayload) => void
}

type Tab = 'video' | 'audio' | 'youtube' | 'sticker'

const WRAP_OPTIONS: { wrap: WrapMode; label: string }[] = [
  { wrap: 'none', label: '⏹ 기본 (인라인)' },
  { wrap: 'left', label: '👈 좌측 감싸기' },
  { wrap: 'right', label: '👉 우측 감싸기' },
]

export default function MediaSelectorModal({ open, onClose, onSelect }: Props) {
  const [tab, setTab] = useState<Tab>('sticker')
  const [selected, setSelected] = useState<MediaItem | null>(null)
  const [selectedSticker, setSelectedSticker] = useState<StickerFile | null>(null)
  const [stickerSearch, setStickerSearch] = useState('')
  const stickerSearchRef = useRef<HTMLInputElement>(null)
  const [selectedStickerTags, setSelectedStickerTags] = useState<string[]>([])
  const [tagPanelOpen, setTagPanelOpen] = useState(false)
  // 태그를 누를 때마다 조회하면 그리드가 계속 바뀌어 화면이 흔들리므로, 패널 안에서는 임시 선택만 하고 '확인' 시 반영한다.
  const [draftStickerTags, setDraftStickerTags] = useState<string[]>([])
  const [isWebStickerModalOpen, setIsWebStickerModalOpen] = useState(false)
  const [ytUrl, setYtUrl] = useState('')
  const [ytTitle, setYtTitle] = useState('')
  const [mediaKeywordInput, setMediaKeywordInput] = useState('')
  const [mediaKeyword, setMediaKeyword] = useState('')

  // 모달이 계속 마운트된 채로 재사용되므로, 다시 열릴 때마다 기본 탭(스티커)으로 되돌린다.
  const [prevOpen, setPrevOpen] = useState(open)
  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open) {
      setTab('sticker')
      setSelected(null)
      setSelectedSticker(null)
      setMediaKeywordInput('')
      setMediaKeyword('')
    }
  }

  const mediaType = tab === 'audio' ? 'AUDIO' : 'VIDEO'
  const {
    items,
    total: mediaTotal,
    isLoading,
    hasNextPage: hasMoreMedia,
    fetchNextPage: fetchMoreMedia,
    isFetchingNextPage: isFetchingMoreMedia,
  } = useMediaPages({
    mediaType,
    keyword: mediaKeyword,
    enabled: open && (tab === 'video' || tab === 'audio'),
  })

  function resetMediaSearch() {
    setMediaKeywordInput('')
    setMediaKeyword('')
  }

  const { data: stickers = [], isLoading: isLoadingStickers } = useQuery<StickerFile[]>({
    queryKey: ['stickers', stickerSearch, selectedStickerTags],
    queryFn: () =>
      apiClient.get<StickerFile[]>('/files/stickers', {
        params: {
          ...(stickerSearch ? { keyword: stickerSearch } : {}),
          // Spring이 콤마 구분 문자열을 List<String>으로 바인딩하므로 배열 대신 join해서 보낸다.
          ...(selectedStickerTags.length > 0 ? { tags: selectedStickerTags.join(',') } : {}),
        },
      }),
    enabled: open && tab === 'sticker',
  })

  const { data: stickerTags = [] } = useQuery<string[]>({
    queryKey: ['sticker-tags'],
    queryFn: () => apiClient.get<string[]>('/files/sticker-tags'),
    enabled: open && tab === 'sticker',
  })

  const ytId = extractYouTubeId(ytUrl)

  function toggleDraftStickerTag(tag: string) {
    setDraftStickerTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]))
  }

  function handleTagPanelOpenChange(next: boolean) {
    if (next) setDraftStickerTags(selectedStickerTags)
    setTagPanelOpen(next)
  }

  function applyDraftStickerTags() {
    setSelectedStickerTags(draftStickerTags)
    setTagPanelOpen(false)
  }

  function switchTab(next: Tab) {
    setTab(next)
    setSelected(null)
    setSelectedSticker(null)
  }

  function insertSticker(item: StickerFile, wrap: WrapMode) {
    onSelect({ type: 'sticker', url: mediaDownloadUrl(item), label: mediaLabel(item), wrap })
  }

  function handleInsert() {
    if (tab === 'youtube') {
      if (!ytId) return
      const title = ytTitle.trim() || '유튜브 동영상'
      onSelect({ type: 'youtube', url: `https://www.youtube.com/watch?v=${ytId}`, label: title, ytId })
      return
    }
    if (!selected) return
    onSelect({ type: tab, url: mediaDownloadUrl(selected), label: mediaLabel(selected) })
  }

  const canInsert = tab === 'youtube' ? !!ytId : tab === 'sticker' ? !!selectedSticker : !!selected

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        className="sm:max-w-2xl max-h-[90vh] flex flex-col"
        onOpenAutoFocus={(e) => {
          // Radix 기본값은 첫 탭 버튼에 포커스 → 열자마자 스티커 검색어를 칠 수 있도록 검색창으로 옮긴다.
          e.preventDefault()
          stickerSearchRef.current?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Video className="w-4 h-4 text-indigo-500" />
            비디오·오디오·유튜브·스티커 삽입
          </DialogTitle>
        </DialogHeader>

        <div className="flex items-center gap-1 border-b border-gray-200">
          {([
            { key: 'video' as const, label: '비디오', icon: Video },
            { key: 'audio' as const, label: '오디오', icon: Music },
            { key: 'youtube' as const, label: 'YouTube', icon: Youtube },
            { key: 'sticker' as const, label: '스티커', icon: Sparkles },
          ]).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => switchTab(key)}
              className={`px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 border-b-2 -mb-px transition-colors ${
                tab === key ? 'border-indigo-600 text-indigo-650' : 'border-transparent text-gray-400 hover:text-gray-600'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto custom-scroll pr-1">
          {tab === 'sticker' && (
            <div className="flex flex-col gap-3">
              {/* 검색 및 태그 필터 */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-gray-400" />
                    <Input
                      ref={stickerSearchRef}
                      placeholder="스티커/태그 검색..."
                      value={stickerSearch}
                      onChange={(e) => setStickerSearch(e.target.value)}
                      className="pl-8 h-8 text-xs bg-white"
                    />
                  </div>
                  <Popover open={tagPanelOpen} onOpenChange={handleTagPanelOpenChange}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className={`h-8 text-xs shrink-0 flex items-center gap-1 font-medium ${
                          selectedStickerTags.length > 0
                            ? 'border-blue-400 text-blue-700 bg-blue-50 hover:bg-blue-100'
                            : 'border-gray-300 text-gray-700'
                        }`}
                        title="태그를 여러 개 선택한 뒤 '확인'으로 스티커 검색 (하나라도 일치하면 표시)"
                      >
                        <Tags className="w-3.5 h-3.5" />
                        태그{selectedStickerTags.length > 0 && ` (${selectedStickerTags.length})`}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="end" className="w-72 p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold text-gray-700">태그 선택 (다중 선택)</span>
                        <Button
                          type="button"
                          variant="init"
                          size="sm"
                          className="h-6 px-2 text-[11px]"
                          disabled={draftStickerTags.length === 0}
                          onClick={() => setDraftStickerTags([])}
                        >
                          초기화
                        </Button>
                      </div>
                      {stickerTags.length === 0 ? (
                        <p className="py-4 text-center text-xs text-gray-400">등록된 태그가 없습니다.</p>
                      ) : (
                        <div className="flex flex-wrap gap-1 max-h-60 overflow-y-auto">
                          {stickerTags.map((t) => {
                            const checked = draftStickerTags.includes(t)
                            return (
                              <button
                                key={t}
                                type="button"
                                onClick={() => toggleDraftStickerTag(t)}
                                className={`px-2 py-0.5 rounded-full text-[11px] whitespace-nowrap flex items-center gap-0.5 transition-colors ${
                                  checked
                                    ? 'bg-blue-600 text-white font-medium'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                              >
                                {checked && <Check className="w-3 h-3" />}#{t}
                              </button>
                            )
                          })}
                        </div>
                      )}
                      <div className="flex justify-end mt-3 pt-2 border-t border-gray-100">
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 px-3 text-xs bg-blue-600 hover:bg-blue-700 text-white"
                          onClick={applyDraftStickerTags}
                        >
                          확인
                        </Button>
                      </div>
                    </PopoverContent>
                  </Popover>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsWebStickerModalOpen(true)}
                    className="h-8 text-xs border-amber-300 text-amber-800 bg-amber-50 hover:bg-amber-100 shrink-0 flex items-center gap-1 font-medium"
                    title="웹(Bing/Google)에서 스티커/짤 검색 후 바로 삽입"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    웹 스티커 찾기
                  </Button>
                </div>
              </div>

              {/* 스티커 그리드 */}
              <div className="max-h-[280px] overflow-y-auto border border-gray-200 rounded-lg p-2 min-h-[140px] bg-slate-50/30">
                {isLoadingStickers ? (
                  <div className="p-8 text-center text-xs text-gray-400">불러오는 중...</div>
                ) : stickers.length === 0 ? (
                  <div className="p-8 text-center text-xs text-gray-400">
                    {stickerSearch || selectedStickerTags.length > 0
                      ? '검색 결과와 일치하는 스티커가 없습니다.'
                      : "등록된 스티커가 없습니다. '웹 스티커 찾기' 또는 스티커 관리 화면에서 등록해 보세요."}
                  </div>
                ) : (
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {stickers.map((item) => {
                      const isSelected = selectedSticker?.fileId === item.fileId
                      return (
                        <button
                          key={item.fileId}
                          type="button"
                          onClick={() => setSelectedSticker(item)}
                          onDoubleClick={() => {
                            setSelectedSticker(item)
                            insertSticker(item, 'none')
                          }}
                          title={`${mediaLabel(item)}${item.tag ? ` (#${item.tag})` : ''} - 더블클릭 시 바로 삽입`}
                          className={`group relative aspect-square p-2 rounded-lg border transition-all flex flex-col items-center justify-center bg-white ${
                            isSelected
                              ? 'border-indigo-600 ring-2 ring-indigo-500/20 shadow-xs'
                              : 'border-gray-200 hover:border-amber-400 hover:bg-amber-50/30'
                          }`}
                        >
                          <img
                            src={mediaDownloadUrl(item)}
                            alt={item.orgFileName}
                            className="max-w-full max-h-full object-contain transition-transform group-hover:scale-105"
                            loading="lazy"
                          />
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* 선택된 스티커 정보 */}
              {selectedSticker && (
                <div className="flex items-center gap-3 p-2 bg-indigo-50/60 border border-indigo-100 rounded-lg">
                  <img
                    src={mediaDownloadUrl(selectedSticker)}
                    alt={selectedSticker.orgFileName}
                    className="w-10 h-10 object-contain bg-white rounded border border-indigo-100 p-0.5 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-gray-800 truncate">{selectedSticker.orgFileName}</p>
                    <div className="flex items-center gap-2 text-[10px] text-gray-500 mt-0.5">
                      <span>{formatFileSize(selectedSticker.fileSize)}</span>
                      {parseTags(selectedSticker.tag).length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {parseTags(selectedSticker.tag).map((t) => (
                            <span key={t} className="text-indigo-600 font-medium bg-indigo-100/70 px-1 rounded">
                              #{t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab !== 'youtube' && tab !== 'sticker' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Input
                  placeholder="파일명/설명"
                  value={mediaKeywordInput}
                  onChange={(e) => setMediaKeywordInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') setMediaKeyword(mediaKeywordInput.trim()) }}
                  className="h-8 text-xs flex-1"
                />
                <Button size="sm" variant="outline" className="h-8" onClick={() => setMediaKeyword(mediaKeywordInput.trim())}>
                  <Search className="w-3.5 h-3.5" /> 찾기
                </Button>
                <Button size="sm" variant="outline" className="h-8" onClick={resetMediaSearch}>
                  초기화
                </Button>
              </div>
              <div className="max-h-72 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
                {isLoading ? (
                  <div className="p-6 text-center text-xs text-gray-400">불러오는 중...</div>
                ) : items.length === 0 ? (
                  <div className="p-6 text-center text-xs text-gray-400">
                    {mediaKeyword
                      ? '검색 결과가 없습니다.'
                      : `업로드된 ${tab === 'video' ? '비디오' : '오디오'} 파일이 없습니다. ('미디어관리' 메뉴에서 업로드)`}
                  </div>
                ) : (
                  items.map((item) => (
                    <button
                      key={item.fileId}
                      type="button"
                      onClick={() => setSelected(item)}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2 text-left transition-colors ${
                        selected?.fileId === item.fileId ? 'bg-indigo-50' : 'hover:bg-gray-50'
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          {item.category && (
                            <span className="shrink-0 text-[10px] font-medium text-indigo-600 bg-indigo-50 px-1.5 rounded">
                              {item.category}
                            </span>
                          )}
                          <span className="text-xs font-mono text-gray-700 truncate">{item.orgFileName}</span>
                        </span>
                        {item.description && (
                          <span className="block text-[10px] text-gray-400 truncate">{item.description}</span>
                        )}
                      </span>
                      <span className="text-[10px] text-gray-400 shrink-0">{formatFileSize(item.fileSize)}</span>
                    </button>
                  ))
                )}
                {!isLoading && items.length > 0 && (
                  <LoadMoreButton
                    loaded={items.length}
                    total={mediaTotal}
                    hasMore={hasMoreMedia}
                    loading={isFetchingMoreMedia}
                    onClick={() => fetchMoreMedia()}
                    className="py-2"
                  />
                )}
              </div>

              {selected && (
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-2">
                  {tab === 'video' ? (
                    <video key={selected.fileId} src={mediaDownloadUrl(selected)} controls className="w-full max-h-48 rounded" />
                  ) : (
                    <audio key={selected.fileId} src={mediaDownloadUrl(selected)} controls className="w-full" />
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'youtube' && (
            <div className="flex flex-col gap-3">
              <Input
                placeholder="YouTube URL (watch, youtu.be, shorts 지원)"
                value={ytUrl}
                onChange={(e) => setYtUrl(e.target.value)}
              />
              <Input
                placeholder="제목 (비워두면 '유튜브 동영상')"
                value={ytTitle}
                onChange={(e) => setYtTitle(e.target.value)}
              />
              {ytUrl.trim() && !ytId && (
                <div className="flex items-center gap-1.5 text-[11px] text-red-500">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  유효한 YouTube 링크가 아닙니다.
                </div>
              )}
              {ytId && (
                <div className="aspect-video rounded-lg overflow-hidden border border-gray-200">
                  <iframe src={`https://www.youtube.com/embed/${ytId}`} className="w-full h-full border-none" allowFullScreen />
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
          <Button type="button" variant="outline" onClick={onClose}>취소</Button>
          {tab === 'sticker' ? (
            // modal 드롭다운에서 항목 선택과 동시에 Dialog가 닫히면 Radix가 body의 pointer-events:none을
            // 복구하지 못해 에디터 클릭이 막히므로 non-modal로 쓴다.
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  disabled={!canInsert}
                  className="bg-blue-600 hover:bg-blue-700 text-white gap-1"
                >
                  삽입
                  <ChevronDown className="w-3.5 h-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {WRAP_OPTIONS.map(({ wrap, label }) => (
                  <DropdownMenuItem
                    key={wrap}
                    onSelect={() => selectedSticker && insertSticker(selectedSticker, wrap)}
                  >
                    {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button
              type="button"
              disabled={!canInsert}
              onClick={handleInsert}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              삽입
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>

    <StickerSearchModal
      open={isWebStickerModalOpen}
      onClose={() => setIsWebStickerModalOpen(false)}
      defaultTag={selectedStickerTags.join(', ')}
      onInsert={(savedSticker) => {
        setIsWebStickerModalOpen(false)
        insertSticker(savedSticker, 'none')
        onClose()
      }}
    />
  </>
  )
}
