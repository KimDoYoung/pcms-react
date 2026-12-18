/**
 * 목적: 게시글/도움말 등 markdown 컨텐츠를 HTML로 렌더링하는 공용 markdown-it 인스턴스.
 *       에디터 미리보기(MdSplitEditor)와 읽기전용 뷰어(MarkdownViewer)가 함께 사용해
 *       "에디터에서 본 대로 뷰어에서도 보인다"를 보장한다.
 *
 * 사용법:
 *   import { renderMarkdown } from '@/lib/markdownRenderer'
 *   <div className="markdown-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }} />
 *   렌더링 결과 안의 비디오/오디오 카드를 실제로 토글/재생시키려면 shared/hooks/useMediaCardToggle를 함께 사용한다.
 *
 * 지원 확장 문법:
 *   - `![라벨](url)` 에서 url이 비디오/오디오 파일 확장자거나 유튜브 링크면 이미지 대신 토글형 미디어 카드로 렌더링.
 *   - `![라벨](url#wrap-left)`, `![라벨](url#wrap-right)` 형태로 이미지 텍스트 감싸기(float left/right) 지원.
 *   - `` `색상코드:lucide아이콘명:텍스트` `` 형태의 인라인 코드는 색상 아이콘 뱃지로 렌더링 (3파트 아니면 일반 <code>).
 *   - `**설치(sudo)**을` 처럼 강조 기호가 한글(CJK)에 바로 붙어도 굵게/기울임/취소선이 적용되도록 CommonMark 판정을 완화.
 *   - 각 블록(h1~h3, 문단, 인용구, 목록, 표, 코드블록)에 data-source-line 속성을 심어 에디터-미리보기 줄 단위 스크롤 동기화에 사용.
 *
 * html: true 로 설정되어 있어 <font color>, <span style="background-color:..."> 같은 원시 HTML도 통과된다.
 * (HTML 에디터도 동일하게 원시 HTML을 그대로 저장/렌더링하므로 신뢰 수준이 동일한 개인용 CMS 특성상 허용)
 */
import MarkdownIt from 'markdown-it'
import * as icons from 'lucide-react'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { isVideoSource, isAudioSource, isYouTubeUrl, extractYouTubeId } from '@/lib/youtube'

const md: MarkdownIt = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  breaks: true,
})

// --- 한글 등 CJK 문자에 붙은 강조(**, *, ~~) 보정 ---
// CommonMark flanking 규칙상 `**설치(sudo)**을`, `**"인용"**을` 처럼 닫는 기호 앞이 문장부호이고 뒤에 한글이 붙으면
// 닫힘으로 인정되지 않는다(띄어쓰기 없는 한국어 조사에서 빈번). CJK 문자를 그 판정에서 공백/문장부호처럼 취급한다.
// `_`(canSplitWord=false)는 snake_case 오인 방지를 위해 표준 규칙을 유지한다.
function isCjkChar(code: number): boolean {
  return (
    (code >= 0x1100 && code <= 0x11ff) || // 한글 자모
    (code >= 0x2e80 && code <= 0x9fff) || // CJK 부수·기호·가나·한자, 한글 호환 자모
    (code >= 0xa960 && code <= 0xa97f) || // 한글 자모 확장-A
    (code >= 0xac00 && code <= 0xd7ff) || // 한글 음절, 자모 확장-B
    (code >= 0xf900 && code <= 0xfaff) || // CJK 호환 한자
    (code >= 0xff00 && code <= 0xffef) // 전각 문자
  )
}

const BaseInlineState = md.inline.State
class CjkFriendlyInlineState extends BaseInlineState {
  scanDelims(start: number, canSplitWord: boolean) {
    const result = super.scanDelims(start, canSplitWord)
    if (!canSplitWord) return result

    const lastChar = start > 0 ? this.src.charCodeAt(start - 1) : 0x20
    const nextChar = start + result.length < this.posMax ? this.src.charCodeAt(start + result.length) : 0x20
    const isLastSpace = md.utils.isWhiteSpace(lastChar)
    const isNextSpace = md.utils.isWhiteSpace(nextChar)

    return {
      ...result,
      can_open: result.can_open || (isCjkChar(lastChar) && !isNextSpace),
      can_close: result.can_close || (isCjkChar(nextChar) && !isLastSpace),
    }
  }
}
md.inline.State = CjkFriendlyInlineState

type RenderRule = NonNullable<(typeof md.renderer.rules)[string]>

function withSourceLine(rule: RenderRule): RenderRule {
  return (tokens, idx, options, env, self) => {
    const token = tokens[idx]
    if (token.map) {
      token.attrSet('data-source-line', String(token.map[0] + 1))
    }
    return rule(tokens, idx, options, env, self)
  }
}

const defaultRule: RenderRule = (tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options)

const BLOCK_OPEN_RULES = [
  'heading_open',
  'paragraph_open',
  'blockquote_open',
  'bullet_list_open',
  'ordered_list_open',
  'table_open',
  'hr',
]
BLOCK_OPEN_RULES.forEach((name) => {
  const original = (md.renderer.rules[name] as RenderRule | undefined) ?? defaultRule
  md.renderer.rules[name] = withSourceLine(original)
})
const originalFence = md.renderer.rules.fence as RenderRule
const fenceWithSourceLine = withSourceLine(originalFence)
export const CODE_COPY_ICON_SVG = renderToStaticMarkup(createElement(icons.Copy, { className: 'code-copy-icon' }))
md.renderer.rules.fence = (tokens, idx, options, env, self) => (
  `<div class="code-block">` +
  `<button type="button" class="code-copy-btn" title="코드 복사">${CODE_COPY_ICON_SVG}</button>` +
  fenceWithSourceLine(tokens, idx, options, env, self) +
  `</div>`
)

// --- 이미지 문법을 비디오/오디오/유튜브 카드 및 텍스트 감싸기(#wrap-left, #wrap-right)로 확장 ---
const defaultImageRule = md.renderer.rules.image as RenderRule
md.renderer.rules.image = (tokens, idx, options, env, self) => {
  const token = tokens[idx]
  const src = token.attrGet('src')
  const isYt = isYouTubeUrl(src)
  const isMedia = isYt || isVideoSource(src) || isAudioSource(src)
  if (!isMedia || !src) {
    if (src) {
      const hashIdx = src.indexOf('#')
      if (hashIdx !== -1) {
        const hash = src.slice(hashIdx + 1)
        if (hash.includes('wrap-left')) {
          const currentClass = token.attrGet('class') || ''
          token.attrSet('class', (currentClass + ' img-wrap-left').trim())
        } else if (hash.includes('wrap-right')) {
          const currentClass = token.attrGet('class') || ''
          token.attrSet('class', (currentClass + ' img-wrap-right').trim())
        }
      }
    }
    return defaultImageRule(tokens, idx, options, env, self)
  }

  const label = self.renderInlineAsText(token.children ?? [], options, env) || '미디어'
  const type = isYt ? 'youtube' : isAudioSource(src) ? 'audio' : 'video'
  const ytId = isYt ? extractYouTubeId(src) : null

  const esc = md.utils.escapeHtml
  return (
    `<div class="media-card" data-media-type="${type}" data-media-src="${esc(src)}"${ytId ? ` data-yt-id="${esc(ytId)}"` : ''}>` +
    `<div class="media-card-header">` +
    `<span class="media-card-title">${esc(label)}</span>` +
    `<button type="button" class="media-toggle-btn">${type === 'youtube' ? '유튜브 보이기' : type === 'audio' ? '오디오 보이기' : '비디오 보이기'}</button>` +
    `</div>` +
    `<div class="media-card-body" hidden></div>` +
    `</div>`
  )
}

// --- 인라인 코드(백틱)을 `색상:아이콘명:텍스트` 3파트 문법이면 컬러 아이콘 뱃지로 확장 ---
const defaultCodeInlineRule = md.renderer.rules.code_inline as RenderRule
const BADGE_PATTERN = /^([^:]+):([^:]+):(.+)$/

function resolveLucideIcon(name: string): ComponentType<{ className?: string }> | null {
  const pascal = name
    .trim()
    .split(/[-_\s]+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join('')
  const iconMap = icons as unknown as Record<string, ComponentType<{ className?: string }>>
  return iconMap[pascal] ?? null
}

const HEX_COLOR_PATTERN = /^#?[0-9a-fA-F]{3}$|^#?[0-9a-fA-F]{6}$/

md.renderer.rules.code_inline = (tokens, idx, options, env, self) => {
  const token = tokens[idx]
  const match = token.content.match(BADGE_PATTERN)
  const rawColor = match?.[1].trim()
  if (!match || !rawColor || !HEX_COLOR_PATTERN.test(rawColor)) {
    return defaultCodeInlineRule(tokens, idx, options, env, self)
  }

  const [, , iconName, text] = match
  const color = rawColor.startsWith('#') ? rawColor : `#${rawColor}`
  const Icon = resolveLucideIcon(iconName)
  const iconSvg = Icon ? renderToStaticMarkup(createElement(Icon)) : ''
  const esc = md.utils.escapeHtml

  return (
    `<kbd class="kbd-badge" style="background-color:${esc(color)}1a;border-color:${esc(color)};color:${esc(color)}">` +
    iconSvg +
    `<span>${esc(text.trim())}</span>` +
    `</kbd>`
  )
}

export function renderMarkdown(content: string): string {
  if (!content || !content.trim()) return ''
  return md.render(content)
}

export default md
