/**
 * MMediaListPage
 *
 * 목적: 모바일 미디어관리(/m/media). 비디오/오디오 전환(?type=), 분류(?cat=), 파일명/설명 검색(?q=), '더보기', 올리기 버튼.
 *       항목을 누르면 재생 시트(MMediaPlayerSheet)가 열리고, 거기서 다운로드/태그 복사/수정/삭제를 한다.
 * 사용법: mobileRouteConfig에 'media' 로 등록되어 있다.
 * props: 없음
 */
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Music, Upload, Video } from 'lucide-react'
import LoadMoreButton from '@/shared/components/LoadMoreButton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/components/ui/select'
import { useMediaPages } from '@/shared/hooks/useMediaPages'
import { useMessage } from '@/shared/hooks/useMessage'
import Fab from '@/mobile/components/Fab'
import MobileConfirm from '@/mobile/components/MobileConfirm'
import { MobileList, MobileListItem } from '@/mobile/components/MobileList'
import MobileSearchBar from '@/mobile/components/MobileSearchBar'
import { cn, formatDate, formatFileSize } from '@/lib/utils'
import { MEDIA_TYPE_META, mediaErrorText, type MediaItem, type MediaType } from '@/lib/mediaFile'
import { useDeleteMedia, useMediaCategories } from '@/domain/media/hooks/useMediaQueries'
import MMediaFormSheet from '@/domain/media/mobile/MMediaFormSheet'
import MMediaPlayerSheet from '@/domain/media/mobile/MMediaPlayerSheet'

const ALL_CATEGORY = '__ALL__' // Radix Select는 빈 문자열 value를 허용하지 않는다
const TYPE_ICON = { VIDEO: Video, AUDIO: Music }

type Sheet = { kind: 'play' | 'edit' | 'delete'; item: MediaItem } | { kind: 'upload' }

export default function MMediaListPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const mediaType: MediaType = searchParams.get('type') === 'AUDIO' ? 'AUDIO' : 'VIDEO'
  const category = searchParams.get('cat') ?? ''
  const keyword = searchParams.get('q') ?? ''
  const { items, total, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = useMediaPages({ mediaType, category, keyword })
  const { data: categories = [] } = useMediaCategories(mediaType)
  const deleteMedia = useDeleteMedia()
  const { showMessage } = useMessage()
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const closeSheet = () => setSheet(null)
  const Icon = TYPE_ICON[mediaType]

  function applyFilter(type: MediaType, cat: string, q: string) {
    setSearchParams({ ...(type === 'AUDIO' ? { type } : {}), ...(cat ? { cat } : {}), ...(q ? { q } : {}) }, { replace: true })
  }

  function handleDelete(item: MediaItem) {
    deleteMedia.mutate(item.id, {
      onSuccess: () => { showMessage('삭제했습니다.', 'success'); closeSheet() },
      onError: (e) => showMessage(mediaErrorText(e, '삭제하지 못했습니다.'), 'error'),
    })
  }

  return (
    <main className="px-4 py-3 pb-24 space-y-3">
      <MobileSearchBar key={keyword} keyword={keyword} placeholder="파일명, 설명 검색" onSearch={(q) => applyFilter(mediaType, q ? category : '', q)} />
      <div className="flex gap-2">
        {(['VIDEO', 'AUDIO'] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={mediaType === t}
            // 분류는 종류마다 따로라서 종류를 바꾸면 푼다.
            onClick={() => applyFilter(t, t === mediaType ? category : '', keyword)}
            className={cn('h-10 px-4 rounded-full text-sm border whitespace-nowrap', mediaType === t ? 'bg-blue-600 border-blue-600 text-white font-semibold' : 'bg-white border-gray-200 text-gray-600')}
          >
            {MEDIA_TYPE_META[t].label}
          </button>
        ))}
        <Select value={category || ALL_CATEGORY} onValueChange={(v) => applyFilter(mediaType, v === ALL_CATEGORY ? '' : v, keyword)}>
          <SelectTrigger aria-label="분류" className="flex-1 min-w-0 data-[size=default]:h-10 bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_CATEGORY}>전체 분류</SelectItem>
            {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading && <p className="py-10 text-center text-sm text-gray-400">불러오는 중...</p>}
      {isError && <p className="py-10 text-center text-sm text-red-500">미디어를 불러오지 못했습니다.</p>}
      {!isLoading && !isError && items.length === 0 && (
        <p className="py-16 text-center text-sm text-gray-400">{keyword || category ? '조건에 맞는 파일이 없습니다.' : `아직 올린 ${MEDIA_TYPE_META[mediaType].label}가 없습니다.`}</p>
      )}

      {items.length > 0 && (
        <>
          <MobileList>
            {items.map((m) => (
              <MobileListItem key={m.id}>
                <button type="button" onClick={() => setSheet({ kind: 'play', item: m })} className="w-full flex items-center gap-3 px-4 py-3 text-left">
                  <span className="w-10 h-10 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center"><Icon className="w-5 h-5" /></span>
                  <span className="flex-1 min-w-0">
                    <span className="text-base font-medium text-gray-800 break-all line-clamp-2">{m.orgFileName}</span>
                    {m.description && <span className="block text-sm text-gray-500 truncate">{m.description}</span>}
                    <span className="mt-0.5 flex items-center gap-2 text-sm text-gray-500">
                      {m.category && <span className="px-1.5 rounded bg-indigo-50 text-indigo-600 truncate">{m.category}</span>}
                      <span className="shrink-0">{formatFileSize(m.fileSize)}</span>
                      {m.createdAt && <span className="shrink-0">{formatDate(m.createdAt, false)}</span>}
                    </span>
                  </span>
                </button>
              </MobileListItem>
            ))}
          </MobileList>
          <LoadMoreButton loaded={items.length} total={total} hasMore={hasNextPage} loading={isFetchingNextPage} onClick={() => fetchNextPage()} />
        </>
      )}

      <Fab label={`${MEDIA_TYPE_META[mediaType].label} 올리기`} onClick={() => setSheet({ kind: 'upload' })}>
        <Upload />
      </Fab>

      {sheet?.kind === 'play' && (
        <MMediaPlayerSheet
          item={sheet.item}
          onClose={closeSheet}
          onEdit={() => setSheet({ kind: 'edit', item: sheet.item })}
          onDelete={() => setSheet({ kind: 'delete', item: sheet.item })}
        />
      )}
      {sheet?.kind === 'upload' && <MMediaFormSheet mediaType={mediaType} item={null} onClose={closeSheet} />}
      {sheet?.kind === 'edit' && <MMediaFormSheet mediaType={mediaType} item={sheet.item} onClose={closeSheet} />}
      {sheet?.kind === 'delete' && (
        <MobileConfirm
          open
          title="미디어 삭제"
          description={`"${sheet.item.orgFileName}"을(를) 삭제할까요? 글에 넣은 곳에서도 재생되지 않습니다.`}
          confirmLabel="삭제"
          pending={deleteMedia.isPending}
          onConfirm={() => handleDelete(sheet.item)}
          onCancel={closeSheet}
        />
      )}
    </main>
  )
}
