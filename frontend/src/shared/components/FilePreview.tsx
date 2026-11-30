import { useEffect, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { getPreviewKind } from '@/lib/previewKind'

/**
 * FilePreview 컴포넌트
 * 용도: 파일 URL 과 형식만으로 내용을 미리보기한다. 파일관리 Quick Look, 첨부파일 등에서 재사용하는 범용 컴포넌트.
 *   - 이미지: thumbnailUrl 을 먼저 보여주고 원본이 로드되면 교체
 *   - PDF: 브라우저 내장 뷰어(iframe). 서버가 iframe 삽입을 허용해야 한다(CSP frame-ancestors)
 *   - 동영상/오디오: 재생 컨트롤, 자동재생 안 함, 메타데이터만 미리 로드
 *   - HTML: 스크립트를 막은 sandbox iframe
 *   - 텍스트/코드/마크다운: 앞부분 64KB 만 읽어 그대로 표시 (UTF-8 이 아니면 EUC-KR 로 재시도)
 *   - 그 외: fallback 을 표시 (없으면 '미리보기를 지원하지 않는 형식')
 * 사용법:
 *   <FilePreview url={node.fileUrl} name={node.name} contentType={node.contentType}
 *     thumbnailUrl={node.thumbnailUrl} fallback={<OpenWithButtons />} className="h-full" />
 * props:
 *   - url: string - 파일 URL (브라우저가 인증 헤더 없이 직접 열 수 있어야 함. 예: 서명 URL)
 *   - name: string - 파일명 (확장자로 형식 판별 보조, alt/title)
 *   - contentType?: string - MIME 타입 (우선 사용)
 *   - thumbnailUrl?: string - 이미지 미리보기용 썸네일 URL
 *   - fallback?: ReactNode - 미리보기를 지원하지 않는 형식일 때 표시할 내용
 *   - className?: string - 바깥 컨테이너 추가 클래스 (높이를 지정해 주는 것을 권장)
 */

const MAX_TEXT_BYTES = 64 * 1024

export default function FilePreview({
  url,
  name,
  contentType,
  thumbnailUrl,
  fallback,
  className,
}: {
  url: string
  name: string
  contentType?: string | null
  thumbnailUrl?: string | null
  fallback?: ReactNode
  className?: string
}) {
  const kind = getPreviewKind(name, contentType)

  return (
    <div className={cn('w-full h-full flex items-center justify-center overflow-hidden', className)}>
      {kind === 'image' && <ImagePreview key={url} url={url} thumbnailUrl={thumbnailUrl} name={name} />}
      {kind === 'pdf' && <iframe key={url} src={`${url}#view=FitH`} title={name} className="w-full h-full border-0 bg-white" />}
      {kind === 'video' && (
        <video key={url} src={url} controls preload="metadata" className="max-w-full max-h-full rounded bg-black" />
      )}
      {kind === 'audio' && <audio key={url} src={url} controls preload="metadata" className="w-full max-w-xl" />}
      {/* 업로드된 임의 HTML 이므로 sandbox 로 스크립트/동일출처 접근을 막는다 */}
      {kind === 'html' && <iframe key={url} src={url} title={name} sandbox="" className="w-full h-full border-0 bg-white" />}
      {kind === 'text' && <TextPreview key={url} url={url} />}
      {kind === 'none' && (fallback ?? <p className="text-sm text-gray-400">미리보기를 지원하지 않는 형식입니다.</p>)}
    </div>
  )
}

function ImagePreview({ url, thumbnailUrl, name }: { url: string; thumbnailUrl?: string | null; name: string }) {
  const [loaded, setLoaded] = useState(false)
  return (
    <div className="relative w-full h-full flex items-center justify-center">
      {!loaded && thumbnailUrl && (
        <img src={thumbnailUrl} alt={name} className="absolute max-w-full max-h-full object-contain blur-[1px]" />
      )}
      <img
        src={url}
        alt={name}
        onLoad={() => setLoaded(true)}
        className={cn('max-w-full max-h-full object-contain transition-opacity', loaded ? 'opacity-100' : 'opacity-0')}
      />
    </div>
  )
}

interface TextState {
  loading: boolean
  text: string
  truncated: boolean
  error: boolean
}

// 같은 url 이면 key 로 다시 마운트되므로 초기 state 가 곧 로딩 상태다.
function TextPreview({ url }: { url: string }) {
  const [state, setState] = useState<TextState>({ loading: true, text: '', truncated: false, error: false })

  useEffect(() => {
    const controller = new AbortController()
    readHead(url, controller.signal)
      .then(({ bytes, truncated }) => setState({ loading: false, text: decode(bytes), truncated, error: false }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ loading: false, text: '', truncated: false, error: true })
      })
    return () => controller.abort()
  }, [url])

  if (state.loading) return <p className="text-sm text-gray-400">불러오는 중...</p>
  if (state.error) return <p className="text-sm text-red-500">파일 내용을 불러오지 못했습니다.</p>
  return (
    <div className="w-full h-full overflow-auto bg-white">
      <pre className="p-4 text-[13px] leading-relaxed font-mono text-gray-800 whitespace-pre-wrap break-all">{state.text}</pre>
      {state.truncated && (
        <p className="px-4 pb-4 text-xs text-gray-400">… 앞부분 {MAX_TEXT_BYTES / 1024}KB 만 표시했습니다.</p>
      )}
    </div>
  )
}

// Range 요청은 서버/CORS 지원 여부가 불확실하므로, 스트림을 읽다가 한도에서 끊는다.
async function readHead(url: string, signal: AbortSignal): Promise<{ bytes: Uint8Array; truncated: boolean }> {
  const res = await fetch(url, { signal })
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`)
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  let truncated = false
  while (total < MAX_TEXT_BYTES) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    total += value.length
  }
  if (total >= MAX_TEXT_BYTES) {
    truncated = true
    await reader.cancel()
  }
  const bytes = new Uint8Array(Math.min(total, MAX_TEXT_BYTES))
  let offset = 0
  for (const chunk of chunks) {
    const part = chunk.subarray(0, bytes.length - offset)
    bytes.set(part, offset)
    offset += part.length
    if (offset >= bytes.length) break
  }
  return { bytes, truncated }
}

function decode(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    // 64KB 에서 자른 경우 마지막 멀티바이트 문자가 깨져 fatal 이 날 수 있으므로 끝을 조금 버리고 재시도
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, Math.max(bytes.length - 3, 0)))
    } catch {
      return new TextDecoder('euc-kr').decode(bytes)
    }
  }
}
