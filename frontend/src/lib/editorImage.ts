import { apiClient } from '@/lib/apiClient'

/**
 * editorImage
 *
 * 1. 목적(용도):
 *    HTML 에디터 ↔ 이미지편집기 사이에서 "에디터 이미지(/editor-images/...)"를 주고받는 공용 함수 모음.
 *    - HTML 에디터에서 Ctrl+C 한 이미지(클립보드의 <img> HTML 또는 URL)에서 이미지 URL 추출
 *    - URL의 이미지를 File로 가져오기 (CORS로 직접 못 받으면 서버 경유)
 *    - 이미지편집기가 원본 파일을 덮어쓴 뒤, 화면에 떠 있는 같은 URL 이미지를 새로 그리도록 알림
 *
 * 2. 사용법:
 *    const url = extractImageUrlFromClipboard(e.clipboardData)
 *    if (url) { const file = await fetchImageAsFile(url); ... }
 *    if (isEditorImageUrl(url)) { ...덮어쓰기 후 notifyImageReplaced(url) }
 *    useEffect(() => subscribeImageReplaced(refreshImagesInDocument), [])
 */

const EDITOR_IMAGE_PATH = /\/editor-images\/\d{4}\/\d{2}\/\d{2}\/[0-9A-Za-z_-]+\.[A-Za-z0-9]+$/
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i
const CHANNEL_NAME = 'pcms-image-replaced'
const EVENT_NAME = 'pcms:image-replaced'

function toUrl(url: string): URL | null {
  try {
    return new URL(url, window.location.href)
  } catch {
    return null
  }
}

/** 쿼리(?v=...)·해시를 뗀 비교용 주소 */
export function stripImageUrl(url: string): string {
  const u = toUrl(url)
  return u ? u.origin + u.pathname : url
}

/** 서버가 저장한 에디터 이미지(덮어쓰기 가능한 파일) 주소인지 */
export function isEditorImageUrl(url: string | null | undefined): boolean {
  if (!url) return false
  const u = toUrl(url)
  return !!u && EDITOR_IMAGE_PATH.test(u.pathname)
}

/** 클립보드(text/html의 첫 <img src>, 또는 이미지 주소인 text/plain)에서 이미지 URL을 꺼낸다. 없으면 null */
export function extractImageUrlFromClipboard(data: DataTransfer | null): string | null {
  if (!data) return null
  const html = data.getData('text/html')
  if (html) {
    const doc = new DOMParser().parseFromString(html, 'text/html')
    const src = doc.querySelector('img')?.getAttribute('src')
    if (src && (src.startsWith('data:image/') || /^https?:\/\//.test(src) || src.startsWith('/'))) return src
  }
  const text = data.getData('text/plain').trim()
  if (/^https?:\/\/\S+$/.test(text)) {
    const u = toUrl(text)
    if (u && (IMAGE_EXT.test(u.pathname) || EDITOR_IMAGE_PATH.test(u.pathname))) return text
  }
  return null
}

function fileNameOf(url: string, type: string): string {
  const u = toUrl(url)
  const last = u?.pathname.split('/').pop()
  if (last && IMAGE_EXT.test(last)) return decodeURIComponent(last)
  return `image.${type.split('/')[1] || 'png'}`
}

/** URL의 이미지를 File로 받는다. 직접 받기(같은 출처·CORS 허용)를 먼저 시도하고, 막히면 서버가 대신 받아온다. */
export async function fetchImageAsFile(url: string): Promise<File> {
  let blob: Blob | null = null
  try {
    const res = await fetch(url, { cache: 'no-cache' })
    if (res.ok) blob = await res.blob()
  } catch {
    blob = null
  }
  if (!blob || !blob.type.startsWith('image/')) {
    if (url.startsWith('data:')) throw new Error('이미지 데이터를 읽을 수 없습니다.')
    blob = await apiClient.get<Blob>('/files/image-fetch', { params: { url }, responseType: 'blob' })
  }
  if (!blob.type.startsWith('image/')) throw new Error('이미지가 아닙니다.')
  return new File([blob], fileNameOf(url, blob.type), { type: blob.type })
}

/** 원본 이미지가 바뀌었음을 같은 창(다른 탭 화면)과 다른 브라우저 탭에 알린다 */
export function notifyImageReplaced(url: string) {
  const base = stripImageUrl(url)
  window.dispatchEvent(new CustomEvent<string>(EVENT_NAME, { detail: base }))
  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel(CHANNEL_NAME)
    ch.postMessage(base)
    ch.close()
  }
}

/** notifyImageReplaced 구독. 반환값은 구독 해제 함수 (useEffect cleanup으로 사용) */
export function subscribeImageReplaced(callback: (url: string) => void): () => void {
  const onEvent = (e: Event) => callback((e as CustomEvent<string>).detail)
  window.addEventListener(EVENT_NAME, onEvent)
  const ch = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null
  if (ch) ch.onmessage = (e: MessageEvent<string>) => callback(e.data)
  return () => {
    window.removeEventListener(EVENT_NAME, onEvent)
    ch?.close()
  }
}

/**
 * 화면의 같은 주소 <img>를 새 파일로 다시 그린다.
 * 문서 내용(에디터 HTML)의 src는 그대로 두고 DOM의 src에만 ?v=를 붙여, 저장되는 HTML에는 흔적이 남지 않게 한다.
 * 먼저 cache:'reload'로 받아 HTTP 캐시도 새 파일로 바꿔 둔다 (이후 ?v 없이 열어도 새 이미지).
 */
export async function refreshImagesInDocument(url: string) {
  const base = stripImageUrl(url)
  try {
    await fetch(base, { cache: 'reload' })
  } catch {
    // 캐시 갱신 실패는 무시하고 ?v= 로만 다시 그린다
  }
  const v = Date.now()
  document.querySelectorAll('img').forEach((img) => {
    if (stripImageUrl(img.src) === base) img.src = `${base}?v=${v}`
  })
}
