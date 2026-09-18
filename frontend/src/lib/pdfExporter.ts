/**
 * 목적: 게시글/문서를 A4 규격 및 Pretendard 폰트가 적용된 독립 HTML로 구성하고,
 *       백엔드 Gotenberg 변환 엔드포인트(/files/pdf-convert)를 통해 PDF로 변환/다운로드하거나,
 *       독립 HTML 파일로 내려받는 공용 유틸리티.
 *       - 단일 글 PDF 변환: exportPostToPdf
 *       - 다중 글 묶음 HTML 다운로드: exportPostsToHtml
 *       - 다중 글 묶음 PDF 변환: exportPostsToPdf
 *
 * 사용법:
 *   import { exportPostToPdf, exportPostsToHtml, exportPostsToPdf } from '@/lib/pdfExporter'
 *   await exportPostToPdf(post, board?.boardNameKor, board?.contentType)
 *   exportPostsToHtml(posts, board?.boardNameKor, board?.contentType)
 *   await exportPostsToPdf(posts, board?.boardNameKor, board?.contentType)
 */
import { format } from 'date-fns'
import { apiClient } from '@/lib/apiClient'
import { renderMarkdown } from '@/lib/markdownRenderer'
import { formatDate, formatFileSize } from '@/lib/utils'
import markdownCss from '@/styles/markdown.css?raw'
import type { PostDto } from '@/domain/board/types/board'

export interface BuildPostPdfHtmlParams {
  post: PostDto
  boardName?: string
  contentType?: string
}

export interface BuildMultiplePostsPdfHtmlParams {
  posts: PostDto[]
  boardName?: string
  contentType?: string
  docTitle?: string
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

/**
 * 게시글 데이터를 기반으로 PDF 변환에 최적화된 독립 HTML5 문서를 생성합니다.
 */
export function buildPostPdfHtml({ post, boardName, contentType = 'html' }: BuildPostPdfHtmlParams): string {
  const content = post.content ?? ''

  let bodyContentHtml = ''
  if (contentType === 'markdown') {
    bodyContentHtml = `<div class="markdown-body">${renderMarkdown(content)}</div>`
  } else if (contentType === 'html') {
    bodyContentHtml = `<div class="markdown-body">${content}</div>`
  } else {
    bodyContentHtml = `<pre class="pdf-plain-text">${escapeHtml(content)}</pre>`
  }

  const attachmentsHtml = (post.attachments && post.attachments.length > 0)
    ? `
      <div class="pdf-attachments">
        <div class="pdf-attachments-title">📎 첨부파일 (${post.attachments.length}개)</div>
        <ul class="pdf-attachments-list">
          ${post.attachments.map((att) => `
            <li>
              <span class="pdf-attachment-name">${escapeHtml(att.orgFileName)}</span>
              <span class="pdf-attachment-size">(${formatFileSize(att.fileSize)})</span>
            </li>
          `).join('')}
        </ul>
      </div>
    `
    : ''

  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(post.title || '게시글')}</title>
<style>
@import url('https://cdn.jsdelivr.net/gh/orioncactus/pretendard/dist/web/static/pretendard.css');

@page {
  size: A4;
  margin: 15mm 15mm 15mm 15mm;
}

* {
  box-sizing: border-box;
}

body {
  font-family: Pretendard, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif;
  color: #1f2937;
  line-height: 1.6;
  background: #ffffff;
  margin: 0;
  padding: 0;
  font-size: 14px;
}

.pdf-container {
  width: 100%;
  max-width: 100%;
  margin: 0 auto;
}

@media screen {
  body {
    background-color: #f8fafc;
    padding: 40px 20px;
    margin: 0;
  }

  .pdf-container {
    max-width: 880px;
    margin: 0 auto;
    background: #ffffff;
    padding: 48px 56px;
    border-radius: 12px;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.07), 0 2px 4px -2px rgba(0, 0, 0, 0.05);
    border: 1px solid #e2e8f0;
  }
}

@media screen and (max-width: 640px) {
  body {
    padding: 16px 8px;
  }

  .pdf-container {
    padding: 24px 18px;
  }
}

@media print {
  body {
    background: #ffffff;
    padding: 0;
    margin: 0;
  }

  .pdf-container {
    max-width: 100%;
    margin: 0;
    padding: 0;
    border: none;
    box-shadow: none;
  }
}

/* 헤더 영역 */
.pdf-header {
  border-bottom: 2px solid #e5e7eb;
  padding-bottom: 14px;
  margin-bottom: 20px;
}

.pdf-board-badge {
  display: inline-block;
  font-size: 12px;
  font-weight: 600;
  color: #4f46e5;
  background-color: #eef2ff;
  padding: 3px 8px;
  border-radius: 4px;
  margin-bottom: 8px;
}

.pdf-title {
  font-size: 22px;
  font-weight: 800;
  color: #111827;
  margin: 0 0 12px 0;
  line-height: 1.35;
  word-break: break-all;
}

.pdf-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  font-size: 12px;
  color: #6b7280;
}

.pdf-meta-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.pdf-meta-label {
  font-weight: 600;
  color: #4b5563;
}

/* 본문 래퍼 */
.pdf-body {
  margin-top: 20px;
  margin-bottom: 32px;
  min-height: 120px;
  line-height: 1.8;
  word-break: break-word;
}

.pdf-plain-text {
  white-space: pre-wrap;
  word-break: break-all;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 13px;
  line-height: 1.6;
  color: #374151;
  background: #f9fafb;
  padding: 16px;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
}

/* 첨부파일 영역 */
.pdf-attachments {
  margin-top: 24px;
  padding: 14px 16px;
  border-radius: 8px;
  background-color: #f8fafc;
  border: 1px solid #e2e8f0;
  page-break-inside: avoid;
}

.pdf-attachments-title {
  font-size: 13px;
  font-weight: 700;
  color: #334155;
  margin-bottom: 8px;
}

.pdf-attachments-list {
  margin: 0;
  padding-left: 18px;
  font-size: 12px;
  color: #475569;
}

.pdf-attachments-list li {
  margin-bottom: 4px;
}

.pdf-attachment-name {
  font-weight: 500;
  color: #1e293b;
}

.pdf-attachment-size {
  color: #94a3b8;
  margin-left: 6px;
}

/* markdown.css 주입 */
${markdownCss}

/* PDF 인쇄 시 불필요한 UI 숨김 및 페이지 분할 최적화 */
.code-copy-btn, .media-toggle-btn {
  display: none !important;
}

h1, h2, h3, h4, h5, h6 {
  page-break-after: avoid;
}

table, pre, blockquote, img, .media-card, .pdf-attachments {
  page-break-inside: avoid;
}

img {
  max-width: 100%;
  height: auto;
}
</style>
</head>
<body>
<div class="pdf-container">
  <div class="pdf-header">
    ${boardName ? `<div class="pdf-board-badge">${escapeHtml(boardName)}</div>` : ''}
    <h1 class="pdf-title">${escapeHtml(post.title || '제목 없음')}</h1>
    <div class="pdf-meta">
      <span class="pdf-meta-item">
        <span class="pdf-meta-label">작성자:</span>
        <span>${escapeHtml(post.author || '관리자')}</span>
      </span>
      <span class="pdf-meta-item">
        <span class="pdf-meta-label">등록일:</span>
        <span>${formatDate(post.baseYmd, false)}</span>
      </span>
      <span class="pdf-meta-item">
        <span class="pdf-meta-label">조회수:</span>
        <span>${post.viewCount ?? 0}</span>
      </span>
    </div>
  </div>

  <div class="pdf-body">
    ${bodyContentHtml}
  </div>

  ${attachmentsHtml}
</div>
</body>
</html>
`
}

/**
 * 여러 게시글을 1개의 독립된 문서(표지 + 목차 + 각 게시글)로 생성합니다.
 */
export function buildMultiplePostsPdfHtml({
  posts,
  boardName,
  contentType = 'html',
  docTitle: customDocTitle,
}: BuildMultiplePostsPdfHtmlParams): string {
  const docTitle =
    customDocTitle?.trim() ||
    (boardName ? `${boardName} 게시글 모음 (${posts.length}편)` : `게시글 모음 (${posts.length}편)`)
  const exportedAt = format(new Date(), 'yyyy-MM-dd HH:mm:ss')

  const tocListHtml = posts
    .map((post, idx) => {
      const title = post.title || '제목 없음'
      const author = post.author || '관리자'
      const date = formatDate(post.baseYmd, false)
      return `
        <li class="pdf-toc-item">
          <span class="pdf-toc-num">${idx + 1}.</span>
          <a href="#post-${post.id}" class="pdf-toc-link">${escapeHtml(title)}</a>
          <span class="pdf-toc-meta">(${escapeHtml(author)} · ${date})</span>
        </li>
      `
    })
    .join('')

  const postsHtml = posts
    .map((post, idx) => {
      const content = post.content ?? ''
      let bodyContentHtml = ''
      if (contentType === 'markdown') {
        bodyContentHtml = `<div class="markdown-body">${renderMarkdown(content)}</div>`
      } else if (contentType === 'html') {
        bodyContentHtml = `<div class="markdown-body">${content}</div>`
      } else {
        bodyContentHtml = `<pre class="pdf-plain-text">${escapeHtml(content)}</pre>`
      }

      const attachmentsHtml =
        post.attachments && post.attachments.length > 0
          ? `
          <div class="pdf-attachments">
            <div class="pdf-attachments-title">📎 첨부파일 (${post.attachments.length}개)</div>
            <ul class="pdf-attachments-list">
              ${post.attachments
                .map(
                  (att) => `
                <li>
                  <span class="pdf-attachment-name">${escapeHtml(att.orgFileName)}</span>
                  <span class="pdf-attachment-size">(${formatFileSize(att.fileSize)})</span>
                </li>
              `,
                )
                .join('')}
            </ul>
          </div>
        `
          : ''

      return `
        <article id="post-${post.id}" class="pdf-post-block">
          <div class="pdf-header">
            ${boardName ? `<div class="pdf-board-badge">${escapeHtml(boardName)} · #${idx + 1}</div>` : `<div class="pdf-board-badge">#${idx + 1}</div>`}
            <h2 class="pdf-title">${escapeHtml(post.title || '제목 없음')}</h2>
            <div class="pdf-meta">
              <span class="pdf-meta-item">
                <span class="pdf-meta-label">작성자:</span>
                <span>${escapeHtml(post.author || '관리자')}</span>
              </span>
              <span class="pdf-meta-item">
                <span class="pdf-meta-label">등록일:</span>
                <span>${formatDate(post.baseYmd, false)}</span>
              </span>
              <span class="pdf-meta-item">
                <span class="pdf-meta-label">조회수:</span>
                <span>${post.viewCount ?? 0}</span>
              </span>
            </div>
          </div>
          <div class="pdf-body">
            ${bodyContentHtml}
          </div>
          ${attachmentsHtml}
        </article>
      `
    })
    .join('')

  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(docTitle)}</title>
<style>
@import url('https://cdn.jsdelivr.net/gh/orioncactus/pretendard/dist/web/static/pretendard.css');

@page {
  size: A4;
  margin: 15mm 15mm 15mm 15mm;
}

* {
  box-sizing: border-box;
}

body {
  font-family: Pretendard, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif;
  color: #1f2937;
  line-height: 1.6;
  background: #ffffff;
  margin: 0;
  padding: 0;
  font-size: 14px;
}

.pdf-container {
  width: 100%;
  max-width: 100%;
  margin: 0 auto;
}

@media screen {
  body {
    background-color: #f8fafc;
    padding: 40px 20px;
    margin: 0;
  }

  .pdf-container {
    max-width: 880px;
    margin: 0 auto;
    background: #ffffff;
    padding: 48px 56px;
    border-radius: 12px;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.07), 0 2px 4px -2px rgba(0, 0, 0, 0.05);
    border: 1px solid #e2e8f0;
  }

  .pdf-post-block {
    margin-top: 52px;
    padding-top: 40px;
    border-top: 2px dashed #e2e8f0;
  }

  .pdf-post-block:first-of-type {
    margin-top: 36px;
    padding-top: 0;
    border-top: none;
  }
}

@media screen and (max-width: 640px) {
  body {
    padding: 16px 8px;
  }

  .pdf-container {
    padding: 24px 18px;
  }
}

@media print {
  body {
    background: #ffffff;
    padding: 0;
    margin: 0;
  }

  .pdf-container {
    max-width: 100%;
    margin: 0;
    padding: 0;
    border: none;
    box-shadow: none;
  }
}

/* 표지 영역 */
.pdf-book-cover {
  border-bottom: 3px solid #3b82f6;
  padding-bottom: 24px;
  margin-bottom: 28px;
}

.pdf-book-badge {
  display: inline-block;
  font-size: 12px;
  font-weight: 700;
  color: #2563eb;
  background-color: #eff6ff;
  border: 1px solid #bfdbfe;
  padding: 4px 10px;
  border-radius: 6px;
  margin-bottom: 12px;
}

.pdf-book-title {
  font-size: 26px;
  font-weight: 800;
  color: #0f172a;
  margin: 0 0 10px 0;
  line-height: 1.3;
}

.pdf-book-meta {
  font-size: 12px;
  color: #64748b;
  display: flex;
  gap: 16px;
  align-items: center;
}

/* 목차 영역 */
.pdf-toc {
  background-color: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 18px 24px;
  margin-bottom: 36px;
  page-break-after: always;
  break-after: page;
}

.pdf-toc-title {
  font-size: 16px;
  font-weight: 700;
  color: #1e293b;
  margin: 0 0 14px 0;
  border-bottom: 1px solid #cbd5e1;
  padding-bottom: 8px;
}

.pdf-toc-list {
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 13px;
  color: #334155;
  line-height: 1.8;
}

.pdf-toc-item {
  margin-bottom: 6px;
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.pdf-toc-num {
  font-weight: 700;
  color: #64748b;
  width: 24px;
  flex-shrink: 0;
}

.pdf-toc-link {
  color: #1d4ed8;
  text-decoration: none;
  font-weight: 600;
}

.pdf-toc-link:hover {
  text-decoration: underline;
}

.pdf-toc-meta {
  color: #64748b;
  font-size: 11px;
}

/* 개별 글 */
.pdf-post-block {
  margin-bottom: 40px;
  page-break-before: always;
  break-before: page;
}

.pdf-header {
  border-bottom: 2px solid #e5e7eb;
  padding-bottom: 14px;
  margin-bottom: 20px;
}

.pdf-board-badge {
  display: inline-block;
  font-size: 12px;
  font-weight: 600;
  color: #4f46e5;
  background-color: #eef2ff;
  padding: 3px 8px;
  border-radius: 4px;
  margin-bottom: 8px;
}

.pdf-title {
  font-size: 22px;
  font-weight: 800;
  color: #111827;
  margin: 0 0 12px 0;
  line-height: 1.35;
  word-break: break-all;
}

.pdf-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  font-size: 12px;
  color: #6b7280;
}

.pdf-meta-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.pdf-meta-label {
  font-weight: 600;
  color: #4b5563;
}

.pdf-body {
  margin-top: 20px;
  margin-bottom: 32px;
  min-height: 120px;
  line-height: 1.8;
  word-break: break-word;
}

.pdf-plain-text {
  white-space: pre-wrap;
  word-break: break-all;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 13px;
  line-height: 1.6;
  color: #374151;
  background: #f9fafb;
  padding: 16px;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
}

.pdf-attachments {
  margin-top: 24px;
  padding: 14px 16px;
  border-radius: 8px;
  background-color: #f8fafc;
  border: 1px solid #e2e8f0;
  page-break-inside: avoid;
}

.pdf-attachments-title {
  font-size: 13px;
  font-weight: 700;
  color: #334155;
  margin-bottom: 8px;
}

.pdf-attachments-list {
  margin: 0;
  padding-left: 18px;
  font-size: 12px;
  color: #475569;
}

.pdf-attachments-list li {
  margin-bottom: 4px;
}

.pdf-attachment-name {
  font-weight: 500;
  color: #1e293b;
}

.pdf-attachment-size {
  color: #94a3b8;
  margin-left: 6px;
}

${markdownCss}

.code-copy-btn, .media-toggle-btn {
  display: none !important;
}

h1, h2, h3, h4, h5, h6 {
  page-break-after: avoid;
}

table, pre, blockquote, img, .media-card, .pdf-attachments {
  page-break-inside: avoid;
}

img {
  max-width: 100%;
  height: auto;
}
</style>
</head>
<body>
<div class="pdf-container">
  <!-- 표지 -->
  <div class="pdf-book-cover">
    ${boardName ? `<div class="pdf-book-badge">${escapeHtml(boardName)}</div>` : ''}
    <h1 class="pdf-book-title">${escapeHtml(docTitle)}</h1>
    <div class="pdf-book-meta">
      <span>총 <strong>${posts.length}</strong>편의 게시글</span>
      <span>출력일시: ${exportedAt}</span>
    </div>
  </div>

  <!-- 목차 -->
  <div class="pdf-toc">
    <h3 class="pdf-toc-title">📑 목차</h3>
    <ul class="pdf-toc-list">
      ${tocListHtml}
    </ul>
  </div>

  <!-- 게시글 본문 모음 -->
  ${postsHtml}
</div>
</body>
</html>
`
}

/**
 * 단일 게시글을 PDF로 변환하고 브라우저 다운로드를 실행합니다.
 * 파일명 형식: post_{id}_yyyymmdd_hhmmss.pdf
 */
export async function exportPostToPdf(
  post: PostDto,
  boardName?: string,
  contentType?: string,
): Promise<void> {
  const html = buildPostPdfHtml({ post, boardName, contentType })
  const timeStamp = format(new Date(), 'yyyyMMdd_HHmmss')
  const filename = `post_${post.id}_${timeStamp}.pdf`

  const res = await apiClient.post(
    '/files/pdf-convert',
    { html, filename },
    { responseType: 'blob' },
  )

  const blob = res as unknown as Blob
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

/**
 * 여러 게시글을 1개의 HTML 파일로 묶어서 다운로드합니다.
 */
export function exportPostsToHtml(
  posts: PostDto[],
  boardName?: string,
  contentType?: string,
  docTitle?: string,
): void {
  const finalDocTitle =
    docTitle?.trim() ||
    (boardName ? `${boardName} 게시글 모음 (${posts.length}편)` : `게시글 모음 (${posts.length}편)`)
  const html = buildMultiplePostsPdfHtml({ posts, boardName, contentType, docTitle: finalDocTitle })
  const timeStamp = format(new Date(), 'yyyyMMdd_HHmmss')
  const safeTitle = finalDocTitle.replace(/[\\/:*?"<>|]/g, '_')
  const filename = `${safeTitle}_${timeStamp}.html`

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

/**
 * 여러 게시글을 1개의 PDF 파일로 묶어서 다운로드합니다.
 */
export async function exportPostsToPdf(
  posts: PostDto[],
  boardName?: string,
  contentType?: string,
  docTitle?: string,
): Promise<void> {
  const finalDocTitle =
    docTitle?.trim() ||
    (boardName ? `${boardName} 게시글 모음 (${posts.length}편)` : `게시글 모음 (${posts.length}편)`)
  const html = buildMultiplePostsPdfHtml({ posts, boardName, contentType, docTitle: finalDocTitle })
  const timeStamp = format(new Date(), 'yyyyMMdd_HHmmss')
  const safeTitle = finalDocTitle.replace(/[\\/:*?"<>|]/g, '_')
  const filename = `${safeTitle}_${timeStamp}.pdf`

  const res = await apiClient.post(
    '/files/pdf-convert',
    { html, filename },
    { responseType: 'blob' },
  )

  const blob = res as unknown as Blob
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
