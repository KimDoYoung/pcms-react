/**
 * 1. 목적(용도):
 *    이미지 에디터에서 캡쳐/파일 없이 빈 바탕 이미지(지정한 크기·바탕색)를 만들어 편집을 시작하기 위한 다이얼로그.
 *    '만들기'를 누르면 캔버스로 PNG를 생성해 dataURL과 HTMLImageElement로 돌려준다.
 *
 * 2. 사용법:
 *    <BlankImageDialog
 *      open={blankOpen}
 *      onClose={() => setBlankOpen(false)}
 *      onCreate={(img, dataUrl) => applyLoadedImage(img, dataUrl)}
 *    />
 *
 * 3. props:
 *    - open: boolean - 다이얼로그 표시 여부
 *    - onClose: () => void - 닫기 콜백 (만들기 성공 후에도 호출됨)
 *    - onCreate: (img: HTMLImageElement, dataUrl: string) => void - 생성된 바탕 이미지 전달
 */
import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { useMessage } from '@/shared/hooks/useMessage'
import { loadImageElement } from './fileHelpers'

// 너무 큰 캔버스는 브라우저 메모리 한도로 생성이 실패하거나 편집이 매우 느려지므로 제한한다.
const MIN_SIZE = 50
const MAX_SIZE = 5000

const SIZE_PRESETS = [
  { label: '800 × 600', width: 800, height: 600 },
  { label: '1280 × 720 (HD)', width: 1280, height: 720 },
  { label: '1920 × 1080 (FHD)', width: 1920, height: 1080 },
  { label: '1080 × 1080 (정사각)', width: 1080, height: 1080 },
  { label: 'A4 세로 (794 × 1123)', width: 794, height: 1123 },
  { label: 'A4 가로 (1123 × 794)', width: 1123, height: 794 },
]

const COLOR_PRESETS = ['#FFFFFF', '#F3F4F6', '#FFFBEB', '#EFF6FF', '#1F2937', '#000000']

interface Props {
  open: boolean
  onClose: () => void
  onCreate: (img: HTMLImageElement, dataUrl: string) => void
}

export default function BlankImageDialog({ open, onClose, onCreate }: Props) {
  const [width, setWidth] = useState('1280')
  const [height, setHeight] = useState('720')
  const [bgColor, setBgColor] = useState('#FFFFFF')
  const [creating, setCreating] = useState(false)
  const { showMessage } = useMessage()

  async function handleCreate() {
    const w = Number(width)
    const h = Number(height)
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < MIN_SIZE || h < MIN_SIZE || w > MAX_SIZE || h > MAX_SIZE) {
      showMessage(`가로·세로는 ${MIN_SIZE} ~ ${MAX_SIZE} 사이의 정수로 입력해 주세요.`, 'error')
      return
    }
    setCreating(true)
    try {
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('canvas context 생성 실패')
      ctx.fillStyle = bgColor
      ctx.fillRect(0, 0, w, h)
      const dataUrl = canvas.toDataURL('image/png')
      const img = await loadImageElement(dataUrl)
      onCreate(img, dataUrl)
      onClose()
    } catch {
      showMessage('바탕 이미지를 만들지 못했습니다.', 'error')
    } finally {
      setCreating(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>바탕 이미지 만들기</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-1 text-sm">
          <div className="space-y-2">
            <span className="block text-xs font-bold text-gray-700">크기 (px)</span>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min={MIN_SIZE}
                max={MAX_SIZE}
                value={width}
                onChange={(e) => setWidth(e.target.value)}
                className="w-28"
                aria-label="가로"
              />
              <span className="text-gray-400">×</span>
              <Input
                type="number"
                min={MIN_SIZE}
                max={MAX_SIZE}
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                className="w-28"
                aria-label="세로"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {SIZE_PRESETS.map((p) => {
                const active = width === String(p.width) && height === String(p.height)
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => { setWidth(String(p.width)); setHeight(String(p.height)) }}
                    className={`px-2 py-0.5 rounded-full text-[11px] transition-colors ${
                      active ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {p.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-bold text-gray-700">바탕색</span>
            <div className="flex items-center gap-2">
              {COLOR_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setBgColor(c)}
                  title={c}
                  className={`w-6 h-6 rounded-full border border-gray-300 transition-transform ${
                    bgColor.toUpperCase() === c ? 'ring-2 ring-indigo-500 ring-offset-1' : 'hover:scale-110'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <label className="flex items-center gap-1 text-xs text-gray-500 cursor-pointer ml-1">
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="w-7 h-7 p-0 border border-gray-300 rounded cursor-pointer"
                />
                직접 선택
              </label>
            </div>
          </div>

          <div
            className="mx-auto border border-gray-300 rounded shadow-inner"
            style={{
              backgroundColor: bgColor,
              aspectRatio: `${Number(width) || 1} / ${Number(height) || 1}`,
              maxWidth: '100%',
              maxHeight: 140,
              height: 140,
            }}
            title="미리보기"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
          <Button type="button" variant="outline" onClick={onClose}>취소</Button>
          <Button
            type="button"
            disabled={creating}
            onClick={handleCreate}
            className="bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            {creating ? '만드는 중...' : '만들기'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
