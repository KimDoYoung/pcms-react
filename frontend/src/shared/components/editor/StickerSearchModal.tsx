/**
 * 목적: 네이버, 다음, Bing 등의 웹 이미지 검색을 통해 한국어 짤방/스티커 이미지를 정확하게 검색하고,
 *       선택한 이미지를 PCMS 서버로 안전하게 다운로드(영구 보관)하여 에디터에 삽입하거나
 *       스티커 보관함에 등록하는 모달 컴포넌트.
 *       Google 이미지 검색 새 창 바로가기 및 복사한 이미지 주소 직접 입력 패널도 함께 제공한다.
 *       Radix Dialog 등 상위 레이어보다 항상 위에 표시되도록 createPortal 및 z-[100]을 사용한다.
 *
 * 사용법:
 *   <StickerSearchModal
 *     open={isStickerModalOpen}
 *     onClose={() => setIsStickerModalOpen(false)}
 *     onInsert={(sticker) => handleInsertSticker(sticker)}
 *     defaultTag="감정"
 *   />
 *
 * props:
 *   - open: boolean - 모달 열림 여부
 *   - onClose: () => void - 모달 닫기 콜백
 *   - onInsert?: (sticker: StickerFile) => void - 에디터 삽입 콜백 (전달 시 '삽입' 동작 지원)
 *   - defaultTag?: string - 스티커 등록 시 기본 적용할 태그
 */
import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'
import { useMessage } from '@/shared/hooks/useMessage'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import type { StickerFile } from '@/lib/mediaFile'
import {
  Search,
  RotateCcw,
  Loader2,
  CornerDownLeft,
  X,
  Sparkles,
  ExternalLink,
  BookmarkPlus,
  Link as LinkIcon,
  Check,
} from 'lucide-react'

export interface WebImageSearchResult {
  title: string
  imageUrl: string
  thumbnailUrl: string
  sourceUrl: string
  width?: number
  height?: number
  format?: string
}

interface Props {
  open: boolean
  onClose: () => void
  onInsert?: (sticker: StickerFile) => void
  defaultTag?: string
}

type SearchEngine = 'naver' | 'daum' | 'bing'

const POPULAR_TAGS = [
  '페페',
  '축하',
  '화이팅',
  '주식',
  '눈물',
  '멘붕',
  '고양이',
  '박수',
  '감사',
  '하트',
  '놀람',
  '웃음',
]

const ENGINES: { key: SearchEngine; label: string; badge: string }[] = [
  { key: 'naver', label: '네이버', badge: '국내 짤/스티커 추천' },
  { key: 'daum', label: '다음/카카오', badge: '블로그/티스토리 짤' },
  { key: 'bing', label: 'Bing', badge: '글로벌/해외' },
]

export default function StickerSearchModal({ open, onClose, onInsert, defaultTag }: Props) {
  const [keyword, setKeyword] = useState('')
  const [engine, setEngine] = useState<SearchEngine>('naver')
  const [transparentOnly, setTransparentOnly] = useState(true)
  const [results, setResults] = useState<WebImageSearchResult[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [importingUrl, setImportingUrl] = useState<string | null>(null)
  const [directUrl, setDirectUrl] = useState('')
  const [isDirectUrlOpen, setIsDirectUrlOpen] = useState(false)
  const [tagInput, setTagInput] = useState(defaultTag || '')

  const inputRef = useRef<HTMLInputElement>(null)
  const { showMessage } = useMessage()
  const queryClient = useQueryClient()

  useEffect(() => {
    if (open) {
      setTagInput(defaultTag || '')
      setTimeout(() => {
        inputRef.current?.focus()
      }, 50)
    } else {
      setKeyword('')
      setResults([])
      setHasSearched(false)
      setIsDirectUrlOpen(false)
      setDirectUrl('')
    }
  }, [open, defaultTag])

  const executeSearch = useCallback(
    async (searchKeyword: string, targetEngine?: SearchEngine) => {
      const trimmed = searchKeyword.trim()
      if (!trimmed) {
        showMessage('검색어를 입력해 주세요.', 'info')
        inputRef.current?.focus()
        return
      }

      const activeEngine = targetEngine || engine
      setIsLoading(true)
      setHasSearched(true)

      try {
        const data = await apiClient.get<WebImageSearchResult[]>('/files/stickers/web-search', {
          params: {
            keyword: trimmed,
            engine: activeEngine,
            transparent: transparentOnly,
          },
        })
        setResults(data || [])
      } catch (err) {
        const msg = err instanceof Error ? err.message : '이미지 검색 중 오류가 발생했습니다.'
        showMessage(msg, 'error')
        setResults([])
      } finally {
        setIsLoading(false)
      }
    },
    [engine, transparentOnly, showMessage],
  )

  function handleSearchSubmit() {
    executeSearch(keyword)
  }

  function handleEngineChange(newEngine: SearchEngine) {
    setEngine(newEngine)
    if (keyword.trim()) {
      executeSearch(keyword, newEngine)
    }
  }

  function handleReset() {
    setKeyword('')
    setResults([])
    setHasSearched(false)
    setDirectUrl('')
    inputRef.current?.focus()
  }

  async function handleImportAndProcess(
    targetUrl: string,
    targetTitle?: string,
    actionType: 'insert' | 'save' = 'insert',
  ) {
    if (!targetUrl.trim()) return
    setImportingUrl(targetUrl)

    try {
      const savedSticker = await apiClient.post<StickerFile>('/files/stickers/import-url', {
        imageUrl: targetUrl,
        title: targetTitle || keyword || '웹 스티커',
        tag: tagInput.trim() || undefined,
      })

      // 스티커 목록 및 태그 쿼리 무효화 (보관함 즉시 갱신)
      await queryClient.invalidateQueries({ queryKey: ['stickers'] })
      await queryClient.invalidateQueries({ queryKey: ['sticker-tags'] })

      if (actionType === 'insert' && onInsert) {
        onInsert(savedSticker)
        showMessage(`'${savedSticker.orgFileName}' 스티커가 삽입되었습니다.`, 'success')
        onClose()
      } else {
        showMessage(`'${savedSticker.orgFileName}' 스티커가 보관함에 저장되었습니다.`, 'success')
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '이미지 다운로드 및 저장에 실패했습니다.'
      showMessage(msg, 'error')
    } finally {
      setImportingUrl(null)
    }
  }

  function handleOpenGoogleSearch() {
    const q = keyword.trim()
      ? `${keyword.trim()} 짤`
      : '스티커 짤'
    const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(q)}&udm=2`
    window.open(googleUrl, '_blank', 'noopener,noreferrer')
  }

  if (!open) return null

  // Radix Dialog 위에 확실히 뜨도록 createPortal로 document.body에 z-[100]으로 마운트
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 animate-in fade-in duration-150">
      <div
        className="bg-white rounded-xl shadow-2xl border border-gray-200 w-full max-w-4xl flex flex-col max-h-[90vh] overflow-hidden"
        role="dialog"
        aria-modal="true"
      >
        {/* 모달 헤더 */}
        <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between bg-amber-50/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-100 text-amber-700 rounded-lg">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-gray-900">웹 스티커/짤 찾기</h2>
                <span className="text-[11px] px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full font-medium">
                  웹 이미지 검색·보관
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                원하는 짤이나 스티커를 찾아 서버로 안전하게 다운로드 후 에디터에 삽입하거나 보관함에 등록합니다.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
            title="닫기"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 검색 엔진 선택 탭 및 툴바 */}
        <div className="p-4 border-b border-gray-100 bg-white flex flex-col gap-2.5">
          {/* 검색엔진 선택 버튼 그룹 */}
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-gray-100">
            <div className="flex items-center gap-1">
              <span className="text-xs text-gray-500 font-medium mr-1.5">검색 엔진:</span>
              {ENGINES.map((item) => {
                const isActive = engine === item.key
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleEngineChange(item.key)}
                    className={`px-2.5 py-1 text-xs rounded-md font-medium transition-all flex items-center gap-1 cursor-pointer ${
                      isActive
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span
                      className={`text-[10px] px-1 py-0.2 rounded-full ${
                        isActive ? 'bg-amber-700/60 text-amber-100' : 'bg-gray-200 text-gray-500'
                      }`}
                    >
                      {item.badge}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Google 검색 새 창 바로가기 */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleOpenGoogleSearch}
              className="h-7 text-xs border-gray-200 text-gray-700 hover:bg-gray-100 flex items-center gap-1 shrink-0"
              title="새 탭에서 Google 이미지 검색 열기"
            >
              Google에서 찾기
              <ExternalLink className="w-3 h-3 text-gray-400" />
            </Button>
          </div>

          {/* 검색 입력창 및 찾기/초기화 버튼 */}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleSearchSubmit()
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                ref={inputRef}
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="검색할 스티커/짤 키워드 입력 (예: 페페, 축하, 파이팅, 주식, 고양이, 멘붕)"
                className="pl-9 pr-3 h-10 text-sm"
              />
            </div>
            <Button
              type="submit"
              variant="default"
              disabled={isLoading}
              className="bg-amber-600 hover:bg-amber-700 text-white h-10 px-4 shrink-0"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
              ) : (
                <Search className="w-4 h-4 mr-1.5" />
              )}
              찾기
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleReset}
              disabled={isLoading}
              className="h-10 px-3 shrink-0"
              title="초기화"
            >
              <RotateCcw className="w-4 h-4 mr-1" />
              초기화
            </Button>
          </form>

          {/* 보조 옵션 바: 투명배경 체크박스, 저장 태그, URL 직접 입력 */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600 pt-0.5">
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={transparentOnly}
                  onChange={(e) => setTransparentOnly(e.target.checked)}
                  className="rounded border-gray-300 text-amber-600 focus:ring-amber-500"
                />
                <span className="font-medium text-gray-700">짤/스티커 우선 검색</span>
              </label>

              <div className="flex items-center gap-1.5 border-l border-gray-200 pl-3">
                <span className="text-gray-500">저장 태그:</span>
                <Input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  placeholder="태그 (예: 짤, 반응)"
                  className="h-7 text-xs w-28 px-2"
                />
              </div>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsDirectUrlOpen((prev) => !prev)}
              className="h-7 text-xs text-gray-600 hover:text-amber-700 flex items-center gap-1 cursor-pointer"
            >
              <LinkIcon className="w-3.5 h-3.5" />
              {isDirectUrlOpen ? 'URL 직접 입력 닫기' : 'Google/외부 이미지 URL 직접 입력'}
            </Button>
          </div>

          {/* URL 직접 입력 드롭다운 패널 */}
          {isDirectUrlOpen && (
            <div className="p-3 bg-amber-50/60 rounded-lg border border-amber-200 flex flex-col gap-2 mt-1 animate-in fade-in duration-100">
              <div className="flex items-center justify-between text-xs text-amber-800">
                <span className="font-medium">Google 등 웹에서 복사한 이미지 주소 붙여넣기</span>
                <span className="text-[11px] text-amber-600">브라우저에서 이미지 우클릭 → '이미지 주소 복사' 후 붙여넣기</span>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  type="url"
                  value={directUrl}
                  onChange={(e) => setDirectUrl(e.target.value)}
                  placeholder="외부 이미지 주소 입력 (https://...)"
                  className="h-8 text-xs flex-1 bg-white"
                />
                {onInsert && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={!directUrl.trim() || importingUrl === directUrl}
                    onClick={() => handleImportAndProcess(directUrl, 'URL 직접 입력', 'insert')}
                    className="h-8 text-xs bg-amber-600 hover:bg-amber-700 text-white shrink-0 cursor-pointer"
                  >
                    {importingUrl === directUrl ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                    ) : (
                      <CornerDownLeft className="w-3.5 h-3.5 mr-1" />
                    )}
                    가져와서 삽입
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!directUrl.trim() || importingUrl === directUrl}
                  onClick={() => handleImportAndProcess(directUrl, 'URL 직접 입력', 'save')}
                  className="h-8 text-xs border-amber-300 text-amber-900 bg-white hover:bg-amber-100 shrink-0 cursor-pointer"
                >
                  {importingUrl === directUrl ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                  ) : (
                    <BookmarkPlus className="w-3.5 h-3.5 mr-1" />
                  )}
                  보관함에 저장
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* 결과 영역 */}
        <div className="flex-1 overflow-y-auto p-4 bg-gray-50/50 min-h-[360px]">
          {isLoading ? (
            <div className="h-72 flex flex-col items-center justify-center gap-2 text-gray-400">
              <Loader2 className="w-9 h-9 animate-spin text-amber-600" />
              <p className="text-sm font-medium text-gray-600">
                {engine === 'naver' ? '네이버에서' : engine === 'daum' ? '다음에서' : 'Bing에서'} 이미지를 검색하고 있습니다...
              </p>
              <p className="text-xs text-gray-400">스티커와 짤방 이미지를 탐색 중입니다.</p>
            </div>
          ) : results.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {results.map((item, idx) => {
                const isItemImporting = importingUrl === item.imageUrl
                return (
                  <div
                    key={`${item.imageUrl}-${idx}`}
                    className="bg-white rounded-lg border border-gray-200 hover:border-amber-400 hover:shadow-md transition-all flex flex-col overflow-hidden group relative"
                  >
                    {/* 썸네일 이미지 박스 (체크무늬 배경으로 투명도 표시) */}
                    <div
                      className="relative w-full h-36 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:8px_8px] bg-gray-100 flex items-center justify-center p-2 cursor-pointer select-none overflow-hidden"
                      onClick={() => {
                        if (!isItemImporting) {
                          handleImportAndProcess(
                            item.imageUrl,
                            item.title,
                            onInsert ? 'insert' : 'save',
                          )
                        }
                      }}
                    >
                      <img
                        src={item.thumbnailUrl || item.imageUrl}
                        alt={item.title}
                        loading="lazy"
                        className="max-h-full max-w-full object-contain transition-transform group-hover:scale-105"
                      />

                      {/* 포맷 배지 */}
                      {item.format && (
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-black/60 text-white backdrop-blur-xs">
                          {item.format}
                        </span>
                      )}

                      {/* 해상도 배지 */}
                      {item.width && item.height && (
                        <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[10px] bg-black/50 text-white backdrop-blur-xs">
                          {item.width}×{item.height}
                        </span>
                      )}

                      {/* 로딩 오버레이 */}
                      {isItemImporting && (
                        <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center text-white gap-1 z-10">
                          <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
                          <span className="text-[11px] font-medium">다운로드 중...</span>
                        </div>
                      )}
                    </div>

                    {/* 카드 정보 및 액션 바 */}
                    <div className="p-2.5 flex flex-col gap-1.5 flex-1 justify-between bg-white border-t border-gray-100">
                      <p className="text-xs text-gray-800 line-clamp-1 font-medium" title={item.title}>
                        {item.title || '스티커 이미지'}
                      </p>

                      <div className="flex items-center gap-1 pt-1">
                        {onInsert ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isItemImporting}
                              onClick={() => handleImportAndProcess(item.imageUrl, item.title, 'insert')}
                              className="h-7 text-xs bg-amber-600 hover:bg-amber-700 text-white flex-1 px-1.5 cursor-pointer"
                              title="서버로 다운로드 후 에디터에 바로 삽입"
                            >
                              <CornerDownLeft className="w-3 h-3 mr-1" />
                              삽입
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isItemImporting}
                              onClick={() => handleImportAndProcess(item.imageUrl, item.title, 'save')}
                              className="h-7 text-xs border-gray-200 text-gray-700 hover:bg-amber-50 hover:text-amber-800 px-2 cursor-pointer"
                              title="보관함에만 저장"
                            >
                              <BookmarkPlus className="w-3 h-3" />
                            </Button>
                          </>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            disabled={isItemImporting}
                            onClick={() => handleImportAndProcess(item.imageUrl, item.title, 'save')}
                            className="h-7 text-xs bg-amber-600 hover:bg-amber-700 text-white flex-1 cursor-pointer"
                            title="스티커 보관함에 저장"
                          >
                            <BookmarkPlus className="w-3 h-3 mr-1" />
                            보관함에 저장
                          </Button>
                        )}
                        <a
                          href={item.sourceUrl || item.imageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 text-gray-400 hover:text-gray-700 rounded hover:bg-gray-100 transition-colors"
                          title="원본 출처 웹페이지 보기"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : hasSearched ? (
            <div className="h-72 flex flex-col items-center justify-center text-gray-400 gap-2">
              <p className="text-sm font-medium text-gray-600">
                '{keyword}'에 대한 {engine === 'naver' ? '네이버' : engine === 'daum' ? '다음' : 'Bing'} 검색 결과가 없습니다.
              </p>
              <div className="flex items-center gap-2 mt-1">
                {engine !== 'naver' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleEngineChange('naver')}
                    className="text-xs"
                  >
                    네이버에서 다시 찾기
                  </Button>
                )}
                {engine !== 'daum' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleEngineChange('daum')}
                    className="text-xs"
                  >
                    다음에서 다시 찾기
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleOpenGoogleSearch}
                  className="text-xs"
                >
                  Google 이미지에서 검색
                  <ExternalLink className="w-3.5 h-3.5 ml-1 text-gray-400" />
                </Button>
              </div>
            </div>
          ) : (
            <div className="h-72 flex flex-col items-center justify-center text-gray-400 gap-2.5">
              <Sparkles className="w-12 h-12 stroke-1 text-amber-300" />
              <p className="text-sm font-medium text-gray-700">검색할 스티커 키워드를 입력하고 '찾기'를 눌러주세요.</p>
              <p className="text-xs text-gray-400">네이버/다음의 실제 짤방 및 스티커를 탐색합니다. 인기 키워드를 클릭해보세요.</p>
              <div className="flex flex-wrap justify-center gap-1.5 max-w-lg mt-2">
                {POPULAR_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setKeyword(tag)
                      executeSearch(tag)
                    }}
                    className="text-xs px-3 py-1 rounded-full bg-white border border-gray-200 text-gray-700 hover:border-amber-400 hover:text-amber-700 hover:bg-amber-50/50 transition-colors cursor-pointer shadow-2xs"
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 모달 푸터 */}
        <div className="px-5 py-3 border-t border-gray-100 bg-gray-50 flex items-center justify-between text-xs text-gray-500">
          <div className="flex items-center gap-2">
            <span>검색결과: 총 {results.length}개 ({engine === 'naver' ? '네이버' : engine === 'daum' ? '다음' : 'Bing'})</span>
            <span className="text-gray-300">|</span>
            <span className="flex items-center gap-1 text-gray-400">
              <Check className="w-3.5 h-3.5 text-green-600" /> 선택한 이미지는 PCMS 로컬 스토리지에 영구 보관됩니다.
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
          >
            닫기
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
