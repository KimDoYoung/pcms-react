/**
 * 목적: 업로드 전에 파일을 점검/정리하는 공용 함수 모음. ApNode, 일지/게시글 첨부 등 업로드 화면이 함께 쓴다.
 * 사용법:
 *   const files = Array.from(input.files).map((f, i) => normalizeUploadFileName(f, i))
 *   const tooBig = files.filter(isOverUploadLimit)
 *   const message = getUploadErrorMessage(err)
 */
import { formatTimestamp } from '@/lib/utils'

// Spring은 300MB까지 받지만 운영 nginx의 client_max_body_size가 50M이라 실제 한도는 50MB다.
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024

export function isOverUploadLimit(file: File): boolean {
  return file.size > MAX_UPLOAD_BYTES
}

// iOS Safari는 사진을 여러 장 고르면 'image.jpg', Android 카메라 촬영은 '1734251234567.jpg'처럼
// 뜻 없는 이름으로 넘겨 주므로 이런 경우만 촬영 시각 기반 이름으로 바꾼다.
const MEANINGLESS_NAME = /^(image|\d{8,})$/i

/**
 * 의미 없는 파일명이면 IMG_yyyyMMdd_HHmmss[_n].ext 로 바꾼 새 File을 돌려준다. 아니면 원본 그대로.
 * @param file - 원본 파일
 * @param index - 같은 시각에 찍힌 여러 장을 구분할 순번 (0이면 접미사 없음)
 */
export function normalizeUploadFileName(file: File, index = 0): File {
  const dot = file.name.lastIndexOf('.')
  const base = dot > 0 ? file.name.slice(0, dot) : file.name
  const ext = dot > 0 ? file.name.slice(dot).toLowerCase() : ''
  if (!MEANINGLESS_NAME.test(base)) return file

  const suffix = index > 0 ? `_${index}` : ''
  const name = `IMG_${formatTimestamp(file.lastModified || Date.now())}${suffix}${ext}`
  return new File([file], name, { type: file.type, lastModified: file.lastModified })
}

/** axios 오류에서 사용자에게 보여줄 메시지를 만든다 (ProblemDetail의 detail 우선). */
export function getUploadErrorMessage(err: unknown): string {
  const res = (err as { response?: { status?: number; data?: { detail?: string } } })?.response
  if (!res) return '네트워크 오류'
  if (res.status === 413) return '파일이 너무 큽니다'
  return res.data?.detail ?? `오류 (${res.status})`
}
