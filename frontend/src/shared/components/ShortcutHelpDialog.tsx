import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog'

/**
 * ShortcutHelpDialog 컴포넌트
 * 용도: 화면별 키보드 단축키 목록을 그룹별 표로 보여주는 도움말 창. 단축키 정의는 호출부가 데이터로 넘긴다.
 *       단축키를 바꿀 때는 그 데이터만 고치면 도움말도 같이 바뀌도록, 화면마다 단축키 정의를 한 곳에 둔다.
 * 사용법:
 *   const SHORTCUTS: ShortcutGroup[] = [
 *     { title: '이동', items: [{ keys: ['←', '→'], desc: '이전 / 다음' }, { keys: ['Enter'], desc: '열기' }] },
 *   ]
 *   <ShortcutHelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} title="파일관리 단축키" groups={SHORTCUTS} />
 * props:
 *   - open: boolean - 표시 여부
 *   - onClose: () => void - 닫기
 *   - title?: string - 창 제목 (기본 '키보드 단축키')
 *   - groups: ShortcutGroup[] - 그룹 목록. keys 는 대체키(→ 또는 l 등)를 각각 배열 원소로 넣으면 '/' 로 구분해 표시
 *   - note?: string - 하단 참고 문구
 */

export interface ShortcutItem {
  keys: string[]
  desc: string
}

export interface ShortcutGroup {
  title: string
  items: ShortcutItem[]
}

interface Props {
  open: boolean
  onClose: () => void
  title?: string
  groups: ShortcutGroup[]
  note?: string
}

export default function ShortcutHelpDialog({ open, onClose, title = '키보드 단축키', groups, note }: Props) {
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-5 sm:grid-cols-2">
          {groups.map((group) => (
            <section key={group.title}>
              <h4 className="text-xs font-semibold text-gray-500 mb-2">{group.title}</h4>
              <table className="w-full text-sm">
                <tbody>
                  {group.items.map((item) => (
                    <tr key={item.desc} className="border-b border-gray-50 last:border-0">
                      <td className="py-1.5 pr-3 whitespace-nowrap align-top">
                        {item.keys.map((k, i) => (
                          <span key={k}>
                            {i > 0 && <span className="mx-1 text-gray-300">/</span>}
                            <kbd className="inline-block min-w-6 px-1.5 py-0.5 text-[11px] font-mono text-center text-gray-700 bg-gray-50 border border-gray-200 border-b-2 rounded">
                              {k}
                            </kbd>
                          </span>
                        ))}
                      </td>
                      <td className="py-1.5 text-gray-600">{item.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
        {note && <p className="text-xs text-gray-400 pt-2 border-t border-gray-100">{note}</p>}
      </DialogContent>
    </Dialog>
  )
}
