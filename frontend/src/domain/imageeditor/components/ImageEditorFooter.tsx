import React from 'react'
/**
 * 1. 목적(용도): 이미지 에디터 하단 액션바. 새 이미지 업로드·바탕 이미지 만들기·URL로 열기·초기화·임시저장·URL 획득·원본에 덮어쓰기·다운로드·클립보드 복사 버튼을 제공한다.
 * 2. 사용법: <ImageEditorFooter bgImage={bgImage} onUploadClick={...} onBlankImageClick={...} ... />
 * 3. props: bgImage(배경 이미지, 없으면 편집 관련 버튼 숨김), 각 버튼 콜백(onUploadClick, onBlankImageClick, onOpenUrlClick, onReset,
 *    onSaveToHistory, onGenerateUrl, onOverwriteSource, onCopyUrl, onCopyMarkdown, onDownload, onCopyClipboard),
 *    상태값(savingWork, isDirty, insertingImage, generatedImageUrl, overwriting),
 *    sourceImageUrl(에디터 이미지에서 연 경우 원본 주소. 있을 때만 '원본에 덮어쓰기' 버튼 표시)
 */
import { Save, Download, Copy, Check, Upload, RotateCcw, SquareDashed, Link, ImageUp } from 'lucide-react'

interface ImageEditorFooterProps {
  bgImage: HTMLImageElement | null
  savingWork: boolean
  isDirty: boolean
  insertingImage: boolean
  generatedImageUrl: string
  onUploadClick: () => void
  onBlankImageClick: () => void
  onOpenUrlClick: () => void
  sourceImageUrl: string | null
  overwriting: boolean
  onOverwriteSource: () => void
  onReset: () => void
  onSaveToHistory: () => void
  onGenerateUrl: () => void
  onCopyUrl: () => void
  onCopyMarkdown: () => void
  onDownload: () => void
  onCopyClipboard: () => void
}

const ImageEditorFooter: React.FC<ImageEditorFooterProps> = ({
  bgImage,
  savingWork,
  isDirty,
  insertingImage,
  generatedImageUrl,
  onUploadClick,
  onBlankImageClick,
  onOpenUrlClick,
  sourceImageUrl,
  overwriting,
  onOverwriteSource,
  onReset,
  onSaveToHistory,
  onGenerateUrl,
  onCopyUrl,
  onCopyMarkdown,
  onDownload,
  onCopyClipboard
}) => {
  return (
    <div className="h-16 border-t border-gray-200 dark:border-slate-800 px-6 flex items-center justify-between bg-gray-50 dark:bg-slate-950 shrink-0">
      <div className="flex items-center space-x-2">
        <button
          onClick={onUploadClick}
          className="px-3.5 py-2 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-md text-xs font-semibold text-gray-600 dark:text-slate-300 flex items-center space-x-1.5 cursor-pointer shadow-xs transition-colors"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>새 이미지 업로드</span>
        </button>
        <button
          onClick={onBlankImageClick}
          className="px-3.5 py-2 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-md text-xs font-semibold text-gray-600 dark:text-slate-300 flex items-center space-x-1.5 cursor-pointer shadow-xs transition-colors"
          title="크기와 바탕색을 정해 빈 이미지로 시작"
        >
          <SquareDashed className="w-3.5 h-3.5" />
          <span>바탕 이미지</span>
        </button>
        <button
          onClick={onOpenUrlClick}
          className="px-3.5 py-2 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-md text-xs font-semibold text-gray-600 dark:text-slate-300 flex items-center space-x-1.5 cursor-pointer shadow-xs transition-colors"
          title="이미지 주소로 열기 (에디터 이미지면 원본 덮어쓰기 가능)"
        >
          <Link className="w-3.5 h-3.5" />
          <span>URL로 열기</span>
        </button>
        {bgImage && (
          <>
            <button
              onClick={onReset}
              className="px-3.5 py-2 bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/20 hover:bg-red-50 dark:hover:bg-red-950/20 text-red-650 dark:text-red-400 rounded-md text-xs font-semibold flex items-center space-x-1.5 cursor-pointer shadow-xs transition-colors"
              title="모든 도화지와 작업을 완전히 비우고 초기 화면으로 초기화"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>초기화</span>
            </button>
            <button
              onClick={onSaveToHistory}
              disabled={savingWork || !isDirty}
              className="px-3.5 py-2 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-md text-xs font-semibold text-gray-600 dark:text-slate-300 flex items-center space-x-1.5 cursor-pointer shadow-xs transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              title="변경사항이 있을 때만 임시저장 활성화(ctrl+s)"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingWork ? '저장 중...' : '임시 저장'}</span>
            </button>

            <button
              onClick={onGenerateUrl}
              disabled={insertingImage || isDirty || !bgImage || generatedImageUrl !== ''}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-100 dark:disabled:bg-slate-800 disabled:text-gray-400 text-white border border-indigo-700 disabled:border-transparent rounded-md text-xs font-semibold flex items-center space-x-1.5 cursor-pointer shadow-xs transition-all disabled:cursor-not-allowed"
              title={generatedImageUrl ? "이미 완성본 URL이 존재합니다." : "임시저장을 완료하여 변경사항이 없을 때 활성화"}
            >
              <Check className="w-3.5 h-3.5" />
              <span>{insertingImage ? '업로드 중...' : '저장 및 URL 획득'}</span>
            </button>
            {sourceImageUrl && (
              <button
                onClick={onOverwriteSource}
                disabled={overwriting}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white border border-emerald-700 rounded-md text-xs font-semibold flex items-center space-x-1.5 cursor-pointer shadow-xs transition-all disabled:cursor-not-allowed"
                title={`같은 파일명으로 원본을 덮어씀: ${sourceImageUrl}`}
              >
                <ImageUp className="w-3.5 h-3.5" />
                <span>{overwriting ? '덮어쓰는 중...' : '원본에 덮어쓰기'}</span>
              </button>
            )}
          </>
        )}

        {/* 생성된 URL 표시창 영역 */}
        {generatedImageUrl && (
          <div className="flex items-center space-x-2 bg-emerald-50/50 dark:bg-emerald-950/10 border border-emerald-100 dark:border-emerald-900/40 px-2 py-1 rounded ml-3 shrink-0 animate-in fade-in duration-200">
            <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold shrink-0">URL:</span>
            <input
              type="text"
              readOnly
              value={generatedImageUrl}
              onClick={(e) => (e.target as HTMLInputElement).select()}
              className="text-[11px] font-mono bg-transparent border-0 text-indigo-650 dark:text-indigo-400 w-[360px] focus:outline-hidden"
              title="클릭하여 전체 선택"
            />
            <button
              onClick={onCopyUrl}
              className="px-2 py-0.5 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 rounded text-[10px] text-gray-600 dark:text-slate-300 font-bold cursor-pointer transition-colors"
              title="순수 이미지 URL 주소 복사"
            >
              주소 복사
            </button>
            <button
              onClick={onCopyMarkdown}
              className="px-2 py-0.5 bg-indigo-600 hover:bg-indigo-700 text-white border border-indigo-700 rounded text-[10px] font-bold cursor-pointer transition-colors"
              title="마크다운 이미지 태그(![image](url)) 포맷으로 복사"
            >
              마크다운 복사
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center space-x-2">
        {bgImage && (
          <>
            <button
              onClick={onDownload}
              className="px-3.5 py-2 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-md text-xs font-semibold text-gray-600 dark:text-slate-300 flex items-center space-x-1.5 cursor-pointer shadow-xs transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>다운로드</span>
            </button>
            <button
              onClick={onCopyClipboard}
              className="px-3.5 py-2 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-md text-xs font-semibold text-gray-600 dark:text-slate-300 flex items-center space-x-1.5 cursor-pointer shadow-xs transition-colors"
              title="클립보드 복사"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>클립보드 복사</span>
            </button>
          </>
        )}
      </div>
    </div>
  )
}

export default ImageEditorFooter
