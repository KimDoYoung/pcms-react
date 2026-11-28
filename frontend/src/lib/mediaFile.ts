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

