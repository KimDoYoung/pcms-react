import { getApiFullBaseUrl } from '@/lib/apiClient'

export interface MediaFile {
  fileId: number
  orgFileName: string
  fileSize: number
  mimeType: string
  fileCategory?: string
  tag?: string
  createdAt?: string
}

export type MediaType = 'VIDEO' | 'AUDIO'

/** 업로드 최대 크기. 백엔드 spring.servlet.multipart.max-file-size와 동일 */
export const MAX_MEDIA_SIZE = 300 * 1024 * 1024

export const MEDIA_TYPE_META: Record<MediaType, { label: string; accept: string }> = {
  VIDEO: { label: '비디오', accept: '.mp4,.webm,.ogg' },
  AUDIO: { label: '오디오', accept: '.mp3,.wav,.m4a,.ogg' },
}

/** /media API가 본문에 담아 보낸 오류 문구. 없으면 fallback */
export function mediaErrorText(e: unknown, fallback: string): string {
  const data = (e as { response?: { data?: unknown } })?.response?.data
  return typeof data === 'string' && data ? data : fallback
}

/** /media API 응답. 미디어관리(cms.media) 메타정보 + files 조인 정보 */
export interface MediaItem extends MediaFile {
  id: number
  mediaType: MediaType
  category?: string | null
  description?: string | null
  updatedAt?: string
}

/** /media 페이지 응답 (PageResponseDto) */
export interface MediaPage {
  page: number
  size: number
  total: number
  dtoList: MediaItem[]
}

export interface StickerFile {
  fileId: number
  orgFileName: string
  fileSize: number
  mimeType: string
  fileCategory?: string
  tag?: string
  createdAt?: string
}

export interface StickerTagCount {
  tag: string
  count: number
}

export function mediaDownloadUrl(item: MediaFile | StickerFile): string {
  return `${getApiFullBaseUrl()}/files/${item.fileId}/download/${encodeURIComponent(item.orgFileName)}`
}

export function mediaLabel(item: MediaFile | StickerFile): string {
  const dot = item.orgFileName.lastIndexOf('.')
  return dot > 0 ? item.orgFileName.slice(0, dot) : item.orgFileName
}

/**
 * 쉼표(,)로 구분된 태그 문자열을 개별 태그 배열로 파싱합니다.
 */
export function parseTags(tagStr?: string | null): string[] {
  if (!tagStr) return []
  return tagStr
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
}

/**
 * 입력된 태그 문자열을 중복 제거 및 쉼표+공백 포맷으로 정규화합니다.
 */
export function normalizeTags(tagStr: string): string {
  return Array.from(new Set(parseTags(tagStr))).join(', ')
}

