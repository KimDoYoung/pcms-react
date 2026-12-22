/**
 * 마크다운 본문에서 선택 범위(start~end)를 감싸는 이미지 문법을 찾는다.
 * `![alt](url "title")` 와 `<img ... src="url" ...>` 두 형태를 지원하며, 한 줄 안에 있는 것만 본다.
 * 우클릭 메뉴가 "이미지 위에서 열렸는지" 판단하는 데 쓴다.
 *
 * @returns { start, end, url } — start/end는 이미지 문법 전체의 범위. 없으면 null
 */
export function findMarkdownImageAt(
  text: string,
  start: number,
  end: number,
): { start: number; end: number; url: string } | null {
  const lineStart = text.lastIndexOf('\n', Math.max(0, start - 1)) + 1
  const nl = text.indexOf('\n', end)
  const lineEnd = nl === -1 ? text.length : nl
  if (start < lineStart) return null
  const line = text.slice(lineStart, lineEnd)
  const patterns = [/!\[[^\]\n]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g, /<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi]
  for (const re of patterns) {
    for (const m of line.matchAll(re)) {
      const s = lineStart + (m.index ?? 0)
      const e = s + m[0].length
      // 커서가 이미지 바로 뒤(e)에만 있는 경우는 이미지 위로 보지 않는다
      const inside = start === end ? start >= s && start < e : start >= s && end <= e
      if (inside) return { start: s, end: e, url: m[1] }
    }
  }
  return null
}
