/**
 * 목적: 모바일 파일관리 격자 보기의 한 칸. 이름을 정사각형 박스 안에 보여준다.
 *       - 폴더: 파란 굵은 글씨. 짧은 이름은 36px까지 크게, 긴 이름은 박스에 들어가도록 단계적으로 줄인다
 *       - 파일: 박스 아래쪽에 검은 12px 글씨. 사진 위에서도 읽히도록 반투명 흰 띠를 깐다
 * 사용법:
 *   <MApNodeTile node={node} />
 *   누름 동작과 ⋯ 버튼은 부모(MApNodePage)가 감싸서 처리한다.
 * props:
 *   - node: ApNode - 표시할 폴더/파일/링크
 */
import { getNodeIcon, getNodeThumbSrc } from '@/domain/apnode/utils/apNodeUtils'
import { cn } from '@/lib/utils'
import type { ApNode } from '@/domain/apnode/types/apnode'

// size: 박스 폭 대비 글자 크기(cqw), perLine: 한 줄에 들어가는 한글 글자 수, lines: 줄 수
const FOLDER_NAME_SIZES = [
  { size: 29, perLine: 3, lines: 2 },
  { size: 22, perLine: 4, lines: 2 },
  { size: 17, perLine: 5, lines: 3 },
  { size: 15, perLine: 5.8, lines: 3 },
  { size: 13, perLine: 6.5, lines: 4 },
]

/** 한글 한 글자를 1로 본 글자 폭. 영문/숫자는 좁다. */
function textWidth(text: string) {
  return [...text].reduce((sum, ch) => sum + (ch.charCodeAt(0) < 128 ? 0.62 : 1), 0)
}

function folderNameStyle(name: string) {
  const total = textWidth(name)
  // 영문 단어는 중간에서 끊기면 읽기 어려우므로 한 줄에 들어가는 크기를 고른다.
  const longestWord = Math.max(0, ...(name.match(/[!-~]+/g) ?? []).map(textWidth))
  const fit = FOLDER_NAME_SIZES.find((s) => total <= s.perLine * s.lines && longestWord <= s.perLine)
    ?? FOLDER_NAME_SIZES[FOLDER_NAME_SIZES.length - 1]
  return { fontSize: `min(${fit.size}cqw, 36px)`, WebkitLineClamp: fit.lines }
}

export default function MApNodeTile({ node }: { node: ApNode }) {
  const box = '@container relative aspect-square rounded-xl bg-gray-100 overflow-hidden'

  if (node.nodeType === 'D') {
    return (
      <div className={cn(box, 'flex flex-col p-1.5')}>
        <span className="h-6 shrink-0 flex items-center [&>svg]:size-6">{getNodeIcon(node)}</span>
        <span className="flex-1 min-h-0 flex items-center justify-center">
          <span className="line-clamp-2 text-center text-balance font-bold leading-[1.1] text-blue-600 wrap-anywhere" style={folderNameStyle(node.name)}>
            {node.name}
          </span>
        </span>
      </div>
    )
  }

  const src = getNodeThumbSrc(node)
  return (
    <div className={cn(box, 'flex items-center justify-center', !src && 'pb-6')}>
      {src ? <img src={src} alt="" loading="lazy" className="w-full h-full object-cover" /> : getNodeIcon(node)}
      <span className="absolute inset-x-0 bottom-0 px-1.5 py-1 bg-white/80">
        <span className={cn('text-xs text-black', src ? 'block truncate' : 'line-clamp-2 break-all')}>{node.name}</span>
      </span>
    </div>
  )
}
