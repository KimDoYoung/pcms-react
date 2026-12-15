/**
 * MobileSearchBar
 *
 * 목적: 모바일 목록 화면 상단의 검색창 + '찾기' + '초기화'.
 *       입력 중인 글자는 안에서 들고 있고, 찾기/초기화를 눌렀을 때만 알려준다.
 * 사용법: <MobileSearchBar key={keyword} keyword={keyword} placeholder="제목 검색" onSearch={(q) => ...} />
 *         (뒤로가기로 검색어가 바뀔 때 입력칸도 맞추려면 key에 현재 검색어를 준다)
 * props:
 *   - keyword: string - 현재 적용된 검색어 (입력칸 초기값)
 *   - placeholder: string
 *   - onSearch: (keyword: string) => void - 찾기는 앞뒤 공백을 뺀 검색어, 초기화는 ''
 */
import { useState } from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'

export default function MobileSearchBar({ keyword, placeholder, onSearch }: {
  keyword: string
  placeholder: string
  onSearch: (keyword: string) => void
}) {
  const [input, setInput] = useState(keyword)
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSearch(input.trim()) }} className="flex gap-2">
      <div className="relative flex-1 min-w-0">
        <Search className="w-4 h-4 absolute left-3 top-3.5 text-gray-400" />
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={placeholder}
          enterKeyHint="search"
          className="h-11 pl-9 text-base bg-white"
        />
      </div>
      <Button type="submit" className="h-11">찾기</Button>
      <Button type="button" variant="outline" className="h-11" onClick={() => { setInput(''); onSearch('') }}>초기화</Button>
    </form>
  )
}
