/**
 * 파일명/contentType 으로 브라우저 미리보기 형식을 판별한다. (FilePreview 에서 사용)
 *   getPreviewKind('a.pdf', 'application/pdf') → 'pdf'
 */
export type PreviewKind = 'image' | 'pdf' | 'video' | 'audio' | 'html' | 'text' | 'none'

const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'log', 'csv', 'tsv', 'json', 'xml', 'yml', 'yaml', 'ini', 'conf', 'properties', 'env',
  'js', 'jsx', 'ts', 'tsx', 'java', 'kt', 'py', 'go', 'rs', 'c', 'h', 'cpp', 'cs', 'rb', 'php', 'sh', 'bash', 'zsh',
  'fish', 'sql', 'css', 'scss', 'gradle', 'toml', 'bat', 'ps1', 'vue', 'svelte',
])

function extOf(name: string): string {
  const idx = name.lastIndexOf('.')
  return idx > 0 ? name.slice(idx + 1).toLowerCase() : ''
}

/** contentType 을 우선하고, 없거나 애매하면 확장자로 미리보기 형식을 판별한다. */
export function getPreviewKind(name: string, contentType?: string | null): PreviewKind {
  const ct = (contentType ?? '').toLowerCase().split(';')[0].trim()
  const ext = extOf(name)
  if (ct.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'avif'].includes(ext)) return 'image'
  if (ct === 'application/pdf' || ext === 'pdf') return 'pdf'
  if (ct.startsWith('video/') || ['mp4', 'webm', 'ogv', 'mov', 'm4v'].includes(ext)) return 'video'
  if (ct.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'oga', 'flac', 'aac'].includes(ext)) return 'audio'
  if (ct === 'text/html' || ext === 'html' || ext === 'htm') return 'html'
  // docx/pptx/xlsx의 '...openxmlformats...'가 xml로 잡히지 않도록 끝이 xml인 것만 본다.
  if (ct.startsWith('text/') || ct.includes('json') || /[/+]xml$/.test(ct) || ct.includes('javascript') || TEXT_EXTENSIONS.has(ext)) return 'text'
  return 'none'
}
